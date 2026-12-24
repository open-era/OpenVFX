import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { brassLantern, flagstoneRing, lanternFlare, syncHalo } from '../../shapes/light-backup-sync-pulse.ts';

type Params =
  | 'flareSize'
  | 'emberCount'
  | 'lanternScale'
  | 'ringRadius'
  | 'emberLift'
  | 'raySpikes'
  | 'syncSegments'
  | 'steadyHold';

// 1.8 s total: 27 frames at 15 fps (toon), ~21.6 at 12 fps (pixel) — time for the wake flare, rising & settling embers, and calm steady glow.
const DURATION = 1.8;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
const RING_ROOM = 1.15;

/** Shared builder for normal and reduced-motion (`calm`) modes so the two stay visually aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const ls = fx.p.lanternScale * (0.86 + 0.14 * k);
  const flareR = fx.p.flareSize * k;
  const ringR = fx.p.ringRadius * (0.85 + 0.15 * k);
  const emberCount = fx.p.emberCount;
  const lift = fx.p.emberLift;
  // Round spikes to an even whole number (4, 6, or 8) for crisp symmetric star rays.
  const spikes = Math.max(4, Math.min(8, Math.round(fx.p.raySpikes / 2) * 2));
  const segments = Math.max(3, Math.min(10, Math.round(fx.p.syncSegments)));
  const steady = fx.p.steadyHold;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Vertical anchor coordinates: lantern stands on the flagstones at baseY, wick sits inside the glass chamber.
  const baseY = -0.34 * ls;
  const lanternY = 0.2 * ls;
  const wickY = 0.16 * ls;
  const lanternSize = 0.78 * ls;

  // ---- 1. Ground flagstone sync ripple and settled ember ring (`ring`, space: 'ground').
  const waveDur = calm ? 0.44 : 0.48;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring',
      at: 0.03,
      dur: waveDur,
      space: 'ground',
      pos: [0, baseY],
      size: ringR,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: calm ? ramp(0.45, 0.75, ease.out) : ramp(0.2, 0.94, ease.outCubic),
        width: ramp(0.13 * Math.sqrt(chunk), 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring',
      at: 0.03,
      dur: waveDur,
      space: 'ground',
      pos: [0, baseY],
      size: ringR * RING_ROOM,
      color: 'accent',
      color2: 'core',
      alpha: keys([0, 0.4], [0.16, 0.92], [1, 0]),
      glow: 0.9,
      p: {
        radius: (u) => (calm ? 0.45 + 0.3 * ease.out(u) : 0.2 + 0.74 * ease.outCubic(u)) / RING_ROOM,
        width: ramp(0.13 / RING_ROOM, 0.025 / RING_ROOM, ease.out),
        bloom: 0.88,
      },
    });
  }

  // Settled soft light ring on the flagstones around the lantern base, holding warmly then closing cleanly with no dotted tail.
  fx.shape(flagstoneRing, {
    name: 'ring',
    at: 0.14,
    dur: flat ? 1.34 : 1.48,
    space: 'ground',
    pos: [0, baseY],
    size: ringR * (flat ? 1 : 1.08),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.16, 0.55 + 0.4 * steady], [0.76, 0.45 + 0.35 * steady], [1, 0]),
    glow: 0.7 * steady,
    p: {
      radius: flat ? keys([0, 0.48], [0.16, 0.78], [0.84, 0.78], [1, 0.56]) : ramp(0.55, 0.78, ease.outCubic),
      width: flat
        ? keys([0, 0.08 * Math.sqrt(chunk)], [0.16, 0.145 * Math.sqrt(chunk)], [0.84, 0.115 * Math.sqrt(chunk)], [0.96, 0], [1, 0])
        : keys([0, 0.08], [0.2, 0.15], [0.82, 0.11], [1, 0.03]),
      pool: flat ? 0 : 0.22 * steady,
      bloom: 0.85 * steady,
    },
  });

  // ---- 2. Warm wake flare (`flare`): drawn behind the brass lantern so the silhouette stands crisp against the burst.
  const flareDur = calm ? 0.6 : 0.64;
  if (soft) {
    fx.shape(glow, {
      name: 'flare',
      dur: 0.82,
      pos: [0, wickY],
      size: flareR * 1.34,
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0.48], [0.14, 0.84], [0.5, 0.34 + 0.24 * steady], [1, 0]),
      p: { radius: 1, power: 2.0 },
    });
  }
  const rawFlareScale = calm
    ? (flat ? keys([0, 0.82], [0.68, 0.86], [1, 0]) : keys([0, 0.82], [0.68, 0.9], [1, 0.48]))
    : (flat
      ? keys([0, 0.58], [0.16, 1.06], [0.38, 0.92], [0.76, 0.7], [1, 0])
      : keys([0, 0.58], [0.16, 1.08], [0.38, 0.92], [1, 0.5]));
  fx.shape(lanternFlare, {
    name: 'flare',
    dur: flareDur,
    pos: [0, wickY],
    size: (u) => {
      const sc = rawFlareScale(u);
      return flat && sc < 0.26 ? 0 : (flareR / 0.85) * sc;
    },
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.72], [0.14, 0.98], [0.52, 0.74], [1, 0]),
    glow: 0.95,
    p: {
      radius: 0.85,
      spikes,
      inner: flat ? 0.24 : 0.22,
      bloom: 1,
    },
  });

  // ---- 3. Segmented backup-sync halo (`syncArc`): crisp segmented sync ring framing the lantern chamber.
  const syncR = Math.max(0.76 * ls, Math.min(1.12, flareR * 0.74));
  fx.shape(syncHalo, {
    name: 'syncArc',
    at: 0.08,
    dur: flat ? 1.12 : 1.2,
    pos: [0, wickY],
    size: syncR * (flat ? 1 : 1.08),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : keys([0, 0.22], [0.14, 0.94], [0.76, 0.74], [1, 0]),
    glow: 0.84,
    p: {
      radius: 0.78,
      width: flat
        ? keys([0, 0.085 * Math.sqrt(chunk)], [0.18, 0.12 * Math.sqrt(chunk)], [0.8, 0.105 * Math.sqrt(chunk)], [0.95, 0], [1, 0])
        : keys([0, 0.08], [0.18, 0.115], [0.82, 0.088], [1, 0.02]),
      segments,
      progress: calm ? 1 : keys([0, 0.22], [0.46, 1], [1, 1]),
      spin: calm ? 0 : ramp(0, 0.35, ease.outCubic),
      bloom: 0.85,
    },
  });

  // ---- 4. Brass checkpoint lantern (`lantern`): stands crisp in front of the flare, settles to a steady glow, closes cleanly.
  const rawLanternOpen = calm
    ? keys([0, 0.92], [0.84, 0.95], [1, flat ? 0 : 0.7])
    : (flat
      ? keys([0, 0.76], [0.1, 1.04], [0.22, 1], [0.84, 1], [1, 0])
      : keys([0, 0.76], [0.1, 1.04], [0.22, 1], [0.86, 1], [1, 0.68]));
  fx.shape(brassLantern, {
    name: 'lantern',
    dur: flat ? 1.54 : 1.66,
    pos: [0, lanternY],
    size: lanternSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : keys([0, 0.82], [0.08, 1], [0.78, 0.95], [1, 0]),
    glow: 0.78 * (0.5 + 0.5 * steady),
    p: {
      glowAmt: keys([0, 1], [0.22, 1], [0.55, 0.45 + 0.55 * steady], [1, 0.25]),
      flame: keys([0, 1], [0.18, 1.15], [0.48, 0.45 + 0.55 * steady], [1, 0.35]),
      open: (u) => {
        const s = rawLanternOpen(u);
        return flat && s < 0.28 ? 0 : s;
      },
      bloom: 0.95,
    },
  });
  fx.light({
    name: 'lantern',
    dur: 1.62,
    pos: [0, wickY],
    color: 'primary',
    intensity: keys([0, 1.9], [0.2, 1.6], [0.5, 0.65 + 0.7 * steady], [0.82, 0.55 + 0.55 * steady], [1, 0]),
    radius: (ringR + flareR) * 1.9,
  });

  // ---- 5. Buoyant rising embers and settling flagstone sparks (`embers`): real negative & positive gravity for world forces.
  if (emberCount >= 1) {
    const riseCount = Math.max(2, Math.round(emberCount * 0.55 * fx.intensity));
    const settleCount = Math.max(2, Math.round(emberCount * 0.45 * fx.intensity));
    const pixSize = keys([0, 0.58], [0.15, 1], [0.76, 0.85], [1, 0]);

    // Thin embers lifting from the wick and drifting upward past the brass cap (buoyant negative gravity).
    fx.sprites({
      name: 'embers',
      at: 0.04,
      sprite: 'spark',
      count: riseCount,
      emit: 0.42,
      life: [0.55, 0.95],
      from: { shape: 'disc', r: 0.16 * ls, at: [0, wickY + 0.14 * ls] },
      dir: UP,
      spread: 0.95,
      speed: calm ? [0.45 * lift, 0.85 * lift] : [0.9 * lift, 1.65 * lift],
      gravity: -1.85 * lift,
      drag: 1.55,
      size: [0.055, 0.088],
      aspect: calm ? [1.5, 2.2] : [2.2, 3.6],
      sizeOver: pix ? pixSize : keys([0, 0.4], [0.15, 1], [0.78, 0.82], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      wobble: calm ? undefined : { amp: 0.08, freq: 1.6 },
      color: ['core', 'primary', 'accent'],
      glow: 0.95,
    });

    // Warm sparks arcing outward from above the lantern and settling downward toward the flagstone ring (positive gravity).
    fx.sprites({
      name: 'embers',
      at: 0.18,
      sprite: 'mote',
      count: settleCount,
      emit: 0.46,
      life: [0.5, 0.86],
      from: { shape: 'ring', r: ringR * 0.58, at: [0, lanternY + 0.32 * ls] },
      dir: DOWN,
      spread: 1.4,
      speed: calm ? [0.22, 0.48] : [0.45, 0.98],
      gravity: 3.0,
      drag: 1.8,
      size: [0.06, 0.1],
      sizeOver: pix ? pixSize : keys([0, 0.35], [0.18, 1], [0.76, 0.82], [1, 0.12]),
      alphaOver: pix ? undefined : fade(0.1, 0.38),
      wobble: calm ? undefined : { amp: 0.06, freq: 1.4 },
      color: ['accent', 'secondary'],
      glow: 0.88,
    });
  }

  // ---- 6. Tactile feel and checkpoint save chime.
  fx.feel({ shake: 0.08, zoom: 0.02 });
  fx.sound('sparkle', { at: 0.02, pitch: 1.05, volume: 0.65 });
  fx.sound('coin', { at: 0.48, pitch: 0.92, volume: 0.38 });
}

export default defineEffect({
  id: 'light.backup-sync-pulse',
  title: 'Backup Sync Pulse',
  category: 'light',
  kind: 'glow',
  objects: ['lantern'],
  use: 'A save point or backup sync completes: a small brass checkpoint lantern wakes with a warm flare, orbits a sync ring, lifts thin embers from the wick and settles a soft light ring on the flagstones.',
  source: 'backup-sync-pulse/brass-checkpoint-lantern-flare',
  find: {
    en: ['backup', 'sync pulse', 'save point', 'checkpoint lantern', 'brass lantern', 'autosave', 'save glow', 'flagstone ring', 'embers'],
    zh: ['存档灯笼', '同步脉冲', '检查点', '自动保存', '备份同步', '余烬光环'],
  },
  events: ['checkpoint', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  // At max ringRadius=2.05, lanternScale=1.4, emberLift=1.6, ground ring reaches y=-2.82 and buoyant embers reach y=+2.72.
  extentMax: 3.25,
  elemental: true,
  params: {
    flareSize: { default: 1.05, min: 0.55, max: 1.65, about: 'Radius of the warm wake flare bursting from the lantern wick, in units.' },
    emberCount: { default: 22, min: 0, max: 48, about: 'Thin embers lifting from the wick and settling toward the flagstones; 0 for none.' },
    lanternScale: { default: 0.95, min: 0.6, max: 1.4, about: 'Overall scale of the brass checkpoint lantern body.' },
    ringRadius: { default: 1.35, min: 0.75, max: 2.05, about: 'Radius of the soft light ring settling on the flagstones around the lantern, in units.' },
    emberLift: { default: 1.0, min: 0.5, max: 1.6, about: 'How high the thin buoyant embers drift above the lantern cap.' },
    raySpikes: { default: 4, min: 4, max: 8, about: 'Number of radial light rays in the wake flare; rounded to an even whole number (4, 6 or 8).' },
    syncSegments: { default: 6, min: 3, max: 10, about: 'Segmented progress ticks in the sync halo encircling the lantern; rounded to a whole number.' },
    steadyHold: { default: 0.75, min: 0.35, max: 1.0, about: 'Warm steady glow held by the lantern and flagstone ring after the wake flare subsides.' },
  },
  variants: {
    amberHearth: {
      about: 'A warm trailside brass lantern: rich amber-gold flare, generous rising embers and a long calm checkpoint glow.',
      colors: ['#ffb32c', '#9c5211', '#ffe58f'],
      params: { flareSize: 1.25, emberCount: 32, steadyHold: 1.0, ringRadius: 1.55 },
    },
    cloudSync: {
      about: 'A crisp cool-cyan cloud save pulse: fast eight-segment sync halo, compact lantern and brisk sparks.',
      colors: ['#38e8ff', '#16537e', '#b8f7ff'],
      speed: 1.3,
      params: { syncSegments: 8, raySpikes: 8, lanternScale: 0.8, flareSize: 0.9, emberCount: 16 },
    },
    shrineBeacon: {
      about: 'A grand emerald shrine checkpoint: tall lantern, wide flagstone ring and a high fountain of luminous embers.',
      colors: ['#4ade80', '#166534', '#fef08a'],
      params: { lanternScale: 1.32, ringRadius: 1.9, flareSize: 1.5, emberCount: 42, emberLift: 1.45 },
    },
    quietSave: {
      about: 'A subtle autosave marker: small soft flare with no rising embers and the orbiting sync ring switched off.',
      scale: 0.78,
      params: { flareSize: 0.65, emberCount: 0, ringRadius: 0.95, steadyHold: 0.55 },
      parts: { syncArc: { off: true } },
    },
    crimsonAlert: {
      about: 'A high-priority backup warning lantern: deep ruby-coral flare, bold six-ray burst and wide pulse across the stones.',
      colors: ['#ff4d5a', '#7f1d2a', '#ffd166'],
      params: { raySpikes: 6, flareSize: 1.4, ringRadius: 1.75, syncSegments: 4, emberCount: 28 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
