import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { cometStarHead, pluckNode } from '../../shapes/cosmic-pitch-bend-comet-trail.ts';

type Param =
  | 'arcHeight'
  | 'glideLength'
  | 'tailCurl'
  | 'tailWidth'
  | 'headSize'
  | 'vibrato'
  | 'sparks'
  | 'glints';

const PIECES = 6;

/**
 * Theorbo neck pitch-bend comet glide. `calm` is the reduced-motion version: the comet still traces the graceful bent
 * musical arc from string pluck to settling note, with calm unhurried motion, softer vibrato and no shake.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const H = fx.p.arcHeight;
  const L = fx.p.glideLength;
  const curl = fx.p.tailCurl;
  const tailW = fx.p.tailWidth;
  const headS = fx.p.headSize;
  const vib = calm ? fx.p.vibrato * 0.25 : fx.p.vibrato;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  // When a game recolours one part on its own, paint its hot highlight with `primary` so a single colour given to
  // that part never washes out to white (or dark ink on a light backdrop).
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const x0 = -0.48 * L;
  const y0 = -0.22;

  // Shared pitch-bend comet path: climbs smoothly off the strings, curls upward at its musical peak, then dips down.
  const arcPos = (s: number, u: number, overtone = 0): [number, number] => {
    const t = clamp01(s);
    const xPull = 0.045 * curl * Math.sin(t * Math.PI * 1.5) * Math.sin(t * Math.PI) * L;
    const x = x0 + L * t - xPull;
    const climb = Math.sin(Math.pow(t, 0.88) * Math.PI);
    const peakLift = 0.28 * curl * Math.pow(Math.sin(t * Math.PI), 1.6);
    const dip = -0.3 * Math.pow(t, 2.2) * (0.55 + 0.45 * curl);
    const ripple = vib * 0.08 * Math.sin(t * 13 - u * 9) * Math.sin(t * Math.PI);
    const y = y0 + H * (climb + peakLift + dip) + ripple + overtone * Math.sin(t * Math.PI);
    return [x, y];
  };

  // Velocity tangent angle along the arc so the aerodynamic comet star head always points cleanly along its flight.
  const arcAngle = (s: number, u: number): number => {
    const a = arcPos(Math.max(0, s - 0.015), u);
    const b = arcPos(Math.min(1, s + 0.015), u);
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };

  const glideDur = calm ? 0.9 : 0.86;
  // Smooth front-weighted musical glide: leaps briskly off the strings, glides majestically over the peak, dips cleanly.
  const headCurve = (u: number): number => {
    const t = clamp01(u);
    const progress = calm ? ease.out(t) : 0.55 * ease.out(t) + 0.45 * ease.inOut(t);
    return 0.03 + 0.97 * progress;
  };
  const tailCurve = keys([0, 0], [0.3, 0], [0.95, 1], [1, 1]);

  // ---- 1. Harmonic string-pluck launch node at the start of the theorbo glide.
  const nodeDur = calm ? 0.4 : 0.34;
  const nodeSize = (0.64 + 0.4 * headS) * k;
  const nodeScale = flat ? keys([0, 0.5], [0.22, 1], [0.7, 0.92], [0.92, 0]) : keys([0, 0.55], [0.22, 1], [1, 1.04]);
  fx.shape(pluckNode, {
    name: 'pluckNode',
    dur: nodeDur,
    pos: [x0, y0],
    size: (u) => nodeSize * nodeScale(u),
    color: own('pluckNode') ? 'primary' : 'secondary',
    color2: own('pluckNode') ? 'secondary' : 'accent',
    color3: hot('pluckNode'),
    alpha: flat ? 1 : keys([0, 0.7], [0.16, 1], [0.64, 0.72], [0.9, 0], [1, 0]),
    glow: soft ? 0.85 : 0,
    p: {
      radius: ramp(0.24, 0.72, ease.outCubic),
      width: flat ? keys([0, 0.17], [0.35, 0.14], [0.85, 0.08]) : keys([0, 0.15], [0.25, 0.12], [0.86, 0.02]),
      vib: calm ? 0.03 : keys([0, 0.14], [0.5, 0.06], [1, 0]),
      bloom: soft ? 0.78 : 0,
    },
  });

  // ---- 2. Shed comet sparks & musical stardust motes peeling off behind the arc under real gravity (drawn behind tail).
  const share = (total: number, i: number): number =>
    Math.round((total * (i + 1)) / PIECES) - Math.round((total * i) / PIECES);
  const totalSparks = Math.max(8, Math.round(fx.p.sparks * fx.intensity));
  const sparkSpeed = calm ? 1.05 : 2.25;
  // Approximate time when headCurve passes arc parameter s so each piece emits cleanly behind the comet head.
  const reached = (s: number): number => glideDur * Math.pow(clamp01(s), calm ? 0.72 : 0.78);

  for (let i = 0; i < PIECES; i += 1) {
    const n = share(totalSparks, i);
    if (n > 0) {
      const s0 = i / PIECES;
      const s1 = (i + 1) / PIECES;
      const p0 = arcPos(s0, s0);
      const p1 = arcPos(s1, s1);
      const at = Math.min(0.64, reached(s0));
      const emit = Math.max(0.03, Math.min(0.14, reached(s1) - at));
      const maxLife = Math.max(0.2, Math.min(0.36, 0.96 - at - emit));
      const minLife = maxLife * 0.52;
      const useSpark = i % 2 === 0;

      fx.sprites({
        name: 'noteSparks',
        sprite: useSpark ? 'spark' : 'mote',
        at,
        count: n,
        emit,
        life: [minLife, maxLife],
        from: { shape: 'line', from: p0, to: p1 },
        dir: arcAngle((s0 + s1) * 0.5, s0) + Math.PI,
        spread: 2.0,
        speed: [sparkSpeed * 0.42, sparkSpeed],
        gravity: calm ? 2.4 : 5.4,
        drag: 1.9,
        rot: useSpark ? 'velocity' : [0, 6.28],
        size: useSpark
          ? flat
            ? [0.038, 0.064]
            : [0.056, 0.09]
          : flat
            ? [0.03, 0.052]
            : [0.052, 0.088],
        aspect: useSpark ? (pix ? [1.2, 1.7] : [2.2, 3.8]) : 1,
        sizeOver: keys([0, 0.5], [0.18, 1], [0.74, 0.76], [1, 0]),
        alphaOver: flat ? undefined : fade(0.08, 0.34),
        color: own('noteSparks')
          ? ['primary', 'secondary']
          : useSpark
            ? ['core', 'accent', 'primary']
            : ['primary', 'secondary'],
        glow: soft ? 0.92 : 0.2,
      });
    }
  }

  // ---- 3. Main luminous pitch-bend comet tail + curling harmonic overtone ribbon.
  const mainWidth = keys([0, tailW * 0.35], [0.16, tailW], [0.68, tailW * 0.84], [0.94, 0]);
  const overWidth = keys([0, tailW * 0.22], [0.18, tailW * 0.58], [0.66, tailW * 0.46], [0.92, 0]);
  const cometTaper = (s: number): number => Math.sin(s * Math.PI * 0.94) * (0.36 + 0.64 * s);

  fx.ribbon({
    name: 'cometTail',
    dur: glideDur,
    path: (s, u) => arcPos(s, u, 0),
    head: headCurve,
    tail: tailCurve,
    width: mainWidth,
    taper: cometTaper,
    color: own('cometTail') ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', hot('cometTail')],
    alpha: flat ? 1 : fall(0.76),
    glow: soft ? 0.88 : 0,
    segments: 38,
  });

  // Curling accent overtone stream weaving smoothly from the launch point around the pitch-bend crest and back into the head.
  fx.ribbon({
    name: 'cometTail',
    at: 0.02,
    dur: glideDur * 0.94,
    path: (s, u) => arcPos(s, u, (0.11 + 0.17 * tailW) * Math.sin(s * Math.PI * 1.5)),
    head: headCurve,
    tail: keys([0, 0], [0.34, 0], [0.94, 1], [1, 1]),
    width: overWidth,
    taper: cometTaper,
    color: own('cometTail') ? ['primary', 'secondary'] : ['accent', 'accent', hot('cometTail')],
    alpha: flat ? 1 : fall(0.72),
    glow: soft ? 0.92 : 0,
    segments: 34,
  });

  // ---- 4. Celestial star-comet head riding locked to the exact leading edge of the pitch-bend arc.
  const headScale = keys([0, 0.4], [0.12, 1], [0.78, 0.96], [0.93, 0.28], [1, 0]);
  const headQuad = headS * 1.2 * k;
  fx.shape(cometStarHead, {
    name: 'cometHead',
    dur: glideDur * 0.95,
    pos: (u) => arcPos(headCurve(u), u, 0),
    size: (u) => headQuad * headScale(u),
    rot: (u) => arcAngle(headCurve(u), u),
    color: 'primary',
    color2: own('cometHead') ? 'secondary' : 'accent',
    color3: hot('cometHead'),
    alpha: flat ? 1 : keys([0, 0.7], [0.1, 1], [0.85, 0.96], [1, 0]),
    glow: soft ? 0.95 : 0,
    p: {
      radius: 0.68,
      sweep: calm ? 0.48 : 0.82,
      bloom: soft ? 0.88 : 0,
    },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'cometHead',
      dur: glideDur * 0.92,
      pos: (u) => arcPos(headCurve(u), u, 0),
      size: headQuad * 1.3,
      color: 'accent',
      color2: hot('cometHead'),
      alpha: keys([0, 0], [0.14, 0.6], [0.82, 0.48], [1, 0]),
      glow: 1,
      p: { power: 1.8 },
    });
  }

  // ---- 5. Twinkling harmonic star glints lingering briefly along the bent arc peak (0 for none).
  if (fx.p.glints >= 1) {
    const glintCount = Math.max(1, Math.round(fx.p.glints * fx.intensity));
    const pPeakL = arcPos(0.22, 0.3);
    const pPeakR = arcPos(0.82, 0.65);
    fx.sprites({
      name: 'starGlints',
      sprite: 'flare',
      at: 0.14,
      count: glintCount,
      emit: 0.34,
      life: [0.28, 0.48],
      from: { shape: 'line', from: pPeakL, to: pPeakR },
      dir: Math.PI / 2,
      spread: 2.4,
      speed: calm ? [0.22, 0.66] : [0.42, 1.2],
      gravity: calm ? 1.0 : 2.3,
      drag: 2.3,
      size: soft ? [0.095, 0.165] : [0.068, 0.11],
      sizeOver: keys([0, 0.22], [0.26, 1], [0.72, 0.78], [1, 0]),
      alphaOver: flat ? undefined : fade(0.12, 0.32),
      color: own('starGlints') ? ['primary', 'secondary'] : ['core', 'accent'],
      glow: soft ? 1 : 0.4,
    });
  }

  // ---- 6. Comet arc light and musical pluck/glide/chime audio.
  const apex = arcPos(0.46, 0.46);
  fx.light({
    name: 'cometLight',
    dur: glideDur + 0.1,
    pos: apex,
    color: 'primary',
    intensity: keys([0, 0], [0.2, 1.0], [0.54, 1.6], [1, 0]),
    radius: (2.4 + L * 1.1) * k,
  });

  fx.feel(calm ? { hitstop: 0 } : { shake: 0.06 });
  fx.sound('sparkle', { volume: 0.65 });
  fx.sound('rise', { at: 0.04, volume: 0.55 });
  fx.sound('whoosh', { at: 0.24, volume: 0.5 });
}

export default defineEffect({
  id: 'cosmic.pitch-bend-comet-trail',
  title: 'Pitch Bend Comet Trail',
  category: 'cosmic',
  kind: 'trail',
  objects: [],
  use: 'A bent musical note launches off long theorbo strings as a glowing celestial comet: its luminous ribbon climbs, curls upward at the pitch-bend peak, sheds sparkling stardust and dips back down as the note fades.',
  find: {
    en: ['pitch bend comet', 'comet trail', 'musical arc', 'theorbo spell', 'sound magic', 'star arc', 'bent note', 'celestial trail'],
    zh: ['音高弯音彗星', '彗星尾迹', '乐音弧光', '星辰轨迹', '声波魔法', '音符彗星'],
  },
  events: ['spell.cast', 'projectile.fire'],
  timing: 'once',
  duration: 1.0,
  extent: 2.05,
  center: [0.02, 0.38],
  extentMax: 3.9,
  elemental: true,
  source: 'pitch-bend-comet-trail/theorbo-neck-glide-arc',
  params: {
    arcHeight: {
      default: 1.45,
      min: 0.65,
      max: 2.3,
      about: 'Peak climb height of the bent comet arc above the string line, in units.',
    },
    glideLength: {
      default: 2.65,
      min: 1.4,
      max: 3.85,
      about: 'Horizontal span of the pitch-bend glide from pluck launch to note landing, in units.',
    },
    tailCurl: {
      default: 0.75,
      min: 0.15,
      max: 1.55,
      about: 'How strongly the pitch-bend peak hooks upward and curls into the falling tail.',
    },
    tailWidth: {
      default: 0.52,
      min: 0.2,
      max: 0.85,
      about: 'Thickness of the main comet ribbon and curling harmonic overtone stream, in units.',
    },
    headSize: {
      default: 0.62,
      min: 0.32,
      max: 0.92,
      about: 'Size of the four-point celestial comet head riding the leading edge of the arc, in units.',
    },
    vibrato: {
      default: 0.55,
      min: 0,
      max: 1.4,
      about: 'Harmonic wave shimmer rippling along the bent comet tail; 0 gives a pure smooth arc.',
    },
    sparks: {
      default: 28,
      min: 8,
      max: 54,
      about: 'Stardust sparks and falling motes shed behind the gliding comet along its arc.',
    },
    glints: {
      default: 12,
      min: 0,
      max: 26,
      about: 'Twinkling harmonic star flares left shimmering along the arc peak; 0 for none.',
    },
  },
  variants: {
    theorboBlue: {
      about: 'A classic celestial sapphire-cyan theorbo glide with a curled peak, lively vibrato and bright silver core.',
      colors: ['#47b8ff', '#1e429e', '#b5f4ff'],
      params: { arcHeight: 1.65, tailCurl: 1.0, vibrato: 0.85 },
    },
    bassAmber: {
      about: 'A deep resonant bass-string amber comet: low slow arc, broad bronze-gold tail and heavy falling embers.',
      colors: ['#ffae38', '#8c3b14', '#ffe999'],
      speed: 0.75,
      params: { arcHeight: 0.85, tailWidth: 0.78, headSize: 0.8, vibrato: 0.22 },
    },
    harmonicPing: {
      about: 'A crisp high-pitched crystalline flick: short steep violet-pink bend, slender streak and rich twinkling glints.',
      colors: ['#d96bff', '#5c24a8', '#fff08a'],
      speed: 1.32,
      params: { glideLength: 1.75, arcHeight: 1.95, tailWidth: 0.28, glints: 24 },
    },
    moonlitSilk: {
      about: 'A quiet dusk moorland note: long sweeping emerald-teal ribbon with zero vibrato and no star glints.',
      colors: ['#4be8b8', '#1c5e5a', '#c9fff0'],
      params: { glideLength: 3.35, vibrato: 0, glints: 0, sparks: 14 },
      parts: { starGlints: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
