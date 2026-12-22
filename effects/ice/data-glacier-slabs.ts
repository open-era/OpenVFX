import { bump, clamp01, defineEffect, ease, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glacierBrassSeal, glacierSealFrostRing, glacierSlabTower } from '../../shapes/ice-data-glacier-slabs.ts';

type Params =
  | 'sealSpeed'
  | 'slabCount'
  | 'veinGain'
  | 'towerScale'
  | 'sealSize'
  | 'frostRing'
  | 'frostCrystals'
  | 'coldMist';

/** Total play duration in seconds (once). */
const DUR = 2.0;

/** Shared builder for normal and reduced-motion (`calm = true`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const scale = fx.p.towerScale * k;
  const slabs = Math.round(fx.p.slabCount);
  const sealSpeed = fx.p.sealSpeed;
  const veinGain = fx.p.veinGain;
  const sealScale = fx.p.sealSize;
  const ringSpread = fx.p.frostRing;

  // Timing choreography (seconds within the 2.0 s play):
  // - open: 0 .. 0.14s (tower & raised seal settle into frame)
  // - press: 0.08 .. pressAt (keeper presses brass seal cleanly onto top slab)
  // - cascade: pressAt .. cascadeEnd (light runs down each slab's inner veins in turn; frost ring settles around seal)
  // - close: closeStart .. endAt (overlays retract first, then tower closes cleanly to 0 -> zero flat-theme ghosts)
  const pressStart = 0.08;
  const pressDur = clamp01((0.32 / sealSpeed) / 0.7) * 0.36 + 0.12;
  const pressAt = Math.min(0.56, pressStart + pressDur);
  const cascadeDur = clamp01((0.68 / sealSpeed) / 1.4) * 0.62 + 0.24;
  const cascadeEnd = Math.min(1.42, pressAt + cascadeDur);
  const closeStart = Math.max(cascadeEnd + 0.12, 1.5);
  const overlayEndAt = closeStart + 0.22;
  const endAt = flat ? 1.84 : 1.92;

  /** Shared quad half-dimensions centred at [0, 0.12*scale] so tower, raised seal & frost ring stay framed with ample border margin. */
  const quadW = Math.max(1.22, 1.5 * scale * Math.max(1, ringSpread * 0.78));
  const quadH = Math.max(1.38, 1.66 * scale);
  const frameY = 0.12 * scale;

  // World coordinates matching shared uv frame (tower y in [-0.76, +0.28], halfW = 0.60):
  const towerBotY = frameY - 0.76 * quadH;
  const towerTopY = frameY + 0.28 * quadH;
  const towerHalfW = 0.6 * quadW;

  /** Seal lift offset (0.24 raised .. 0 pressed flush on top slab). */
  const liftAt = (t: number): number => {
    if (calm) return 0;
    if (t <= pressStart) return 0.24;
    if (t < pressAt) return 0.24 * (1 - ease.inCubic((t - pressStart) / Math.max(0.04, pressAt - pressStart)));
    return 0;
  };

  /** Seal lock impact flash (peaks sharply right at pressAt). */
  const lockFlashAt = (t: number): number => {
    if (t < pressAt - 0.02 || t > pressAt + 0.28) return 0;
    return Math.exp(-(((t - pressAt) / 0.09) ** 2));
  };

  /** Vein light cascade progress 0..1 running top-to-bottom down the slab tower. */
  const cascadeAt = (t: number): number => {
    if (t <= pressAt) return 0;
    if (t >= cascadeEnd) return 1;
    return ease.inOut((t - pressAt) / Math.max(0.05, cascadeEnd - pressAt));
  };

  /** Clean open/close envelope for the slab tower. */
  const towerOpenAt = (t: number): number => {
    if (t <= 0 || t >= endAt) return 0;
    const up = t < 0.14 ? ease.outCubic(t / 0.14) : 1;
    const downStart = closeStart + 0.08;
    const down = t > downStart ? 1 - ease.inCubic((t - downStart) / Math.max(0.05, endAt - downStart)) : 1;
    return clamp01(Math.min(up, down));
  };

  /** Clean open/close envelope for the brass seal (tucks away cleanly ahead of the tower). */
  const sealOpenAt = (t: number): number => {
    if (t <= 0 || t >= overlayEndAt) return 0;
    const up = t < 0.14 ? ease.outCubic(t / 0.14) : 1;
    const down = t > closeStart ? 1 - ease.inCubic((t - closeStart) / Math.max(0.05, overlayEndAt - closeStart)) : 1;
    return clamp01(Math.min(up, down));
  };

  // ---- 1. Stacked glacier slab tower with sequential branching inner light veins ----
  fx.shape(glacierSlabTower, {
    name: 'slabTower',
    at: 0,
    dur: endAt,
    pos: [0, frameY, 0],
    facing: 'upright',
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.07, 1], [(closeStart + 0.08) / endAt, 1], [1, 0]),
    glow: 0.45,
    p: {
      slabs,
      cascade: (u) => cascadeAt(u * endAt),
      veinGain,
      open: (u) => towerOpenAt(u * endAt),
      solid: flat ? 1 : 0,
    },
  });
  // Horizontal 3D slab bevel frames giving each stacked ice block real depth in Z, lighting top-down with the cascade.
  const rectPoint = (s: number, hw: number, hd: number): readonly [number, number] => {
    const p = ((s % 1) + 1) % 1 * 4;
    if (p < 1) return [-hw + 2 * hw * p, hd];
    if (p < 2) return [hw, hd - 2 * hd * (p - 1)];
    if (p < 3) return [hw - 2 * hw * (p - 2), -hd];
    return [-hw, -hd + 2 * hd * (p - 3)];
  };
  const slabStep = (towerTopY - towerBotY) / Math.max(slabs, 1);
  for (let i = 0; i < slabs; i += 1) {
    const rankFromTop = (slabs - 1 - i) / Math.max(slabs, 1);
    const taper = 1 - 0.06 * (i / Math.max(slabs - 1, 1));
    const hw = towerHalfW * taper;
    const hd = hw * 0.30;
    const cy = towerBotY + (i + 0.5) * slabStep;
    const litOf = (t: number): number => clamp01((cascadeAt(t) - rankFromTop * 0.86) / Math.max(1.15 / Math.max(slabs, 1), 0.14));
    fx.ribbon({
      name: 'slabTower',
      at: 0,
      dur: endAt,
      path: (s, u) => {
        const op = towerOpenAt(u * endAt);
        const [rx, rz] = rectPoint(s, hw * op, hd * op);
        const y = frameY + (cy - frameY) * op + Math.max(0.02, slabStep * 0.34) * op;
        return [rx, y, rz];
      },
      width: (u) => {
        const t = u * endAt;
        return (0.028 + 0.024 * litOf(t)) * scale * towerOpenAt(t);
      },
      taper: () => 1,
      color: ['primary', 'accent', 'primary'],
      alpha: (u) => {
        const t = u * endAt;
        const op = towerOpenAt(t);
        if (op <= 0.05) return 0;
        return flat ? 1 : (0.38 + 0.42 * litOf(t)) * op;
      },
      glow: 0.62,
      segments: 8,
    });
  }

  // ---- 2. Side light-vein conduit ribbons racing down the tower flanks in lockstep with the cascade ----
  const ribDur = Math.max(0.2, overlayEndAt - pressAt);
  const ribW = Math.max(0.045, 0.068 * scale * (0.65 + 0.35 * Math.min(veinGain, 1.5)));
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'veinCascade',
      at: pressAt,
      dur: ribDur,
      path: (s, u) => {
        const t = pressAt + u * ribDur;
        const c = cascadeAt(t);
        const y = lerp(towerTopY, lerp(towerTopY, towerBotY, c), s);
        const taper = 1 - 0.06 * (1 - s * c);
        const x = side * (towerHalfW * taper + 0.04 * scale);
        const z = Math.sin(s * Math.PI) * 0.06 * scale;
        return [x, y, z];
      },
      head: (u) => {
        const t = pressAt + u * ribDur;
        return Math.max(0.04, cascadeAt(t));
      },
      tail: (u) => {
        const t = pressAt + u * ribDur;
        if (t <= closeStart) return 0;
        return ease.in((t - closeStart) / Math.max(0.05, overlayEndAt - closeStart));
      },
      width: (u) => {
        const t = pressAt + u * ribDur;
        const closeK = t > closeStart ? 1 - ease.in((t - closeStart) / Math.max(0.05, overlayEndAt - closeStart)) : 1;
        return ribW * (0.75 + 0.45 * lockFlashAt(t)) * closeK;
      },
      taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
      color: own('veinCascade') ? ['primary', 'secondary'] : flat ? 'accent' : ['accent', hot('veinCascade'), 'primary'],
      alpha: flat ? 1 : keys([0, 0.3], [0.1, 0.95], [0.78, 0.85], [1, 0]),
      glow: 0.9,
      segments: 16,
    });
  }

  // ---- 3. Thin crystalline frost ring settling around the locked brass seal on the top slab ----
  const ringDur = Math.max(0.25, overlayEndAt - pressAt);
  const maxRingRx = Math.min(0.84, 0.5 * Math.max(0.55, ringSpread) * (0.82 + 0.18 * sealScale));
  const ringRxAt = (t: number): number => lerp(0.18 * sealScale, maxRingRx, ease.outCubic(clamp01((t - pressAt) / 0.34)));
  const ringOpenAt = (t: number): number =>
    t > closeStart ? 1 - ease.inCubic((t - closeStart) / Math.max(0.05, overlayEndAt - closeStart)) : 1;
  fx.shape(glacierSealFrostRing, {
    name: 'frostRing',
    at: pressAt,
    dur: ringDur,
    pos: [0, frameY, 0],
    facing: 'upright',
    size: [quadW, quadH],
    color: 'primary',
    color2: 'accent',
    color3: hot('frostRing'),
    alpha: flat ? 1 : keys([0, 0.3], [0.1, 0.96], [(closeStart - pressAt) / ringDur, 0.92], [1, 0]),
    glow: 0.78,
    p: {
      radiusX: (u) => ringRxAt(pressAt + u * ringDur),
      ringW: (u) => {
        const t = pressAt + u * ringDur;
        const baseW = 0.026 * (0.78 + 0.22 * Math.min(veinGain, 1.5));
        const flashW = 1 + 0.42 * lockFlashAt(t);
        return baseW * flashW * ringOpenAt(t);
      },
      open: (u) => ringOpenAt(pressAt + u * ringDur),
      solid: flat ? 1 : 0,
    },
  });
  // Horizontal 3D crystalline frost halo resting around the seal atop the glacier stack.
  fx.ribbon({
    name: 'frostRing',
    at: pressAt,
    dur: ringDur,
    path: (s, u) => {
      const t = pressAt + u * ringDur;
      const rx = ringRxAt(t) * quadW;
      const ang = s * TAU;
      return [
        Math.cos(ang) * rx,
        frameY + 0.305 * quadH + Math.sin(ang) * rx * 0.14,
        Math.sin(ang) * rx * 0.65,
      ];
    },
    width: (u) => {
      const t = pressAt + u * ringDur;
      return (0.036 + 0.018 * lockFlashAt(t)) * scale * ringOpenAt(t);
    },
    taper: () => 1,
    color: ['primary', 'accent', hot('frostRing')],
    alpha: (u) => {
      const t = pressAt + u * ringDur;
      const op = ringOpenAt(t);
      return op <= 0.05 ? 0 : flat ? 1 : 0.78 * op;
    },
    glow: 0.78,
    segments: 20,
  });

  // ---- 4. Keeper's brass seal stamp pressing onto the top of the slab tower ----
  fx.shape(glacierBrassSeal, {
    name: 'brassSeal',
    at: 0,
    dur: overlayEndAt,
    pos: [0, frameY, 0],
    facing: 'upright',
    size: [quadW, quadH],
    color: 'accent',
    color2: 'secondary',
    color3: hot('brassSeal'),
    alpha: flat ? 1 : keys([0, 0], [0.08, 1], [closeStart / overlayEndAt, 1], [1, 0]),
    glow: 0.42,
    p: {
      lift: (u) => liftAt(u * overlayEndAt),
      sealScale,
      lockFlash: (u) => lockFlashAt(u * overlayEndAt),
      open: (u) => sealOpenAt(u * overlayEndAt),
      solid: flat ? 1 : 0,
    },
  });
  // 3D octagonal brass medallion collar descending onto the top slab with the keeper's seal.
  fx.ribbon({
    name: 'brassSeal',
    at: 0,
    dur: overlayEndAt,
    path: (s, u) => {
      const t = u * overlayEndAt;
      const op = sealOpenAt(t);
      const r = 0.25 * sealScale * op * quadW;
      const baseY = frameY + (0.30 + liftAt(t)) * op * quadH;
      const ang = s * TAU;
      return [Math.cos(ang) * r, baseY + Math.sin(ang) * r * 0.09, Math.sin(ang) * r * 0.72];
    },
    width: (u) => 0.054 * scale * sealOpenAt(u * overlayEndAt) * (0.8 + 0.3 * sealScale),
    taper: () => 1,
    color: ['secondary', 'accent', hot('brassSeal')],
    alpha: (u) => {
      const op = sealOpenAt(u * overlayEndAt);
      return op <= 0.05 ? 0 : flat ? 1 : 0.88 * op;
    },
    glow: 0.45,
    segments: 12,
  });

  // ---- 5. Crisp frost crystals & ice shards bursting outward when the seal locks ----
  const nCrystals = Math.round(fx.p.frostCrystals * fx.intensity);
  if (nCrystals >= 1) {
    const crysLifeMax = Math.max(0.28, Math.min(0.62, endAt - 0.14 - pressAt));
    fx.sprites({
      name: 'frostCrystals',
      sprite: 'shard',
      count: nCrystals,
      at: pressAt,
      emit: 0.14,
      life: [crysLifeMax * 0.52, crysLifeMax],
      from: { shape: 'line', from: [-towerHalfW * 0.8, towerTopY], to: [towerHalfW * 0.8, towerTopY] },
      depthOffset: (p) => (p.r[3] - 0.5) * towerHalfW * 1.45 * (0.3 + 0.7 * p.u),
      dir: Math.PI * 0.5,
      spread: 2.3,
      speed: calm ? [0.45, 1.0] : [1.0, 2.35],
      drag: 3.0,
      gravity: 3.6,
      size: pixel ? [0.055, 0.088] : [0.06, 0.105],
      aspect: pixel ? [1, 1.35] : [1.4, 2.3],
      rot: pixel ? 0 : 'velocity',
      sizeOver: fall(0.32),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: own('frostCrystals') ? ['primary', 'secondary'] : [hot('frostCrystals'), 'primary', 'accent'],
      glow: 0.85,
    });
  }

  // ---- 6. Cool buoyant frost glints & vault mist motes drifting off the lit slab veins ----
  const nMist = Math.round(fx.p.coldMist * fx.intensity);
  if (nMist >= 1) {
    const mistStart = pressAt + 0.06;
    const mistEmit = Math.max(0.22, cascadeEnd - mistStart + 0.1);
    const mistLifeMax = Math.max(0.26, Math.min(0.48, endAt - 0.12 - mistStart - mistEmit * 0.5));
    fx.sprites({
      name: 'coldMist',
      sprite: 'flare',
      count: nMist,
      at: mistStart,
      emit: mistEmit,
      life: [mistLifeMax * 0.52, mistLifeMax],
      from: { shape: 'box', w: towerHalfW * 1.9, h: towerTopY - towerBotY, at: [0, 0.5 * (towerTopY + towerBotY)] },
      depthOffset: (p) => (p.r[3] - 0.5) * towerHalfW * 1.3 * (0.4 + 0.6 * p.u),
      speed: calm ? [0.1, 0.24] : [0.2, 0.58],
      drag: 2.2,
      gravity: -1.15,
      size: [0.08, 0.145],
      sizeOver: bump(0.35),
      ...(flat ? {} : { alphaOver: bump(0.4) }),
      spin: calm || pixel ? 0 : [-2.2, 2.2],
      color: own('coldMist') ? ['primary', 'secondary'] : [hot('coldMist'), 'accent'],
      glow: 0.92,
    });
  }

  // ---- 7. Vault sealing light ----
  fx.light({
    name: 'light',
    at: 0.04,
    dur: endAt - 0.04,
    pos: [0, 0.1 * quadH],
    color: 'primary',
    intensity: (u) => {
      const t = 0.04 + u * (endAt - 0.04);
      const env = towerOpenAt(t);
      return (0.45 + 0.55 * cascadeAt(t) + 0.65 * lockFlashAt(t)) * env;
    },
    radius: Math.max(2.4, quadH * 1.6),
  });

  // ---- Sounds & camera feel ----
  fx.sound('whoosh', { at: pressStart, pitch: 0.78, volume: 0.65 });
  fx.sound('hit', { at: pressAt, pitch: 1.15, volume: 0.85 });
  fx.sound('sparkle', { at: pressAt + 0.12, pitch: 0.96 + 0.12 * (sealSpeed - 1), volume: 0.75 });
  fx.sound('sparkle', { at: cascadeEnd, pitch: 1.22, volume: 0.55 });
  if (!calm) {
    fx.feel({ at: pressAt, shake: 0.1, zoom: 0.02 });
  }
}

export default defineEffect({
  id: 'ice.data-glacier-slabs',
  title: 'Data Glacier Slabs',
  category: 'ice',
  use: 'A keeper presses a seal onto a stacked tower of translucent ice slabs, sending light cascading down inner veins and settling a crystalline frost ring; place it where a cold archive or seal locks.',
  find: {
    en: ['data glacier', 'ice slabs', 'glacier tower', 'brass seal', 'frost ring', 'vein light', 'ice vault', 'sealing ritual'],
    zh: ['数据冰川石板', '冰板塔封印', '冰霜印环', '光脉级联', '寒冰档案'],
  },
  events: ['checkpoint', 'ui.confirm', 'spawn'],
  timing: 'once',
  duration: DUR,
  extent: 2.15,
  extentMax: 3.1,
  elemental: true,
  source: 'data-glacier-slabs/slab-tower-sealing-ritual',
  params: {
    sealSpeed: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'How briskly the keeper presses the seal onto the top slab and sends light cascading down the tower.',
    },
    slabCount: {
      default: 4,
      min: 3,
      max: 6,
      about: 'Number of translucent ice-data slabs stacked in the vault tower; rounded to a whole number.',
    },
    veinGain: {
      default: 1.0,
      min: 0.35,
      max: 1.85,
      about: 'Brightness and thickness of the branching inner light veins running down each slab.',
    },
    towerScale: {
      default: 1.0,
      min: 0.65,
      max: 1.4,
      about: 'Overall height and width scale of the stacked glacier slab tower and plinth, in units.',
    },
    sealSize: {
      default: 1.0,
      min: 0.6,
      max: 1.5,
      about: 'Diameter and heft of the keeper seal pressed onto the top slab.',
    },
    frostRing: {
      default: 1.0,
      min: 0.45,
      max: 1.7,
      about: 'Outward spread of the thin crystalline frost ring settling around the locked seal.',
    },
    frostCrystals: {
      default: 20,
      min: 0,
      max: 40,
      about: 'Crisp ice shards and frost sparks thrown out as the seal locks onto the top slab; 0 for none.',
    },
    coldMist: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Cool buoyant frost glints and vault mist motes drifting off the glowing slab veins; 0 for none.',
    },
  },
  variants: {
    brassVault: {
      about: 'Classic archive keeper ritual: pale glacier-blue slabs, burnished gold-brass seal, crisp veins and bright frost ring.',
      colors: ['#74d8ff', '#224a78', '#f5c25b', '#ffffff'],
      params: { slabCount: 4, veinGain: 1.35, frostRing: 1.25, frostCrystals: 26 },
    },
    deepArchive: {
      about: 'A tall six-slab midnight cryo stack with intense luminous veins, wide frost ring and slow ceremonial press.',
      colors: ['#5ec4ff', '#1b2c6b', '#a8f0ff'],
      speed: 0.8,
      params: { slabCount: 6, sealSpeed: 0.65, towerScale: 1.3, veinGain: 1.7, frostRing: 1.55 },
    },
    amberThaw: {
      about: 'Warm amber-and-copper heated seal ritual cascading golden light veins rapidly down a compact three-slab stack.',
      colors: ['#ffae42', '#7a3014', '#fff099'],
      speed: 1.3,
      params: { slabCount: 3, sealSpeed: 1.65, veinGain: 1.5, sealSize: 1.35, frostCrystals: 32 },
    },
    emeraldCipher: {
      about: 'Jade-mint cold-storage vault sealing a five-slab crystal tower with bold emerald veins and crisp rising mist.',
      colors: ['#56f0b8', '#155c4e', '#d6ff82'],
      params: { slabCount: 5, veinGain: 1.4, coldMist: 24, frostCrystals: 14 },
    },
    quietLock: {
      about: 'A small, hushed three-slab seal stamp with a narrow frost ring, no flying crystals and no side conduit ribbons.',
      params: { slabCount: 3, towerScale: 0.75, frostRing: 0.6, frostCrystals: 0, coldMist: 6 },
      parts: { veinCascade: { off: true } },
      volume: 0.55,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
