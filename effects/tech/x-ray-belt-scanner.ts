import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  conveyorBelt,
  conveyorBeltSolid,
  rubberDuckSolid,
  rubberDuckTray,
  securityTraySolid,
  squeakWave,
} from '../../shapes/tech-x-ray-belt-scanner.ts';

type Params =
  | 'bounceHeight'
  | 'rollerSpeed'
  | 'squeakCount'
  | 'beltWidth'
  | 'duckSize'
  | 'scanBeam'
  | 'sparkles'
  | 'scanMotes';

// Two seconds: exact whole frames at 15 fps (toon) and 12 fps (pixel), so the belt and bounce loop cleanly.
const PERIOD = 2;
const OPEN = 0.28;
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Clean solid power-off shrink over the release (0 at stop, 1 at end), gone cleanly by 0.78 with zero ghosting. */
function beltOff(e: number): number {
  if (e < 0.12) return 1 + 0.05 * ease.out(e / 0.12);
  if (e >= 0.78) return 0;
  const s = 1.05 * (1 - ease.in((e - 0.12) / 0.66));
  return s < 0.14 ? 0 : s;
}

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    bounceHeight,
    rollerSpeed,
    squeakCount,
    beltWidth: B,
    duckSize: D,
    scanBeam: beam,
    sparkles,
    scanMotes,
  } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const hop = bounceHeight * (calm ? 0.28 : 1);
  const rollerSpd = calm ? 1 : Math.round(rollerSpeed);
  const squeaks = calm ? 2 : Math.round(squeakCount);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  const shrinkClose = { size: keys([0, 1], [0.34, 0]) };
  const beltCore: Role = own('belt') ? 'primary' : 'core';
  const duckCore: Role = own('duckTray') ? 'primary' : 'core';
  const sqCore: Role = own('squeakWave') ? 'primary' : 'core';

  // Lift the conveyor bed so the steel rollers rest cleanly on y = 0 in the 3D scene.
  // Offset meshes along away so their 30°-down flat silhouette aligns with the upright shapes.
  const height = B * 0.44 + 0.1;
  const beltCenterY = height - 0.1;
  const back = height * (2 - Math.sqrt(3));
  const midZ = -back;
  const duckFrontZ = midZ + 0.148 * D;
  const hopPeriod = PERIOD / squeaks;
  const hopLift = (4 * hop) / hopPeriod;
  const hopGravity = (8 * hop) / (hopPeriod * hopPeriod);

  /** Parabolic rubber-duck hop height at normalised loop phase u (0..1), landing crisply on each roller seam. */
  const hopAt = (u: number): number => {
    const ph = (u * squeaks) % 1;
    // Brief landing squash at ph < 0.14, snappy parabolic hop over 0.14..0.92.
    if (ph < 0.14 || ph > 0.94) return 0;
    const air = (ph - 0.14) / 0.8;
    return 4 * air * (1 - air) * hop;
  };
  /** Squash-and-stretch curve synced to landing and takeoff. */
  const squashAt = (u: number): number => {
    if (calm) return 0;
    const ph = (u * squeaks) % 1;
    if (ph < 0.14) return -0.18 * Math.sin((ph / 0.14) * Math.PI);
    if (ph < 0.34) return 0.15 * Math.sin(((ph - 0.14) / 0.2) * Math.PI);
    return 0;
  };
  /** Squeak light burst peaking right on each bounce takeoff. */
  const squeakAt = (u: number): number => {
    const ph = (u * squeaks) % 1;
    if (ph > 0.45) return 0;
    return Math.exp(-ph * 8.5);
  };
  /** Subtle horizontal rock on the tray as the rollers turn beneath it. */
  const duckX = (u: number): number => (calm ? 0 : 0.12 * Math.sin(u * Math.PI * 2));
  const duckTilt = calm ? 0 : (u: number) => -0.09 * Math.sin(((u * squeaks) % 1) * Math.PI * 2);
  const duckBaseY = 0.08 * D;
  const duckWorldBaseY = height + duckBaseY;

  // ---- 1. Opening roll-in (0..OPEN): solid conveyor deck, rollers, tray, and duck pop smoothly into view.
  const openBeltSize = (u: number) => B * k * (0.32 + 0.68 * ease.outCubic(u));
  const openDuckSize = (u: number) => D * k * (0.28 + 0.72 * ease.outBack(u));
  fx.mesh({
    name: 'belt', loop: false, dur: OPEN, pos: [0, back, beltCenterY], geometry: conveyorBeltSolid,
    size: openBeltSize, variation: 0,
    color: 'secondary', color2: 'accent', color3: beltCore, rim: 0.45, emissive: soft ? 0.18 : 0.04, fallback: 'none',
  });
  fx.shape(conveyorBelt, {
    name: 'belt', facing: 'upright', loop: false, dur: OPEN, pos: [0, beltCenterY, midZ], size: openBeltSize,
    color: 'secondary', color2: 'accent', color3: beltCore, glow: soft ? 0.72 : 0,
    p: { open: 1, speed: rollerSpd, beam: ramp(beam * 0.4, beam, ease.out) },
  });
  fx.mesh({
    name: 'duckTray', loop: false, dur: OPEN, pos: [0, back, duckWorldBaseY], geometry: securityTraySolid,
    size: openDuckSize, variation: 0,
    color: 'secondary', color2: 'primary', color3: duckCore, rim: 0.45, emissive: soft ? 0.16 : 0.04, fallback: 'none',
  });
  fx.mesh({
    name: 'duckTray', loop: false, dur: OPEN, pos: [0, back, duckWorldBaseY], geometry: rubberDuckSolid,
    size: openDuckSize, variation: 0,
    color: 'primary', color2: 'secondary', color3: duckCore, rim: 0.55, emissive: soft ? 0.28 : 0.06, fallback: 'none',
  });
  fx.shape(rubberDuckTray, {
    name: 'duckTray', facing: 'upright', loop: false, dur: OPEN, pos: [0, duckWorldBaseY, duckFrontZ], size: openDuckSize,
    color: 'primary', color2: 'secondary', color3: duckCore, glow: soft ? 0.68 : 0,
    p: { open: 1, squash: 0, squeak: ramp(0.6, 0) },
  });

  // ---- 2. Standing looping belt, hopping 3D rubber duck in bevelled tray, and synced squeak rings.
  fx.mesh({
    name: 'belt', at: OPEN, pos: [0, back, beltCenterY], geometry: conveyorBeltSolid,
    size: B * k, variation: 0,
    color: 'secondary', color2: 'accent', color3: beltCore, rim: 0.45, emissive: soft ? 0.18 : 0.04, fallback: 'none',
    close: { size: beltOff },
  });
  fx.shape(conveyorBelt, {
    name: 'belt', facing: 'upright', at: OPEN, pos: [0, beltCenterY, midZ], size: B * k,
    color: 'secondary', color2: 'accent', color3: beltCore, glow: soft ? 0.72 : 0,
    p: { open: 1, speed: rollerSpd, beam },
    close: { size: beltOff },
  });
  fx.shape(squeakWave, {
    name: 'squeakWave', facing: 'upright', at: OPEN, pos: (u) => [duckX(u), duckWorldBaseY + 0.1, duckFrontZ + 0.05], size: D * 1.36 * k,
    color: 'accent', color2: 'primary', color3: sqCore, glow: soft ? 0.78 : 0,
    p: { open: 1, squeaks },
    close: { size: beltOff },
  });
  fx.mesh({
    name: 'duckTray', at: OPEN, dur: hopPeriod, loop: true, pos: [0, back, duckWorldBaseY], geometry: securityTraySolid,
    size: D * k, variation: 0, speed: 0, lift: hopLift, gravity: hopGravity, tilt: duckTilt,
    color: 'secondary', color2: 'primary', color3: duckCore, rim: 0.45, emissive: soft ? 0.16 : 0.04, fallback: 'none',
    close: { size: beltOff },
  });
  fx.mesh({
    name: 'duckTray', at: OPEN, dur: hopPeriod, loop: true, pos: [0, back, duckWorldBaseY], geometry: rubberDuckSolid,
    size: D * k, variation: 0, speed: 0, lift: hopLift, gravity: hopGravity, tilt: duckTilt,
    color: 'primary', color2: 'secondary', color3: duckCore, rim: 0.55, emissive: soft ? 0.28 : 0.06, fallback: 'none',
    close: { size: beltOff },
  });
  fx.shape(rubberDuckTray, {
    name: 'duckTray', facing: 'upright', at: OPEN,
    pos: (u) => [duckX(u), duckWorldBaseY + hopAt(u), duckFrontZ],
    size: D * k,
    rot: duckTilt,
    color: 'primary', color2: 'secondary', color3: duckCore, glow: soft ? 0.78 : 0,
    p: { open: 1, squash: squashAt, squeak: squeakAt },
    close: { size: beltOff },
  });

  // ---- 3. Tray-edge bounce sparkles arcing outward and downward under real gravity (life 0.5 s divides PERIOD = 2 s).
  const sparkRate = sparkles * fx.intensity;
  if (sparkles >= 0.5) {
    const sparkColor: Role[] = own('sparkles')
      ? ['primary', 'accent']
      : soft ? ['core', 'accent', 'primary'] : ['accent', 'primary'];
    const sparkSizeOver = flat
      ? keys([0, 0.45], [0.18, 1], [0.74, 0.58], [0.78, 0])
      : keys([0, 0.35], [0.18, 1], [0.74, 0.76], [1, 0]);
    const sparkAlpha = flat ? fade(0, 0) : fade(0.06, 0.32);

    fx.sprites({
      name: 'sparkles', sprite: 'flare', rate: sparkRate, life: [0.32, 0.5],
      from: { shape: 'line', from: [-D * 0.58, beltCenterY], to: [D * 0.58, beltCenterY] },
      depthOffset: (p) => midZ + (p.r[3] - 0.5) * 0.9 * D,
      dir: UP, spread: 2.2, speed: calm ? [1.1, 2.0] : [2.0, 3.6],
      gravity: 5.2, drag: 1.5,
      size: pixel ? [0.085, 0.135] : [0.095, 0.16],
      rot: pixel ? 0 : [0, 1.5], spin: calm || pixel ? 0 : [-4, 4],
      sizeOver: sparkSizeOver, alphaOver: sparkAlpha,
      color: sparkColor, glow: 0.95, close: shrinkClose,
    });

    // Cheerful final sparkle pop when the scanner belt stops.
    fx.sprites({
      name: 'sparkles', when: 'stop', sprite: 'flare', count: Math.max(4, Math.round(sparkRate * 0.4)), emit: 0.08,
      life: [0.22, 0.36], from: { shape: 'ring', r: D * 0.45, at: [0, duckWorldBaseY] },
      depthOffset: (p) => midZ + (p.r[3] - 0.5) * 0.95 * D,
      dir: UP, spread: 2.4, speed: calm ? [1.0, 1.8] : [1.8, 3.2], gravity: 4.8, drag: 2.0,
      size: [0.08, 0.13], sizeOver: sparkSizeOver, alphaOver: sparkAlpha,
      color: sparkColor, glow: 0.95,
    });
  }

  // ---- 4. Buoyant scanner motes lifting gently off the belt and X-ray scan beam (life 1 s divides PERIOD = 2 s).
  const moteRate = scanMotes * fx.intensity;
  if (scanMotes >= 0.5) {
    const moteColor: Role[] = own('scanMotes') ? ['primary', 'accent'] : ['accent', 'secondary'];
    const moteSizeOver = flat
      ? keys([0, 0.45], [0.2, 1], [0.74, 0.6], [0.78, 0])
      : keys([0, 0.35], [0.2, 1], [0.76, 0.78], [1, 0]);
    const moteAlpha = flat ? fade(0, 0) : fade(0.1, 0.32);

    fx.sprites({
      name: 'scanMotes', sprite: 'mote', rate: moteRate, life: [0.45, 1.0],
      from: { shape: 'box', w: B * 1.15, h: 0.35, at: [0, height - 0.15] },
      depthOffset: (p) => midZ + (p.r[3] - 0.5) * 0.72 * B,
      dir: UP, spread: 1.2, speed: calm ? [0.35, 0.75] : [0.6, 1.25],
      gravity: -1.6, drag: 1.8, wobble: { amp: calm ? 0.04 : 0.16, freq: 1.7 },
      size: pixel ? [0.07, 0.11] : [0.065, 0.11],
      sizeOver: moteSizeOver, alphaOver: moteAlpha,
      color: moteColor, glow: soft ? 0.85 : 0, close: shrinkClose,
    });
  }

  // ---- 5. Squeak-synced scanner light and playful conveyor/squeak loop audio.
  fx.light({
    name: 'light', at: 0, dur: OPEN, pos: [0, duckWorldBaseY], color: 'accent',
    intensity: ramp(0, 1.05, ease.out), radius: B * 2.2 * k,
  });
  fx.light({
    name: 'light', at: OPEN, pos: [0, duckWorldBaseY], color: 'accent',
    intensity: (u) => 0.8 + 0.55 * squeakAt(u),
    radius: B * 2.2 * k,
    close: { alpha: keys([0, 1], [0.78, 0]) },
  });

  fx.feel({ at: 0.04, shake: 0.05 });
  fx.sound('charge', { loop: true, pitch: 0.82, volume: 0.38 });
  fx.sound('pop', { at: OPEN + 0.02, pitch: 1.45, volume: 0.55 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.25, volume: 0.5 });
}

export default defineEffect({
  id: 'tech.x-ray-belt-scanner',
  title: 'Security X-Ray Belt',
  kind: 'rings',
  objects: ['belt', 'duckTray'],
  category: 'tech',
  source: 'x-ray-belt-scanner/rubber-duck-tray-bounce',
  use: 'A playful airport security X-ray conveyor belt where a rubber duck rides a tray past a sweeping scan line, bouncing at each roller seam with squeak rings and sparkles.',
  find: {
    en: [
      'x-ray belt', 'security scanner', 'conveyor belt', 'rubber duck', 'baggage scanner',
      'airport x-ray', 'tray bounce', 'scan line', 'roller belt', 'squeak sparkles',
    ],
    zh: ['安检传送带', 'X光扫描仪', '小黄鸭', '托盘弹跳', '扫描线', '机场安检', '滚轮传送带'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.35,
  center: [0, 1.06],
  // At max beltWidth (2.6), duckSize (1.35), bounceHeight (0.8), sparkles (36), scanMotes (26).
  extentMax: 3.9,
  elemental: true,
  params: {
    bounceHeight: {
      default: 0.42, min: 0.14, max: 0.8,
      about: 'How high the rubber duck and tray hop above the conveyor belt at each roller seam, in units.',
    },
    rollerSpeed: {
      default: 2, min: 1, max: 4,
      about: 'Conveyor roller tread speed in seamless seam cycles per 2 s loop; rounded to a whole number.',
    },
    squeakCount: {
      default: 3, min: 2, max: 5,
      about: 'Number of roller-seam bounces and squeak light bursts per 2 s loop; rounded to a whole number.',
    },
    beltWidth: {
      default: 1.85, min: 1.1, max: 2.6,
      about: 'Half-width of the security X-ray conveyor belt and roller bed in units.',
    },
    duckSize: {
      default: 1.04, min: 0.55, max: 1.35,
      about: 'Size of the bouncing rubber duck and its security bin tray in units.',
    },
    scanBeam: {
      default: 1, min: 0.3, max: 1.8,
      about: 'Width and glow intensity of the vertical X-ray scan line sweeping over the belt.',
    },
    sparkles: {
      default: 16, min: 0, max: 36,
      about: 'Sparkles thrown off the tray edge per second as it bounces; 0 for none.',
    },
    scanMotes: {
      default: 10, min: 0, max: 26,
      about: 'Luminous scanner motes rising off the belt and scan beam per second; 0 for none.',
    },
  },
  variants: {
    airportClassic: {
      about: 'A bright yellow rubber duck on a slate-grey security tray riding past a vivid cyan X-ray scan beam.',
      colors: ['#ffd43b', '#6d7a8c', '#38e0ff'],
      params: { bounceHeight: 0.48, squeakCount: 3, scanBeam: 1.35, sparkles: 20 },
    },
    xrayNegative: {
      about: 'A high-contrast X-ray monitor look: glowing cyan duck silhouette, deep cobalt belt and coral squeak rings.',
      colors: ['#4ce8ff', '#2b4288', '#ff5c8a'],
      params: { scanBeam: 1.75, rollerSpeed: 3, squeakCount: 4, scanMotes: 20 },
    },
    expressBelt: {
      about: 'A fast frantic conveyor: rapid four-seam roller rumble, high hops and dense tray-edge sparkles.',
      speed: 1.35,
      params: { rollerSpeed: 4, squeakCount: 5, bounceHeight: 0.72, sparkles: 32 },
    },
    gentleGlide: {
      about: 'A slow quiet baggage check: small low hops, soft scan beam and no rising scanner motes.',
      speed: 0.7,
      params: { bounceHeight: 0.2, rollerSpeed: 1, squeakCount: 2, scanBeam: 0.65 },
      parts: { scanMotes: { off: true } },
    },
    trayOnly: {
      about: 'Just the bouncing rubber duck, security tray and squeak rings without the roller conveyor bed underneath.',
      params: { duckSize: 1.15, bounceHeight: 0.55, squeakCount: 3 },
      parts: { belt: { off: true } },
    },
    seamJolt: {
      about: 'A heavy parcel bundle jolting high over each slow roller seam, with two tall hops and warm kraft-and-steel colours.',
      colors: ['#d4894a', '#4b535e', '#ffb347'],
      params: { bounceHeight: 0.8, rollerSpeed: 1, squeakCount: 2, beltWidth: 2.1, duckSize: 1.2, sparkles: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
