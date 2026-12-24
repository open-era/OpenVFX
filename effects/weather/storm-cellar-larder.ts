import { bump, clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { cellarPickleJar, jarRainCloud } from '../../shapes/weather-storm-cellar-larder.ts';

type Params =
  | 'dropCount'
  | 'jarClarity'
  | 'settleSpeed'
  | 'jarScale'
  | 'cloudSize'
  | 'cloudSway'
  | 'waterLevel'
  | 'wallMist';

/** Seamless loop period: 2.0 s is an exact integer frame count at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 2.0;
/** Clean release duration after stop(). */
const RELEASE = 0.48;
const TAU = Math.PI * 2;

/** Closing size envelope over release (0 at stop, 1 at end). */
function closeScale(e: number): number {
  return 1 - ease.in(clamp01(e / 0.72));
}

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * In `calm`, the rain cloud hovers calmly inside the jar with slower, gentler droplets and soft ripples.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const rainRate = fx.p.dropCount;
  const clarity = fx.p.jarClarity;
  const speedS = fx.p.settleSpeed;
  const jScale = fx.p.jarScale;
  const cSize = fx.p.cloudSize;
  const cSway = fx.p.cloudSway * (calm ? 0.35 : 1);
  const wLevel = fx.p.waterLevel;
  const mistRate = fx.p.wallMist;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hotCore: Role = fx.look.backdrop === 'light' && !fx.recoloured() ? 'gold' : 'core';

  // Layout geometry (world units)
  const jarW = 1.08 * jScale * k;
  const jarH = 1.38 * jScale * k;
  const jarCenterY = 0.06 * k;
  const shelfY = jarCenterY - jarH * 0.66;
  // Waterline world Y matching cellarPickleJar poolTopY = mix(-0.60, -0.14, wLevel)
  const poolTopUvY = -0.60 + (-0.14 - -0.60) * wLevel;
  const waterWorldY = jarCenterY + poolTopUvY * jarH;
  const cloudBaseY = jarCenterY + 0.12 * jarH;
  const innerHalfW = jarW * 0.44;

  // Clean close envelopes (flat themes cut alpha strictly after size hits 0 to avoid pixel closing dither)
  const shapeClose = flat
    ? { size: (e: number) => (closeScale(e) < 0.14 ? 0 : closeScale(e)), alpha: keys([0, 1], [0.70, 1], [0.76, 0]) }
    : { size: closeScale, alpha: keys([0, 1], [0.65, 0.3], [0.85, 0]) };
  const particleClose = {
    size: closeScale,
    alpha: flat ? keys([0, 1], [0.68, 1], [0.74, 0]) : keys([0, 1], [0.62, 0.3], [0.82, 0]),
  };

  // ---- 1. Cellar shelf glass-jar base ring & refracted puddle light (space: 'ground')
  const shelfW = jarW * 1.15;
  const shelfH = jarW * 0.44;
  if (soft) {
    fx.shape(glow, {
      name: 'shelfPool',
      space: 'ground',
      dur: PERIOD,
      pos: [0, shelfY - 0.02 * k],
      size: [shelfW * 1.18, shelfH * 1.25],
      color: own('shelfPool') ? 'primary' : 'secondary',
      color2: own('shelfPool') ? 'secondary' : 'accent',
      glow: 0.72,
      alpha: (u) => (0.45 + 0.14 * Math.sin(TAU * u)) * fx.look.edge,
      p: { power: 1.7 },
      close: shapeClose,
    });
  }
  const ringShape = flat ? solidRing : ring;
  fx.shape(ringShape, {
    name: 'shelfPool',
    space: 'ground',
    dur: PERIOD,
    pos: [0, shelfY],
    size: [shelfW, shelfH],
    color: own('shelfPool') ? 'primary' : 'secondary',
    color2: own('shelfPool') ? 'secondary' : 'accent',
    glow: soft ? 0.62 : 0.05,
    alpha: flat ? 1 : 0.85,
    p: flat
      ? { radius: 0.72, width: 0.12 * chunk }
      : { radius: 0.72, width: 0.095, bloom: 0.65 },
    close: shapeClose,
  });

  // ---- 2. Quart preserving glass jar with metal lid, curved sheen and bottom rainwater pool
  fx.shape(cellarPickleJar, {
    name: 'pickleJar',
    dur: PERIOD,
    pos: [0, jarCenterY],
    size: [jarW, jarH],
    color: 'primary',
    color2: 'secondary',
    color3: own('pickleJar') ? 'primary' : 'accent',
    glow: soft ? 0.66 : 0.06,
    alpha: flat ? 1 : 0.94,
    p: {
      clarity,
      water: wLevel,
      phase: (u) => u,
      open: 1,
    },
    close: shapeClose,
  });

  // ---- 3. Two rhythmic elliptical raindrop ripples expanding on the jar's rainwater surface (space: 'ground')
  const rippleSpecs: readonly { offset: number; xOff: number }[] = [
    { offset: 0, xOff: -innerHalfW * 0.35 },
    { offset: 0.5, xOff: innerHalfW * 0.32 },
  ];
  for (const rs of rippleSpecs) {
    fx.shape(ringShape, {
      name: 'waterRipples',
      space: 'ground',
      dur: PERIOD,
      pos: [rs.xOff, waterWorldY],
      size: [innerHalfW * 1.02, innerHalfW * 0.36],
      color: own('waterRipples') ? 'primary' : 'accent',
      color2: own('waterRipples') ? 'secondary' : hotCore,
      glow: soft ? 0.92 : 0.08,
      alpha: (u) => {
        const lu = (u + rs.offset) % 1;
        return flat ? (lu < 0.72 ? 1 : 0) : keys([0, 0.9], [0.25, 0.78], [0.78, 0], [1, 0])(lu);
      },
      p: flat
        ? {
            radius: (u) => 0.16 + 0.68 * ease.out(((u + rs.offset) % 1) / 0.75),
            width: (u) => 0.14 * chunk * keys([0, 1], [0.68, 0], [1, 0])((u + rs.offset) % 1),
          }
        : {
            radius: (u) => 0.16 + 0.68 * ease.out(((u + rs.offset) % 1) / 0.8),
            width: (u) => 0.11 * (1 - clamp01(((u + rs.offset) % 1) / 0.82) * 0.75),
            bloom: 0.7,
          },
      close: shapeClose,
    });
  }

  // ---- 4. Steady raindrops falling from the captive cloud belly into the bottom pool (exact ballistic containment!)
  if (rainRate >= 1) {
    const dropPaint: readonly Role[] = own('jarRain')
      ? ['primary', 'secondary']
      : soft
        ? [hotCore, 'accent', 'primary']
        : ['primary', hotCore];
    const spawnY = cloudBaseY - 0.11 * jarH;
    const fallDist = Math.max(0.22 * k, spawnY - waterWorldY);
    const grav = (calm ? 1.8 : 3.6) * speedS;
    const vMin = (calm ? 0.25 : 0.45) * speedS;
    const vMax = (calm ? 0.45 : 0.82) * speedS;
    const vAvg = (vMin + vMax) * 0.5;
    // Solve 0.5*g*t^2 + v*t = fallDist so raindrops vanish right as they splash into the bottom pool
    const tFall = Math.min(0.85, Math.max(0.18, (-vAvg + Math.sqrt(vAvg * vAvg + 2 * grav * fallDist)) / grav));
    fx.sprites({
      name: 'jarRain',
      sprite: 'spark',
      rate: rainRate * fx.intensity,
      life: [tFall * 0.72, tFall * 0.96],
      from: { shape: 'line', from: [-innerHalfW * 0.68, spawnY], to: [innerHalfW * 0.68, spawnY] },
      dir: -Math.PI / 2,
      spread: 0.12,
      speed: [vMin, vMax],
      gravity: grav,
      drag: 0.35,
      size: pix ? [0.065, 0.095] : [0.072 / Math.pow(chunk, 0.3), 0.11 / Math.pow(chunk, 0.3)],
      sizeOver: flat ? keys([0, 0.55], [0.18, 1], [0.78, 0.75], [0.95, 0]) : bump(0.22),
      alphaOver: flat ? undefined : fade(0.08, 0.30),
      color: dropPaint,
      glow: soft ? 0.95 : 0.08,
      close: particleClose,
    });
  }

  // ---- 5. Tiny condensation droplets drifting UPWARD along the inside glass walls toward the lid
  if (mistRate >= 1) {
    const mistPaint: readonly Role[] = own('wallMist')
      ? ['primary', 'secondary']
      : soft
        ? ['accent', hotCore, 'secondary']
        : ['primary', 'secondary'];
    const lidCeilingY = jarCenterY + 0.36 * jarH;
    const riseSpan = Math.max(0.25 * k, lidCeilingY - (waterWorldY + 0.08 * k));
    const upGrav = (calm ? 0.75 : 1.55) * speedS;
    const upSpeed = (calm ? 0.22 : 0.40) * speedS;
    const tRise = Math.min(0.95, Math.max(0.25, (-upSpeed + Math.sqrt(upSpeed * upSpeed + 2 * upGrav * riseSpan)) / upGrav));
    // Twin emitters hugging the left and right inside glass walls
    const wallSides: readonly number[] = [-1, 1];
    for (const side of wallSides) {
      fx.sprites({
        name: 'wallMist',
        sprite: 'mote',
        rate: mistRate * 0.5 * fx.intensity,
        life: [tRise * 0.65, tRise * 0.92],
        from: {
          shape: 'line',
          from: [side * innerHalfW * 0.86, waterWorldY + 0.08 * k],
          to: [side * innerHalfW * 0.86, cloudBaseY - 0.08 * jarH],
        },
        dir: Math.PI / 2,
        spread: 0.2,
        speed: [upSpeed * 0.65, upSpeed * 1.25],
        gravity: -upGrav,
        drag: 1.4,
        size: pix ? [0.055, 0.085] : [0.058 / Math.pow(chunk, 0.52), 0.092 / Math.pow(chunk, 0.52)],
        sizeOver: flat ? keys([0, 0.38], [0.22, 1], [0.74, 0.75], [0.94, 0]) : bump(0.26),
        wobble: { amp: calm ? 0.014 : 0.032, freq: 1.5 },
        alpha: soft ? 0.86 : 1,
        alphaOver: flat ? undefined : fade(0.14, 0.36),
        color: mistPaint,
        glow: soft ? 0.75 : 0.08,
        close: particleClose,
      });
    }
  }

  // ---- 6. Plump captive rain cloud hovering strictly behind the upper jar glass walls
  const cloudW = jarW * 0.54 * cSize;
  const cloudH = jarW * 0.40 * cSize;
  fx.shape(jarRainCloud, {
    name: 'rainCloud',
    dur: PERIOD,
    pos: (u) => [
      Math.sin(TAU * u) * 0.024 * cSway * jarW,
      cloudBaseY + Math.cos(TAU * u) * 0.032 * cSway * jarH,
    ],
    size: [cloudW, cloudH],
    color: 'primary',
    color2: 'secondary',
    color3: own('rainCloud') ? 'primary' : 'accent',
    glow: soft ? 0.78 : 0.08,
    alpha: flat ? 1 : 0.96,
    p: {
      phase: (u) => u,
      sway: cSway,
      open: 1,
    },
    close: shapeClose,
  });

  // Soft cellar storm-jar light attached to rainCloud
  fx.light({
    name: 'rainCloud',
    dur: PERIOD,
    pos: [0, cloudBaseY],
    color: 'accent',
    intensity: (u) => 0.62 + 0.22 * Math.sin(TAU * 2 * u),
    radius: jarW * 2.2,
    close: { alpha: ramp(1, 0) },
  });

  // ---- Quiet rain-on-glass cellar larder audio
  fx.sound('pop', { at: 0.25, pitch: 1.55, volume: 0.16 });
  fx.sound('sparkle', { at: 0.78, pitch: 1.32, volume: 0.14 });
  fx.sound('pop', { at: 1.28, pitch: 1.48, volume: 0.16 });
  fx.sound('whoosh', { at: 1.65, pitch: 0.75, volume: 0.15 });
}

export default defineEffect({
  id: 'weather.storm-cellar-larder',
  title: 'Storm Cellar Larder',
  category: 'weather',
  kind: 'drops',
  objects: ['pickleJar'],
  use: 'A quart preserving jar holds a miniature rain cloud behind the glass while droplets drift up the walls and rain falls into the bottom pool.',
  find: {
    en: ['rain jar', 'storm jar', 'weather jar', 'pickle jar', 'cellar larder', 'cloud in a jar', 'bottled rain', 'terrarium rain'],
    zh: ['瓶中雨云', '天气玻璃罐', '风暴罐子', '地窖储藏室', '微缩雨云', '玻璃罐下雨'],
  },
  events: ['weather.rain', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.14,
  extent: 2.05,
  center: [0, 0.04],
  // At jarScale 1.4, cloudSize 1.45 and dropCount 42 the shelf pool, quart jar and droplets reach ~2.9 units.
  extentMax: 3.3,
  elemental: true,
  source: 'storm-cellar-larder/cellar-rain-pickle-jar',
  params: {
    dropCount: {
      default: 18, min: 0, max: 42,
      about: 'Raindrops falling inside the quart jar from the captive cloud per second; 0 for none.',
    },
    jarClarity: {
      default: 1.0, min: 0.3, max: 1.85,
      about: 'Clarity and bright specular reflection of the glass jar walls versus misty condensation tint.',
    },
    settleSpeed: {
      default: 1.0, min: 0.45, max: 1.85,
      about: 'How briskly raindrops fall into the bottom pool and wall droplets rise toward the lid.',
    },
    jarScale: {
      default: 1.0, min: 0.65, max: 1.4,
      about: 'Overall size of the quart preserving jar, metal screw lid and cellar shelf pool.',
    },
    cloudSize: {
      default: 0.95, min: 0.55, max: 1.28,
      about: 'Fullness of the miniature captive rain cloud hovering beneath the jar lid.',
    },
    cloudSway: {
      default: 1.0, min: 0.25, max: 1.85,
      about: 'How noticeably the captive rain cloud bobs and breathes inside the jar each loop.',
    },
    waterLevel: {
      default: 0.32, min: 0.12, max: 0.55,
      about: 'Depth of the rippling rainwater pool gathered at the bottom of the preserving jar.',
    },
    wallMist: {
      default: 14, min: 0, max: 32,
      about: 'Tiny condensation droplets drifting up the inside glass walls toward the lid per second; 0 for none.',
    },
  },
  variants: {
    cellarPickle: {
      about: 'Classic sea-glass larder jar: brass screw lid, slate-blue rain cloud, crisp reflections and gentle drizzle.',
      colors: ['#d4a373', '#457b9d', '#a8dadc', '#f1faee'],
      params: { jarClarity: 1.25, waterLevel: 0.38, dropCount: 22, wallMist: 18 },
    },
    thunderJar: {
      about: 'Storm-charged cellar crock: glowing violet-indigo cloud pulsing inside tall clear glass with rapid downpour.',
      colors: ['#b5179e', '#3a0ca3', '#4cc9f0', '#ffffff'],
      speed: 1.22,
      params: { jarScale: 1.2, cloudSize: 1.22, dropCount: 38, settleSpeed: 1.65, cloudSway: 1.6 },
    },
    amberPreserve: {
      about: 'Lantern-lit pantry shelf jar: warm honey-gold glass sheen, deep rainwater pool and slow dreamy rising mist.',
      colors: ['#ffb703', '#8d5524', '#fb8500', '#fff3b0'],
      speed: 0.8,
      params: { waterLevel: 0.5, settleSpeed: 0.55, jarClarity: 1.55, wallMist: 26, dropCount: 10 },
    },
    quietMist: {
      about: 'Small misty apothecary jar: compact frosted glass with a calm bobbing cloud and soft rising wall mist, no heavy rain.',
      scale: 0.86,
      params: { jarScale: 0.78, jarClarity: 0.45, cloudSize: 0.85, dropCount: 0, wallMist: 20 },
      parts: { waterRipples: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
