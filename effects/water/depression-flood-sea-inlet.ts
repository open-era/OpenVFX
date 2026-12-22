import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { inflowFront, sluiceGate, sluiceSeaBand } from '../../shapes/water-depression-flood-sea-inlet.ts';

type Param =
  | 'gateHeight'
  | 'liftSpeed'
  | 'dustPlume'
  | 'gateWidth'
  | 'inflowReach'
  | 'spray'
  | 'foamThickness'
  | 'saltGlints';

/** Total effect duration in seconds. */
const DUR = 2.0;

/**
 * Sea inlet sluice lift: a rim gate rises on twin iron struts, shedding rust-coloured grit from its lower edge
 * to reveal a dark churning band of sea water and unleash a bright foaming inflow front across the basin floor.
 * `calm` is the reduced-motion version: slower smooth hoist, calmer steady water spread and gentle settling dust.
 */
function sluiceLift(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const gH = fx.p.gateHeight;
  const gW = fx.p.gateWidth;
  const reach = fx.p.inflowReach;
  const liftSpeed = fx.p.liftSpeed;
  const foam = fx.p.foamThickness;

  // Timing of the gate hoist inside the 2.0 s window: lift clears early enough for the sea inflow to surge
  // and cleanly settle before 1.82 s, even at the slowest liftSpeed (0.45).
  const liftStart = 0.08;
  const liftDur = clamp01((0.7 / liftSpeed) / DUR) * DUR;
  const liftEnd = Math.min(1.32, liftStart + Math.max(0.32, liftDur));
  // Moment the lower edge clears the sill and sea water begins pouring through.
  const clearAt = liftStart + (liftEnd - liftStart) * 0.14;

  // Gate & sea opening share one padded world box standing on the sill at y = 0 (sill is at uv.y = -0.66).
  // Generous internal uv padding (0.66 instead of 0.86) prevents soft neon halos from ever clipping the quad edge.
  const frameHW = (gW * 0.5 + 0.36) * 1.26 * k;
  const frameHH = (gH * 0.6 + 0.18) * 1.26 * k;
  const frameCY = frameHH * 0.66;
  const openW = clamp01((gW * 0.5 * k) / Math.max(frameHW, 0.2));
  const strutW = clamp01((0.17 * k) / Math.max(frameHW, 0.2));
  const slabH = 0.26;
  // Exact travel of the gate bottom in uv (-0.66 to top gantry - slabFullH), plus +0.04 tuck behind the gate lip
  // so no sliver of background ever shows between the rising gate slab and the revealed sea water band.
  const maxTravel = (0.66 - 0.054 * 1.25) - (-0.66 + slabH * 2.0);

  const gateDur = 1.78;
  const tToU = (sec: number): number => clamp01(sec / gateDur);

  // Smooth hoist curve: 0 seated on sill, 1 hoisted open beneath the gantry.
  const liftCurve = (u: number): number => {
    const t = u * gateDur;
    if (t <= liftStart) return 0;
    if (t >= liftEnd) return 1;
    const f = (t - liftStart) / Math.max(liftEnd - liftStart, 0.05);
    return calm ? ease.smooth(f) : ease.inOut(f);
  };

  // Frame emerges vertically out of the sill (0..0.09 s), holds full height while open, then retracts cleanly into the sill.
  const frameRise = keys([0, 0], [tToU(0.09), 1], [tToU(1.42), 1], [1, 0]);
  const frameAlpha = keys([0, 0], [tToU(0.04), 1], [tToU(1.66), 1], [1, 0]);

  // 1. Dark-to-bright churning sea band revealed behind the rising gate opening.
  const seaStart = clearAt * 0.65;
  const seaDur = Math.max(0.75, 1.74 - seaStart);
  fx.shape(sluiceSeaBand, {
    name: 'seaBand',
    at: seaStart,
    dur: seaDur,
    pos: [0, frameCY],
    size: [frameHW, frameHH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: keys([0, 0], [0.05, 1], [0.9, 1], [1, 0]),
    glow: 0.45,
    p: {
      openW,
      openH: (u) => {
        const t = seaStart + u * seaDur;
        const l = liftCurve(tToU(t));
        return l <= 0.01 ? 0 : l * maxTravel + 0.045;
      },
      foam,
      flow: calm ? 0.38 : 0.95 + 0.3 * liftSpeed,
      close: (u) => {
        const t = seaStart + u * seaDur;
        return frameRise(tToU(t));
      },
    },
  });

  // Soft sea glow behind the sill opening in soft-light themes only.
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'seaBand',
      at: clearAt,
      dur: 1.35,
      pos: [0, 0.24 * k],
      size: [gW * 0.8 * k, gH * 0.52 * k],
      color: 'secondary',
      color2: 'primary',
      alpha: keys([0, 0], [0.18, (calm ? 0.35 : 0.52) * fx.look.edge], [0.7, 0.3 * fx.look.edge], [1, 0]),
      glow: 0.85,
      p: { power: 1.7 },
    });
  }

  // 2. The foaming sea inflow front surging outward over the dry basin floor.
  // Sill is at uv.y = +0.58 inside the padded quad, so pos.y = -0.58 * inflowHH places it flush at y = 0.
  const inflowDur = Math.max(0.95, 1.78 - clearAt);
  const inflowHW = Math.max(reach * 1.18, gW * 0.82) * k;
  const inflowHH = reach * 0.82 * k;
  const inflowWUv = clamp01((gW * 0.5 * k) / Math.max(inflowHW, 0.2));

  fx.shape(inflowFront, {
    name: 'inflow',
    space: 'ground',
    at: clearAt,
    dur: inflowDur,
    pos: [0, -0.58 * inflowHH],
    size: [inflowHW, inflowHH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: keys([0, 0], [0.05, 1], [0.9, 1], [1, 0]),
    glow: 0.48,
    p: {
      reach: ramp(0.08, calm ? 0.84 : 1.0, calm ? ease.out : ease.outCubic),
      recede: keys([0, 0], [0.7, 0], [1, 1]),
      foam,
      width: inflowWUv,
      flow: calm ? 0.35 : 0.95 + 0.25 * liftSpeed,
    },
  });

  // Pair of forward-arcing white foam-crest ribbons hugging the advancing scalloped surge edge.
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'inflow',
      space: 'ground',
      at: clearAt + 0.04,
      dur: Math.min(1.16, inflowDur * 0.78),
      segments: 18,
      path: (s, u) => {
        const spread = ease.outCubic(u) * reach * (calm ? 0.62 : 0.76) * k;
        const angle = side * (0.04 + s * 1.24);
        const rx = gW * 0.34 * k + spread * 0.84;
        const ry = 0.1 * k + spread * 0.68;
        const ripple = calm ? 0 : Math.sin(s * 12 + u * 10) * 0.04 * k;
        return [
          Math.sin(angle) * (rx + ripple),
          -0.02 * k - Math.cos(angle) * (ry + ripple),
        ];
      },
      head: ramp(0.18, 1.0, ease.outCubic),
      tail: keys([0, 0], [0.46, 0.05], [1, 0.98]),
      width: (u) => (0.1 + foam * 0.46) * k * keys([0, 0], [0.14, 1], [0.68, 0.78], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'primary', 'accent'],
      alpha: 0.95,
      glow: 0.65,
    });
  }

  // Secondary leading surf arc skimming just ahead of the crescent on normal motion.
  if (!calm) {
    fx.ribbon({
      name: 'inflow',
      space: 'ground',
      at: clearAt + 0.08,
      dur: Math.min(0.92, inflowDur * 0.62),
      segments: 20,
      path: (s, u) => {
        const spread = ease.outCubic(u) * reach * 0.84 * k;
        const angle = (s - 0.5) * 2.25;
        const rx = gW * 0.36 * k + spread * 0.86;
        const ry = 0.14 * k + spread * 0.7;
        return [Math.sin(angle) * rx, -0.02 * k - Math.cos(angle) * ry];
      },
      head: ramp(0.55, 1.0, ease.outCubic),
      tail: ramp(0.45, 0.0, ease.outCubic),
      width: (u) => (0.065 + foam * 0.32) * k * keys([0, 0], [0.18, 1], [0.68, 0.58], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['primary', 'core', 'primary'],
      alpha: 0.92,
      glow: 0.72,
    });
  }

  // 3. The rising sluice gate assembly on pale iron struts (drawn over the sea band).
  fx.shape(sluiceGate, {
    name: 'gate',
    at: 0,
    dur: gateDur,
    pos: [0, frameCY],
    size: [frameHW, frameHH],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: frameAlpha,
    glow: 0.35,
    p: {
      openW,
      strutW,
      lift: liftCurve,
      slabH,
      rise: frameRise,
      grit: (u) => {
        if (fx.p.dustPlume < 1) return 0;
        const l = liftCurve(u);
        const strength = clamp01(fx.p.dustPlume / 18);
        return clamp01(l * 5.0) * (1 - clamp01((l - 0.6) / 0.4)) * strength * (1 - clamp01((u - 0.72) / 0.14));
      },
    },
  });

  // 4. Rust-coloured grit & dust plume shedding off the rising gate lip and billowing sideways over the rim shoulders.
  const dustCount = fx.p.dustPlume;
  if (dustCount >= 1) {
    const puffScale = k / Math.sqrt(fx.look.chunk);
    // Falling rust-grit shards tumbling straight off the rising gate edge under real gravity.
    fx.sprites({
      name: 'dustPlume',
      sprite: 'shard',
      at: liftStart + 0.02,
      count: Math.round(dustCount * 0.9 * n),
      emit: Math.min(0.64, (liftEnd - liftStart) * 0.85),
      life: [0.42, 0.76],
      from: { shape: 'line', from: [-gW * 0.48 * k, 0.45 * k], to: [gW * 0.48 * k, 0.45 * k] },
      dir: -Math.PI / 2,
      spread: 1.7,
      speed: calm ? [0.4 * k, 1.0 * k] : [0.85 * k, 2.1 * k],
      drag: 1.7,
      gravity: calm ? 2.2 * k : 4.2 * k,
      size: [0.07 * k, 0.13 * k],
      aspect: [1.1, 1.9],
      rot: [0, 6.28],
      spin: calm ? [-0.8, 0.8] : [-3.4, 3.4],
      sizeOver: keys([0, 0.5], [0.14, 1], [0.7, 0.85], [1, 0]),
      alphaOver: fade(0.08, 0.35),
      color: ['accent', 'accent', 'secondary'],
      glow: 0.25,
    });

    // Twin rim dust plumes billowing outward to the left and right shoulders of the sluice, then settling down.
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'dustPlume',
        sprite: 'puff',
        at: liftStart + 0.04,
        count: Math.max(1, Math.round(dustCount * 0.42 * n)),
        emit: Math.min(0.62, (liftEnd - liftStart) * 0.82),
        life: [0.54, 0.88],
        from: { shape: 'line', from: [side * gW * 0.32 * k, 0.08 * k], to: [side * gW * 0.56 * k, 0.26 * k] },
        dir: side > 0 ? 0.15 : Math.PI - 0.15,
        spread: 1.15,
        speed: calm ? [0.45 * k, 1.1 * k] : [0.95 * k, 2.35 * k],
        drag: 2.2,
        gravity: calm ? 0.55 * k : 1.1 * k,
        size: [0.24 * puffScale, 0.44 * puffScale],
        sizeOver: ramp(0.45, 1.25, ease.outCubic),
        rot: [0, 6.28],
        spin: [-0.8, 0.8],
        wobble: { amp: 0.05, freq: 1.6 },
        color: ['accent', 'accent', 'secondary'],
        alpha: 0.82,
        alphaOver: keys([0, 0], [0.16, 1], [0.64, 0.8], [1, 0]),
        glow: 0.18,
      });
    }
  }

  // 5. Turbulent water spray leaping from the sill threshold under real gravity.
  const sprayCount = fx.p.spray;
  if (sprayCount >= 1) {
    const reachScale = clamp01((reach - 1.4) / 2.6);
    const maxV = (2.7 + 1.8 * reachScale) * k;
    fx.sprites({
      name: 'spray',
      sprite: 'spark',
      at: clearAt + 0.03,
      count: Math.round(sprayCount * n),
      emit: calm ? 0.45 : 0.4,
      life: [0.36, 0.7],
      from: { shape: 'line', from: [-gW * 0.42 * k, 0.08 * k], to: [gW * 0.42 * k, 0.08 * k] },
      dir: Math.PI / 2,
      spread: 2.35,
      speed: calm ? [maxV * 0.3, maxV * 0.52] : [maxV * 0.55, maxV],
      drag: 2.2,
      gravity: calm ? 3.8 * k : 7.8 * k,
      size: [0.065 * k, 0.11 * k],
      aspect: calm ? [1.5, 2.2] : [2.1, 3.6],
      sizeOver: keys([0, 0.4], [0.18, 1], [0.7, 0.75], [1, 0]),
      alphaOver: fall(0.42),
      color: ['core', 'primary', 'secondary'],
      glow: 0.82,
    });
  }

  // 6. Bright salt glints & rising mist sparks catching light across the new inflow front.
  const glintCount = fx.p.saltGlints;
  if (glintCount >= 1) {
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at: clearAt + 0.14,
      count: Math.round(glintCount * n),
      emit: 0.58,
      life: [0.34, 0.6],
      from: { shape: 'box', w: Math.min(reach * 1.5, gW * 1.25) * k, h: reach * 0.55 * k, at: [0, -0.32 * reach * k] },
      dir: Math.PI / 2,
      spread: 1.4,
      speed: [0.22 * k, 0.78 * k],
      drag: 2.0,
      gravity: -0.9 * k,
      size: [0.1 * k, 0.185 * k],
      rot: [0, 6.28],
      spin: calm ? [-0.3, 0.3] : [-1.4, 1.4],
      sizeOver: bump(0.32),
      alphaOver: fade(0.16, 0.42),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // Dynamic light over the sill as the bright foaming sea bursts through.
  fx.light({
    name: 'light',
    at: clearAt,
    dur: Math.max(0.8, 1.72 - clearAt),
    pos: [0, 0.2 * k],
    color: 'primary',
    radius: Math.max(gW, reach) * 1.9 * k,
    intensity: keys([0, 0], [0.16, calm ? 1.1 : 2.1], [0.65, 1.1], [1, 0]),
  });

  // Camera feel: heavy mechanical clunk on unseal and surge rumble as water pours through.
  if (!calm) {
    fx.feel({ at: liftStart, shake: 0.28, zoom: 0.02 });
    fx.feel({ at: clearAt + 0.06, shake: 0.22 });
  }

  // Sounds: heavy gate unseal, iron hoist climb, rushing water surge and pattering spray/grit.
  fx.sound('heavy', { at: 0.04, pitch: 0.65, volume: 0.85 });
  fx.sound('rise', { at: liftStart + 0.02, pitch: 0.72, volume: 0.7 });
  fx.sound('whoosh', { at: clearAt + 0.02, pitch: 0.78, volume: 0.9 });
  fx.sound('rain', { at: clearAt + 0.12, pitch: 0.92, volume: 0.62 });
}

export default defineEffect({
  id: 'water.depression-flood-sea-inlet',
  title: 'Sea inlet sluice lift',
  category: 'water',
  kind: 'liquid',
  objects: ['gate'],
  use: 'A heavy rim sluice gate rises on iron struts, shedding rust grit to let a foaming sea inflow surge across a dry basin. Play it centred on the sluice sill.',
  find: {
    en: ['sluice gate', 'sea inlet', 'flood gate', 'basin flood', 'water inflow', 'dam gate', 'spillway', 'sea surge', 'tidal lock'],
    zh: ['水闸开启', '进海闸门', '盆地泄洪', '海水倒灌', '闸门升起', '溢洪道'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DUR,
  extent: 3.1,
  extentMax: 4.9,
  center: [0, 0.25],
  elemental: true,
  source: 'depression-flood-sea-inlet/ketheln-sluice-lift',
  params: {
    gateHeight: { default: 2.0, min: 1.1, max: 3.0, about: 'How high the sluice gate rises on its iron struts above the sill, in units.' },
    liftSpeed: { default: 1.0, min: 0.45, max: 1.8, about: 'How fast the gate hoists open: lower is a slow heavy lift, higher clears the sill quickly.' },
    dustPlume: { default: 22, min: 0, max: 46, about: 'How many rust-coloured grit grains and dust puffs shed off the rising gate edge; 0 for none.' },
    gateWidth: { default: 2.4, min: 1.4, max: 3.6, about: 'Width of the sluice opening between the twin iron struts, in units.' },
    inflowReach: { default: 2.6, min: 1.4, max: 4.0, about: 'How far the foaming sea inflow front spreads across the dry basin floor, in units.' },
    spray: { default: 24, min: 0, max: 52, about: 'How many water spray droplets leap from the turbulent sill as the sea rushes through; 0 for none.' },
    foamThickness: { default: 0.24, min: 0.1, max: 0.45, about: 'Thickness of the bright white foam crest along the sill lip and advancing inflow front.' },
    saltGlints: { default: 14, min: 0, max: 32, about: 'How many bright salt glints and mist sparks catch light over the wet inflow; 0 for none.' },
  },
  variants: {
    stormSurge: {
      about: 'A violent storm sluice release: wide inflow surge, heavy spray and thick foaming crests with stronger shake.',
      colors: ['#26a8ff', '#0b3878', '#9cf4ff'],
      params: { inflowReach: 3.6, spray: 44, foamThickness: 0.4, liftSpeed: 1.5, dustPlume: 32 },
      shake: 1.5,
    },
    rustFlood: {
      about: 'An ancient rusted desert gate: slow heavy hoist shedding thick clouds of ochre grit into mineral-stained water.',
      colors: ['#c98744', '#63351d', '#f2b866'],
      params: { dustPlume: 42, liftSpeed: 0.55, spray: 12, foamThickness: 0.16 },
      speed: 0.85,
    },
    tidalSpillway: {
      about: 'A clean coastal spillway with no grit plume: swift turquoise inflow and bright sparkling sea spray.',
      colors: ['#2ce6d2', '#0f5c8a', '#d8fff9'],
      params: { gateWidth: 3.1, liftSpeed: 1.4, spray: 36, saltGlints: 28 },
      parts: { dustPlume: { off: true } },
    },
    narrowLock: {
      about: 'A compact narrow lock gate: tall vertical hoist with a tight, focused rush of water.',
      scale: 0.74,
      params: { gateWidth: 1.5, gateHeight: 2.8, inflowReach: 1.9, dustPlume: 14 },
    },
    muddySeaSeam: {
      about: 'A surging ochre-brown muddy river plume meeting deep churning blue sea along a frothy white seam with swirling silt.',
      colors: ['#b87c3e', '#593617', '#f0d09c'],
      params: {
        gateWidth: 3.1,
        gateHeight: 2.3,
        liftSpeed: 1.8,
        inflowReach: 3.1,
        foamThickness: 0.28,
        dustPlume: 38,
        spray: 20,
        saltGlints: 16,
      },
      parts: {
        gate: { off: true },
        seaBand: { colors: ['#1690ff', '#06337d', '#c7f0ff'], offset: [0, -0.04], stretch: [1.18, 1] },
        dustPlume: { colors: ['#bd8446', '#69421d', '#ebca94'], speed: 0.75, offset: [0, -0.06], brightness: 1.15 },
        spray: { colors: ['#fff7e6', '#33a3ff', '#cfa06b'] },
        glints: { colors: ['#fff8e8', '#4db8ff', '#d9a870'] },
      },
    },
    whiteWaterFill: {
      about: 'A white-water froth: a fast wide foaming surge fills the basin with thick white crests, heavy leaping spray and no rust grit.',
      colors: ['#eef9ff', '#74bde2', '#ffffff'],
      brightness: 0.89,
      glow: 0.85,
      params: {
        gateWidth: 3.2,
        gateHeight: 1.8,
        liftSpeed: 1.8,
        inflowReach: 4.0,
        spray: 52,
        foamThickness: 0.45,
        saltGlints: 26,
        dustPlume: 0,
      },
      parts: { dustPlume: { off: true }, spray: { size: 1.2 }, glints: { size: 1.1 } },
    },
  },
  build(fx) {
    sluiceLift(fx, false);
  },
  reduced(fx) {
    sluiceLift(fx, true);
  },
});
