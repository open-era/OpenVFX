import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clockDialMarks, clockDancer, clockFloorPool, clockSpotBeam } from '../../shapes/clock-face-dancer.ts';

type Params =
  | 'openAngle' | 'dancerSize' | 'twirls' | 'danceSway'
  | 'spotSize' | 'sparkleCount' | 'sparkleReach' | 'handSpeed';

// One 3 s cycle: 45 drawings at 15 fps and 36 at 12 fps, so the loop closes on a whole drawing in stepped themes.
const PERIOD = 3;
// Dial centre height in world units. The clock body plane sits back by 0.268 x height so that in flat hosts the
// elevated ground-mesh projection (screen y = 0.5 away + 0.866 height) lands on the same screen height as the
// upright cards of the dancer and the spotlight; in the 3D floor view both are at the true height.
const H = 1.3;
const AWAY = 0.268 * H;
const CASE_R = 0.98;
const DIAL_R = 0.76;
const DOOR_R = 0.86;

function circle(r: number, n: number): readonly (readonly [number, number])[] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

// A half of the dial, hinged at its outer rim point (local origin): flat edge at local x = side * r and the curved
// rim bulging back to the hinge. Rotating it about the depth axis folds it open in the plane of the dial face.
function doorHalf(side: 1 | -1, r: number, n: number): readonly (readonly [number, number])[] {
  const out: [number, number][] = [];
  const start = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  for (let i = 0; i <= n; i += 1) {
    const a = start + (i / n) * Math.PI;
    out.push([side * r + Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

const CASE_GEO = { kind: 'extrude', outline: circle(CASE_R, 30), depth: 0.1, bevel: 0.03 } as const;
const PEDESTAL_GEO = { kind: 'extrude', outline: [[-0.52, 0], [0.52, 0], [0.36, 0.34], [-0.36, 0.34]], depth: 0.5, bevel: 0.04 } as const;
const DIAL_GEO = { kind: 'extrude', outline: circle(DIAL_R, 28), depth: 0.022, bevel: 0.008 } as const;
const DOOR_L_GEO = { kind: 'extrude', outline: doorHalf(1, DOOR_R, 16), depth: 0.026, bevel: 0.01 } as const;
const DOOR_R_GEO = { kind: 'extrude', outline: doorHalf(-1, DOOR_R, 16), depth: 0.026, bevel: 0.01 } as const;
const HOUR_GEO = { kind: 'extrude', outline: [[-0.07, 0], [0, 0.055], [0.34, 0.022], [0.42, 0], [0.34, -0.022], [0, -0.055]], depth: 0.024, bevel: 0.008 } as const;
const MINUTE_GEO = { kind: 'extrude', outline: [[-0.06, 0], [0, 0.045], [0.55, 0.016], [0.66, 0], [0.55, -0.016], [0, -0.045]], depth: 0.024, bevel: 0.008 } as const;

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const seedH = fx.rand.next();
  const seedM = fx.rand.next();
  const calmSway = calm ? 0.25 : 1;
  const calmTwirl = calm ? 0.3 : 1;
  const closeSize = (e: number): number => (e >= 0.97 ? 0 : 1 - ease.inCubic(e / 0.97));

  // ---- Timeline over the cycle (u = 0..1): doors fold open, the light blooms, the dancer pops out and twirls,
  // sparkles burst up, then everything folds back inside and the clock waits closed at the seam.
  const openAt = (u: number): number => {
    const a = clamp01((u - 0.05) / 0.26);
    const b = clamp01((u - 0.8) / 0.15);
    return ease.outCubic(a) * (1 - ease.inOut(b));
  };
  const spotOn = (u: number): number => {
    const a = clamp01((u - 0.12) / 0.18);
    const b = clamp01((u - 0.8) / 0.11);
    return ease.outCubic(a) * (1 - ease.inCubic(b));
  };
  const showAt = (u: number): number => ease.outCubic(clamp01((u - 0.22) / 0.16)) * (1 - ease.inCubic(clamp01((u - 0.8) / 0.11)));
  const emergeAt = (u: number): number => ease.outBack(clamp01((u - 0.22) / 0.16)) * (1 - ease.inCubic(clamp01((u - 0.8) / 0.11)));

  // ---- 1. Pool of stage light on the floor under the pedestal
  fx.shape(clockFloorPool, {
    name: 'spotlight',
    space: 'ground',
    pos: [0, 0.45],
    size: [
      (u: number): number => spotOn(u) * 1.8 * p.spotSize * k,
      (u: number): number => spotOn(u) * 0.66 * p.spotSize * k,
    ] as const,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.08 : 0.2,
    p: { solid: flat ? 1 : 0, power: 1.5 },
    close: { size: closeSize },
  });

  // ---- 2. Solid clock prop: extruded pedestal, round case, recessed dial face
  fx.mesh({
    name: 'clockCase',
    geometry: PEDESTAL_GEO,
    size: 1,
    pos: [0, AWAY, 0],
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    emissive: 0.05,
    rim: 0.5,
    fallback: 'none',
    close: { size: closeSize },
  });
  fx.mesh({
    name: 'clockCase',
    geometry: CASE_GEO,
    size: 1,
    pos: [0, AWAY, H],
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    emissive: 0.06,
    rim: 0.55,
    fallback: 'none',
    close: { size: closeSize },
  });
  fx.mesh({
    name: 'dialFace',
    geometry: DIAL_GEO,
    size: 1,
    pos: [0, AWAY - 0.07, H],
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    emissive: 0.1,
    rim: 0.3,
    fallback: 'none',
    close: { size: closeSize },
  });

  // ---- 3. Two dial halves that swing open around rim hinges, folding down and outward like stage shutters
  const doorAngle = (u: number): number => p.openAngle * openAt(u);
  const doorYaw = (u: number): number => 0.22 * openAt(u) * (calm ? 0.5 : 1);
  fx.mesh({
    name: 'doors',
    geometry: DOOR_L_GEO,
    size: 1,
    pos: [-DOOR_R, AWAY - 0.1, H],
    variation: 0,
    rot: (u: number): number => -doorYaw(u),
    tilt: doorAngle,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    emissive: 0.07,
    rim: 0.55,
    fallback: 'none',
    close: { size: closeSize },
  });
  fx.mesh({
    name: 'doors',
    geometry: DOOR_R_GEO,
    size: 1,
    pos: [DOOR_R, AWAY - 0.1, H],
    variation: 0,
    rot: (u: number): number => doorYaw(u),
    tilt: (u: number): number => -doorAngle(u),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    emissive: 0.07,
    rim: 0.55,
    fallback: 'none',
    close: { size: closeSize },
  });

  // ---- 4. Applied dial markings in front of the doors, so the shut clock reads as a clock face and the dial ring
  // stays as a glass face over the opening
  fx.shape(clockDialMarks, {
    name: 'dialFace',
    pos: [0, 1.27, -0.222],
    facing: 'upright',
    size: 0.82,
    color: 'core',
    color2: 'secondary',
    color3: 'primary',
    glow: flat ? 0.05 : 0.15,
    p: { radius: 0.88, ticks: 12 },
    close: { size: closeSize },
  });

  // ---- 5. Clock hands: solid extruded blades turning clockwise in front of the dial markings
  const turnsH = Math.round(p.handSpeed * (calm ? 0.5 : 1));
  const turnsM = Math.round(p.handSpeed * 2 * (calm ? 0.5 : 1));
  const startH = 0.7 + seedH * TAU;
  const startM = 2.2 + seedM * TAU;
  fx.mesh({
    name: 'hands',
    geometry: HOUR_GEO,
    size: 1,
    pos: [0, AWAY - 0.15, H],
    variation: 0,
    tilt: (u: number): number => startH + TAU * turnsH * u,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    emissive: 0.16,
    rim: 0.45,
    fallback: 'none',
    close: { size: closeSize },
  });
  fx.mesh({
    name: 'hands',
    geometry: MINUTE_GEO,
    size: 1,
    pos: [0, AWAY - 0.15, H],
    variation: 0,
    tilt: (u: number): number => startM + TAU * turnsM * u,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    emissive: 0.16,
    rim: 0.45,
    fallback: 'none',
    close: { size: closeSize },
  });

  // ---- 6. Stage spotlight fanning down in front of the dial and behind the dancer
  fx.shape(clockSpotBeam, {
    name: 'spotlight',
    pos: [0, 1.2, -0.12],
    facing: 'upright',
    size: [
      (u: number): number => spotOn(u) * 1.05 * p.spotSize * k,
      (u: number): number => spotOn(u) * 1.1 * p.spotSize * k,
    ] as const,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: flat ? 0.1 : 0.22,
    p: { solid: flat ? 1 : 0, rays: 5, cone: 0.72 },
    close: { size: closeSize },
  });

  // ---- 7. Ballerina drawn upright in front of the dial face, springing forward out of the opening and twirling
  const turnAt = (u: number): number => TAU * p.twirls * calmTwirl * ease.inOut(clamp01((u - 0.3) / 0.56));
  const leanAt = (u: number): number => p.danceSway * calmSway * 0.42 * showAt(u) * Math.sin((u - 0.3) * TAU * 2.2);
  const flareAt = (u: number): number => {
    const s = Math.abs(Math.sin(turnAt(u) * 0.5));
    return 1 + 0.22 * p.danceSway * calmSway * s * showAt(u);
  };
  fx.shape(clockDancer, {
    name: 'dancer',
    facing: 'upright',
    pos: (u: number) => [0, 1.28, -0.16 + 0.19 * showAt(u)] as const,
    size: (u: number): number => p.dancerSize * k * emergeAt(u),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0.03 : 0.04,
    p: { turn: turnAt, lean: leanAt, flare: flareAt },
    close: { size: closeSize },
  });

  // ---- 8. Sparkles bursting through space around the dancer, drifting upward
  fx.field({
    name: 'sparkles',
    sprite: 'spark',
    at: 0.9,
    emit: 0.65,
    count: Math.round(p.sparkleCount * fx.intensity),
    life: [0.45, 0.9],
    from3d: { shape: 'sphere', at: [0, 1.45, 0.06], r: 0.3 * p.sparkleReach },
    speed: [0.25 * p.sparkleReach, 1.0 * p.sparkleReach],
    gravity: -0.75,
    drag: 1.1,
    dragZ: 1.1,
    size: [0.045, 0.1],
    sizeOver: fade(0.08, 0.45),
    aspect: [1, 1.8],
    spin: [-2.2, 2.2],
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.1, 0.5),
    glow: flat ? 0.15 : 0.7,
    close: { size: closeSize },
  });

  fx.sound('tick', { at: 0.05, volume: 0.5 });
  fx.sound('chime', { at: 0.55, volume: 0.55 });
  fx.sound('sparkle', { at: 1.2, volume: 0.45 });
  fx.sound('tick', { at: 2.62, volume: 0.4, pitch: 0.8 });
  if (!calm) fx.feel({ at: 0.38, zoom: 0.008 });
}

export default defineEffect({
  id: 'ambient.clock-face-dancer',
  title: 'Clock Face Dancer',
  category: 'ambient',
  use: 'Play when a great clock face folds open to reveal a ballerina dancing in a spotlight with a burst of sparkles, for stages, magical clocks or reward reveals.',
  find: {
    en: ['clock face opens onto dancer', 'clock face dancer', 'ballerina clock', 'music box dancer', 'dial opens dancer', 'clockwork ballerina'],
    zh: ['钟面打开舞者', '芭蕾舞钟', '音乐盒舞者', '发条芭蕾'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  attack: 0,
  extent: 1.85,
  extentMax: 2.65,
  center: [0, 1.15],
  kind: 'peel',
  objects: ['clockCase', 'dialFace', 'doors', 'hands', 'dancer'],
  elemental: true,
  params: {
    openAngle: { default: 1.62, min: 1.05, max: 1.85, about: 'Angle each half of the dial swings open around its rim hinge, in radians.' },
    dancerSize: { default: 0.76, min: 0.52, max: 0.9, about: 'Half-height of the ballerina figure in effect units.' },
    twirls: { default: 2, min: 0.5, max: 3, about: 'Number of twirls the ballerina makes in the spotlight.' },
    danceSway: { default: 1, min: 0, max: 1.6, about: 'How far the ballerina leans and flares her tutu while dancing; 0 for a still pose.' },
    spotSize: { default: 1, min: 0.65, max: 1.45, about: 'Size of the spotlight beam and the pool of light on the floor.' },
    sparkleCount: { default: 84, min: 18, max: 160, about: 'Number of sparkles bursting around the ballerina.' },
    sparkleReach: { default: 0.85, min: 0.4, max: 1.35, about: 'Spread and flight distance of the sparkles in units.' },
    handSpeed: { default: 1, min: 0, max: 3, about: 'Speed of the clock hands in full turns; 0 freezes them.' },
  },
  variants: {
    toy: {
      about: 'A tiny music-box dancer in a small clock, with few sparkles and fast hands.',
      params: { dancerSize: 0.56, openAngle: 1.15, spotSize: 0.72, sparkleCount: 24, sparkleReach: 0.5, twirls: 1, danceSway: 0.6, handSpeed: 3 },
    },
    grand: {
      about: 'A big stage reveal with a wide spotlight, a large dancer and a dense sparkle shower.',
      params: { dancerSize: 0.88, openAngle: 1.84, spotSize: 1.42, sparkleCount: 150, sparkleReach: 1.3, twirls: 3, danceSway: 1.5, handSpeed: 1.5 },
    },
    midnight: {
      about: 'A cool violet midnight show with a slow, quiet dancer and frozen hands.',
      colors: ['#9b6bff', '#4b32c8', '#ff9bd2'],
      params: { handSpeed: 0, twirls: 1, danceSway: 0.5, spotSize: 1.1, sparkleCount: 40 },
    },
    still: {
      about: 'A restrained pose: the doors barely fold open, the dancer stands still and only a few glints rise.',
      params: { openAngle: 1.05, dancerSize: 0.68, twirls: 0.5, danceSway: 0, spotSize: 0.8, sparkleCount: 20, sparkleReach: 0.55 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
