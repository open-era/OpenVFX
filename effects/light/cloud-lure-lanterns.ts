import { defineEffect, ease, fade, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { paperLantern, pierGlowPool } from '../../shapes/light-cloud-lure-lanterns.ts';

type Params =
  | 'liftSpeed'
  | 'glowWarmth'
  | 'spiralWidth'
  | 'climbHeight'
  | 'lanternSize'
  | 'spiralTurns'
  | 'sparkCount'
  | 'cloudPuffs';

const DURATION = 2.0;

/** Shared builder for full and reduced-motion versions so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const liftSpd = fx.p.liftSpeed;
  const warmth = fx.p.glowWarmth;
  const spiralW = fx.p.spiralWidth * (calm ? 0.35 : 1);
  const climbH = fx.p.climbHeight;
  const lanR = fx.p.lanternSize;
  const turns = calm ? 0.4 : fx.p.spiralTurns;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  // Single-colour part overrides use primary in place of core so single-part recolours keep their exact hue.
  const hot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : 'core');

  const baseY = -1.02;

  // Ascent progress driven smoothly by liftSpeed: climbs steadily across the ascent at 1.0, brisker at 1.5, lazily at 0.55.
  const climbAt = (u: number): number => {
    const paced = Math.min(1, u * (0.56 + 0.42 * liftSpd));
    return ease.outCubic(paced);
  };

  const lanternPos = (u: number): readonly [number, number] => {
    const c = climbAt(u);
    const env = Math.sin(Math.pow(c, 0.85) * Math.PI * 0.90);
    const x = Math.sin(c * TAU * turns) * spiralW * env;
    const y = baseY + climbH * c;
    return [x, y];
  };

  // ---- 1. Warm dusk launch pool resting on the wooden pier boards beneath the lifting lantern.
  const poolW = (0.76 + 0.30 * warmth) * Math.sqrt(lanR / 0.68);
  const poolH = poolW * 0.52;
  fx.shape(pierGlowPool, {
    name: 'pierPool',
    at: 0,
    dur: 1.55,
    space: 'ground',
    pos: [0, baseY - 0.16],
    size: [
      (u) => {
        const s = u < 0.18 ? 0.62 + 0.38 * ease.outCubic(u / 0.18) : 1 - ease.in((u - 0.18) / 0.82);
        return s < 0.14 ? 0 : poolW * s;
      },
      (u) => {
        const s = u < 0.18 ? 0.62 + 0.38 * ease.outCubic(u / 0.18) : 1 - ease.in((u - 0.18) / 0.82);
        return s < 0.14 ? 0 : poolH * s;
      },
    ],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.72], [0.16, 0.94], [0.68, 0.55], [0.95, 0], [1, 0]),
    glow: lightBg ? 0.1 : 0.46 * Math.min(1.4, warmth),
    p: { warmth, bloom: soft && !lightBg ? 1 : 0 },
  });

  // ---- 2. Soft cirrus cloud puffs lured gently upward behind the climbing lantern (drawn behind lantern so hero always pops!).
  const puffTotal = Math.round(fx.p.cloudPuffs * fx.intensity);
  if (puffTotal > 0) {
    fx.sprites({
      name: 'cloudMotes',
      at: 0.1,
      sprite: 'puff',
      count: puffTotal,
      emit: 0.76,
      life: [0.65, 1.02],
      from: {
        shape: 'box',
        w: spiralW * 2.0 + 0.85,
        h: climbH * 0.62,
        at: [0, baseY + climbH * 0.50],
      },
      dir: Math.PI * 0.5,
      spread: 1.15,
      speed: [0.26 * (calm ? 0.5 : 1), 0.72 * (calm ? 0.5 : 1)],
      gravity: -0.95,
      drag: 1.85,
      size: flat ? [0.11, 0.18] : [0.13, 0.23],
      sizeOver: pix
        ? keys([0, 0.55], [0.22, 1], [0.72, 0.78], [0.92, 0], [1, 0])
        : keys([0, 0.38], [0.24, 1], [0.74, 0.8], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.44),
      rot: [-1, 1],
      spin: [-1.4, 1.4],
      color: ['secondary', 'primary', 'accent'],
      glow: lightBg ? 0.08 : 0.32,
    });
  }

  // ---- 3. Lured cirrus cloud wisps spiralling smoothly inward from both sides toward the rising lantern glow.
  const makeLureWisp = (side: -1 | 1, heightFrac: number, delay: number) => {
    const outerR = spiralW + 0.82 + 0.16 * lanR;
    const [ax, ay] = lanternPos(heightFrac);
    fx.ribbon({
      name: 'cloudLure',
      at: delay,
      dur: 1.44,
      path: (s, u) => {
        // Pure silky inward spiral around the lantern's climb corridor (zero sharp kinks!).
        const spiralR = lerp(outerR, lanR * 0.46, ease.out(s));
        const baseAng = side > 0 ? 0.18 : Math.PI - 0.18;
        const ang = baseAng + side * (s * Math.PI * 1.65 + u * 0.65);
        const driftY = (u - 0.35) * 0.28 + s * 0.14;
        return [ax + Math.cos(ang) * spiralR, ay + driftY + Math.sin(ang) * spiralR * 0.40];
      },
      head: (u) => ease.outCubic(Math.min(1, u / 0.46)),
      tail: (u) => ease.in(Math.max(0, (u - 0.32) / 0.64)),
      width: (u) => {
        const w = (0.125 + 0.048 * warmth) * (1 - 0.68 * ease.in(Math.max(0, (u - 0.58) / 0.42)));
        return u > 0.94 ? 0 : w;
      },
      taper: (s) => Math.sin(s * Math.PI),
      color: ['secondary', 'secondary', 'accent'],
      alpha: flat ? keys([0, 1], [0.92, 1], [0.96, 0], [1, 0]) : keys([0, 0], [0.16, 0.82], [0.74, 0.64], [0.96, 0], [1, 0]),
      glow: lightBg ? 0.1 : 0.46,
      segments: 30,
    });
  };
  makeLureWisp(-1, 0.44, 0.12);
  makeLureWisp(1, 0.72, 0.30);

  // ---- 4. Luminous spiral wake ribbon hanging in the dusk air behind the ascending paper lantern.
  const wakeHot = hot('spiralWake');
  fx.ribbon({
    name: 'spiralWake',
    at: 0.02,
    dur: 1.88,
    path: (s) => {
      const [x, y] = lanternPos(s);
      return [x, y - lanR * 0.28];
    },
    head: (u) => Math.min(1, u / 0.86),
    tail: (u) => ease.in(Math.max(0, (u - 0.28) / 0.68)),
    width: (u) => {
      const w = (0.095 + 0.055 * warmth) * Math.sqrt(lanR / 0.68) * (1 - 0.82 * ease.in(Math.max(0, (u - 0.72) / 0.28)));
      return u > 0.95 ? 0 : w;
    },
    taper: (s) => Math.sin(Math.pow(s, 0.75) * Math.PI),
    color: [wakeHot, 'accent', 'primary'],
    alpha: flat ? keys([0, 1], [0.93, 1], [0.97, 0], [1, 0]) : keys([0, 0.42], [0.14, 0.92], [0.76, 0.68], [0.96, 0], [1, 0]),
    glow: lightBg ? 0.16 : 0.92,
    segments: 34,
  });

  // ---- 5. Thin lingering trail of sparks shed from the lantern mouth along its spiral climb (real downward gravity!).
  const sparkTotal = Math.round(fx.p.sparkCount * fx.intensity);
  const sparkSizeCurve = pix
    ? keys([0, 0.7], [0.16, 1], [0.72, 0.78], [0.94, 0], [1, 0])
    : keys([0, 0.55], [0.16, 1], [0.75, 0.82], [1, 0]);
  const partAlpha = pix ? undefined : fade(0.06, 0.34);

  if (sparkTotal > 0) {
    const stations = 6;
    const perStation = Math.max(1, Math.round(sparkTotal / stations));
    for (let i = 0; i < stations; i++) {
      const frac = 0.08 + i * 0.15;
      const tAt = frac * 1.46;
      const [sx, sy] = lanternPos(frac);
      const maxLife = Math.min(0.64, Math.max(0.26, 1.84 - tAt - 0.08));
      fx.sprites({
        name: 'emberTrail',
        at: tAt,
        sprite: 'spark',
        count: perStation,
        emit: 0.18,
        life: [maxLife * 0.62, maxLife],
        from: { shape: 'disc', r: lanR * 0.24, at: [sx, sy - lanR * 0.32] },
        dir: -Math.PI * 0.5,
        spread: 1.25,
        speed: [0.35 * (calm ? 0.5 : 1), (0.98 + 0.35 * warmth) * (calm ? 0.5 : 1)],
        gravity: 2.2,
        drag: 1.6,
        size: [0.072, 0.128],
        aspect: pix ? 1 : [1.3, 2.2],
        sizeOver: sparkSizeCurve,
        alphaOver: partAlpha,
        rot: 'velocity',
        color: [hot('emberTrail'), 'accent', 'primary'],
        glow: lightBg ? 0.18 : 1,
      });
    }
  }

  // ---- 6. Hero rice-paper sky lantern lifting off the pier and climbing in a graceful warm spiral (always on top!).
  const lanHot = hot('lantern');
  fx.shape(paperLantern, {
    name: 'lantern',
    at: 0,
    dur: 1.9,
    pos: lanternPos,
    size: (u) => {
      if (u > 0.95) return 0;
      const enter = u < 0.14 ? 0.72 + 0.32 * ease.outBack(u / 0.14) : 1.04 - 0.04 * Math.min(1, (u - 0.14) / 0.16);
      const exit = u > 0.78 ? 1 - ease.in((u - 0.78) / 0.18) : 1;
      const s = enter * Math.max(0, exit);
      return s < 0.15 ? 0 : lanR * s;
    },
    rot: (u) => {
      if (calm) return 0;
      const c = climbAt(u);
      return -Math.cos(c * TAU * turns) * 0.22 * Math.min(1.2, spiralW * 1.4);
    },
    color: 'primary',
    color2: 'secondary',
    color3: lanHot,
    alpha: flat ? 1 : keys([0, 0.85], [0.1, 1], [0.8, 1], [0.95, 0], [1, 0]),
    glow: lightBg ? 0.14 : 0.78 * Math.min(1.4, warmth),
    p: { warmth, ribs: 5, bloom: soft && !lightBg ? 1 : 0 },
  });

  // ---- 7. Warm dusk orb light following the lantern's ascent and gentle lift / chime audio.
  fx.light({
    name: 'light',
    at: 0,
    dur: 1.9,
    pos: [0, baseY + climbH * 0.45],
    color: 'accent',
    intensity: (u) => {
      const env = u < 0.15 ? ramp(0.35, 1, ease.out)(u / 0.15) : 1 - ease.in(Math.max(0, (u - 0.58) / 0.42));
      return env * (0.75 + 0.45 * warmth) * k;
    },
    radius: Math.max(2.4, lanR * 4.2),
  });

  fx.sound('rise', { at: 0, volume: 0.44, pitch: 0.85 + 0.25 * liftSpd });
  fx.sound('sparkle', { at: 0.42, volume: 0.32, pitch: 0.92 + 0.22 * warmth });
  fx.sound('whoosh', { at: 0.95, volume: 0.24, pitch: 1.05 });
}

export default defineEffect({
  id: 'light.cloud-lure-lanterns',
  title: 'Cloud Lure Lanterns',
  category: 'light',
  kind: 'trail',
  objects: ['lantern'],
  use: 'A glowing rice-paper sky lantern lifts off a dusk pier and climbs in a graceful warm spiral, curling soft cirrus cloud wisps toward its light while trailing lingering sparks.',
  find: {
    en: ['cloud lure', 'sky lantern', 'paper lantern', 'dusk rise', 'cirrus spiral', 'floating lantern', 'warm glow', 'ember trail'],
    zh: ['引云灯笼', '孔明灯', '纸灯笼升空', '暮色螺旋', '卷云光带', '火星拖尾'],
  },
  events: ['spawn', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  center: [0, 0.12],
  // At climbHeight 2.85, spiralWidth 1.05, lanternSize 0.95, glowWarmth 1.6:
  // lantern climbs to y = -1.02 + 2.85 + 0.95 = +2.78 (~2.66 above center 0.12); spiralling cloud wisps reach +-2.2.
  extentMax: 3.35,
  elemental: true,
  source: 'cloud-lure-lanterns/cirrus-ladder-lantern-rise',
  params: {
    liftSpeed: {
      default: 1,
      min: 0.55,
      max: 1.5,
      about: 'Pacing of the paper lantern ascent: lower values drift slowly up, higher values lift briskly into the dusk sky.',
    },
    glowWarmth: {
      default: 1,
      min: 0.3,
      max: 1.6,
      about: 'Radiance of the inner candle flame, warm pier light pool, and spiral wake ribbon.',
    },
    spiralWidth: {
      default: 0.54,
      min: 0.15,
      max: 1.05,
      about: 'Horizontal width in units of the rising paper lantern spiral path.',
    },
    climbHeight: {
      default: 2.05,
      min: 1.15,
      max: 2.85,
      about: 'Vertical height in units that the paper lantern climbs above the pier.',
    },
    lanternSize: {
      default: 0.68,
      min: 0.42,
      max: 0.95,
      about: 'Radius in units of the glowing rice-paper sky lantern.',
    },
    spiralTurns: {
      default: 1.1,
      min: 0.4,
      max: 2,
      about: 'Number of spiral loops the paper lantern traces during its ascent.',
    },
    sparkCount: {
      default: 30,
      min: 0,
      max: 56,
      about: 'Lingering ember sparks trailed behind the rising lantern mouth; 0 for none.',
    },
    cloudPuffs: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Soft cirrus cloud puffs lured gently upward around the lantern glow; 0 for none.',
    },
  },
  variants: {
    amberDusk: {
      about: 'A classic warm dusk harbour release: golden-amber rice paper, twilight indigo ribs, wide spiral and rich lingering sparks.',
      colors: ['#f59e0b', '#312e81', '#fde047'],
      params: { glowWarmth: 1.4, spiralWidth: 0.78, sparkCount: 44, cloudPuffs: 18 },
    },
    moonCirrus: {
      about: 'A cool moonlit cloud-lure ascent: tall double-spiral silver-cyan lantern drawing thick sapphire cirrus wisps upward.',
      colors: ['#06b6d4', '#1e3a8a', '#bae6fd'],
      speed: 0.85,
      params: { climbHeight: 2.65, spiralTurns: 1.8, liftSpeed: 1.35, cloudPuffs: 28, sparkCount: 16 },
    },
    crimsonBeacon: {
      about: 'A brisk scarlet signal lantern: oversized crimson-and-gold canopy shooting straight up with bright sparks and clear sky.',
      colors: ['#ef4444', '#7f1d1d', '#fb923c'],
      speed: 1.25,
      params: { lanternSize: 0.88, spiralWidth: 0.2, liftSpeed: 1.45, cloudPuffs: 0, sparkCount: 48 },
    },
    quietWisp: {
      about: 'A soft violet-and-rose lantern drifting solo in the dusk air: slow compact ascent with pier pool and ember sparks hidden.',
      colors: ['#a855f7', '#3b0764', '#f472b6'],
      speed: 0.75,
      params: { lanternSize: 0.52, climbHeight: 1.55, sparkCount: 0, cloudPuffs: 12 },
      parts: { pierPool: { off: true } },
    },
    emberFog: {
      about: 'A slow amber lantern rising through a thick low bank of pale fog while dense embers drop through the mist.',
      colors: ['#fbbf24', '#475569', '#fb923c'],
      speed: 0.9,
      params: { climbHeight: 1.85, spiralWidth: 0.72, liftSpeed: 0.9, cloudPuffs: 32, sparkCount: 50, glowWarmth: 1.1 },
      parts: {
        cloudMotes: { colors: ['#94a3b8', '#7b8a9c', '#cbd5e1'], size: 2.4, offset: [0, -0.32], density: 2, brightness: 0.85, opacity: 0.85, saturation: 0.75 },
        cloudLure: { colors: ['#7b8a9c', '#94a3b8', '#cbd5e1'], size: 2.4, offset: [0, -0.25], opacity: 0.5, brightness: 0.95, saturation: 0.5 },
        emberTrail: { size: 1.15, brightness: 1.1 },
        pierPool: { opacity: 0.45 },
      },
    },
    cloudBank: {
      about: 'A warm lantern glow shining out of a dense low cloud bank: the paper lantern drifts slowly inside fat backlit golden mist with no sparks.',
      colors: ['#f59e0b', '#57534e', '#fde68a'],
      speed: 0.75,
      params: { glowWarmth: 1.35, liftSpeed: 0.65, climbHeight: 1.35, spiralWidth: 0.34, spiralTurns: 0.55, lanternSize: 0.78, cloudPuffs: 32, sparkCount: 0 },
      parts: {
        cloudMotes: { colors: ['#e7c79b', '#8a7f72', '#f3e3c3'], size: 3.0, density: 1.8, offset: [0, 0.28], brightness: 0.85, saturation: 0.65, opacity: 0.88 },
        cloudLure: { colors: ['#f6c453', '#e7c79b', '#fbe7a1'], size: 2.3, offset: [0, -0.05], opacity: 0.7, brightness: 0.9, saturation: 0.75 },
        emberTrail: { off: true },
        pierPool: { opacity: 0.35 },
        spiralWake: { size: 1.2, glow: 1.1 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
