import { defineEffect, clamp01, ease, keys, lerp, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { signBoard, signBracket, signChain, signShadow } from '../../shapes/wind-heavy-sign-rock.ts';

type Param = 'swing' | 'beats' | 'twist' | 'board' | 'drop' | 'gust' | 'streaks' | 'grit';

const DURATION = 4;
const HOOK_X = 0.22;
const HOOK_Y = 2.12;
const K = 0.62;
const mod1 = (x: number): number => x - Math.floor(x);

/** Shared builder for the full wind and the calm reduced-motion version (`calm`). */
function heavySign(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const { swing, beats, twist, board, drop, gust, streaks, grit } = p;
  const cycles = Math.max(1, Math.round(beats));
  const phase = fx.rand.angle();
  const force = (calm ? 0.24 : 1) * Math.min(1.25, Math.sqrt(Math.max(0.25, fx.intensity)));
  const soft = fx.look.solid <= 0;
  const bw = board;
  const bh = board * 0.68;
  const halfW = bw * 0.5;
  const halfH = bh * 0.5;
  const R = drop + halfH;
  const close = { size: keys([0, 1], [0.5, 0.95], [0.8, 0]) };
  const ribbonClose = { size: keys([0, 1], [0.55, 0.9], [0.82, 0]) };

  // One slow pendulum rock per beat with a heavier overshoot after the gust.
  const rock = (u: number): number => {
    const t = TAU * cycles * u + phase;
    return 0.84 * Math.sin(t) + 0.13 * Math.sin(2 * t - 0.8) + 0.03 * Math.sin(3 * t + 0.5);
  };
  const theta = (u: number): number => swing * force * rock(u);
  // Out-of-plane twist that lags behind the rock, so the board shows its depth.
  const yawOf = (u: number): number => {
    const t = TAU * cycles * u + phase;
    return twist * force * (0.74 * Math.sin(t - 0.8) + 0.26 * Math.sin(2 * t - 0.3));
  };
  const centre = (u: number): Vec2 => {
    const th = theta(u);
    return [HOOK_X + R * Math.sin(th), HOOK_Y - R * Math.cos(th)];
  };
  const boardOffset = (u: number, X: number, Y: number): Vec2 => {
    const yw = yawOf(u);
    const w = 1 + yw * X;
    const ox = (X * halfW) / w;
    const oy = (Y * halfH) / w;
    const th = theta(u);
    const c = Math.cos(th);
    const s = Math.sin(th);
    return [ox * c - oy * s, ox * s + oy * c];
  };
  const attachPoint = (u: number, side: number): Vec2 => {
    const c = centre(u);
    const off = boardOffset(u, side * 0.72, 0.93);
    return [c[0] + off[0], c[1] + off[1]];
  };

  // ---- Ground: the board's cast shadow sweeps and shears with every swing.
  fx.shape(signShadow, {
    name: 'shadow', space: 'ground', close,
    pos: u => [centre(u)[0] + 0.12, 0.04],
    rot: u => theta(u) * 0.42,
    size: [0.45 * bw, 0.135 * bw],
    color: 'secondary', color2: 'secondary', glow: 0,
    p: { skew: u => 1.05 * theta(u) },
  });

  // ---- Post, arm, brace and hanging ring.
  fx.shape(signBracket, {
    name: 'post', close,
    pos: [-0.22, 1.42], size: [1.5, 1.5],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    p: { cx: -0.22, cy: 1.42, hw: 1.5, hh: 1.5 },
  });

  // ---- Two taut chains from the ring to the board's top eyes (behind the board edge).
  const chainHalfH = 0.12;
  const chainPitch = 0.17;
  const chainLen = (u: number, side: number): number => {
    const a = attachPoint(u, side);
    return Math.hypot(a[0] - HOOK_X, a[1] - HOOK_Y);
  };
  for (const side of [-1, 1]) {
    fx.shape(signChain, {
      name: 'chains', close,
      pos: (u: number): Vec2 => {
        const a = attachPoint(u, side);
        return [(HOOK_X + a[0]) * 0.5, (HOOK_Y + a[1]) * 0.5];
      },
      rot: (u: number): number => {
        const a = attachPoint(u, side);
        return Math.atan2(a[1] - HOOK_Y, a[0] - HOOK_X);
      },
      size: [(u: number): number => chainLen(u, side) * 0.56, chainHalfH],
      color: 'accent', color2: 'core', color3: 'secondary', glow: 0,
      p: {
        links: (u: number) => Math.max(2, Math.round(chainLen(u, side) / chainPitch)),
        cell: (u: number) => chainLen(u, side) / Math.max(2, Math.round(chainLen(u, side) / chainPitch)),
        len: (u: number) => chainLen(u, side),
        halfLen: (u: number) => chainLen(u, side) * 0.56,
        halfW: chainHalfH,
      },
    });
  }

  // ---- Hero object: the heavy board swinging from the ring in the arm.
  fx.shape(signBoard, {
    name: 'sign', close,
    pos: centre,
    rot: theta,
    size: [halfW / K, halfH / K],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      yaw: yawOf, aspect: bw / bh, frame: 0.115, planks: 3,
      shine: u => 0.5 + 0.5 * Math.sin(TAU * cycles * u + phase - 0.5),
    },
  });

  // ---- Wind: long curved gust ribbons sweeping across the sign, one per beat in the push.
  const gustForce = gust * (calm ? 0.55 : 1);
  const nStreaks = Math.max(1, Math.round(streaks * (calm ? 0.6 : 1)));
  const thickness = (0.075 + 0.062 * Math.min(1.6, gust)) * (calm ? 0.7 : 1);
  for (let i = 0; i < nStreaks; i++) {
    const frac = nStreaks > 1 ? i / (nStreaks - 1) : 0.5;
    const lane = Math.min(2.36, Math.max(0.95, 1.68 + (frac - 0.5) * 1.36 + fx.rand.range(-0.11, 0.11)));
    const waveAmp = (0.12 + 0.1 * fx.rand.next()) * (calm ? 0.65 : 1);
    const waveFreq = 1.05 + 0.5 * fx.rand.next();
    const wavePhase = fx.rand.angle();
    const hook = fx.rand.range(0.06, 0.2) * fx.rand.sign();
    const start = mod1(0.94 + i * 0.024 + fx.rand.range(-0.012, 0.012));
    const sweepLen = 0.34 + 0.08 * fx.rand.next();
    const thick = thickness * (0.8 + 0.4 * fx.rand.next());
    const x0 = -1.78;
    const x1 = 1.68;
    const progress = (u: number): number => {
      const tau = mod1(cycles * u + phase / TAU);
      const d = mod1(tau - start);
      return d <= sweepLen ? d / sweepLen : -1;
    };
    const path = (s: number, _u: number): Vec2 => {
      const x = lerp(x0, x1, s);
      const bend = Math.sin(s * TAU * waveFreq + wavePhase) * waveAmp * (0.35 + 0.65 * s)
        + 0.06 * Math.sin(s * TAU * waveFreq * 2.1 + wavePhase * 1.7) * s;
      const lift = hook * s * s * s;
      return [x, lane + bend + lift];
    };
    fx.ribbon({
      name: 'gust', close: ribbonClose,
      segments: 32,
      path,
      head: (u: number): number => {
        const t = progress(u);
        return t < 0 ? 0 : ease.out(clamp01(t));
      },
      tail: (u: number): number => {
        const t = progress(u);
        return t < 0 ? 0 : clamp01((t - 0.3) / 0.7);
      },
      width: (u: number): number => {
        const t = progress(u);
        if (t < 0) return 0;
        return thick * Math.pow(Math.sin(Math.PI * clamp01(t)), 0.55) * (0.55 + 0.45 * Math.min(1.6, gust));
      },
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.7),
      color: i % 2 === 0 ? ['secondary', 'accent', 'core'] : ['primary', 'secondary', 'core'],
      alpha: (u: number): number => {
        const t = progress(u);
        if (t < 0) return 0;
        return soft ? 0.95 * Math.pow(Math.sin(Math.PI * clamp01(t)), 0.3) : 1;
      },
      glow: 0.82,
    });
  }

  // ---- Wind in 3D: fine grit and dust grains blown from the left across a volume in front of and behind the sign.
  const speedScale = 0.9 + 0.1 * gust;
  const gritRate = grit * (calm ? 0.5 : 1) * Math.max(0.4, 0.5 + 0.5 * gust);
  fx.field({
    name: 'grit', sprite: 'mote',
    rate: gritRate * 1.15,
    life: [0.55, 0.78],
    from3d: { shape: 'box', at: [-1.5, 1.75, 0], w: 0.42, h: 1.8, d: 1.7 },
    dir: 0.04, spread: 0.32, tilt: 0.06,
    speed: [2.9 * speedScale, 3.9 * speedScale],
    drag: 0.4, dragZ: 0.85,
    gravity: 0.25, gravityZ: -0.2,
    flow: { strength: 0.3 + 0.22 * gustForce, scale: 0.62, scroll: 1.1, z: 0.24 },
    size: [0.036, 0.066], aspect: [1.5, 2.6],
    sizeOver: keys([0, 0.15], [0.18, 1], [0.72, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.72,
  });

  // Soft dust puffs skimming past the post and under the board.
  const puffRate = (calm ? 2.6 : 6.2) * Math.max(0.45, gustForce);
  fx.sprites({
    name: 'grit', sprite: 'puff',
    rate: puffRate,
    life: [0.5, 0.72],
    from: { shape: 'box', w: 1.7, h: 1.5, at: [-0.35, 1.25] },
    flight: { from3d: { shape: 'sphere', at: [-0.35, 1.25, 0], r: 0.75 }, tilt: 0.1, dragZ: 1.1, flowZ: 0.2 },
    dir: 0.04, spread: 0.45,
    speed: [0.9, 1.7],
    drag: 1.4, gravity: -0.12,
    size: [0.12, 0.22],
    sizeOver: keys([0, 0.28], [0.2, 1], [0.68, 0.88], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.64, 0.85], [1, 0]),
    color: ['secondary', 'primary', 'accent'], glow: 0.32,
  });

  // ---- Larger debris: dry leaves tumbling past the sign in three dimensions.
  const leafRate = (calm ? 2 : 3.8) * Math.max(0.55, gust);
  fx.sprites({
    name: 'leaves', sprite: 'petal',
    rate: leafRate,
    life: [0.7, 0.95],
    from: { shape: 'box', w: 0.5, h: 1.4, at: [-1.45, 1.7] },
    flight: { from3d: { shape: 'sphere', at: [-1.45, 1.7, 0], r: 0.62 }, tilt: 0.24, dragZ: 0.6, flowZ: 0.3 },
    dir: 0.05, spread: 0.35,
    speed: [2.4 * speedScale, 3.2 * speedScale],
    drag: 0.45, gravity: 0.3,
    wobble: { amp: calm ? 0.06 : 0.18, freq: calm ? 2 : 5.5 },
    rot: [0, TAU], spin: calm ? [-1.2, 1.2] : [-4.5, 4.5],
    size: [0.11, 0.175], aspect: [1.4, 1.9],
    sizeOver: keys([0, 0], [0.14, 1], [0.75, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.66, 0.9], [1, 0]),
    color: ['accent', 'core', 'primary'], glow: 0.45,
  });

  fx.sound('wind', { loop: true, volume: 0.34, pitch: 0.9 });
  fx.sound('whoosh', { at: 0.22, volume: 0.2, pitch: 0.72 });
}

export default defineEffect({
  id: 'wind.heavy-sign-rock',
  title: 'Heavy hanging sign rocked by wind',
  category: 'wind',
  use: 'Place at the foot of a bracket-mounted hanging sign to rock the heavy board in a gusting wind, with dust, grit and leaves streaming past.',
  find: {
    en: ['wind rocks heavy sign', 'heavy hanging sign swinging in wind', 'hanging shop sign rocking', 'signboard creaking in a gust', 'bracket sign swaying', 'wind rocking a heavy board'],
    zh: ['风吹重招牌摇晃', '大风摇动悬挂招牌', '重招牌在风中摆动', '阵风中的吊牌', '招牌被风吹晃'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: DURATION, attack: 0.25, release: 0.7,
  center: [0, 1.35], extent: 1.85, extentMax: 2.5,
  kind: 'jolt', objects: ['shadow', 'post', 'sign', 'chains'],
  elemental: true,
  params: {
    swing: { default: 0.24, min: 0.09, max: 0.36, about: 'How far the board rocks to each side in radians.' },
    beats: { default: 2, min: 1, max: 3, about: 'Number of complete rock cycles per loop.' },
    twist: { default: 0.2, min: 0, max: 0.28, about: 'Depth twist of the board as it swings; 0 leaves a flat in-plane rock with no depth twist.' },
    board: { default: 1.5, min: 1.2, max: 1.85, about: 'Width of the hanging board in units.' },
    drop: { default: 0.46, min: 0.3, max: 0.66, about: 'Length of chain drop from the ring to the top of the board.' },
    gust: { default: 1, min: 0.4, max: 1.7, about: 'Strength of the wind: ribbon thickness, particle speed and count.' },
    streaks: { default: 3, min: 1, max: 5, about: 'Number of wind gust ribbons crossing the sign.' },
    grit: { default: 28, min: 10, max: 64, about: 'Fine dust grains blown past the sign per second.' },
  },
  variants: {
    gale: {
      about: 'A fierce storm gust whips the board back and forth through fast ribbons and thick dust.',
      colors: ['#c9f6ff', '#3f6ee0', '#ff7a59', '#fff6e0'], speed: 1.18,
      params: { swing: 0.33, beats: 3, twist: 0.26, gust: 1.6, streaks: 5, grit: 58, drop: 0.44 },
    },
    breeze: {
      about: 'A gentle warm breeze barely rocks a small sign in a slow, quiet loop.',
      colors: ['#ffe0b0', '#a8674b', '#ffc66e', '#fff8e8'], speed: 0.78,
      params: { swing: 0.11, beats: 1, twist: 0.07, board: 1.3, drop: 0.5, gust: 0.45, streaks: 1, grit: 12 },
    },
    ironTavern: {
      about: 'A huge dark iron-bound board rocks ponderously with few, fat gusts.',
      colors: ['#ffb24d', '#5a2e3a', '#ffe6b0', '#fff3dc'], speed: 0.82,
      params: { board: 1.8, drop: 0.6, swing: 0.19, beats: 1, twist: 0.1, gust: 0.75, streaks: 2, grit: 18 },
    },
    windOnly: {
      about: 'Only the wind: ribbons, dust and leaves sweep past with the sign hidden.',
      parts: { shadow: { off: true }, post: { off: true }, sign: { off: true }, chains: { off: true } },
      colors: ['#d9ffe8', '#3f8f7a', '#ffe27a', '#f4fff8'],
      params: { swing: 0.3, beats: 2, gust: 1.45, streaks: 4, grit: 46 },
    },
  },
  build(fx) { heavySign(fx, false); },
  reduced(fx) { heavySign(fx, true); },
});
