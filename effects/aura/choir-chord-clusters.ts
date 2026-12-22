import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, RngLike, SimIo, Vec2 } from '../../core/index.ts';
import { chordCluster, chordWave } from '../../shapes/choir-chord-clusters.ts';

type Params =
  | 'voices'
  | 'chords'
  | 'radius'
  | 'motes'
  | 'clusterSize'
  | 'scatter'
  | 'orbitSpeed'
  | 'moteSize'
  | 'waveReach'
  | 'drift';

// Three seconds is a whole number of drawings in both stepped themes (45 at 15 fps, 36 at 12 fps).
const PERIOD = 3;
// Seconds the standing layers take to fade in at the start of a looping play.
const ATTACK = 0.22;
// Seconds the effect takes to close after stop().
const RELEASE = 0.7;
// Room inside each shape's quad for its soft glow so no square edge ever shows.
const WAVE_MARGIN = 1.15;
const WAVE_UV_MAX = 0.88;
const ROLE_ORDER: readonly Role[] = ['primary', 'secondary', 'accent', 'core'];
const UP = -Math.PI / 2;

interface Mote {
  voice: number;
  phi: number;
  omega: number;
  rho: number;
  size: number;
  twinkle: number;
}

interface ChoirState {
  motes: Mote[];
  built: boolean;
  rng: RngLike;
}

interface ChoirGeom {
  voices: number;
  chords: number;
  radius: number;
  twist: number;
}

const roleOf = (voice: number): Role => ROLE_ORDER[((voice % ROLE_ORDER.length) + ROLE_ORDER.length) % ROLE_ORDER.length] ?? 'primary';

const wrap01 = (x: number): number => x - Math.floor(x);

/** Chord beat index and progress inside that beat (0 at the beat, 0..1) at loop time t. */
function beatAt(t: number, chords: number): { beat: number; tb: number } {
  const f = wrap01(t / PERIOD) * chords;
  const whole = Math.floor(f);
  return { beat: whole % chords, tb: f - whole };
}

/** Envelope of one chord: a quick swell after the beat, holding tight, then loosening during the glide. */
function chordEnv(tb: number): number {
  if (tb < 0.1) return ease.smooth(clamp01(tb / 0.1));
  if (tb < 0.62) return 1 - 0.42 * ease.smooth((tb - 0.1) / 0.52);
  const x = clamp01((tb - 0.62) / 0.38);
  return 0.58 * (1 - x) ** 1.6;
}

/** Where voice `voice` gathers on chord `chord`: a chord voicing swaps the radii around the ring. */
function targetAt(g: ChoirGeom, voice: number, chord: number): Vec2 {
  const level = ((voice + chord) % g.voices + g.voices) % g.voices;
  const rank = g.voices > 1 ? level / (g.voices - 1) : 0.5;
  const rad = g.radius * (0.78 + 0.44 * rank);
  const ang = UP + (voice / g.voices) * TAU + g.twist;
  return [Math.cos(ang) * rad, Math.sin(ang) * rad];
}

/** The cluster position of a voice at loop time t: holds its chord, then glides to the next chord near beat end. */
function clusterPos(g: ChoirGeom, voice: number, t: number): Vec2 {
  const { beat, tb } = beatAt(t, g.chords);
  const a = targetAt(g, voice, beat);
  if (tb < 0.62) return a;
  const b = targetAt(g, voice, (beat + 1) % g.chords);
  const k = ease.smooth((tb - 0.62) / 0.38);
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
}

/** Shared builder for the full motion and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(Math.max(0.25, fx.intensity));
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;

  const voices = Math.max(2, Math.min(4, Math.round(fx.p.voices)));
  const chords = Math.max(1, Math.min(4, Math.round(fx.p.chords)));
  const twist = fx.rand.range(-0.22, 0.22);
  const spinDir = fx.rand.sign() >= 0 ? 1 : -1;
  const geom: ChoirGeom = { voices, chords, radius: fx.p.radius * k, twist };

  const clusterR = fx.p.clusterSize * k;
  const scatterR = fx.p.scatter * k;
  const orbit = fx.p.orbitSpeed * (calm ? 0.35 : 1);
  const moteSize = fx.p.moteSize * k;
  const waveReach = fx.p.waveReach * k;
  const driftAmount = fx.p.drift;

  const envAtT = (t: number): number => chordEnv(beatAt(t, chords).tb);

  // Closing curves: shrink cleanly to nothing (flat themes have no see-through paint), with a soft fade for glow themes.
  const shapeClose = {
    size: keys([0, 1], [0.16, 1.08], [0.82, 0], [1, 0]),
    alpha: flat ? 1 : keys([0, 1], [0.25, 0.95], [0.82, 0], [1, 0]),
  };
  const ribbonClose = {
    size: keys([0, 1], [0.2, 1], [0.82, 0], [1, 0]),
    alpha: keys([0, 1], [0.3, 0.9], [0.82, 0], [1, 0]),
  };

  // ---- 1. Background drift motes: ambient specks floating around the aura between the clusters.
  if (driftAmount > 0) {
    fx.sprites({
      name: 'drift',
      sprite: 'mote',
      rate: 7 * driftAmount * fx.intensity * (calm ? 0.5 : 1),
      life: [1, 1.5],
      from: { shape: 'disc', r: geom.radius * 1.4 },
      speed: [0.05, 0.22],
      orbit: [-0.35, 0.35],
      gravity: -0.1,
      drag: 0.45,
      size: [moteSize * 0.5, moteSize * 0.9],
      sizeOver: keys([0, 0.65], [0.18, 1], [0.78, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 0.85], [0.55, 0.75], [1, 0]),
      depthOffset: pt => (pt.r[3] - 0.5) * 2.4 * k,
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.85 : 0,
      spin: calm ? 0 : [-2, 2],
    });
  }

  // ---- 2. Chord waves: harmonic rings pulse out on tilted 3D planes around each voice cluster.
  const waveMax = waveReach + 0.4 * clusterR;
  const waveQuad = (waveMax * WAVE_MARGIN) / WAVE_UV_MAX;
  const waveWidthUnits = (pixel ? 0.3 : flat ? 0.16 : 0.095) * k;
  const waveWidthQ = (waveWidthUnits * WAVE_MARGIN) / waveQuad;
  const waveFacings: readonly (readonly [number, number, number])[] = [
    [0, 0.74, 0.67],
    [0.42, -0.36, 0.83],
    [-0.34, 0.42, 0.84],
    [0.24, -0.58, 0.78],
  ];
  for (let j = 0; j < voices; j += 1) {
    fx.shape(chordWave, {
      name: 'chords',
      dur: PERIOD,
      pos: (u): Vec2 => clusterPos(geom, j, u * PERIOD),
      facing: waveFacings[j % waveFacings.length]!,
      size: waveQuad,
      color: roleOf(j),
      color2: 'core',
      color3: roleOf(j + 1),
      alpha: 1,
      glow: soft ? 0.7 : 0,
      p: {
        radius: (u) => 0.14 + 0.74 * ease.outCubic(beatAt(u * PERIOD, chords).tb),
        width: (u) => {
          const tb = beatAt(u * PERIOD, chords).tb;
          const attack = ease.smooth(clamp01(tb / 0.08));
          if (pixel) return waveWidthQ * attack * (1 - ease.smooth(clamp01((tb - 0.5) / 0.34)));
          const decay = clamp01(1 - tb) ** 1.1;
          return waveWidthQ * attack * decay;
        },
        bloom: soft ? 1 : 0.35,
      },
      close: shapeClose,
    });
  }

  // ---- 3. Harmony bands: glowing chord edges linking the voice clusters, taut on each beat.
  const ribbonBase = (pixel ? 0.18 : flat ? 0.14 : 0.085) * k;
  const bands = voices === 2 ? 1 : voices;
  for (let j = 0; j < bands; j += 1) {
    const next = (j + 1) % voices;
    fx.ribbon({
      name: 'harmony',
      dur: PERIOD,
      segments: 14,
      path: (s, u): readonly [number, number, number] => {
        const t = u * PERIOD;
        const a = clusterPos(geom, j, t);
        const b = clusterPos(geom, next, t);
        const x = lerp(a[0], b[0], s);
        const y = lerp(a[1], b[1], s);
        const mx = (a[0] + b[0]) * 0.5;
        const my = (a[1] + b[1]) * 0.5;
        const len = Math.hypot(mx, my) || 1;
        const bow = (0.14 + 0.12 * envAtT(t)) * k * Math.sin(Math.PI * s);
        const zBow = (j % 2 ? -1 : 1) * (0.52 + 0.34 * envAtT(t)) * k * Math.sin(Math.PI * s);
        return [x - (mx / len) * bow, y - (my / len) * bow, zBow];
      },
      head: 1,
      tail: 0,
      width: (u) => ribbonBase * (0.4 + 0.6 * envAtT(u * PERIOD)),
      taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * s) ** 0.6,
      color: [roleOf(j), 'core', roleOf(next)],
      alpha: 1,
      glow: soft ? 0.65 : 0,
      close: ribbonClose,
    });
  }

  // ---- 4. Cluster cores: a petal bloom per voice, swelling and tightening with the chord beat.
  const coreBase = clusterR * 2.15;
  for (let j = 0; j < voices; j += 1) {
    fx.shape(chordCluster, {
      name: 'clusters',
      dur: PERIOD,
      pos: (u): Vec2 => clusterPos(geom, j, u * PERIOD),
      size: (u) => coreBase * (0.82 + 0.34 * envAtT(u * PERIOD)),
      color: roleOf(j),
      color2: roleOf(j + 1),
      color3: 'core',
      alpha: 1,
      glow: soft ? 0.65 : 0,
      p: {
        radius: 0.54,
        lobes: voices,
        spin: (u) => spinDir * TAU * u,
        tight: (u) => 0.55 + 0.42 * envAtT(u * PERIOD),
        bloom: soft ? 1 : 0.35,
      },
      close: shapeClose,
    });
  }

  // ---- 5. Cluster motes: the main sim. Each mote orbits its voice cluster, loosening between chords and
  //          spiralling into a tight knot as the next chord swells.
  const baseMotes = Math.max(voices, Math.round(fx.p.motes * (calm ? 0.55 : 1)));
  const drawMotes = (s: ChoirState, pen: Pen, t: number, io: SimIo): void => {
    const tMod = wrap01(t / PERIOD) * PERIOD;
    const env = envAtT(tMod);
    const gather = env ** 1.1;
    const loose = 1 - gather;
    const floorY = io.floor ? io.floor.y : 0;
    const hasFloor = io.floor !== null;
    const vanish = !io.stopped ? 1 : flat
      ? clamp01(1 - io.sinceStop / (RELEASE * 0.72)) ** 0.7
      : clamp01(1 - io.sinceStop / (RELEASE * 0.9)) ** 1.5;
    if (vanish <= 0.02) return;
    for (const m of s.motes) {
      const c = clusterPos(geom, m.voice, tMod);
      const ang = m.phi + m.omega * orbit * t;
      const tightR = clusterR * (0.12 + 0.78 * m.rho);
      const looseR = Math.max(tightR + 0.08 * k, scatterR * (0.38 + 0.82 * m.rho));
      const rad = lerp(looseR, tightR, gather);
      let x = c[0] + Math.cos(ang) * rad;
      let y = c[1] + Math.sin(ang) * rad * 0.92;
      // The game's forces reach the sim through io: a gentle sag under gravity, a drift with wind while loose.
      x += io.wind * 0.008 * (0.35 + 0.65 * loose) * (0.5 + m.rho);
      y -= io.gravity * 0.11 * (0.35 + 0.65 * loose) * (0.4 + 0.6 * m.rho);
      const twinkle = calm ? 1 : 0.86 + 0.14 * Math.sin(t * 2.4 + m.twinkle);
      const sz = moteSize * m.size * (0.72 + 0.5 * env) * twinkle * vanish;
      if (sz >= 0.004) {
        if (hasFloor && y < floorY + sz) y = floorY + sz;
        const role = roleOf(m.voice);
        if (soft) {
          const glowA = (0.55 + 0.45 * env) * (0.65 + 0.35 * gather);
          pen.mark({ x, y, size: sz * 3, sprite: 'glow', color: role, alpha: 0.62 * glowA, rand: m.rho });
          pen.mark({ x, y, size: sz * 1.05, sprite: 'mote', color: role, alpha: 1, glow: 1, rand: m.rho });
          if (m.rho < 0.34) pen.mark({ x, y, size: sz * 0.52, sprite: 'mote', color: 'core', alpha: 1, glow: 1, rand: m.rho });
        } else {
          pen.mark({ x, y, size: sz * 1.1, sprite: 'mote', color: role, alpha: 1, glow: 0, rand: m.rho });
          if (m.rho < 0.36 && sz > 0.028) pen.mark({ x, y, size: sz * 0.46, sprite: 'mote', color: 'core', alpha: 1, glow: 0, rand: m.rho });
        }
      }
    }
  };

  fx.sim<ChoirState>({
    name: 'motes',
    init: (rng) => ({ motes: [], built: false, rng }),
    step: (s, _dt, _t, _rng, io) => {
      if (s.built) return;
      s.built = true;
      if (io.density <= 0) return;
      const total = Math.max(voices, Math.round(baseMotes * io.density * k));
      for (let i = 0; i < total; i += 1) {
        s.motes.push({
          voice: i % voices,
          phi: s.rng.angle(),
          omega: s.rng.range(0.55, 1.5) * (s.rng.sign() >= 0 ? 1 : -1),
          rho: Math.sqrt(s.rng.next()),
          size: 0.55 + 0.7 * s.rng.next(),
          twinkle: s.rng.range(0, TAU),
        });
      }
    },
    draw: drawMotes,
  });

  // ---- Sound and a touch of camera feel.
  fx.sound('hum', { loop: true, volume: 0.32, pitch: 0.92 });
  fx.sound('chime', { at: 0.02, volume: 0.45, pitch: 1.0 });
  fx.sound('shimmer', { when: 'stop', volume: 0.4, pitch: 1.05 });
  if (!calm) fx.feel({ zoom: 0.008 });
}

export default defineEffect({
  id: 'aura.choir-chord-clusters',
  title: 'Choir chord clusters',
  category: 'aura',
  use: 'Play around a singer or ally while a choir holds a looping harmony, gathering drifting motes into glowing clusters on every chord change.',
  find: {
    en: ['choir chords', 'particles clustering', 'singing clusters', 'chord harmony', 'hymn aura', 'voice motes'],
    zh: ['合唱和弦', '粒子聚集', '和声光环', '歌声簇'],
  },
  events: ['buff.attack'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 3.0,
  extentMax: 4.35,
  kind: 'motes',
  objects: [],
  params: {
    voices: { default: 3, min: 2, max: 4, about: 'Number of choir voices, each a glowing cluster of motes.' },
    chords: { default: 3, min: 1, max: 4, about: 'Chord changes in each phrase; 1 holds one long chord.' },
    radius: { default: 1.3, min: 0.85, max: 1.75, about: 'Distance of the voice clusters from the centre, in units.' },
    motes: { default: 84, min: 36, max: 150, about: 'Motes that gather into the clusters.' },
    clusterSize: { default: 0.42, min: 0.24, max: 0.66, about: 'How tightly each cluster gathers its motes, in units.' },
    scatter: { default: 0.78, min: 0.42, max: 1.2, about: 'How far motes spread between chords, in units.' },
    orbitSpeed: { default: 2.4, min: 0.6, max: 4.2, about: 'Swirl speed of the motes around their cluster.' },
    moteSize: { default: 0.09, min: 0.055, max: 0.13, about: 'Size of each cluster mote.' },
    waveReach: { default: 1.15, min: 0.5, max: 1.7, about: 'How far each chord wave expands from its cluster, in units.' },
    drift: { default: 1, min: 0, max: 2, about: 'Background drifting motes; 0 for none.' },
  },
  variants: {
    serene: {
      about: 'Slow, wide and loose clusters in cool blue and lavender for calm ambient scenes.',
      colors: ['#8fd6ff', '#c9a7ff', '#fff0c2'],
      params: { chords: 2, orbitSpeed: 0.9, scatter: 1.1, clusterSize: 0.36, motes: 64 },
    },
    hymn: {
      about: 'One held chord with tight golden clusters and a long bright wave for a solemn hymn.',
      colors: ['#ffd56b', '#ff9f43', '#fff7d6'],
      params: { chords: 1, orbitSpeed: 1.5, clusterSize: 0.33, waveReach: 1.35, motes: 110 },
    },
    staccato: {
      about: 'Quick, tight chord changes with darting motes and punchy waves for a lively chant.',
      colors: ['#ff5f7e', '#ffb86b', '#fff1a8'],
      params: { chords: 4, orbitSpeed: 3.6, clusterSize: 0.3, scatter: 0.95, waveReach: 1.25, motes: 100 },
    },
    mini: {
      about: 'A compact mint cluster charm for small characters or tight spots.',
      scale: 0.6,
      colors: ['#7dffd4', '#4bc6ff', '#f2fffb'],
      params: { motes: 48, radius: 1.05, waveReach: 0.7, moteSize: 0.075 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
