import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { litEyes } from '../../shapes/lit-eyes.ts';

type Params = 'reach' | 'trail' | 'width' | 'pulses' | 'beat' | 'eyeSize' | 'sway' | 'embers' | 'slant';

// Share of the duration the eyes spend travelling; the rest is the arrival, blink and drain of the trail.
const RUN = 0.8;

/** One builder for the normal and the calm reduced-motion version so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, trail, width, pulses, beat, eyeSize, sway, embers, slant } = fx.p as Record<Params, number>;
  const dur = fx.duration;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(pulses));
  const b = calm ? beat * 0.55 : beat;
  const trailLen = trail * (calm ? 1.7 : 1);
  const pulsePhase = fx.rand.next();
  const weaveDir = fx.rand.sign();
  const travel = RUN * dur;

  // The dash snakes through space: a sideways weave in y and a phase-shifted depth weave in z.
  // Flat hosts project z away, so the 2D picture is the same weave it always was.
  const pathAt = (age: number): [number, number, number] => {
    const t = Math.max(0, Math.min(age, travel));
    const s = t / travel;
    if (calm) return [reach * 0.8 * ease.inOut(s), 0, 0];
    const e = 1 - (1 - s) ** 2.4;
    const wave = Math.sin(Math.PI * s);
    return [reach * e, sway * weaveDir * wave * Math.sin(TAU * s), sway * 3.2 * weaveDir * wave * Math.cos(TAU * s)];
  };
  // The player moves the effect along this path at its true age (even in stepped themes), so remember that age:
  // the ribbons sample the same path over the last `length` seconds, exactly as the old trail did.
  let dashAge = 0;
  const motionAt = (age: number): Vec2 => {
    dashAge = age;
    const p = pathAt(age);
    return [p[0], p[1]];
  };

  // Built-in dash: the game plays it at the start point; the trail follows wherever the game moves it.
  fx.motion(motionAt);

  const drain = keys([0, 1], [RUN, 1], [0.86, 0.5], [0.92, 0]);
  const fadeAlpha = keys([0, 1], [0.85, 1], [0.92, 0]);
  const softAura = keys([0, 0.5], [0.85, 0.5], [0.92, 0]);
  const throb = (u: number): number => 0.88 + 0.12 * Math.sin(u * dur * b * TAU);
  const env = (u: number): number => drain(u) * throb(u);
  const S = eyeSize * k;
  const flatBoost = soft ? 1 : 1 + 0.25 * (fx.look.chunk - 1);

  // The trail: a wide outer band and a main band painted secondary to accent, then a hot core, all draining away.
  // Each band is a ribbon through space: its path follows the same dash and its centreline carries the depth weave.
  const ribbonPath = (length: number) => (s: number): [number, number, number] => {
    const past = pathAt(Math.max(0, dashAge - length * (1 - s)));
    const now = pathAt(dashAge);
    return [past[0] - now[0], past[1] - now[1], past[2]];
  };
  fx.ribbon({
    name: 'trail', path: ribbonPath(trailLen * 1.06), taper: (q) => q ** 0.7,
    width: (u) => width * k * (soft ? 1.9 : 1.5) * env(u),
    color: ['secondary', 'secondary', 'primary'], alpha: soft ? softAura : fadeAlpha, glow: soft ? 0.9 : 0.3, segments: 32,
  });
  fx.ribbon({
    name: 'trail', path: ribbonPath(trailLen), taper: (q) => q ** 0.7,
    width: (u) => width * k * flatBoost * env(u),
    color: ['secondary', 'primary', 'accent'], alpha: fadeAlpha, glow: soft ? 0.9 : 0.3, segments: 36,
  });
  fx.ribbon({
    name: 'trail', path: ribbonPath(trailLen * 0.86), taper: (q) => q ** 0.7,
    width: (u) => width * 0.5 * k * env(u),
    color: ['accent', 'core'], alpha: fadeAlpha, glow: soft ? 1 : 0.55, segments: 30,
  });

  // Pulses running down the trail: rings that swell and thin from the head to the tail once per beat cycle.
  for (let i = 0; i < n; i += 1) {
    const phase = pulsePhase + i / n;
    const fOf = (u: number): number => {
      const raw = u * dur * b + phase;
      return raw - Math.floor(raw);
    };
    const alive = (u: number): number => {
      const tt = u * dur;
      return Math.min(1, Math.max(0, (tt - fOf(u) * trailLen) / 0.06));
    };
    fx.shape(ring, {
      name: 'pulses', dur,
      facing: 'upright',
      pos: (u) => {
        const t = u * dur;
        const past = pathAt(t - fOf(u) * trailLen);
        const now = pathAt(t);
        return [past[0] - now[0], past[1] - now[1], past[2]];
      },
      size: (u) => width * k * (0.58 + 0.64 * Math.sin(Math.PI * Math.pow(fOf(u), 0.85))) * drain(u) * alive(u),
      color: 'accent', color2: 'core', alpha: 1, glow: soft ? 0.9 : 0.3,
      p: {
        radius: 0.55,
        width: (u) => (0.18 * (1 - fOf(u)) + 0.03) * drain(u),
        bloom: 1,
      },
    });
  }

  // The glowing pair of eyes leading the trail, breathing with every pulse and squinting shut on arrival.
  const eyeOpen = keys([0, 0.35], [0.055, 1], [RUN + 0.02, 1], [0.88, 0.16], [0.92, 0]);
  const eyeScale = keys([0, 0.8], [0.055, 1], [RUN, 1], [0.88, 0.9], [0.92, 0]);
  const eyeAlpha = keys([0, 0], [0.045, 1], [0.8, 1], [0.86, 0.75], [0.9, 0]);
  const eyePulse = (u: number): number => 0.82 + 0.18 * Math.sin(u * dur * b * TAU);
  const eyeRot = (u: number): number => {
    if (calm) return 0;
    const t = u * dur;
    const a = pathAt(t - 0.03);
    const c = pathAt(t + 0.03);
    return Math.atan2(c[1] - a[1], c[0] - a[0]) * 0.45;
  };
  if (soft) {
    fx.sprites({
      name: 'eyes', sprite: 'glow', count: 1, life: dur, from: { shape: 'point', at: [S * 0.75, 0] },
      depthOffset: (p) => pathAt(p.u * dur)[2],
      size: S * 1.25, sizeOver: eyeScale, color: ['primary', 'accent', 'primary'],
      alpha: 1, alphaOver: keys([0, 0], [0.05, 0.32], [0.8, 0.32], [0.9, 0]), glow: 1,
    });
  }
  fx.shape(litEyes, {
    name: 'eyes', facing: 'upright',
    pos: (u) => [S * 0.98, 0, pathAt(u * dur)[2]],
    size: [u => S * eyeScale(u), u => S * 0.8 * eyeScale(u)],
    rot: eyeRot, color: 'core', color2: 'primary', color3: 'accent', alpha: eyeAlpha, glow: soft ? 0.65 : 0.35,
    p: { open: eyeOpen, slant, slit: 1, pulse: eyePulse, glow: 1 },
  });

  // Embers shed behind the head; real negative gravity lets the game's gravity and wind carry them.
  const emberCount = Math.round(embers * fx.intensity);
  if (emberCount > 0) {
    fx.sprites({
      name: 'embers', sprite: 'spark', count: emberCount, at: 0.02, emit: 0.55 * dur,
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.18 }, dragZ: 1.8, flowZ: 0.12 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.6 * p.u,
      life: [0.2, 0.4], from: { shape: 'disc', r: 0.18 }, dir: Math.PI, spread: 1.1,
      speed: [0.35, 2.1], gravity: -0.55, drag: 1.8, size: [0.05, 0.1], aspect: [1.4, 2.4],
      rot: 'velocity', velocityStretch: 0.35, sizeOver: keys([0, 0.7], [0.15, 1], [1, 0.2]),
      alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'], glow: soft ? 1 : 0.35, world: true,
    });
  }

  fx.light({
    name: 'light', color: 'primary', radius: 2.2 + width * 3,
    intensity: (u) => keys([0, 0], [0.06, 0.9], [0.78, 0.9], [0.9, 0])(u) * k,
  });
  fx.sound('whoosh', { volume: 0.55, pitch: 1.1 });
  fx.sound('shimmer', { at: 0.28, volume: 0.28, pitch: 1.2 });
  if (!calm) fx.feel({ shake: 0.06 });
}

export default defineEffect({
  id: 'trail.lit-eyes-pulse',
  title: 'Lit eyes pulse trail',
  category: 'trail',
  use: 'Place at the start of a darting shadow creature or spirit to send a pair of burning eyes streaking forward with a pulsing light trail.',
  find: {
    en: ['lit eyes pulse trail', 'glowing eyes trail', 'shadow creature dash', 'prowling eyes streak', 'beast eyes in the dark'],
    zh: ['发光眼睛拖尾', '亮眼脉冲轨迹', '暗影生物冲刺', '瞳孔光尾'],
  },
  events: ['dash'],
  timing: 'once',
  duration: 1.25,
  extent: 3.15,
  extentMax: 4.85,
  center: [1.85, 0],
  elemental: true,
  kind: 'trail',
  objects: [],
  params: {
    reach: { default: 3.3, min: 2.2, max: 4.4, about: 'Distance in units the eyes streak forward from the start point.' },
    trail: { default: 0.55, min: 0.28, max: 0.85, about: 'Seconds of travel the light trail keeps behind the eyes.' },
    width: { default: 0.42, min: 0.2, max: 0.66, about: 'Width of the light trail at the eyes, in units.' },
    pulses: { default: 3, min: 1, max: 5, about: 'How many light pulses travel down the trail, evenly spaced.' },
    beat: { default: 2.2, min: 1.2, max: 5, about: 'How fast each pulse runs from the eyes to the tail, in cycles per second.' },
    eyeSize: { default: 0.72, min: 0.5, max: 1, about: 'Half-width of the pair of glowing eyes in units.' },
    sway: { default: 0.26, min: 0, max: 0.5, about: 'Sideways weave of the dash in units; 0 runs straight.' },
    embers: { default: 18, min: 0, max: 36, about: 'Glowing embers shed behind the eyes; 0 for none.' },
    slant: { default: 0.45, min: 0, max: 0.8, about: 'Slant of the eyes in radians; 0 is level and 0.8 is a fierce glare.' },
  },
  variants: {
    stalker: {
      about: 'A patient green prowl: a long straight run, a slim trail and a few drifting embers.',
      colors: ['#7cff6b', '#1b7a4b', '#d8ff8a', '#f6ffe0'],
      params: { sway: 0.04, width: 0.3, trail: 0.74, pulses: 3, beat: 1.6, eyeSize: 0.86, embers: 14 },
    },
    frenzy: {
      about: 'A rapid fiery rush with a short wide trail, five hot pulses and a spray of embers.',
      speed: 1.35,
      colors: ['#ff8a1f', '#c22b1a', '#ffe066', '#fff7d6'],
      params: { reach: 3.0, trail: 0.34, width: 0.5, pulses: 5, beat: 4.8, embers: 34, sway: 0.44, slant: 0.62 },
    },
    wraith: {
      about: 'A slow violet spectre gliding a long way on an oversized pair of eyes and a thick lingering trail.',
      speed: 0.75,
      colors: ['#b06bff', '#5a2ea6', '#e6c7ff', '#fbf4ff'],
      params: { reach: 4.2, trail: 0.82, width: 0.3, pulses: 2, beat: 1.4, eyeSize: 0.76, embers: 12, sway: 0.12 },
    },
    blink: {
      about: 'A small pale blue wisp that flickers by on quick pulses with no light left behind it.',
      scale: 0.72,
      colors: ['#8fe4ff', '#3aa6ff', '#c8f6ff', '#ffffff'],
      params: { reach: 3.8, trail: 0.42, width: 0.56, pulses: 3, beat: 2.4, eyeSize: 0.86, sway: 0.36, embers: 32 },
      parts: { light: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
