import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { shellDome } from '../../shapes/shell-grass-push.ts';

type Param = 'shells' | 'shellSize' | 'count' | 'length' | 'amplitude' | 'waveSpeed' | 'spring' | 'chaff';

const DURATION = 3;
const CLOSE = DURATION - 0.14;
const T0 = 0.1;
const SPAN = 1.32;
const FIELD = 1.5;
const SPACING = 0.6;
const LANES = [0.16, -0.22, 0.54];

const smooth = (x: number): number => ease.smooth(clamp01(x));
const invSmooth = (p: number): number => {
  const c = Math.max(-1, Math.min(1, 1 - 2 * clamp01(p)));
  return 0.5 - Math.sin(Math.asin(c) / 3);
};

/** A blade of grass as a circular arc of constant length whose tangent turns most toward the tip. */
function arcPoint(bx: number, by: number, angle: number, turn: number, len: number, q: number): Vec2 {
  if (Math.abs(turn) < 0.0005) {
    return [bx + q * len * Math.cos(angle), by + q * len * Math.sin(angle)];
  }
  return [
    bx + len * (Math.sin(angle) - Math.sin(angle - turn * q)) / turn,
    by + len * (Math.cos(angle - turn * q) - Math.cos(angle)) / turn,
  ];
}

interface Blade {
  rx: number;
  ry: number;
  len: number;
  width: number;
  lean: number;
  curve: number;
  sus: number;
  phase: number;
  swayAmp: number;
  pass: number;
  palette: readonly Role[];
}

function scene(fx: Fx<Param>, calm: boolean) {
  const { shells, shellSize, count, length, amplitude, waveSpeed, spring, chaff } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const span = SPAN * k;
  const field = FIELD * k;
  const margin = 0.28 * Math.max(1, k);
  const nShells = Math.max(1, Math.min(3, Math.round(shells)));
  const xStart = -span - margin;
  const xEnd = span + margin;
  const width = xEnd - xStart;
  const u = clamp01((waveSpeed - 0.8) / 0.8);
  const maxP = (CLOSE - T0 - 0.14) / (1 + (2 * SPACING) / width);
  const pushDur = maxP * (1 - 0.36 * u);
  const delay = (pushDur * SPACING) / width;
  const xBase = (t: number): number => xStart + width * smooth((t - T0) / pushDur);
  const shellAt = (j: number, t: number): number => xBase(t - j * delay);
  const envX = (x: number): number => smooth((x - xStart) / 0.34) * smooth((xEnd - x) / 0.34);
  const closeEnv = (t: number): number => ease.out(clamp01(t / 0.14)) * (1 - smooth((t - (CLOSE - 0.26)) / 0.26));

  // ---- Shells: white 3D domes rolling through the grass in staggered lanes, each rocking as it pushes.
  const shellSpecs: { xAt: (u: number) => number; envAt: (u: number) => number; r: number; lane: number }[] = [];
  for (let j = 0; j < nShells; j++) {
    const rel = [1, 0.86, 0.72][j] ?? 1;
    const lane = LANES[j] ?? 0;
    const r = shellSize * k * rel;
    const phase = fx.rand.angle();
    const weave = fx.rand.range(0.035, 0.08);
    const lean = fx.rand.range(0.14, 0.3);
    const xAt = (uu: number): number => shellAt(j, uu * DURATION);
    const envAt = (uu: number): number => envX(xAt(uu)) * closeEnv(uu * DURATION);
    shellSpecs.push({ xAt, envAt, r, lane });
    fx.mesh({
      name: 'shells', geometry: 'dome', dur: CLOSE,
      size: (uu) => r * envAt(uu),
      pos: [0, lane, 0],
      count: 1, variation: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
      rot: (uu) => weave * Math.sin(phase + TAU * 1.4 * uu + j),
      radius: (uu) => xAt(uu),
      tilt: (uu) => lean + (calm ? 0.03 : 0.13) * Math.sin(phase * 1.7 + TAU * 2.1 * uu + j * 2.1),
      color: 'core', color2: 'primary', color3: 'accent', rim: 0.88, emissive: 0.32,
      fallback: {
        shape: shellDome,
        spec: {
          dur: CLOSE, color: 'core', color2: 'primary', color3: 'accent', glow: 0.16, alpha: 1,
          size: [(uu: number): number => 1.11 * r * envAt(uu), (uu: number): number => 0.96 * r * envAt(uu)],
          pos: (uu) => [xAt(uu), 0.5 * lane + 0.183 * r * envAt(uu)],
          p: { ribs: 9, shine: 0.6 },
        },
      },
    });
  }

  // ---- Grass: upright blades rooted on the ground line, in a rear rank and a shorter rank in front of the
  // shells. Each blade folds forward as a shell pushes near its root, then swings back upright with a damped
  // wobble; a burst of chips and dew flies up where a shell plows through.
  const nTotal = Math.max(4, Math.round(count * fx.intensity));
  const nFront = Math.max(1, Math.round(nTotal * 0.32));
  const nBack = Math.max(2, nTotal - nFront);
  const passOf = (rx: number): number => T0 + pushDur * invSmooth((rx - xStart) / width);
  const rise = calm ? 0.58 : 0.46;
  const decay = calm ? 4.4 : 3.2;
  const drag = calm ? 3.2 : 1.5;
  const freq = spring * (calm ? 0.38 : 1);
  const bendScale = amplitude * (calm ? 0.5 : 1);

  const back: Blade[] = [];
  const front: Blade[] = [];
  for (let i = 0; i < nTotal; i++) {
    const isFront = i >= nBack;
    const idx = isFront ? i - nBack : i;
    const n = isFront ? nFront : nBack;
    const f = ((idx + 0.15 + 0.7 * fx.rand.next()) / n) * 2 - 1;
    const rx = clamp01(f * 0.5 + 0.5) * 2 * field - field;
    const blade: Blade = {
      rx,
      ry: isFront ? fx.rand.range(-0.13, -0.02) : fx.rand.range(0.02, 0.16),
      len: length * k * (isFront ? fx.rand.range(0.42, 0.74) : fx.rand.range(0.72, 1.28)),
      width: fx.rand.range(0.18, 0.28) * k * (isFront ? 0.85 : 1),
      lean: fx.rand.range(-0.36, 0.36) + f * 0.12,
      curve: fx.rand.range(-0.42, 0.42),
      sus: isFront ? fx.rand.range(0.88, 1.2) : fx.rand.range(0.6, 1.0),
      phase: fx.rand.angle(),
      swayAmp: fx.rand.range(0.03, 0.075),
      pass: passOf(rx),
      palette: isFront
        ? (i % 3 === 0 ? ['primary', 'accent', 'primary'] : ['primary', 'primary', 'secondary'])
        : (i % 4 === 0 ? ['secondary', 'primary', 'accent'] : i % 4 === 2 ? ['secondary', 'accent', 'primary'] : ['secondary', 'primary', 'primary']),
    };
    (isFront ? front : back).push(blade);
  }

  const bladeBend = (b: Blade, t: number): number => {
    let sum = 0;
    for (let j = 0; j < nShells; j++) {
      const dt = t - (b.pass + j * delay);
      if (dt >= -rise) {
        if (dt < 0) sum += smooth(1 + dt / rise);
        else sum += 0.5 * Math.exp(-dt * drag) + 0.5 * Math.exp(-dt * decay) * Math.cos(freq * dt);
      }
    }
    return Math.max(-0.6, Math.min(1.4, sum));
  };

  const addBlade = (b: Blade): void => {
    fx.ribbon({
      name: 'grass', dur: CLOSE, segments: 7, glow: 0.06,
      color: b.palette,
      width: (uu) => b.width * closeEnv(uu * DURATION),
      taper: (s) => Math.pow(1 - s, 0.5) * (0.8 + 1.1 * s),
      path: (s, uu) => {
        const t = uu * DURATION;
        const e = closeEnv(t);
        const len = b.len * e;
        const sway = (calm ? 0.4 : 1) * b.swayAmp * Math.sin(TAU * (calm ? 0.35 : 0.75) * t + b.phase + b.rx * 1.1);
        const a0 = Math.PI * 0.5 - b.lean - sway;
        const turn = Math.max(-0.6, Math.min(1.75, b.curve + bendScale * b.sus * bladeBend(b, t)));
        return arcPoint(b.rx, b.ry, a0, turn, len, s);
      },
    });
  };
  for (const b of back) addBlade(b);

  // ---- Contact shadows under the shells, lying on the ground.
  for (const sh of shellSpecs) {
    fx.shape(disc, {
      name: 'shells', space: 'ground', dur: CLOSE,
      pos: (uu) => [sh.xAt(uu), sh.lane * 0.5],
      size: [(uu) => sh.r * 1.04 * sh.envAt(uu), (uu) => sh.r * 0.54 * sh.envAt(uu)],
      color: 'dark', color2: 'dark', alpha: (uu) => 0.62 * sh.envAt(uu), glow: 0,
      p: { radius: 0.92, hole: -0.1, bloom: 0 },
    });
  }

  for (const b of front) addBlade(b);

  // ---- Loose grass chips, dew drops and floating motes flung up behind each shell.
  const nBurst = Math.max(3, Math.round(5 * Math.min(1.4, k)));
  for (let j = 0; j < nShells; j++) {
    for (let i = 0; i < nBurst; i++) {
      const bx = (-1 + (2 * (i + 0.5)) / nBurst) * field * 0.58;
      const tb = T0 + j * delay + pushDur * invSmooth((bx - xStart) / width);
      fx.sprites({
        name: 'clippings', sprite: 'shard', at: tb, dur: CLOSE, count: Math.max(1, Math.round((chaff * fx.intensity) / 2)),
        from: { shape: 'point', at: [bx, 0.14 * k] },
        flight: { from3d: { shape: 'sphere', at: [bx, 0.14 * k, 0.05], r: 0.26 * k }, tilt: 0.38, dragZ: 1.1, flowZ: 0.12 },
        life: [0.3, 0.52], dir: Math.PI / 2 + fx.rand.range(-0.55, 0.55), spread: 1.05,
        speed: [1.3 * k, 3.3 * k], drag: 1.5, gravity: 5.6,
        size: [0.075 * k, 0.13 * k], aspect: [1.4, 2.8], rot: 'velocity', spin: [-7, 7],
        sizeOver: keys([0, 0.55], [0.13, 1], [0.68, 0.78], [1, 0]),
        color: ['accent', 'primary', 'secondary'], glow: 0.24,
      });
      fx.sprites({
        name: 'dew', sprite: 'mote', at: tb + 0.02, dur: CLOSE, count: Math.max(1, Math.round((chaff * fx.intensity) / 2.5)),
        from: { shape: 'point', at: [bx, 0.18 * k] },
        flight: { from3d: { shape: 'sphere', at: [bx, 0.18 * k, 0.06], r: 0.22 * k }, tilt: 0.5, dragZ: 1.4, flowZ: 0.1 },
        life: [0.26, 0.44], dir: Math.PI / 2 + fx.rand.range(-0.7, 0.7), spread: 1.35,
        speed: [1.8 * k, 3.8 * k], drag: 1.2, gravity: 8.2,
        size: [0.06 * k, 0.1 * k], sizeOver: keys([0, 0.7], [0.15, 1], [0.65, 0.9], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.6,
      });
      fx.sprites({
        name: 'motes', sprite: 'mote', at: tb + 0.06, dur: CLOSE, count: Math.max(1, Math.round((chaff * fx.intensity) / 3.5)),
        from: { shape: 'point', at: [bx, 0.22 * k] },
        flight: { from3d: { shape: 'sphere', at: [bx, 0.22 * k, 0.05], r: 0.24 * k }, tilt: 0.42, dragZ: 0.8, flowZ: 0.14 },
        life: [0.4, 0.62], dir: Math.PI / 2 + fx.rand.range(-0.4, 0.4), spread: 0.9,
        speed: [0.4 * k, 1.05 * k], drag: 0.9, gravity: -0.75,
        size: [0.055 * k, 0.095 * k], sizeOver: keys([0, 0.3], [0.25, 1], [0.75, 0.85], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.75, wobble: { amp: 0.05, freq: 3 },
      });
    }
  }
  fx.sound('whoosh', { at: 0.05, volume: 0.28, pitch: 1.25 });
  fx.sound('wind', { at: 0.2, volume: 0.2, pitch: 1.45 });
}

export default defineEffect({
  id: 'nature.shells-pushing-through-grass',
  title: 'White shells pushing through grass',
  category: 'nature',
  use: 'Place across a stand of tall grass when a small procession of pale domed shells should push through and part the blades.',
  find: {
    en: ['white shells pushing through grass', 'pale shells plowing through tall grass', 'shells parting a meadow', 'domed shells moving through turf', 'shell procession through reeds'],
    zh: ['白色贝壳穿过草丛', '贝壳推开草丛', '白贝犁过草地', '贝壳在草中前行', '草叶被贝壳拨开'],
  },
  events: ['spawn'],
  timing: 'once', duration: DURATION,
  extent: 2.3, extentMax: 2.55, center: [0, 0.55],
  kind: 'wave', objects: ['shells'],
  params: {
    shells: { default: 3, min: 1, max: 3, about: 'Number of white shells pushing through the grass.' },
    shellSize: { default: 0.44, min: 0.3, max: 0.56, about: 'Radius of each shell in units.' },
    count: { default: 22, min: 12, max: 28, about: 'Number of grass blades across the patch; rounded to a whole number.' },
    length: { default: 1, min: 0.72, max: 1.35, about: 'Length of the tallest grass blades in units.' },
    amplitude: { default: 1.12, min: 0.45, max: 1.5, about: 'How far the blades fold over as a shell pushes through.' },
    waveSpeed: { default: 1, min: 0.8, max: 1.6, about: 'How quickly the shell front sweeps across the patch.' },
    spring: { default: 13, min: 8, max: 20, about: 'How fast a pushed blade whips back upright.' },
    chaff: { default: 10, min: 4, max: 18, about: 'Grass chips and dew drops thrown up at each burst; fewer at low values.' },
  },
  variants: {
    meadow: {
      about: 'A lush green meadow with dense tall blades and ivory shells.',
      colors: ['#63c343', '#196a4c', '#d6f27a', '#fff8e8'],
      params: { length: 1.18, count: 26, amplitude: 1.2 },
    },
    dryDune: {
      about: 'Short golden dune grass with small pale shells pushing quickly through.',
      colors: ['#e2b64f', '#8a5a2b', '#fff1a8', '#ffe9d6'],
      params: { length: 0.8, shellSize: 0.34, waveSpeed: 1.45, chaff: 15 },
    },
    slowPlow: {
      about: 'Heavy slow shells bow the grass far over with a long springy wobble.',
      colors: ['#4aa8d8', '#1d4f86', '#a8e8ff', '#f4fbff'],
      params: { shellSize: 0.55, amplitude: 1.42, spring: 12, waveSpeed: 0.82, count: 20 },
      speed: 0.9,
    },
    predatorPounce: {
      about: 'One large dark tawny shape pounces fast through tall dense grass, bowing the blades hard and scattering debris.',
      colors: ['#6f8f3a', '#2c4a1d', '#e2cf78', '#52301a'],
      params: { shells: 1, shellSize: 0.56, count: 28, length: 1.35, amplitude: 1.5, waveSpeed: 1.6, spring: 16, chaff: 18 },
      speed: 1.1,
      scale: 1.15,
      particleSize: 1.2,
    },
  },
  build(fx) {
    scene(fx, false);
  },
  reduced(fx) {
    scene(fx, true);
  },
});
