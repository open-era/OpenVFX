import { clamp01, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { jetBridgeTube } from '../../shapes/vehicle-jet-bridge-telescope.ts';

type Params =
  | 'extendSpeed'
  | 'tubeLength'
  | 'lampSpacing'
  | 'tubeHeight'
  | 'railGlow'
  | 'sealPuffs'
  | 'clampSparks'
  | 'railWidth';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
// Total one-shot docking choreography in seconds.
const DUR = 1.6;
// Extra quad margin for soft rings so bloom never clips against quad borders.
const RING_ROOM = 1.25;
// Vertical rotunda drum profile (unit radius 0.30, height -0.32..+0.32) with a bevelled roof cap.
const ROTUNDA_PROFILE: readonly Vec2[] = [
  [0, -0.32],
  [0.3, -0.32],
  [0.3, 0.27],
  [0.27, 0.31],
  [0, 0.31],
];
const ROTUNDA_GEOMETRY = { kind: 'lathe' as const, profile: ROTUNDA_PROFILE, segments: 16 };
const rect = (x0: number, x1: number, y0: number, y1: number): readonly Vec2[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const speed = fx.p.extendSpeed;
  const len = fx.p.tubeLength;
  const lamps = Math.round(fx.p.lampSpacing);
  const hScale = fx.p.tubeHeight;
  const rGlow = fx.p.railGlow;
  const k = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;

  const hot: Role = onLight ? 'accent' : 'core';
  const sparkPaint: readonly Role[] = onLight ? ['accent', 'primary'] : ['core', 'accent'];
  const puffPaint: readonly Role[] = onLight ? ['accent', 'primary'] : ['core', 'accent', 'primary'];
  const dustPaint: readonly Role[] = ['secondary', 'accent', 'primary'];
  const railPaint: readonly Role[] = onLight ? ['secondary', 'accent', 'primary'] : ['secondary', 'accent', 'core'];

  // Subtle per-play apron elevation/angle jitter so different seeds vary cleanly.
  const shiftY = (fx.rand.next() - 0.5) * 0.14;
  const pitch = calm ? 0 : (fx.rand.next() - 0.5) * 0.08;

  // Timing: smooth slide out until dockAt, soft clunk lock + lamp confirmation sweep, then clean exit.
  const dockAt = Math.max(0.26, Math.min(0.84, (0.44 / speed) * DUR));
  const tubeDur = DUR * 0.93;
  const quadW = len * 1.15;
  const quadH = hScale * 1.05;
  // Lift the whole bridge so its wheel bogie rests right on the floor plane (z = 0 in three.js).
  const baseY = shiftY + 0.55 * quadH + 0.04;
  // Right-hand aircraft docking nose world X position when fully extended (leftX = -0.58, nose = -0.58 + 1.38 = +0.80).
  const noseX = 0.8 * quadW;
  const leftX = -0.58 * quadW;
  const noseY = baseY + 0.08 * quadH;
  const bogieY = baseY - 0.48 * quadH;

  // Flat themes enter & exit cleanly by scale (zero semi-transparent grey ghosts or pixel checkers).
  const flatScale = (u: number): number => {
    const enter = 0.35 + 0.65 * ease.outCubic(clamp01(u / 0.1));
    const leave = 1 - ease.inCubic(clamp01((u - 0.78) / 0.16));
    const s = enter * leave;
    return flat && s < 0.28 ? 0 : s;
  };
  const softFade = keys([0, 0], [0.06, 1], [0.76, 1], [0.95, 0], [1, 0]);

  const extAt = (u: number): number => {
    const t = u * tubeDur;
    const p = clamp01(t / Math.max(dockAt, 0.12));
    if (p < 1) return ease.inOut(p);
    // Subtle damped mechanical clunk settle right when the bellows meets the fuselage.
    const after = clamp01((t - dockAt) / 0.2);
    const clunk = calm ? 0 : Math.sin(after * Math.PI * 2) * (1 - after) * 0.035;
    return 1 + clunk;
  };
  const bridgeScale = (u: number): number => (flat ? flatScale(u) : 0.92 + 0.08 * ease.outCubic(clamp01(u / 0.1)));
  const bridgeAlpha = flat ? 1 : softFade;
  const deckMid = 0.08 * quadH;
  const railZ = 0.29 * quadH;
  const bevel = 0.024 * quadH;

  // ---- 1. Apron-light glide streaks catching the upper & lower front rails as the bridge lengthens ----
  const rW = fx.p.railWidth;
  if (rW > 0) {
    const streakDur = Math.min(DUR - 0.22, dockAt + 0.34);
    for (const side of [-1, 1] as const) {
      const yOff = baseY + side * 0.32 * quadH;
      fx.ribbon({
        name: 'railStreaks', at: 0.04, dur: streakDur,
        path: (s, u): Vec3 => {
          const prog = ease.inOut(clamp01((u * streakDur) / Math.max(dockAt, 0.15)));
          const xNow = leftX + 0.15 * quadW + s * (noseX - leftX - 0.18 * quadW) * (0.28 + 0.72 * prog);
          return [xNow, yOff, railZ];
        },
        head: (u) => ease.outCubic(clamp01(u / 0.55)),
        tail: (u) => ease.inCubic(clamp01((u - 0.44) / 0.52)),
        width: (u) => 0.11 * rW * hScale * keys([0, 0], [0.16, 1], [0.72, 0.75], [0.95, 0], [1, 0])(u),
        taper: (s) => Math.sin(s * Math.PI),
        color: railPaint,
        alpha: 0.92,
        glow: soft ? 0.92 : 0,
        segments: 16,
      });
    }
  }

  // ---- 2. Solid 3D telescoping jet bridge (rotunda, 3 nested boxes, bellows canopy, wheel bogie) + detailed front face ----
  const tuck = Math.min(0.14 * quadW, 0.24 * quadH);
  const seg1Len = 0.58 * quadW;
  const seg2Len = 0.52 * quadW;
  const seg3Len = 0.46 * quadW;
  const seg1Slide = (u: number): number => -tuck * (1 - clamp01(extAt(u)));
  const seg2Slide = (u: number): number => lerp(-tuck, 0.5 * quadW, extAt(u));
  const seg3Slide = (u: number): number => lerp(-tuck, 0.83 * quadW, extAt(u));
  const bellowsSlide = (u: number): number => lerp(0.34 * quadW, 1.34 * quadW, extAt(u));
  const bogieSlide = (u: number): number => {
    const reach = lerp(0.38, 1.38, extAt(u));
    return lerp(0.28, reach - 0.24, 0.88) * quadW;
  };
  const hullMesh = {
    at: 0, dur: tubeDur, variation: 0, rot: 0, tilt: pitch,
    size: bridgeScale, alpha: bridgeAlpha,
    color: 'primary' as Role, color2: 'secondary' as Role, color3: 'accent' as Role,
    rim: 0.72, emissive: soft ? 0.26 : 0.1,
    fallback: 'none' as const,
  };
  const hardMesh = {
    at: 0, dur: tubeDur, variation: 0, rot: 0, tilt: pitch,
    size: bridgeScale, alpha: bridgeAlpha,
    color: 'secondary' as Role, color2: 'primary' as Role, color3: 'accent' as Role,
    rim: 0.68, emissive: soft ? 0.18 : 0.08,
    fallback: 'none' as const,
  };

  // Terminal rotunda drum (vertical lathe cylinder with roof rim).
  fx.mesh({
    name: 'bridge', at: 0, dur: tubeDur, variation: 0, rot: 0, tilt: 0,
    pos: [leftX - 0.02 * quadW, 0, noseY],
    geometry: ROTUNDA_GEOMETRY,
    size: (u) => quadH * bridgeScale(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: bridgeAlpha, rim: 0.7, emissive: soft ? 0.2 : 0.08,
    fallback: 'none',
  });
  // Three nested extruded telescoping tunnel sections stepping down in height and depth.
  fx.mesh({
    ...hullMesh, name: 'bridge', pos: [leftX, 0, baseY], radius: seg1Slide,
    geometry: { kind: 'extrude', outline: rect(0, seg1Len, deckMid - 0.29 * quadH, deckMid + 0.29 * quadH), depth: 0.56 * quadH, bevel },
  });
  fx.mesh({
    ...hullMesh, name: 'bridge', pos: [leftX, 0, baseY], radius: seg2Slide,
    geometry: { kind: 'extrude', outline: rect(0, seg2Len, deckMid - 0.245 * quadH, deckMid + 0.245 * quadH), depth: 0.48 * quadH, bevel },
  });
  fx.mesh({
    ...hullMesh, name: 'bridge', pos: [leftX, 0, baseY], radius: seg3Slide,
    geometry: { kind: 'extrude', outline: rect(0, seg3Len, deckMid - 0.2 * quadH, deckMid + 0.2 * quadH), depth: 0.4 * quadH, bevel },
  });
  // Flared rubber docking bellows canopy sliding at the front nose.
  fx.mesh({
    ...hardMesh, name: 'bridge', pos: [leftX, 0, baseY], radius: bellowsSlide,
    geometry: {
      kind: 'extrude',
      outline: rect(-0.085 * quadW, 0.085 * quadW, deckMid - 0.3 * quadH, deckMid + 0.3 * quadH),
      depth: 0.6 * quadH, bevel,
    },
  });
  // Slender hydraulic struts and wheel-bogie axle rolling cleanly on the floor below the front cab.
  const bogieOutline: readonly Vec2[] = [
    [-0.055 * hScale, -0.08 * quadH],
    [0.055 * hScale, -0.08 * quadH],
    [0.055 * hScale, -0.41 * quadH],
    [0.16 * hScale, -0.41 * quadH],
    [0.16 * hScale, -0.52 * quadH],
    [-0.16 * hScale, -0.52 * quadH],
    [-0.16 * hScale, -0.41 * quadH],
    [-0.055 * hScale, -0.41 * quadH],
  ];
  fx.mesh({
    ...hardMesh, name: 'bridge', pos: [leftX, 0, baseY], radius: bogieSlide,
    geometry: { kind: 'extrude', outline: bogieOutline, depth: 0.42 * quadH, bevel: 0.012 * quadH },
  });
  // Detailed front face carrying windows, floor guidance strips, collars and lock sweep (also preserves 2D exactly).
  fx.shape(jetBridgeTube, {
    name: 'bridge', dur: tubeDur, facing: [0, 0, 1], pos: [0, baseY, 0.295 * quadH],
    size: [(u) => quadW * bridgeScale(u), (u) => quadH * bridgeScale(u)],
    rot: pitch,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.52 : 0,
    alpha: bridgeAlpha,
    p: {
      extend: extAt,
      locked: (u) => ease.outCubic(clamp01((u * tubeDur - dockAt) / 0.34)),
      lamps,
      glow: rGlow,
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 3. Crisp docking air-seal lock ring snapping out around the right aircraft nose ----
  const ringDur = Math.min(DUR - 0.14 - dockAt, 0.38);
  const ringSize = 0.62 * hScale;
  const ringFlatW = Math.max(0.085 * chunk, pix ? 0.11 / Math.max(ringSize, 0.35) : 0);
  fx.mesh({
    name: 'dockRing', at: dockAt, dur: ringDur, pos: [noseX, 0, noseY],
    tilt: Math.PI / 2 - 0.34, variation: 0,
    geometry: 'ring3', size: (u) => ringSize * lerp(0.24, 0.94, ease.outCubic(u)),
    color: 'accent', color2: flat ? 'primary' : hot, color3: 'primary',
    alpha: flat ? 1 : keys([0, 0], [0.14, 0.95], [0.76, 0], [1, 0]),
    erode: flat ? keys([0, 0], [0.7, 0], [1, 1]) : 0,
    rim: 0.9, emissive: flat ? 0.2 : 0.85,
    fallback: flat
      ? {
          shape: solidRing,
          spec: {
            at: dockAt, dur: ringDur, pos: [noseX, noseY],
            size: ringSize, color: 'accent', color2: 'primary', glow: 0,
            p: { radius: ramp(0.24, 0.94, ease.outCubic), width: ramp(ringFlatW, 0) },
          },
        }
      : {
          shape: ring,
          spec: {
            at: dockAt, dur: ringDur, pos: [noseX, noseY],
            size: ringSize * RING_ROOM, color: 'accent', color2: hot, glow: 1,
            alpha: keys([0, 0], [0.14, 0.95], [0.76, 0], [1, 0]),
            p: {
              radius: ramp(0.22 / RING_ROOM, 0.92 / RING_ROOM, ease.outCubic),
              width: ramp(0.15 / RING_ROOM, 0.035 / RING_ROOM, ease.out),
              bloom: 0.85,
            },
          },
        },
  });

  // ---- 4. Pressurised bellows-seal air puffs venting up & down when the nose docks ----
  const puffN = Math.round(fx.p.sealPuffs * k);
  if (puffN > 0) {
    const pLife = Math.min(0.42, Math.max(0.2, DUR - 0.16 - dockAt));
    for (const dirY of [UP, DOWN] as const) {
      fx.sprites({
        name: 'sealHiss', at: dockAt, sprite: 'puff', count: Math.max(3, Math.round(puffN * 0.5)), emit: 0.06,
        life: [pLife * 0.55, pLife],
        from: { shape: 'line', from: [noseX - 0.04, noseY - 0.24 * quadH], to: [noseX - 0.04, noseY + 0.24 * quadH] },
        dir: dirY, spread: 0.55, speed: [1.4 * hScale, 2.7 * hScale], gravity: 1.8, drag: 2.5,
        depthOffset: (p) => (p.r[3] - 0.5) * (0.68 * quadH + p.u * 0.45 * hScale),
        size: [0.095 * hScale, 0.165 * hScale],
        sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.35], [0.22, 1], [0.8, 1.2], [1, 0]),
        alpha: pix ? 1 : 0.88, alphaOver: pix ? undefined : fade(0.06, 0.42),
        color: puffPaint, glow: soft ? 0.78 : 0,
      });
    }
  }

  // ---- 5. Metallic docking-latch sparks & bright floor-strip confirmation flares ----
  const sparkN = Math.round(fx.p.clampSparks * k);
  if (sparkN > 0) {
    const sLife = Math.min(0.36, Math.max(0.18, DUR - 0.16 - dockAt));
    fx.sprites({
      name: 'clampSparks', at: dockAt, sprite: 'spark', count: Math.max(4, Math.round(sparkN * 0.65)), emit: 0.05,
      life: [sLife * 0.55, sLife],
      from: { shape: 'line', from: [noseX, noseY - 0.26 * quadH], to: [noseX, noseY + 0.26 * quadH] },
      dir: Math.PI, spread: 2.2, speed: [1.4, 3.0], gravity: 6.5, drag: 2.5,
      depthOffset: (p) => (p.r[3] - 0.5) * (0.64 * quadH + p.u * 0.4),
      size: [0.055 * Math.sqrt(rGlow), 0.095 * Math.sqrt(rGlow)], aspect: [1.8, 3.0], rot: 'velocity',
      sizeOver: pix ? keys([0, 0.6], [0.22, 1], [0.75, 0.7], [1, 0]) : keys([0, 0.4], [0.18, 1], [1, 0]),
      alpha: pix ? 1 : 0.96, alphaOver: pix ? undefined : fade(0.05, 0.42),
      color: sparkPaint, glow: soft ? 1 : 0,
    });
    // Row of bright white-hot floor-strip confirmation glints lighting along the front corridor strip.
    fx.sprites({
      name: 'clampSparks', at: dockAt + 0.04, sprite: 'flare', count: Math.max(4, Math.round(sparkN * 0.35)), emit: 0.14,
      life: [sLife * 0.5, sLife * 0.9],
      from: { shape: 'line', from: [leftX + 0.18 * quadW, baseY - 0.07 * quadH], to: [noseX - 0.15 * quadW, baseY - 0.07 * quadH] },
      dir: UP, spread: 0.6, speed: [0.25, 0.55], gravity: 1.5, drag: 2.2,
      depthOffset: (p) => 0.22 * quadH + (p.r[3] - 0.5) * 0.26 * quadH,
      size: [0.065 * Math.sqrt(rGlow), 0.11 * Math.sqrt(rGlow)],
      sizeOver: pix ? keys([0, 0.5], [0.22, 1], [1, 0]) : keys([0, 0.35], [0.2, 1], [1, 0]),
      alpha: pix ? 1 : 0.95, alphaOver: pix ? undefined : fade(0.06, 0.42),
      color: sparkPaint, glow: soft ? 1 : 0,
    });
  }

  // ---- 6. Rolling wheel-bogie tarmac dust puffs kicked up beneath the moving bridge ----
  // Uses real downward gravity so a game's gravity/wind/floor options naturally steer the dust.
  const dustEmit = Math.max(0.18, dockAt * 0.82);
  const dustLife = Math.min(0.46, Math.max(0.24, DUR - 0.18 - dustEmit));
  fx.sprites({
    name: 'apronDust', at: 0.06, sprite: 'mote', count: Math.max(8, Math.round(14 * k)), emit: dustEmit,
    life: [dustLife * 0.55, dustLife],
    from: { shape: 'line', from: [leftX + 0.3 * quadW, bogieY], to: [noseX - 0.22 * quadW, bogieY] },
    dir: UP + 0.4, spread: 0.85, speed: [0.6, 1.4], gravity: 3.8, drag: 2.0,
    depthOffset: (p) => (p.r[3] - 0.5) * (0.52 * quadH + p.u * 0.3),
    size: [0.055, 0.098],
    sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.35], [0.2, 1], [0.78, 0.7], [1, 0]),
    alpha: pix ? 1 : 0.86, alphaOver: pix ? undefined : fade(0.08, 0.42),
    color: dustPaint, glow: soft ? 0.6 : 0,
  });

  // ---- 7. Apron docking light, soft clunk feel and mechanical docking audio ----
  fx.light({
    name: 'light', at: dockAt, dur: Math.min(DUR - 0.12 - dockAt, 0.5),
    pos: [noseX * 0.65, noseY], color: 'primary',
    intensity: keys([0, 0], [0.15, 1.1 * Math.sqrt(rGlow)], [1, 0]),
    radius: len * 1.8 + 0.8,
  });
  fx.feel({ shake: 0.1, zoom: 0.016 });
  fx.sound('whoosh', { at: 0.04, volume: 0.45 });
  fx.sound('heavy', { at: dockAt, volume: 0.6 });
  fx.sound('sparkle', { at: dockAt + 0.06, volume: 0.45 });
}

export default defineEffect({
  id: 'vehicle.jet-bridge-telescope',
  title: 'Jet Bridge Telescoping',
  category: 'vehicle',
  kind: 'lamprow',
  source: 'jet-bridge-telescope/jet-bridge-outer-tube-extend',
  use: 'A three-section telescoping jet bridge slides out along +x, locking onto an aircraft with a bellows hiss and floor-lamp sweep. Place at an airport gate or sci-fi airlock.',
  find: {
    en: [
      'jet bridge', 'telescoping', 'boarding bridge', 'airlock dock', 'gangway', 'airport gate',
      'docking tube', 'corridor extend', 'bellows seal', 'aircraft dock', 'umbilical',
    ],
    zh: ['登机桥', '廊桥', '伸缩通道', '对接', '机场登机口', '气闸', '密封波纹管'],
  },
  events: ['spawn', 'ui.ready', 'checkpoint'],
  timing: 'once',
  duration: DUR,
  attack: 0.14,
  extent: 2.3,
  extentMax: 3.6,
  elemental: true,
  params: {
    extendSpeed: { default: 1, min: 0.55, max: 1.75, about: 'How briskly the telescoping corridor slides out to meet the aircraft.' },
    tubeLength: { default: 1.62, min: 0.95, max: 2.2, about: 'Extended reach of the telescoping jet bridge along +x, in units.' },
    lampSpacing: { default: 5, min: 2, max: 9, about: 'Number of illuminated floor and window guidance lamps along the corridor.' },
    tubeHeight: { default: 1.24, min: 0.75, max: 1.6, about: 'Vertical thickness of the corridor tunnel, bellows and rotunda.' },
    railGlow: { default: 1, min: 0.3, max: 2, about: 'Brightness of the apron rail light, guidance lamps and lock confirmation sweep.' },
    sealPuffs: { default: 16, min: 0, max: 40, about: 'Pressurised air puffs venting from the rubber bellows seal on dock; 0 for none.' },
    clampSparks: { default: 14, min: 0, max: 36, about: 'Metallic lock-click glints snapping off the docking latches; 0 for none.' },
    railWidth: { default: 1, min: 0, max: 2, about: 'Width of the apron-light glide streaks along the upper and lower rails; 0 for none.' },
  },
  variants: {
    amberApron: {
      about: 'A dusk airport boarding bridge with steel hull, warm amber floor strips and a crisp seal hiss.',
      colors: ['#9fb6c9', '#3f5166', '#ffb43b'],
      glow: 1.2,
      params: { lampSpacing: 6, railGlow: 1.55, sealPuffs: 24 },
    },
    starportAirlock: {
      about: 'A long, fast-extending orbital docking umbilical in glowing cyan and magenta with bright clamp sparks.',
      colors: ['#45e8ff', '#312678', '#ff54c9'],
      speed: 1.25,
      params: { tubeLength: 1.9, extendSpeed: 1.45, clampSparks: 32, railWidth: 1.6 },
    },
    heavyCargo: {
      about: 'A wide, slow-moving industrial freight gangway venting heavy bellows pressure puffs on lock.',
      colors: ['#e0883a', '#4a3a30', '#ffe473'],
      speed: 0.78,
      params: { tubeHeight: 1.4, extendSpeed: 0.68, sealPuffs: 36, lampSpacing: 4 },
    },
    nightStand: {
      about: 'A quiet midnight gate docking in deep navy and silver with no sparks or glide streaks.',
      colors: ['#7aa4d6', '#24344d', '#d6ecff'],
      speed: 0.85,
      params: { clampSparks: 0, railWidth: 0, sealPuffs: 10, lampSpacing: 7 },
    },
    shortGate: {
      about: 'A compact regional commuter jet bridge snapping briskly onto a nearby cabin door.',
      speed: 1.3,
      params: { tubeLength: 0.95, tubeHeight: 0.8, lampSpacing: 3, sealPuffs: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
