import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2 } from '../../core/index.ts';
import { disc, glow, ring, screenTint } from '../../shapes/basic.ts';
import { bolt } from '../../shapes/bolt.ts';
import { cradleBody } from '../../shapes/cradle-jolt.ts';

type Param = 'size' | 'hang' | 'swing' | 'rate' | 'bolt' | 'forks' | 'sparks' | 'glowSize';

/** Whole play in seconds. */
const DURATION = 1.9;
/** Seconds after the start when the lightning flash lands. */
const KICK = 0.1;
/** Height of the ceiling eye the cord loop hangs from, at intensity 1. */
const HP = 2.6;
/** Local height of the top of the bail arch above the cradle centre. */
const ZT = 1.06;
const BOLT_TIME = 0.62;
const s = (sec: number): number => sec / BOLT_TIME;

// The cradle body, shared between the solid and its flat drawn outline: a filled bowl with a rolled rim.
function cradleOutline(): Vec2[] {
  const pts: Vec2[] = [];
  const bot = (x: number): number => -0.44 + 0.7 * (Math.abs(x) / 0.66) ** 2.2;
  const N = 9;
  for (let i = 0; i <= N; i++) {
    const x = -0.66 + (1.32 * i) / N;
    pts.push([x, 0.46]);
  }
  for (let i = N; i >= 0; i--) {
    const x = -0.66 + (1.32 * i) / N;
    pts.push([x, bot(x)]);
  }
  return pts;
}

const CRADLE_SOLID: MeshSpec['geometry'] = { kind: 'extrude', outline: cradleOutline(), depth: 0.88, bevel: 0.045 };

/** Shared builder for the normal and the reduced-motion version, so parts, colours and sounds never drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = p.size * k;
  const hang = p.hang * k;
  const hp = HP + 1.7 * (k - 1);
  const L = hang + S * ZT;
  const amp = p.swing * (calm ? 0.5 : 1);
  const rate = p.rate * (calm ? 0.55 : 1);
  const side = fx.rand.next() < 0.5 ? -1 : 1;
  const leanRand = fx.rand.range(-0.12, 0.12);

  const GROW = keys([0, 0.92], [0.035, 1], [0.86, 1], [0.94, 0.86]);
  const FADE = keys([0, 0], [0.035, 1], [0.82, 1], [0.94, 0]);
  const CLOSE_W = keys([0, 0.6], [0.035, 1], [0.84, 1], [0.94, 0]);

  // The rocking angle: a still hang until the flash lands, then a damped pendulum swing. Reduced motion keeps a
  // slow, gentle rock on the cradle with no lightning at all.
  const env = (u: number): number => {
    if (calm) return keys([0, 0], [0.16, 1], [0.82, 0.85], [1, 0])(u);
    const tau = u * DURATION - KICK;
    if (tau <= 0) return 0;
    return Math.min(1, tau / 0.07) * Math.exp(-0.8 * tau);
  };
  const theta = (u: number): number => {
    if (calm) return side * amp * env(u) * Math.sin(TAU * rate * u * DURATION);
    const tau = u * DURATION - KICK;
    if (tau <= 0) return 0;
    return side * amp * env(u) * Math.sin(TAU * rate * tau);
  };
  // The cradle origin (body centre) rides the pendulum arc down from the ceiling eye; its up axis leans toward
  // the eye, which is the view-space mesh's screen-plane rotation `rot`.
  const origin = (u: number): [number, number, number] => {
    const th = theta(u);
    return [L * Math.sin(th), hp - L * Math.cos(th), 0];
  };
  const bailTop = (u: number): [number, number] => {
    const th = theta(u);
    return [hang * Math.sin(th), hp - hang * Math.cos(th)];
  };

  // ---- 1. The cradle: a solid extruded wicker bowl rocking on its bail. Its flat outline is drawn instead in 2D hosts.
  fx.mesh({
    name: 'cradle', space: 'view', geometry: CRADLE_SOLID, dur: DURATION,
    size: (u) => S * GROW(u), pos: origin, rot: theta, variation: 0, alpha: FADE,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.1,
    fallback: {
      shape: cradleBody,
      spec: {
        dur: DURATION, pos: origin, rot: theta, size: (u) => S * GROW(u), alpha: FADE,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
        p: {
          weave: 0.55,
          glow: calm ? 0 : keys([0, 0], [KICK / DURATION, 0], [(KICK + 0.03) / DURATION, 1],
            [(KICK + 0.28) / DURATION, 0.25], [(KICK + 0.55) / DURATION, 0]),
        },
      },
    },
  });

  // The bail arch: rises from both ends of the rim to the cord eye at the top, turning with the cradle.
  fx.ribbon({
    name: 'cradle', dur: DURATION, segments: 24,
    path: (a, u) => {
      const th = theta(u);
      const ang = Math.PI * a;
      const lx = 0.6 * Math.cos(ang);
      const ly = 0.42 + (ZT - 0.42) * Math.sin(ang);
      const c = Math.cos(th), sn = Math.sin(th);
      const o = origin(u);
      return [o[0] + S * (lx * c - ly * sn), o[1] + S * (lx * sn + ly * c), 0];
    },
    width: (u) => 0.095 * S * CLOSE_W(u),
    alpha: FADE,
    taper: (a) => 0.62 + 0.38 * Math.sin(Math.PI * a),
    color: ['secondary', 'primary', 'secondary', 'primary', 'secondary'],
    glow: 0.22,
  });

  // ---- 2. The suspension cords: one rope loop slung over the ceiling eye, down both sides to the bail top. The two
  // runs hang at different depths so the 3D view shows the loop apart while the 2D view stays one taut cord.
  const cordZ = 0.16 * S;
  fx.ribbon({
    name: 'cords', dur: DURATION, segments: 28,
    path: (a, u) => {
      const bt = bailTop(u);
      if (a <= 0.5) {
        const f = a / 0.5;
        return [bt[0] * f, hp + (bt[1] - hp) * f, cordZ * (1 - f)];
      }
      const f = (a - 0.5) / 0.5;
      return [bt[0] * (1 - f), bt[1] + (hp - bt[1]) * f, -cordZ * f];
    },
    width: (u) => 0.085 * k * CLOSE_W(u),
    alpha: FADE,
    taper: (a) => 0.86 + 0.14 * Math.abs(Math.sin(Math.PI * a)),
    color: ['secondary', 'primary', 'secondary'],
    glow: 0.12,
  });
  fx.shape(ring, {
    name: 'cords', dur: DURATION, pos: [0, hp, 0], size: (u) => 0.18 * k * GROW(u),
    color: 'primary', color2: 'secondary', alpha: FADE, glow: 0.3, p: { radius: 0.5, width: 0.2, bloom: 0.35 },
  });

  const originY0 = hp - L;
  const strikeX = 0.6 * S;
  const strikeY = originY0 + 0.42 * S;

  // ---- 3. The lightning bolt: one jagged forked channel behind the cradle striking its right rim. Reduced motion
  // leaves it out: the cradle rocks without lightning.
  if (!calm) {
    const H = p.bolt * k;
    const jag = 0.085 * H + 0.03 * fx.look.jitter;
    const lean = -0.24 * H + leanRand;
    const mid = H / 2 - 0.35;
    const hh = H / 2 + 0.75;
    const hw = Math.max(0.8, 0.68 * H + 0.55);
    fx.shape(bolt, {
      name: 'bolt', at: KICK, dur: BOLT_TIME, pos: [strikeX, strikeY + mid, -0.55], size: [hw, hh],
      color: 'core', color2: 'primary', color3: 'secondary',
      alpha: keys([0, 0.75], [s(0.055), 0.75], [s(0.065), 1], [s(0.25), 1], [1, 0]),
      glow: 0.85,
      p: {
        hw, hh, mid, len: H, jag, lean,
        width: 0.105 * k,
        crackle: 22, settle: 0.3,
        reach: (u) => Math.min(1, (u / s(0.075)) ** 1.2),
        halo: 0.26 * k,
        glow: keys([0, 0.3], [s(0.055), 0.3], [s(0.065), 0.9], [s(0.14), 0.75], [s(0.2), 0.25], [s(0.24), 0.7], [s(0.36), 0.3], [1, 0]),
        forks: Math.round(p.forks),
        grow: keys([0, 0], [s(0.075), 1]),
        fade: keys([0, 1], [s(0.52), 1], [s(0.78), 0]),
        cool: keys([0, 0], [s(0.45), 0], [s(0.9), 1]),
      },
    });
  }

  // ---- 4. The electric glow: a soft corona at the strike point, a light for lit hosts and one brief whole-screen
  // flash, all the same part. Reduced motion drops the flash and keeps a faint steady afterglow.
  const gx = strikeX - 0.05;
  const gy = strikeY + 0.04;
  fx.shape(glow, {
    name: 'glow', at: calm ? 0.06 : KICK, dur: calm ? DURATION - 0.1 : 0.44,
    pos: [gx, gy, -0.6],
    size: calm
      ? (u) => p.glowSize * k * 0.55 * keys([0, 0.5], [0.2, 1], [0.75, 0.8], [1, 0])(u)
      : (u) => p.glowSize * k * keys([0, 0.55], [0.07, 1], [0.35, 0.85], [1, 0.4])(u),
    color: 'primary', color2: 'core',
    alpha: calm
      ? keys([0, 0], [0.2, 0.24], [0.7, 0.16], [1, 0])
      : keys([0, 0], [0.06, 0.72], [0.2, 0.5], [0.5, 0.18], [1, 0]),
    glow: 0.6, p: { radius: 1, power: 2.4 },
  });
  if (!calm && fx.look.backdrop !== 'light') {
    fx.post(screenTint, { name: 'glow', at: KICK, dur: 0.16, flash: true, color: 'core', alpha: keys([0, 0.24], [0.25, 0.14], [1, 0]) });
  }
  fx.light({
    name: 'glow', at: calm ? 0.06 : KICK, dur: calm ? DURATION - 0.1 : 0.42, color: 'primary', radius: 2.4 * k,
    pos: [gx, gy, 0.1],
    intensity: calm ? keys([0, 0], [0.2, 0.16], [0.8, 0.12], [1, 0]) : keys([0, 0], [0.08, 1], [0.35, 0.45], [1, 0]),
  });

  // ---- 5. Sparks: a burst of charged sparks flung off the rim in a shallow 3D pocket around the cradle.
  if (!calm) {
    const sparks = Math.max(1, Math.round(p.sparks * fx.intensity));
    fx.field({
      name: 'sparks', at: KICK, emit: 0.04, sprite: 'spark', count: sparks, life: [0.34, 0.66],
      from: { shape: 'box', at: [0.1 * S, strikeY], w: 0.9 * S, h: 0.22 * S },
      from3d: { shape: 'box', at: [0.1 * S, strikeY, 0], w: 0.9 * S, h: 0.22 * S, d: 0.72 * S },
      dir: Math.PI / 2, spread: 2.0, tilt: 0.95,
      speed: [1.8 * k, 4.4 * k], gravity: 5.2, gravityZ: -1.5, drag: 1.6, dragZ: 1.2,
      size: [0.034 * k, 0.068 * k], aspect: [1.8, 3.6],
      sizeOver: fall(0.3), alphaOver: keys([0, 1], [0.65, 0.8], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.55,
    });
  }

  // ---- 6. Dust: loose motes shaken off the basket, falling under gravity. In reduced motion they drift off as the
  // cradle rocks alone.
  const dustCount = Math.max(4, Math.round((calm ? p.sparks * 1.1 : p.sparks * 0.75) * fx.intensity));
  fx.field({
    name: 'dust', at: calm ? 0.06 : KICK, emit: calm ? 1.1 : 0.4, sprite: 'mote', count: dustCount, life: [0.45, 0.95],
    from: { shape: 'box', at: [0, originY0], w: 1.0 * S, h: 0.5 * S },
    from3d: { shape: 'box', at: [0, originY0, 0], w: 1.0 * S, h: 0.5 * S, d: 0.72 * S },
    dir: Math.PI / 2, spread: 2.6, tilt: 0.8,
    speed: [0.35 * k, 1.25 * k], gravity: 1.8, gravityZ: 0, drag: 2.4, dragZ: 1.8,
    size: [0.05 * k, 0.09 * k],
    sizeOver: keys([0, 0.4], [0.18, 1], [1, 0]),
    alphaOver: keys([0, 1], [0.6, 0.8], [1, 0]),
    color: ['accent', 'secondary', 'primary'], glow: 0.12,
  });

  // ---- 7. The floor shadow: a soft oval under the cradle that swings and narrows as the cradle lifts and rocks.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: DURATION,
    pos: (u) => [L * Math.sin(theta(u)) * 0.92, 0],
    size: [
      (u) => 0.68 * S * (1 - 0.16 * Math.abs(theta(u))) * GROW(u),
      (u) => 0.31 * S * (1 - 0.16 * Math.abs(theta(u))) * GROW(u),
    ],
    color: 'dark', color2: 'dark', alpha: keys([0, 0], [0.035, 0.42], [0.82, 0.42], [0.94, 0]), glow: 0,
    p: { radius: 0.85, hole: -1, bloom: 0 },
  });

  // ---- 8. The floor ripple: a soft ring and a wash of light spreading on the floor from the flash. Reduced motion
  // has no flash, so no ripple.
  if (!calm) {
    fx.shape(ring, {
      name: 'ripple', space: 'ground', at: KICK, dur: 0.46, pos: [0.14 * S, 0],
      size: (u) => (0.26 + 0.32 * ease.outCubic(u)) * k,
      color: 'primary', color2: 'core', alpha: keys([0, 0], [0.1, 0.8], [0.42, 0.18], [0.88, 0], [1, 0]), glow: 0.7,
      p: { radius: ramp(0.18, 0.82, ease.outCubic), width: ramp(0.14, 0.03, ease.out), bloom: 0.5 },
    });
    fx.shape(glow, {
      name: 'ripple', space: 'ground', at: KICK, dur: 0.45, pos: [0.16 * S, 0],
      size: [(u) => 0.95 * k * (0.45 + 0.55 * ease.out(u)) * (1 - 0.7 * u), (u) => 0.55 * k * (0.45 + 0.55 * ease.out(u)) * (1 - 0.7 * u)],
      color: 'primary', color2: 'core', alpha: keys([0, 0], [0.12, 0.55], [0.5, 0.15], [1, 0]), glow: 0.65,
      p: { radius: 1, power: 2 },
    });
  }

  if (!calm) fx.feel({ at: KICK, shake: 0.3 });
  fx.signal('flash', KICK);
  fx.sound('thunder', { at: KICK, volume: calm ? 0.4 : 0.85, pitch: 1.05 });
  fx.sound('zap', { at: KICK, volume: calm ? 0.2 : 0.5, pitch: 1.25 });
}

export default defineEffect({
  id: 'lightning.cradle-jolt',
  title: 'Cradle jolt',
  category: 'lightning',
  use: 'Place under a hanging cradle or handled basket when a lightning flash jolts the scene and sets it rocking.',
  find: {
    en: [
      'lightning flash cradle shake', 'suspended cradle rocking', 'hanging cradle hit by lightning',
      'hanging basket jolt', 'thunder rocks hanging cradle', 'lightning flash jolt on a cradle',
    ],
    zh: ['闪电与摇篮摇晃', '悬挂的摇篮被雷照亮', '闪电震动吊篮', '吊篮摇晃', '雷击吊着的摇篮'],
  },
  events: ['strike.lightning', 'weather.thunder'],
  timing: 'once', duration: DURATION,
  center: [0.05, 1.38], extent: 1.92, extentMax: 2.25,
  kind: 'jolt', objects: ['cradle', 'cords'],
  params: {
    size: { default: 0.92, min: 0.72, max: 1.12, about: 'Size of the hanging cradle bowl and its bail.' },
    hang: { default: 0.42, min: 0.22, max: 0.7, about: 'Length of the suspension cords below the ceiling eye.' },
    swing: { default: 0.48, min: 0.24, max: 0.64, about: 'Peak rocking angle of the cradle in radians.' },
    rate: { default: 1.75, min: 1.3, max: 2.5, about: 'Rocking cycles per second after the jolt.' },
    bolt: { default: 1.55, min: 1.15, max: 2.0, about: 'Height of the lightning bolt channel.' },
    forks: { default: 2, min: 1, max: 3, about: 'Number of branches on the bolt.' },
    sparks: { default: 20, min: 8, max: 42, about: 'Sparks thrown off and motes of dust shaken loose.' },
    glowSize: { default: 1.25, min: 1.0, max: 1.9, about: 'Radius of the electric glow around the strike.' },
  },
  variants: {
    gentle: {
      about: 'A slow, soft rock with a small spark and a dim flash, for a lullaby or a quiet room.',
      colors: ['#a9c8ff', '#e6f0ff', '#6f86b8'],
      params: { swing: 0.3, rate: 1.5, bolt: 1.2, forks: 1, sparks: 10, glowSize: 1.05 }, shake: 0.35,
    },
    tempest: {
      about: 'A tall forked lightning bolt and a violent flash knock the cradle into a wild rock with dense sparks.',
      colors: ['#ffe07a', '#ff9d2e', '#fff7cc'],
      params: { swing: 0.62, rate: 2.4, bolt: 1.95, forks: 3, sparks: 42, glowSize: 1.8 }, shake: 1.6,
    },
    pocket: {
      about: 'A tiny cradle swings quickly under a short, tidy bolt for a small prop or a close-up.',
      colors: ['#d8f0ff', '#7cc6ff', '#ffffff'],
      params: { size: 0.72, hang: 0.24, swing: 0.36, rate: 2.5, bolt: 1.2, forks: 1, sparks: 12, glowSize: 1.05 },
      scale: 0.85,
    },
    frost: {
      about: 'An ice-cold white flash with a wide slow swing, pale sparks and no ground ripple.',
      colors: ['#bfeaff', '#5fa8d8', '#ffffff'],
      params: { swing: 0.55, rate: 1.5, forks: 3, bolt: 1.5, sparks: 30 },
      parts: { ripple: { off: true } },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
