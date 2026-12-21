import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { lampCone } from '../../shapes/light-lamplight-dust.ts';

type Params =
  | 'cloudDensity'
  | 'moteDensity'
  | 'beamSpread'
  | 'height'
  | 'dustSize'
  | 'fallSpeed'
  | 'drift'
  | 'flicker'
  | 'sway';

/** Six seconds: divides cleanly at 15 fps (90 frames) and 12 fps (72 frames), and every stream life divides it. */
const PERIOD = 6;
const ATTACK = 0.35;
const RELEASE = 0.85;

/**
 * Shared builder for normal and reduced-motion versions.
 * Origin (0, 0) sits on the floor directly beneath the lamp so ground-plane pools stay anchored in 2D side views
 * and 3D scenes; the lamplight cone rises to `height` and illuminates a hanging dust cloud and drifting/falling motes.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const spread = fx.p.beamSpread;
  const height = fx.p.height;
  const halfH = height * 0.5;
  const dustSize = fx.p.dustSize;
  const fall = fx.p.fallSpeed * (calm ? 0.35 : 1);
  const drift = fx.p.drift * (calm ? 0.2 : 1);
  const flicker = fx.p.flicker * (calm ? 0.12 : 1);
  const sway = fx.p.sway * (calm ? 0.1 : 1);

  const soft = fx.look.edge > 0.2;
  const coarse = fx.look.theme.pixel > 0;
  const darkBg = fx.look.backdrop === 'dark';
  const k = Math.min(2.2, fx.intensity);

  // Seamless organic lamp wavering over PERIOD (harmonics 3, 5, 7 -> 0.5 to 1.17 Hz, well below safety limit).
  const phaseOff = fx.rand.range(0, TAU);
  const waver = (u: number): number => {
    if (flicker <= 0.001) return 1;
    const a = u * TAU + phaseOff;
    const wave =
      0.52 * Math.sin(3 * a) +
      0.32 * Math.sin(5 * a + 1.1) +
      0.16 * Math.cos(7 * a + 2.3);
    return clamp01(1 + flicker * 0.42 * wave);
  };

  // Gentle pendulum sway of the cone axis over PERIOD (1 cycle = 0.167 Hz).
  const swayAngle = (u: number): number => Math.sin(u * TAU + phaseOff * 0.5) * sway;
  const swayShift = (u: number): number => Math.sin(swayAngle(u)) * height;

  // Quad half-width for the cone: wide enough to contain both beamSpread and max sway tilt without clipping.
  const maxSwayX = Math.sin(sway) * height;
  const coneHalfW = spread * 1.16 + maxSwayX * 0.88;
  const coneHalfH = halfH * 1.06;
  const topWFrac = clamp01((0.12 + spread * 0.035) / coneHalfW);
  const baseWFrac = clamp01((spread * 0.98) / coneHalfW);

  // Clean endings: soft themes fade gently; flat themes shrink cleanly to zero with no ghost or checkerboard.
  const spriteClose = soft
    ? { alpha: keys([0, 1], [0.82, 0.1], [0.95, 0]), size: keys([0, 1], [0.95, 0.55]) }
    : { size: keys([0, 1], [0.46, 0]) };
  const shapeClose = soft
    ? { alpha: keys([0, 1], [0.84, 0]), size: keys([0, 1], [0.94, 0.65]) }
    : { size: keys([0, 1], [0.44, 0]) };

  // Cone illumination helper for particles (y in 0..height): brightest inside the lamplight cone, dimmer outside.
  const topHalfW = 0.22 + spread * 0.08;
  const coneLit = (x: number, y: number): number => {
    const h = clamp01((height - y) / height);
    const localHalfW = lerp(topHalfW, spread * 1.05, h);
    const r = Math.abs(x) / Math.max(0.15, localHalfW);
    return 1 - ease.smooth(clamp01((r - 0.35) / 0.85));
  };

  // Soft bounding envelope so drifting/falling dust fades cleanly before leaving the lamplight volume [0..height].
  const maxX = spread * 1.28 + maxSwayX * 0.5;
  const edgeX = Math.max(0.28, maxX * 0.24);
  const edgeY = Math.max(0.28, halfH * 0.24);
  const areaClip = (x: number, y: number): number => {
    const cx = ease.smooth(clamp01((maxX - Math.abs(x)) / edgeX));
    const cyTop = ease.smooth(clamp01((height * 0.97 - y) / edgeY));
    const cyBot = ease.smooth(clamp01((y + 0.05) / (edgeY * 1.15)));
    return cx * cyTop * cyBot;
  };

  // ---- 1. Floor light pool: anchored at (0, 0) on the ground plane so 2D side views keep it pinned to the cone base.
  fx.shape(soft ? glow : disc, {
    name: 'floorPool',
    space: 'ground',
    pos: (u) => [swayShift(u) * 0.78, 0],
    size: [
      (u) => spread * (soft ? 1.12 : 0.86) * (0.94 + 0.06 * waver(u)),
      (u) => spread * (soft ? 0.5 : 0.34) * (0.94 + 0.06 * waver(u)),
    ],
    color: 'secondary',
    color2: soft ? 'primary' : 'accent',
    alpha: soft ? (darkBg ? 0.56 : 0.44) : 0.94,
    glow: soft ? (darkBg ? 0.52 : 0.06) : 0.08,
    p: soft ? { radius: 1, power: 1.85 } : { radius: 0.84, hole: -0.1, bloom: 0 },
    close: shapeClose,
  });

  // ---- 2. Projected lamplight cone: volumetric haze shafts in soft themes, crisp graphic rays in flat themes.
  fx.shape(lampCone, {
    name: 'beam',
    pos: [0, halfH],
    size: [coneHalfW, coneHalfH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: soft ? (darkBg ? 0.9 : 0.86) : 0.96,
    glow: soft ? (darkBg ? 0.62 : 0.08) : 0.12,
    p: {
      topW: topWFrac,
      baseW: baseWFrac,
      tilt: (u) => (swayShift(u) * 0.85) / coneHalfW,
      strength: (u) => (soft ? (darkBg ? 0.78 : 0.82) : 0.96) * waver(u),
      phase: (u) => u * TAU,
      rays: calm ? 0.45 : 1,
    },
    close: shapeClose,
  });

  // Dynamic point light for lit / 3D hosts, pulsing in sync with the wavering lamp.
  fx.light({
    name: 'beam',
    pos: [0, height * 0.72],
    color: 'primary',
    intensity: (u) => (0.48 + 0.14 * flicker) * waver(u),
    radius: Math.max(spread, halfH) * 1.45,
    close: { alpha: keys([0, 1], [0.85, 0]) },
  });

  // ---- 3. Illuminated dust cloud: cohesive horizontal billows drifting slowly through the lamplight cone.
  const cloudDens = fx.p.cloudDensity;
  if (cloudDens > 0) {
    const cloudRecoloured = fx.recoloured('cloud');
    const puffScale = soft
      ? dustSize * 1.24
      : (dustSize * 0.56) / Math.sqrt(fx.look.chunk);
    const flatRateMul = soft ? 1 : coarse ? 0.42 : 0.48;
    const cloudYCenter = height * 0.42 + Math.min(halfH * 0.28, fall * 0.26);
    const cloudBox = {
      shape: 'box' as const,
      w: spread * 1.65,
      h: height * 0.36,
      at: [0, cloudYCenter] as [number, number],
    };
    const cloudWobble = calm ? undefined : { amp: 0.2 * drift, freq: 0.46 * Math.sqrt(drift) };
    const cloudGravity = 0.08 + 0.42 * fall;

    const shadeCloud = (inner: boolean) => (p: Particle): void => {
      const clip = areaClip(p.x, p.y);
      if (clip <= 0.01) {
        p.alpha = 0;
        return;
      }
      const lit = coneLit(p.x, p.y);
      const liftAmt = cloudRecoloured ? 0.1 : inner ? 0.42 : 0.18;
      if (darkBg) {
        const shade = lerp(inner ? 0.5 : 0.42, 1, lit);
        const lift = liftAmt * lit;
        p.rgb[0] = p.rgb[0] * shade + (1 - p.rgb[0] * shade) * lift;
        p.rgb[1] = p.rgb[1] * shade + (1 - p.rgb[1] * shade) * lift;
        p.rgb[2] = p.rgb[2] * shade + (1 - p.rgb[2] * shade) * lift;
      } else {
        const deepen = lerp(1.04, 0.78, lit);
        p.rgb[0] = clamp01(p.rgb[0] * deepen);
        p.rgb[1] = clamp01(p.rgb[1] * deepen);
        p.rgb[2] = clamp01(p.rgb[2] * deepen);
      }

      if (soft) {
        p.alpha *= clip * lerp(0.28, 1, lit);
        p.size *= lerp(0.84, 1.2, lit);
        p.glow *= lerp(0.15, 0.85, lit);
      } else {
        if (clip < 0.25) {
          p.alpha = 0;
          return;
        }
        p.size *= lerp(0.68, 1.12, lit) * Math.sqrt(clamp01(clip * 1.3));
        p.alpha *= coarse ? 0.96 : 0.92;
      }
    };

    // 3a. Outer shadowed dust billows in secondary tone framing the cloud edges.
    fx.sprites({
      name: 'cloud',
      sprite: 'puff',
      rate: Math.max(2.5, 9 * cloudDens * flatRateMul * k),
      life: [2.0, 3.0],
      from: {
        shape: 'box',
        w: spread * 1.9,
        h: height * 0.34,
        at: [0, cloudYCenter - height * 0.04],
      },
      dir: 0.08,
      spread: TAU,
      speed: [0.06 * drift, 0.22 * drift],
      gravity: cloudGravity,
      drag: 1.5,
      wobble: cloudWobble,
      size: [0.32 * puffScale, 0.52 * puffScale],
      aspect: [1.18, 1.58],
      sizeOver: keys([0, 0.32], [0.22, 1], [0.76, 1.12], [1, 0.18]),
      rot: [0, TAU],
      spin: calm ? 0 : [-0.45 * drift, 0.45 * drift],
      alpha: soft ? (darkBg ? 0.38 : 0.44) : 0.94,
      alphaOver: soft ? fade(0.22, 0.3) : undefined,
      color: ['secondary', 'primary', 'secondary'],
      glow: soft ? (darkBg ? 0.2 : 0.04) : 0,
      each: shadeCloud(false),
      close: spriteClose,
    });

    // 3b. Inner sunlit dust cloud puffs glowing softly where they cross the lamplight cone.
    fx.sprites({
      name: 'cloud',
      sprite: 'puff',
      rate: Math.max(4, 15 * cloudDens * flatRateMul * k),
      life: [2.0, 3.0],
      from: cloudBox,
      dir: 0.2,
      spread: TAU,
      speed: [0.08 * drift, 0.28 * drift],
      gravity: cloudGravity * 0.85,
      drag: 1.45,
      wobble: cloudWobble,
      size: [0.26 * puffScale, 0.46 * puffScale],
      aspect: [1.12, 1.48],
      sizeOver: keys([0, 0.28], [0.2, 1], [0.75, 1.12], [1, 0.16]),
      rot: [0, TAU],
      spin: calm ? 0 : [-0.55 * drift, 0.55 * drift],
      alpha: soft ? (darkBg ? 0.48 : 0.52) : 0.96,
      alphaOver: soft ? fade(0.2, 0.28) : undefined,
      color: ['core', 'primary', 'secondary'],
      glow: soft ? (darkBg ? 0.48 : 0.06) : 0.06,
      each: shadeCloud(true),
      close: spriteClose,
    });
  }

  // ---- 4. Drifting and falling dust motes sparkling inside the lamplight cone.
  const moteDens = fx.p.moteDensity;
  const moteRecoloured = fx.recoloured('motes');
  const moteGrain = coarse
    ? 0.92
    : fx.look.sprites.mote === 'glow'
      ? 1.55 + 0.3 * fx.look.edge
      : 1.15 + 0.55 * fx.look.edge;
  const moteSize = dustSize * moteGrain;
  // Shift emitter upward when dust falls briskly so streams descend cleanly down through the cone.
  const moteEmitY = halfH + Math.min(halfH * 0.36, fall * 0.36);
  const moteBox = {
    shape: 'box' as const,
    w: spread * 1.85,
    h: height * (fall > 0.7 ? 0.62 : 0.8),
    at: [0, moteEmitY] as [number, number],
  };
  const moteWobble = calm ? undefined : { amp: 0.2 * drift, freq: 0.62 * Math.sqrt(drift) };
  const moteGravity = 0.16 + 1.15 * fall;
  const fastFall = fall > 0.7;

  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: Math.max(8, 28 * moteDens * k),
    life: [1.5, 3.0],
    from: moteBox,
    dir: -Math.PI * 0.5,
    spread: fastFall ? 0.85 : TAU,
    speed: [0.06 * drift, 0.26 * drift + 0.18 * fall],
    gravity: moteGravity,
    drag: 1.55,
    wobble: moteWobble,
    size: [0.056 * moteSize, 0.092 * moteSize],
    aspect: fastFall ? [1.15, 1.85] : [1.0, 1.2],
    rot: fastFall ? 'velocity' : [0, TAU],
    sizeOver: keys([0, 0.45], [0.16, 1], [0.84, 0.95], [1, 0.25]),
    alpha: soft ? (darkBg ? 0.95 : 0.92) : 0.98,
    alphaOver: soft ? fade(0.14, 0.22) : undefined,
    color: ['primary', 'accent', 'secondary'],
    glow: soft ? (darkBg ? 0.88 : 0.18) : 0.15,
    each(p) {
      const clip = areaClip(p.x, p.y);
      if (clip <= 0.01) {
        p.alpha = 0;
        return;
      }
      const lit = coneLit(p.x, p.y);
      const shimmer = calm
        ? 1
        : 0.82 + 0.18 * Math.sin(p.age * (1.8 + p.r[0] * 1.4 + flicker * 2.2) + p.r[1] * TAU);
      if (darkBg) {
        const dim = lerp(0.45, 1, lit);
        const lift = (moteRecoloured ? 0.12 : 0.45) * lit;
        p.rgb[0] = p.rgb[0] * dim + (1 - p.rgb[0] * dim) * lift;
        p.rgb[1] = p.rgb[1] * dim + (1 - p.rgb[1] * dim) * lift;
        p.rgb[2] = p.rgb[2] * dim + (1 - p.rgb[2] * dim) * lift;
      } else {
        const deepen = lerp(1.02, 0.72, lit);
        p.rgb[0] = clamp01(p.rgb[0] * deepen);
        p.rgb[1] = clamp01(p.rgb[1] * deepen);
        p.rgb[2] = clamp01(p.rgb[2] * deepen);
      }
      if (soft) {
        p.alpha *= clip * lerp(0.28, 1, lit) * shimmer;
        p.size *= lerp(0.76, 1.2, lit);
        p.glow *= lerp(0.25, 1, lit);
      } else {
        const vis = clip * lerp(0.32, 1, lit);
        if (vis < 0.3 && p.r[3] > vis * 2.4) {
          p.alpha = 0;
          return;
        }
        p.size *= lerp(0.75, 1.15, lit) * Math.sqrt(clamp01(clip * 1.4));
        p.alpha *= coarse ? 0.96 : 0.94;
      }
    },
    close: spriteClose,
  });

  // ---- 5. Bright glinting dust flecks catching the heart of the lamplight beam.
  const glintRecoloured = fx.recoloured('glints');
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: Math.max(5, 14 * moteDens * k),
    life: [1.0, 2.0],
    from: {
      shape: 'box',
      w: spread * 1.35,
      h: height * 0.74,
      at: [0, halfH + Math.min(halfH * 0.28, fall * 0.28)],
    },
    dir: -Math.PI * 0.5,
    spread: fastFall ? 0.75 : TAU,
    speed: [0.05 * drift, 0.2 * drift + 0.14 * fall],
    gravity: moteGravity * 0.85,
    drag: 1.5,
    wobble: moteWobble,
    size: coarse
      ? [0.058 * dustSize, 0.088 * dustSize]
      : [0.064 * dustSize * (1 + 0.55 * fx.look.edge), 0.105 * dustSize * (1 + 0.55 * fx.look.edge)],
    sizeOver: keys([0, 0.15], [0.28, 1], [0.72, 0.95], [1, 0.15]),
    rot: [0, TAU],
    spin: calm ? 0 : [-0.7, 0.7],
    alpha: soft ? (darkBg ? 0.96 : 0.9) : 0.98,
    alphaOver: soft ? fade(0.18, 0.26) : undefined,
    color: ['core', 'accent', 'primary'],
    glow: soft ? (darkBg ? 0.94 : 0.2) : 0.2,
    each(p) {
      const clip = areaClip(p.x, p.y);
      const lit = coneLit(p.x, p.y);
      const vis = clip * ease.in(lit);
      if (vis <= (coarse ? 0.28 : 0.06)) {
        p.alpha = 0;
        return;
      }
      if (darkBg) {
        const lift = (glintRecoloured ? 0.12 : 0.5) * lit;
        p.rgb[0] += (1 - p.rgb[0]) * lift;
        p.rgb[1] += (1 - p.rgb[1]) * lift;
        p.rgb[2] += (1 - p.rgb[2]) * lift;
      } else {
        const deepen = lerp(0.95, 0.72, lit);
        p.rgb[0] = clamp01(p.rgb[0] * deepen);
        p.rgb[1] = clamp01(p.rgb[1] * deepen);
        p.rgb[2] = clamp01(p.rgb[2] * deepen);
      }
      const twinkle = calm
        ? 1
        : 0.74 + 0.26 * Math.sin(p.age * (2.2 + p.r[0] * 1.4 + flicker * 2.5) + p.r[2] * TAU);
      if (soft) {
        p.alpha *= vis * twinkle;
        p.size *= lerp(0.75, 1.18, lit);
      } else {
        p.size *= lerp(0.7, 1.08, vis);
        p.alpha *= coarse ? 0.96 : 0.95;
      }
    },
    close: spriteClose,
  });

  // ---- 6. Top lamp source glow: subtle glowing aperture halo at the apex of the lamplight cone.
  fx.shape(soft ? glow : disc, {
    name: 'lampGlow',
    pos: [0, height * 0.96],
    size: [
      (u) => (soft ? 0.42 + spread * 0.1 : 0.22 + spread * 0.04) * (0.9 + 0.12 * waver(u)),
      (u) => (soft ? 0.26 + spread * 0.05 : 0.12 + spread * 0.025) * (0.9 + 0.12 * waver(u)),
    ],
    color: 'primary',
    color2: 'core',
    alpha: soft ? (darkBg ? 0.94 : 0.84) : 0.98,
    glow: soft ? (darkBg ? 0.88 : 0.15) : 0.18,
    p: soft ? { radius: 1, power: 2.1 } : { radius: 0.82, hole: -0.1, bloom: 0 },
    close: shapeClose,
  });

  // Soft looping warm room hush that ends cleanly on stop().
  fx.sound('rain', {
    loop: true,
    volume: Math.min(0.24, 0.08 + 0.05 * (cloudDens * 0.5 + moteDens * 0.5)),
    pitch: 0.58,
  });
}

export default defineEffect({
  id: 'light.lamplight-dust',
  title: 'Dust cloud in lamplight',
  category: 'light',
  kind: 'lightcast',
  objects: [],
  use: 'A hanging dust cloud and drifting motes glow inside a warm downward cone of lamplight: place it on the floor beneath a lamp or lantern and stop it when the light goes out or the scene changes.',
  find: {
    en: [
      'dust cloud in lamplight',
      'lamplight dust',
      'falling dust in lamplight',
      'wavering lamplight with dust motes',
      'dust in lamp beam',
      'lamp cone dust',
      'dusty lamplight',
      'lantern light dust',
      'dust motes in lamp',
      'attic lamplight',
    ],
    zh: ['灯光尘云', '灯下扬尘', '灯光下的灰尘', '灯束浮尘', '摇曳灯光尘埃', '灯下飘尘'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 2.5,
  center: [0, 1.7],
  extentMax: 4.1,
  params: {
    cloudDensity: {
      default: 1.0,
      min: 0,
      max: 2.0,
      about: 'How thickly billowing dust puffs fill the lamplight; 0 leaves drifting motes in clear lamplight.',
    },
    moteDensity: {
      default: 1.0,
      min: 0.25,
      max: 2.2,
      about: 'How many fine dust motes and glints drift through the cone of lamplight.',
    },
    beamSpread: {
      default: 1.5,
      min: 0.85,
      max: 2.2,
      about: 'Half-width of the lamplight cone at its base, in units.',
    },
    height: {
      default: 3.4,
      min: 2.2,
      max: 4.6,
      about: 'Vertical height of the lamplight cone from floor to lamp source, in units.',
    },
    dustSize: {
      default: 1.0,
      min: 0.55,
      max: 1.5,
      about: 'Size of the hanging dust puffs and illuminated motes.',
    },
    fallSpeed: {
      default: 0.22,
      min: 0.05,
      max: 1.6,
      about: 'How fast dust puffs and motes sink downward through the lamplight; high values create falling dust.',
    },
    drift: {
      default: 0.65,
      min: 0.15,
      max: 1.5,
      about: 'How briskly air currents swirl and wander the dust inside the beam.',
    },
    flicker: {
      default: 0.16,
      min: 0,
      max: 0.85,
      about: 'How much the lamplight wavers and breathes over time; 0 holds a steady lamp beam.',
    },
    sway: {
      default: 0.08,
      min: 0,
      max: 0.25,
      about: 'How far the hanging lamplight cone sways side to side, in radians; 0 holds the cone vertical.',
    },
  },
  variants: {
    fallingDust: {
      about: 'Fine dust sifts steadily downward through a tall, warm cone of lamplight with bright settling specks.',
      colors: ['#f5c76b', '#a86b24', '#fff3cf', '#ffd97d'],
      params: {
        fallSpeed: 1.45,
        moteDensity: 2.0,
        cloudDensity: 0.35,
        beamSpread: 1.2,
        height: 4.1,
        dustSize: 0.82,
        drift: 0.4,
        flicker: 0.12,
        sway: 0.04,
      },
    },
    waveringMotes: {
      about: 'A flickering, swaying cone of warm lamplight filled with drifting dust motes and glints, without a heavy cloud.',
      colors: ['#ffae42', '#b35412', '#fff0c2', '#ffd166'],
      params: {
        flicker: 0.82,
        sway: 0.24,
        cloudDensity: 0,
        moteDensity: 2.1,
        beamSpread: 1.65,
        height: 3.6,
        dustSize: 1.15,
        fallSpeed: 0.14,
        drift: 1.2,
      },
    },
    moonlitBeam: {
      about: 'Cool silver-blue lamplight in a narrow, steady shaft with pale suspended dust haze and slow glinting motes.',
      colors: ['#8ec5ff', '#3a66b8', '#eef7ff', '#b8dcff'],
      params: {
        beamSpread: 0.95,
        height: 4.3,
        cloudDensity: 1.35,
        moteDensity: 1.1,
        dustSize: 1.08,
        fallSpeed: 0.08,
        drift: 0.3,
        flicker: 0.04,
        sway: 0,
      },
    },
    atticCloud: {
      about: 'A thick golden cloud of disturbed attic dust swirling inside a wide, low-hanging warm lamp cone.',
      colors: ['#e8aa42', '#8f5218', '#fff4cc', '#f7ca65'],
      params: {
        cloudDensity: 1.9,
        moteDensity: 1.4,
        beamSpread: 2.15,
        height: 2.7,
        dustSize: 1.4,
        fallSpeed: 0.12,
        drift: 1.35,
        flicker: 0.28,
        sway: 0.14,
      },
    },
    faintSparksUnderDust: {
      about: 'A heavy, muted dust cloud hanging in dim air with faint warm orange sparks and subtle embers twinkling underneath.',
      colors: ['#9c9288', '#5e564f', '#ffd8a8', '#ff9442'],
      intensity: 0.9,
      glow: 0.75,
      params: {
        cloudDensity: 1.85,
        moteDensity: 1.0,
        beamSpread: 1.65,
        height: 3.0,
        dustSize: 1.1,
        fallSpeed: 0.35,
        drift: 0.7,
        flicker: 0.35,
        sway: 0,
      },
      parts: {
        beam: { off: true },
        lampGlow: { off: true },
        floorPool: { off: true },
        cloud: { colors: ['#948b82', '#524b45', '#bab1a8'], offset: [0, 0.35] },
        motes: { colors: ['#ff8a33', '#cc4b14', '#ffd07a'], size: 0.72, offset: [0, -0.35], brightness: 0.85 },
        glints: { colors: ['#ffb04f', '#ff6e1f', '#ffe8b0'], size: 0.65, offset: [0, -0.4], brightness: 0.8 },
      },
    },
    redLaserMotes: {
      about: 'Fine dust motes fall through a thin, steady red laser beam.',
      colors: ['#ff0000', '#a40009', '#e00000', '#ff0000'],
      glow: 0.45,
      params: {
        beamSpread: 0.85,
        height: 4.2,
        cloudDensity: 0,
        moteDensity: 1.2,
        dustSize: 0.78,
        fallSpeed: 1.35,
        drift: 0.2,
        flicker: 0,
        sway: 0,
      },
      parts: {
        lampGlow: { off: true },
        floorPool: { off: true },
        beam: { stretch: [0.15, 1], colors: ['#ff0000', '#e60000', '#ff0000'], brightness: 1.4 },
        motes: { colors: ['#ff0b04', '#c20002', '#ff3422'], size: 0.84 },
        glints: { colors: ['#ff6441', '#ff2414', '#ffb18a'], size: 0.8 },
      },
    },
    midnightLantern: {
      about: 'A golden lantern casts a midnight-blue beam that drifts from side to side through sparse glints of dust.',
      colors: ['#537cd9', '#253479', '#a0ccff', '#ffe1a1'],
      speed: 0.72,
      params: {
        beamSpread: 1.12,
        height: 3.8,
        cloudDensity: 0,
        moteDensity: 0.32,
        dustSize: 0.68,
        fallSpeed: 0.06,
        drift: 0.87,
        flicker: 0.28,
        sway: 0.23,
      },
      parts: {
        lampGlow: { colors: ['#ffab42', '#ffda84', '#fff2bf'], size: 1.22 },
        motes: { off: true },
        glints: { colors: ['#ffc66b', '#ffab42', '#ffeeba'], size: 1.2 },
      },
    },
    thinVaporCurls: {
      about: 'Thin, wispy curls of pale vapor drifting and swirling slowly inside a warm cone of lamplight.',
      colors: ['#e8c78e', '#786246', '#f7f5f0', '#d8e4ec'],
      params: {
        cloudDensity: 0.75,
        moteDensity: 0.25,
        beamSpread: 1.35,
        height: 3.7,
        dustSize: 0.72,
        fallSpeed: 0.05,
        drift: 1.48,
        flicker: 0.1,
        sway: 0.03,
      },
      parts: {
        cloud: { colors: ['#dce8f2', '#9fb3c4', '#f7fbff'], size: 0.85, stretch: [0.8, 1.35] },
        motes: { off: true },
        glints: { off: true },
      },
    },
    cookieCrumbs: {
      about: 'Chunky golden biscuit crumbs tumble and drift through a warm cone of lamplight, with the fine dust cleared away.',
      colors: ['#f0b45e', '#9a5a24', '#fff0cc', '#e8a04a'],
      params: {
        cloudDensity: 0.8,
        moteDensity: 0.55,
        beamSpread: 1.6,
        height: 3.4,
        dustSize: 1.08,
        fallSpeed: 0.07,
        drift: 1.5,
        flicker: 0.15,
        sway: 0.09,
      },
      parts: {
        cloud: { colors: ['#9a5e2a', '#5a3418', '#d09a55'], size: 0.92, stretch: [0.9, 0.82], glow: 0.12, brightness: 1.1 },
        motes: { off: true },
        glints: { colors: ['#ffe2a8', '#f0b45e', '#fff6da'], size: 0.7, glow: 0.5, brightness: 0.95 },
      },
    },
    backlitTerminalDust: {
      about: 'Fine cool dust sifts steadily down through a steady cyan backlight and settles onto a glowing terminal surface beneath.',
      colors: ['#6fd3ff', '#173a66', '#9fe8ff', '#eafaff'],
      params: {
        cloudDensity: 0.38,
        moteDensity: 2.1,
        beamSpread: 1.12,
        height: 3.0,
        dustSize: 0.72,
        fallSpeed: 1.5,
        drift: 0.22,
        flicker: 0.04,
        sway: 0,
      },
      parts: {
        floorPool: { colors: ['#1b4f80', '#57c8ff', '#d8f6ff'], size: 1.15, glow: 0.9, brightness: 1.35 },
        beam: { colors: ['#7ad6ff', '#173a66', '#3a86c9'], brightness: 1.2 },
        cloud: { colors: ['#4a8cbc', '#2a5f8a', '#c4ecff'], size: 0.9, brightness: 0.95 },
        motes: { colors: ['#d8f4ff', '#3f9cd8', '#9be6ff'], size: 0.92, glow: 0.6, brightness: 1.08 },
        glints: { colors: ['#eafaff', '#9fe8ff', '#ffffff'], size: 0.88, glow: 0.65, brightness: 1.05 },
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
