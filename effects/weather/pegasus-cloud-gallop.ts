import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { cumulusBank, cumulusRing } from '../../shapes/weather-pegasus-cloud-gallop.ts';

type Params =
  | 'puffCount'
  | 'launchForce'
  | 'bankSize'
  | 'ringRadius'
  | 'wingSpan'
  | 'crouchTime'
  | 'featherCount'
  | 'puffSize';

const DURATION = 1.4;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const F = fx.p.launchForce;
  const B = fx.p.bankSize * k;
  const R = fx.p.ringRadius * k;
  const W = fx.p.wingSpan * k;
  const launchAt = fx.p.crouchTime;
  const postDur = DURATION - launchAt;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  // Seeded takeoff lean: gentle right-upward leap with subtle per-seed angle variation.
  const lean = 0.24 + (fx.rand.next() - 0.5) * 0.22;

  // ---- 1. Cumulus cloud bank lip: compresses during crouch, rebounds buoyantly on kickoff, then shrinks away cleanly.
  const bankDur = Math.min(1.18, launchAt + Math.min(0.86, postDur - 0.16));
  const bankEnvelope = (t: number): number => {
    if (t < 0.05) return 0.4 + 0.6 * ease.out(t / 0.05);
    const tailStart = bankDur * 0.74;
    if (t <= tailStart) {
      if (t >= launchAt && t < launchAt + 0.22) {
        const b = clamp01((t - launchAt) / 0.22);
        return 1 + 0.1 * Math.sin(b * Math.PI);
      }
      return 1;
    }
    const out = clamp01((t - tailStart) / Math.max(0.05, bankDur - tailStart));
    const s = 1 - ease.in(out);
    // Clean cutoff on flat/pixel themes so no lone 2-pixel speck lingers.
    return flat && s < 0.14 ? 0 : s;
  };
  fx.shape(cumulusBank, {
    name: 'cloudBank',
    dur: bankDur,
    pos: [0, -0.52],
    size: [
      (u) => B * 1.28 * bankEnvelope(u * bankDur),
      (u) => B * 1.28 * 0.84 * bankEnvelope(u * bankDur),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: 1,
    glow: 0.22,
    p: {
      dip: (u) => {
        const t = u * bankDur;
        if (t < launchAt) {
          // Smooth crouch compression into the soft cumulus lip.
          return -0.88 * ease.inOut(clamp01(t / Math.max(0.04, launchAt)));
        }
        const after = clamp01((t - launchAt) / 0.45);
        const rebound = calm ? 0.35 * (1 - after) : Math.sin(after * Math.PI * 2.2) * Math.exp(-after * 3.2) * 0.75;
        return lerp(-0.88, 0, ease.outCubic(Math.min(1, after * 2.4))) + rebound * Math.min(1.3, F);
      },
      rim: (u) => {
        const t = u * bankDur;
        if (t >= launchAt && t < launchAt + 0.26) {
          return 0.74 + 0.26 * fall(0.2)(clamp01((t - launchAt) / 0.26));
        }
        return 0.72;
      },
    },
  });

  // ---- 2. Billowing horizontal scalloped cumulus ring bursting outward across the bank lip.
  const ringDur = Math.min(0.6, postDur - 0.26);
  const ringHalfW = R * (0.96 + 0.16 * F);
  fx.shape(cumulusRing, {
    name: 'cloudRing',
    at: launchAt,
    dur: ringDur,
    pos: [0, -0.34],
    size: [ringHalfW, ringHalfW * 0.48],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : fall(0.32, ease.out),
    glow: 0.35,
    p: {
      radius: ramp(0.24, 0.88, ease.outCubic),
      width: keys([0, 0.12], [0.16, 0.26], [0.56, 0.14], [0.88, 0]),
      lobes: 9,
      puff: 0.88,
    },
  });

  // ---- 3. Grand sweeping twin Pegasus wing vapour arcs (three feathered tiers per wing).
  const wingDur = Math.min(0.58, postDur - 0.24);
  const wingLift = 0.25 + 0.45 * F;
  for (const side of [-1, 1] as const) {
    for (const tier of [0, 1, 2] as const) {
      const spanMul = tier === 0 ? 1.0 : tier === 1 ? 0.8 : 0.6;
      const archH = (tier === 0 ? 0.92 : tier === 1 ? 0.66 : 0.42) * W;
      const yOffset = (tier === 0 ? 0.08 : tier === 1 ? -0.04 : -0.14) * k;
      fx.ribbon({
        name: 'wingSweep',
        at: launchAt + tier * 0.02,
        dur: wingDur - tier * 0.035,
        segments: 18,
        path: (s, u): Vec2 => {
          // Wing unfurls wide & high on takeoff, then sweeps gracefully downward like a powerful feather stroke.
          const beat = calm ? 0.22 : ease.outCubic(u);
          const climb = ease.out(u) * wingLift;
          const outSpan = W * spanMul * (0.78 + 0.22 * F);
          const x = side * (0.12 + outSpan * s) + lean * climb * 0.8;
          // Iconic arched gull/pegasus wing curve: rises briskly from shoulder, peaks near s=0.45, sweeps gracefully at the pinion tip.
          const arch = Math.sin(s * Math.PI * 0.86) * archH * (1 - 0.34 * beat);
          const tipLift = (s * s * 0.35 * archH) * (1 - 1.35 * beat);
          const y = yOffset + climb + arch + tipLift;
          return [x, y];
        },
        head: (u) => ease.outCubic(clamp01(u / 0.36)),
        tail: (u) => (u < 0.28 ? 0 : ease.in(clamp01((u - 0.28) / 0.72))),
        width: (u) => (tier === 0 ? 0.21 : tier === 1 ? 0.14 : 0.095) * (0.85 + 0.15 * fx.look.chunk) * k * (1 - ease.in(clamp01((u - 0.52) / 0.48))),
        taper: (s) => Math.sin(s * Math.PI) ** 0.7,
        color: tier === 0 ? ['core', 'accent', 'primary'] : ['accent', 'primary'],
        alpha: 1,
        glow: 0.72,
      });
    }
  }

  // ---- 4. Twin hind-hoof launch slipstream trails curving gracefully off the cumulus lip.
  const trailDur = Math.min(0.46, postDur - 0.3);
  const trailReach = (1.35 + 0.85 * F) * k;
  for (const hoof of [-1, 1] as const) {
    const startX = hoof * 0.28 * k;
    fx.ribbon({
      name: 'launchTrail',
      at: launchAt,
      dur: trailDur,
      segments: 14,
      path: (s, u): Vec2 => {
        const arcX = startX + (lean + 0.22) * trailReach * (s ** 1.15) + hoof * 0.12 * Math.sin(s * Math.PI);
        const arcY = -0.28 + trailReach * (0.86 * s + 0.16 * Math.sin(s * Math.PI)) + 0.14 * u;
        return [arcX, arcY];
      },
      head: (u) => ease.outExpo(clamp01(u / 0.4)),
      tail: (u) => (u < 0.24 ? 0 : ease.in(clamp01((u - 0.24) / 0.76))),
      width: (u) => 0.14 * (0.85 + 0.15 * fx.look.chunk) * k * (1 - ease.in(clamp01((u - 0.54) / 0.46))),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['accent', 'core', 'primary'],
      alpha: 1,
      glow: 0.8,
    });
  }

  // ---- 5. Sunlit launch flash + buoyant updraft motes + light at the kickoff lip.
  const flashDur = Math.min(0.22, postDur * 0.3);
  const flashMax = (0.76 + 0.38 * F) * k;
  fx.shape(burst, {
    name: 'glow',
    at: launchAt,
    dur: flashDur,
    pos: [0, -0.18],
    size: (u) => {
      if (u < 0.32) return lerp(flashMax * 0.35, flashMax, ease.outExpo(u / 0.32));
      return flashMax * (1 - ease.in((u - 0.32) / 0.68));
    },
    rot: fx.rand.angle(),
    color: 'accent',
    color2: 'core',
    alpha: flat ? 1 : (u) => 0.82 * fall(0.35, ease.out)(u),
    glow: 0.85,
    p: { spikes: 8, sharp: 2.0, inner: ramp(0.34, 0.14), jitter: 0.35 },
  });
  fx.sprites({
    name: 'glow',
    at: launchAt,
    sprite: 'mote',
    count: 10 * fx.intensity,
    emit: 0.08,
    life: [Math.min(0.32, postDur * 0.4), Math.min(0.54, postDur - 0.18)],
    from: { shape: 'line', from: [-B * 0.6, -0.15], to: [B * 0.6, -0.15] },
    dir: UP,
    spread: 1.5,
    speed: [1.1 * F * k, 2.5 * F * k],
    gravity: -1.4,
    drag: 2.0,
    size: [0.08 * k, 0.14 * k],
    sizeOver: keys([0, 0.25], [0.18, 1], [0.74, 0.82], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.28),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });
  fx.light({
    name: 'glow',
    at: launchAt,
    dur: Math.min(0.34, postDur * 0.4),
    pos: [0, 0.1],
    color: 'accent',
    intensity: ramp(1.8, 0, ease.out),
    radius: 3.6 * k,
  });

  // ---- 6. Outward ring of soft cloud puffs fanning out left & right and settling back into the bank under gravity.
  if (fx.p.puffCount >= 1) {
    const puffMin = Math.min(0.42, postDur * 0.46);
    const puffMax = Math.min(0.76, postDur - 0.16);
    const ps = fx.p.puffSize * k;
    const halfPuffs = fx.p.puffCount * 0.5 * fx.intensity;
    for (const dirAngle of [0.42, Math.PI - 0.42] as const) {
      const sideX = dirAngle < 1 ? B * 0.42 : -B * 0.42;
      fx.sprites({
        name: 'puffs',
        at: launchAt,
        sprite: 'puff',
        count: halfPuffs,
        emit: 0.08,
        life: [puffMin, Math.max(puffMin + 0.06, puffMax)],
        from: { shape: 'box', w: B * 0.48, h: 0.22, at: [sideX, -0.22] },
        dir: dirAngle,
        spread: 0.85,
        speed: [2.2 * F * k, 4.4 * F * k],
        gravity: 3.2,
        drag: 2.2,
        size: [0.16 * ps, 0.29 * ps],
        sizeOver: keys([0, 0.3], [0.18, 1], [0.68, 0.84], [1, 0]),
        rot: [0, TAU],
        spin: calm ? [-0.6, 0.6] : [-2.4, 2.4],
        alphaOver: pix ? undefined : fade(0.08, 0.32),
        color: ['core', 'primary', 'secondary'],
        glow: 0.18,
      });
    }
  }

  // ---- 7. Wing-beat feathers shaken loose off the arched wing tips and drifting gently down under gravity.
  if (fx.p.featherCount >= 1) {
    const featMin = Math.min(0.42, postDur * 0.46);
    const featMax = Math.min(0.72, postDur - 0.2);
    fx.sprites({
      name: 'feathers',
      at: launchAt + 0.05,
      sprite: 'petal',
      count: fx.p.featherCount * fx.intensity,
      emit: 0.1,
      life: [featMin, Math.max(featMin + 0.06, featMax)],
      from: { shape: 'box', w: W * 1.75, h: 0.42, at: [lean * 0.3, 0.72 + 0.3 * F] },
      dir: UP,
      spread: 2.3,
      speed: [0.8 * F * k, 2.0 * F * k],
      gravity: 1.8,
      drag: 2.0,
      wobble: calm ? undefined : { amp: 0.28, freq: 2.2 },
      size: [0.12 * k, 0.19 * k],
      aspect: [1.7, 2.5],
      sizeOver: keys([0, 0.3], [0.16, 1], [0.74, 0.86], [1, 0]),
      rot: [0, TAU],
      spin: calm ? [-0.8, 0.8] : [-3.5, 3.5],
      alphaOver: pix ? undefined : fade(0.08, 0.28),
      color: ['core', 'accent', 'primary'],
      glow: 0.72,
    });
  }

  // ---- Signals, camera feel and sky-launch sounds.
  fx.signal('launch', launchAt);
  fx.feel({ at: launchAt, shake: 0.18 * Math.min(1.4, F), zoom: 0.03 });

  fx.sound('charge', { at: 0.02, pitch: 1.15, volume: 0.35 });
  fx.sound('whoosh', { at: launchAt, pitch: 0.9 + 0.22 * F, volume: 0.9 });
  fx.sound('rise', { at: launchAt + 0.03, pitch: 1.0 + 0.18 * F, volume: 0.65 });
  if (fx.p.featherCount >= 1) {
    fx.sound('sparkle', { at: launchAt + 0.08, pitch: 1.2, volume: 0.45 });
  }
}

export default defineEffect({
  id: 'weather.pegasus-cloud-gallop',
  title: 'Pegasus Cloud Gallop',
  category: 'weather',
  kind: 'vapour',
  objects: ['cloudBank'],
  source: 'pegasus-cloud-gallop/winged-horse-bank-launch',
  use: 'A winged takeoff off the lip of a cumulus bank: the cloud dips under the crouch, bursts into a scalloped puff ring and sweeping wing vapour arcs, and settles back down. Place at the launch spot on the cloud edge.',
  find: {
    en: ['pegasus', 'cloud gallop', 'winged horse', 'cumulus launch', 'cloud takeoff', 'wing vapour', 'cloud puffs', 'sky leap'],
    zh: ['飞马踏云', '云端起跳', '羽翼气浪', '积云腾空', '云朵奔腾', '天空飞跃'],
  },
  events: ['jump', 'dash', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 2.75,
  center: [0.15, 0.35],
  // At max params: launchForce 1.7 + wingSpan 2.15 + ringRadius 2.25 + bankSize 1.9 + buoyant lift under elements.
  extentMax: 4.9,
  elemental: true,
  params: {
    puffCount: {
      default: 22, min: 0, max: 48,
      about: 'Number of soft cloud puffs bursting outward in a ring on kickoff; 0 for none.',
    },
    launchForce: {
      default: 1.0, min: 0.45, max: 1.7,
      about: 'Strength of the hind-leg kickoff: scales the leap reach, puff burst speed and wing sweep.',
    },
    bankSize: {
      default: 1.48, min: 0.75, max: 1.95,
      about: 'Half-width in units of the cumulus cloud bank beneath the launch.',
    },
    ringRadius: {
      default: 1.55, min: 0.8, max: 2.25,
      about: 'Maximum radius in units of the scalloped cumulus ring expanding around the kickoff.',
    },
    wingSpan: {
      default: 1.55, min: 0.75, max: 2.15,
      about: 'Outward reach in units of the twin arched wing-beat vapour sweeps.',
    },
    crouchTime: {
      default: 0.24, min: 0.08, max: 0.42,
      about: 'Seconds the cumulus lip compresses under the crouch before the kickoff burst.',
    },
    featherCount: {
      default: 12, min: 0, max: 26,
      about: 'Number of drifting feathers shaken loose by the wing downstroke; 0 for none.',
    },
    puffSize: {
      default: 1.0, min: 0.55, max: 1.65,
      about: 'Size multiplier for the bursting cloud puffs.',
    },
  },
  variants: {
    dawnGallop: {
      about: 'A warm rose-gold sunrise launch with wide golden wing sweeps and a rich drift of sunlit feathers.',
      colors: ['#ff9eb5', '#6b4984', '#ffd26a', '#fff6e0'],
      params: { wingSpan: 1.85, featherCount: 20, puffCount: 28, launchForce: 1.15 },
    },
    stormVault: {
      about: 'A forceful thunderhead takeoff with slate-violet clouds, electric cyan wing arcs, heavy kickoff force and a wide cloud ring.',
      colors: ['#7c90d6', '#2e3659', '#4df2ff', '#ffffff'],
      shake: 1.8,
      params: { launchForce: 1.55, ringRadius: 2.05, bankSize: 1.75, puffCount: 36, puffSize: 1.25 },
    },
    gentleHop: {
      about: 'A brisk, compact cloud hop: short crouch, small puffy bank, light wing flick and no feathers or launch trails.',
      speed: 1.3,
      shake: 0.3,
      params: { crouchTime: 0.1, launchForce: 0.65, bankSize: 0.95, ringRadius: 0.95, wingSpan: 0.95, puffCount: 12, featherCount: 0 },
      parts: { launchTrail: { off: true } },
    },
    moonlitGlide: {
      about: 'A serene silver-blue nocturnal glide with a poised crouch, sweeping luminous wings and no ground cloud ring.',
      colors: ['#9cc4ff', '#354978', '#d9f4ff', '#ffffff'],
      speed: 0.78,
      params: { crouchTime: 0.36, wingSpan: 1.95, featherCount: 18, puffCount: 16, launchForce: 0.85 },
      parts: { cloudRing: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
