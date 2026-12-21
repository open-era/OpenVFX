import { defineEffect, ease, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { beatNote, beatPulse, compassDial, hilltop, vaneArrow, vaneMast } from '../../shapes/music-vane-spin.ts';

type Controls = 'span' | 'fin' | 'dial' | 'spin' | 'pulse' | 'notes' | 'drift' | 'smear';

// A two-second bar of three beats (2/3 s each): a whole number of drawings at 15 and 12 fps, so the loop never stutters.
const DURATION = 2;
const BEATS = 3;
const BEAT = DURATION / BEATS;
const RELEASE = 0.75;
const HUB_Y = 0.72;
const MAST_Y = 0.4;
const MAST_H = 0.72;
const HILL_Y = -0.46;
const HILL_W = 1.82;
const HILL_H = 0.68;
const HILL_INNER = 0.86;
const CREST = 0.77;
const CREST_DROP = 0.05;
const RING_FRAC = 0.86;
const HILL_POW = 0.64;
const NOTE_SIZE = 0.46;

/** Progress through the current beat, 0..1, repeating three times per bar. */
const beatAt = (u: number): number => {
  const x = u * BEATS;
  return x - Math.floor(x);
};

/** A smooth 0..1..0 bump on every beat; periodic across the bar, so the spin loop has no seam. */
const pulseAt = (u: number): number => Math.sin(Math.PI * beatAt(u));

/** Height of the hill crest at x, matching the hilltop shader. */
const crestY = (x: number): number => {
  const q = Math.max(0, 1 - (x / HILL_W) ** 2);
  return HILL_Y + HILL_H * HILL_INNER * (CREST * q ** HILL_POW - CREST_DROP);
};

/** Sustained spin: whole turns per bar keep the arrow seamless, and a beat surge kicks it forward on each pulse. */
const spinAngle = (turns: number, start: number, surge: number) => (u: number): number =>
  start + TAU * turns * u + surge * Math.sin(Math.PI * beatAt(u));

/** Reduced motion: the arrow rocks gently about one bearing instead of spinning round. */
const calmAngle = (start: number) => (u: number): number => start + 0.52 * Math.sin(TAU * u);

function musicVane(fx: Fx<Controls>, calm: boolean): void {
  const { span, fin, dial, spin, pulse, notes, drift, smear } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const turns = Math.max(1, Math.round(spin));
  const start = fx.rand.angle();
  const angle = calm ? calmAngle(start) : spinAngle(turns, start, 0.34);
  const spanW = span * k;
  const finW = fin * k;
  const dialR = dial * k;
  const pulseR = pulse * k;
  const driftW = drift * k;
  const noteSize = NOTE_SIZE * k;
  const bladePhase = fx.rand.angle();

  // Closing curves: every standing part retires well before the release ends, in soft and flat themes alike.
  const shut = (e: number): number => Math.max(0, 1 - e / 0.6);
  const closeBoth = { size: (e: number): number => shut(e) ** 1.2, alpha: (e: number): number => Math.max(0, 1 - e / 0.56) };
  const closeShrink = { size: (e: number): number => shut(e) ** 1.2, alpha: (e: number): number => Math.max(0, 1 - e / 0.62) };

  // Fixed compass dial behind the turning vane.
  fx.shape(compassDial, {
    name: 'compass', pos: [0, HUB_Y], size: dialR / RING_FRAC,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.26, close: closeBoth,
    p: { radius: RING_FRAC, thick: 0.056, notch: 0.026, stud: 0.09 },
  });

  // Trailing smear arcs swept behind the spinning arrow's tip and both tail-fin corners.
  const trailWidth = 0.135 * k;
  const finSlant = finW * 0.86;
  const finR = Math.hypot(0.88 * spanW, finSlant);
  const finPhi = Math.atan2(finSlant, -0.88 * spanW);
  const calmScale = calm ? 0.55 : 1;
  const trails: readonly { r: number; phi: number; len: number; width: number; color: readonly Role[] }[] = [
    { r: 0.95 * spanW, phi: 0, len: smear * calmScale, width: 1, color: ['secondary', 'accent', 'core'] },
    { r: finR, phi: finPhi, len: smear * 0.82 * calmScale, width: 0.72, color: ['secondary', 'accent', 'core'] },
    { r: finR, phi: -finPhi, len: smear * 0.82 * calmScale, width: 0.72, color: ['secondary', 'accent', 'core'] },
  ];
  for (const tr of trails) {
    fx.ribbon({
      name: 'swirl', segments: 20, close: closeBoth, color: tr.color, glow: 0.45,
      path: (s, u): Vec2 => {
        const a = angle(u) + tr.phi - (1 - s) * tr.len;
        const r = tr.r * (0.92 + 0.08 * s);
        return [Math.cos(a) * r, HUB_Y + Math.sin(a) * r];
      },
      width: (u): number => trailWidth * tr.width * (calm ? 0.85 : 0.7 + 0.4 * pulseAt(u)),
      taper: (s): number => s ** 0.5,
    });
  }

  // Hilltop mound, with two blades of grass swaying in time with the beat.
  fx.shape(hilltop, {
    name: 'hill', pos: [0, HILL_Y], size: [HILL_W, HILL_H],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06, close: closeShrink,
    p: { crest: CREST, base: 0.86 },
  });
  const blades: readonly [number, number, number][] = [[-1.14, 0.13, 0.38], [1.04, -0.11, 0.34]];
  for (const [i, [bx, lean, h]] of blades.entries()) {
    const by = crestY(bx) - 0.02;
    const ph = bladePhase + i * 2.1;
    fx.ribbon({
      name: 'hill', segments: 8, close: closeBoth, glow: 0.1, color: ['secondary', 'primary', 'accent'],
      path: (s, u): Vec2 => {
        const sway = (calm ? 0.022 : 0.09) * Math.sin(ph + TAU * u * 2 + s * 1.4);
        return [bx + (lean + sway) * s * s, by + h * s - 0.045 * s * s];
      },
      width: 0.16,
      taper: (s): number => (1 - s) ** 0.45,
    });
  }

  // Mast with its foot plate, bearing collar and finial.
  fx.shape(vaneMast, {
    name: 'mast', pos: [0, MAST_Y], size: [0.45, MAST_H],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.16, close: closeBoth,
    p: { collar: (HUB_Y - MAST_Y) / MAST_H, drop: 0.58 },
  });

  // Beat pulses: one pair of expanding rings from the hub on every beat.
  const pulseAlpha = (u: number): number => Math.min(1, u / 0.12) * Math.max(0, 1 - u) ** 1.35;
  fx.shape(beatPulse, {
    name: 'pulses', loop: true, dur: BEAT, pos: [0, HUB_Y], size: pulseR,
    color: 'accent', color2: 'core', color3: 'primary', alpha: pulseAlpha, glow: 0.62, close: closeShrink,
    p: { radius: ramp(0.12, 0.98, calm ? ease.out : ease.outCubic), width: ramp(0.13, 0.02, ease.out), echo: 0.66 },
  });

  // The turning arrow itself.
  fx.shape(vaneArrow, {
    name: 'vane', pos: [0, HUB_Y], size: spanW, rot: angle,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3, close: closeBoth,
    p: { fin: finW / spanW, blade: (0.062 * k) / spanW },
  });

  // Musical notes flung out on every beat, spiralling with the spin.
  const n = Math.max(2, Math.round(notes));
  const noteClose = { size: (e: number): number => shut(e) ** 1.2, alpha: (e: number): number => Math.max(0, 1 - e / 0.58) };
  const spinDir = calm ? 0.3 : 1;
  for (let i = 0; i < n; i++) {
    const pair = i === n - 1 && n > 2 ? 1 : 0;
    const a0 = fx.rand.angle() + (i / n) * TAU;
    const reach = driftW * fx.rand.range(0.84, 1.0);
    const sizeScale = fx.rand.range(0.86, 1.08) * (pair ? 1.08 : 1) * (calm ? 0.9 : 1);
    const tilt = fx.rand.range(-0.3, 0.3);
    const swirl = (0.95 + 0.25 * (i % 2)) * spinDir;
    const lift = calm ? 0.04 : 0.14;
    const stagger = fx.rand.range(0, 0.16);
    const at = BEAT * ((i / n) * 0.92 + stagger);
    fx.shape(beatNote, {
      name: 'notes', at, loop: true, dur: BEAT, close: noteClose,
      pos: (u): Vec2 => {
        const out = ease.outCubic(u);
        const r = 0.34 + (reach - 0.34) * out;
        const a = a0 + swirl * out;
        return [Math.cos(a) * r, HUB_Y + Math.sin(a) * r * 0.94 + lift * u];
      },
      size: (u): number => noteSize * sizeScale * Math.min(1, u / 0.14)
        * Math.max(0, 1 - Math.max(0, (u - 0.58) / 0.42)) ** 0.65,
      rot: (u): number => tilt + (calm ? 0.08 : 0.42) * Math.sin(a0 + u * 3.2) * u,
      color: pair ? 'primary' : i % 2 === 0 ? 'primary' : 'accent',
      color2: pair ? 'secondary' : i % 2 === 0 ? 'accent' : 'primary',
      color3: 'core',
      alpha: (u): number => Math.min(1, u / 0.1) * Math.max(0, 1 - Math.max(0, (u - 0.62) / 0.38)) ** 0.85,
      glow: 0.4,
      p: { pair, weight: 1.15 },
    });
  }

  // Bright glints popping off the hub on the beat, drifting up a little in the game's forces.
  const glintCount = Math.max(3, Math.round(8 * fx.intensity * (calm ? 0.5 : 1)));
  fx.sprites({
    name: 'glints', sprite: 'flare', count: glintCount, emit: BEAT * 0.45, loop: true, dur: BEAT,
    from: { shape: 'disc', r: 0.2 * k, at: [0, HUB_Y] },
    life: calm ? [0.34, 0.56] : [0.28, 0.52],
    speed: calm ? [0.25, 0.7] : [0.55, 1.45], drag: 1.7,
    gravity: calm ? -0.9 : -2.2,
    size: [0.055 * k, 0.115 * k], sizeOver: (u): number => 1 - u * u,
    alphaOver: (u): number => Math.sin(Math.PI * u) ** 0.75,
    color: ['core', 'primary', 'accent'], glow: 0.85,
    close: { size: (e: number): number => Math.max(0, 1 - e / 0.52) ** 0.8, alpha: (e: number): number => Math.max(0, 1 - e / 0.58) },
  });

  fx.sound('hum', { loop: true, volume: 0.18, pitch: 0.82 + 0.05 * turns });
  fx.sound('chime', { volume: 0.14, pitch: 1.18 });
  fx.sound('chime', { when: 'stop', volume: 0.2, pitch: 0.72 });
}

export default defineEffect({
  id: 'wind.music-vane-spin',
  title: 'Music-spun hilltop wind vane',
  category: 'wind',
  use: 'Place on a hilltop when a tune or beat should keep the weathervane spinning while the music plays; stop when it ends.',
  find: {
    en: ['music spins hilltop wind vane', 'musical notes turn a weathervane', 'song-driven wind vane spin',
      'melody spins the hilltop arrow', 'beat pulses drive the rooftop vane'],
    zh: ['音乐转动山顶风向标', '音符驱动风向标旋转', '山顶风向标随音乐旋转', '节拍推动风向标持续旋转'],
  },
  events: ['buff.speed', 'buff.luck'],
  timing: 'sustained', duration: DURATION, release: RELEASE,
  center: [0, 0.45], extent: 2, extentMax: 2.85,
  kind: 'orbit', objects: ['hill', 'mast', 'compass', 'vane'],
  params: {
    span: { default: 0.92, min: 0.68, max: 1.12, about: 'Reach of the spinning arrow from the bearing to its tip, in units.' },
    fin: { default: 0.46, min: 0.28, max: 0.62, about: 'Height of the tail fin on the arrow, in units.' },
    dial: { default: 1, min: 0.8, max: 1.25, about: 'Radius of the fixed compass ring around the arrow, in units.' },
    spin: { default: 3, min: 1, max: 6, about: 'Whole turns the arrow makes during each two-second bar of the tune.' },
    pulse: { default: 1.42, min: 1, max: 1.75, about: 'Reach of the expanding beat rings from the hub, in units.' },
    notes: { default: 3, min: 2, max: 4, about: 'Musical notes carried out around the vane on each beat.' },
    drift: { default: 1.22, min: 0.95, max: 1.5, about: 'Distance from the hub that the orbiting notes drift out to, in units.' },
    smear: { default: 0.9, min: 0.4, max: 1.3, about: 'Length of the trailing smear arcs behind the arrow, in radians.' },
  },
  variants: {
    waltz: {
      about: 'A slow violet vane turns two gentle rounds while four broad notes waltz around it.',
      colors: ['#b28cff', '#4a3a8c', '#ffd07a', '#fff0cf'],
      params: { spin: 2, notes: 4, drift: 1.06, pulse: 1.18, smear: 1.12, fin: 0.54 },
    },
    polka: {
      about: 'A fast scarlet and gold vane whips six turns with big tight pulses and long bright smears.',
      colors: ['#ff5a36', '#7a1230', '#ffd23f', '#fff4c0'],
      params: { spin: 6, span: 0.84, fin: 0.36, dial: 0.9, pulse: 1.7, notes: 4, drift: 1.32, smear: 1.24 },
    },
    lullaby: {
      about: 'A quiet teal vane turns once with two small notes and a soft short pulse for a lullaby.',
      colors: ['#63d8c8', '#1d4d6b', '#b6f2df', '#f4fffb'],
      params: { spin: 1, notes: 2, pulse: 1.03, drift: 0.98, smear: 0.45, span: 0.8, dial: 0.88, fin: 0.34 },
    },
  },
  build(fx) { musicVane(fx, false); },
  reduced(fx) { musicVane(fx, true); },
});
