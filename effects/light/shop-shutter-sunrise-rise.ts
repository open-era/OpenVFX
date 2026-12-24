import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { lathShutters, stepLight, sunBar } from '../../shapes/light-shop-shutter-sunrise-rise.ts';

type Param =
  | 'shutterCount'
  | 'hoistSpeed'
  | 'ropeSlack'
  | 'frameWidth'
  | 'shutterHeight'
  | 'beamReach'
  | 'rattleDust'
  | 'sunMotes';

/** Total effect duration in seconds. */
const DUR = 1.9;

/** Smooth bell over hoist progress so rope bows slightly tauter during mid-pull. */
const smoothPull = (p: number): number => Math.sin(clamp01(p) * Math.PI);

/**
 * Shop Shutter Sunrise Rise (Lath Shutter Rope Hoist): 1..3 wooden shopfront shutters climb upward on a
 * hand-cranked hoist rope with a dry slat rattle, growing a bright bar of morning light beneath their edge
 * while slat shadows retreat across the sunlit stone step.
 * `calm` is the reduced-motion version: smooth silent hoist without slat rattle, calm sunbeam spread and motes.
 */
function shopShutterRise(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const count = Math.round(fx.p.shutterCount);
  const speed = fx.p.hoistSpeed;
  const slack = fx.p.ropeSlack;
  const frameW = fx.p.frameWidth * k;
  const shutterH = fx.p.shutterHeight * k;
  const reach = fx.p.beamReach * k;

  // Timing inside 1.9 s:
  // - 0.00..0.09 s: wooden shopfront shutters appear closed on the stone threshold.
  // - hoistStart..hoistEnd: hand-cranked rope hauls the lath shutters upward at `hoistSpeed`, opening the sunrise bar.
  // - hoistEnd..1.44 s: warm morning light fills the open bays and stone step as slat shadows fall away.
  // - 1.44..1.68 s: shutters, sunbar and step wedge close smoothly to 0 by 1.68 s (spotless before 1.9 s).
  const hoistStart = 0.1;
  const hoistDur = clamp01((0.92 / speed) / DUR) * DUR;
  const clampedHoist = Math.min(1.24, Math.max(0.38, hoistDur));
  const hoistEnd = hoistStart + clampedHoist;
  const frameDur = 1.68;
  const tToU = (sec: number): number => clamp01(sec / frameDur);

  // Shared padded world quad standing flush on the threshold at y = 0 (sill is at uv.y = -0.64).
  const quadHW = (frameW * 0.5 + 0.44 * k) * 1.3;
  const quadHH = (shutterH * 0.5 + 0.34 * k) * 1.38;
  const frameCY = quadHH * 0.64;
  const spanXUv = clamp01((frameW * 0.5) / Math.max(quadHW, 0.2));
  const bayHUv = 0.64;

  const hoistProg = (t: number): number => {
    if (t <= hoistStart) return 0;
    if (t >= hoistEnd) return 1;
    const f = (t - hoistStart) / Math.max(clampedHoist, 0.05);
    return calm ? ease.smooth(f) : ease.inOut(f);
  };

  const frameRise = keys([0, 0], [tToU(0.08), 1], [tToU(1.44), 1], [1, 0]);

  // 1. Growing bar of morning sunrise light revealed beneath each rising wooden shutter.
  const sunStart = hoistStart * 0.8;
  const sunDur = Math.max(0.75, frameDur - sunStart);
  fx.shape(sunBar, {
    name: 'sunBar',
    at: sunStart,
    dur: sunDur,
    pos: [0, frameCY],
    size: [quadHW, quadHH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: 1,
    glow: 0.72,
    p: {
      count,
      spanX: spanXUv,
      bayH: bayHUv,
      prog: (u) => hoistProg(sunStart + u * sunDur),
      rise: (u) => frameRise(tToU(sunStart + u * sunDur)),
    },
  });

  // Soft warm sunrise bloom behind the waking shopfront in glowing themes only.
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'sunBar',
      at: hoistStart,
      dur: 1.48,
      pos: [0, shutterH * 0.35],
      size: [frameW * 0.78, shutterH * 0.86],
      color: 'accent',
      color2: 'primary',
      alpha: keys([0, 0], [0.22, 0.48 * fx.look.edge], [0.76, 0.38 * fx.look.edge], [1, 0]),
      glow: 0.9,
      p: { power: 1.8 },
    });
  }

  // 2. Wedge of morning sunlight & retreating slat shadows spreading forward across the stone step.
  const stepStart = hoistStart + 0.02;
  const stepDur = Math.max(0.85, frameDur - stepStart);
  const stepHW = Math.max(frameW * 0.72, reach * 0.94) * 1.24;
  const stepHH = reach * 0.7 * 1.24;
  const mouthWUv = clamp01((frameW * 0.48) / Math.max(stepHW, 0.2));

  fx.shape(stepLight, {
    name: 'stepLight',
    space: 'ground',
    at: stepStart,
    dur: stepDur,
    pos: [0, -0.58 * stepHH],
    size: [stepHW, stepHH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: 1,
    glow: 0.5,
    p: {
      spread: (u) => ease.outCubic(hoistProg(stepStart + u * stepDur)),
      recede: (u) => 1 - frameRise(tToU(stepStart + u * stepDur)),
      mouthW: mouthWUv,
      shadowOut: (u) => hoistProg(stepStart + u * stepDur),
    },
  });

  // 3. Wooden shopfront frames, horizontal rattling lath slats and brass pulley wheel (drawn over sunBar).
  fx.shape(lathShutters, {
    name: 'shutters',
    at: 0,
    dur: frameDur,
    pos: [0, frameCY],
    size: [quadHW, quadHH],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: 1,
    glow: 0.28,
    p: {
      count,
      spanX: spanXUv,
      bayH: bayHUv,
      prog: (u) => hoistProg(u * frameDur),
      rise: frameRise,
      rattle: calm ? 0 : 1,
    },
  });

  // 4. Hand-cranked hoist rope anchored right at the right brass pulley wheel, bowing boldly with `ropeSlack`!
  // Exact world coordinates matching shader pulley: x = span + postW * 1.45, y = topY - eaveHH * 0.25.
  const postWorld = 0.058 * quadHH;
  const pulleyWorldX = frameW * 0.5 + postWorld * 1.45;
  const pulleyWorldY = frameCY + (bayHUv - 0.105 * 0.25) * quadHH;
  const cleatWorldY = 0.08 * quadHH;

  fx.ribbon({
    name: 'hoistRope',
    at: 0.04,
    dur: frameDur - 0.06,
    segments: 18,
    path: (s, u) => {
      const t = 0.04 + u * (frameDur - 0.06);
      const p = hoistProg(t);
      const rz = frameRise(tToU(t));
      const topY = cleatWorldY + (pulleyWorldY - cleatWorldY) * rz;
      const y = cleatWorldY + s * (topY - cleatWorldY);
      const bowEnv = Math.sin(s * Math.PI);
      const pullTight = 1 - 0.32 * smoothPull(p);
      const sway = calm ? 0 : Math.sin(t * 9.5 + s * 3.14) * (0.04 + slack * 0.18) * k * (1 - p * 0.35);
      const bow = slack * k * 1.22 * pullTight * bowEnv + sway * bowEnv;
      return [pulleyWorldX + bow, y];
    },
    head: keys([0, 0.15], [0.06, 1], [0.88, 1], [1, 0.1]),
    tail: keys([0, 0], [0.9, 0], [1, 0.95]),
    width: (u) => (0.092 + slack * 0.08) * k * keys([0, 0.3], [0.06, 1], [0.86, 1], [1, 0])(u),
    taper: (s) => 0.78 + 0.22 * Math.sin(s * Math.PI),
    color: ['accent', 'accent', 'core'],
    alpha: 0.96,
    glow: 0.5,
  });

  // 5. Dry wood dust puffs and rattle flecks tumbling down from the sliding timber shutter guides (real gravity!).
  const dustCount = fx.p.rattleDust;
  if (dustCount >= 1) {
    const puffScale = k / Math.sqrt(fx.look.chunk);
    const emitWin = Math.min(0.88, clampedHoist * 0.92);
    const maxLife = Math.min(0.54, Math.max(0.28, 1.62 - hoistStart - emitWin));

    fx.sprites({
      name: 'rattleDust',
      sprite: 'shard',
      at: hoistStart + 0.03,
      count: Math.max(1, Math.round(dustCount * 0.65 * n)),
      emit: emitWin,
      life: [maxLife * 0.58, maxLife],
      from: { shape: 'line', from: [-frameW * 0.48, shutterH * 0.42], to: [frameW * 0.48, shutterH * 0.42] },
      dir: -Math.PI / 2,
      spread: 1.45,
      speed: calm ? [0.28 * k, 0.65 * k] : [0.5 * k, 1.25 * k],
      drag: 1.8,
      gravity: calm ? 2.2 * k : 4.2 * k,
      size: [0.055 * k, 0.098 * k],
      aspect: [1.1, 1.8],
      rot: [0, 6.28],
      spin: calm ? [-0.8, 0.8] : [-3.2, 3.2],
      sizeOver: fall(0.38),
      alphaOver: fade(0.08, 0.35),
      color: ['accent', 'accent', 'secondary'],
      glow: 0.32,
    });

    fx.sprites({
      name: 'rattleDust',
      sprite: 'puff',
      at: hoistStart + 0.05,
      count: Math.max(1, Math.round(dustCount * 0.48 * n)),
      emit: emitWin * 0.88,
      life: [maxLife * 0.62, maxLife],
      from: { shape: 'line', from: [-frameW * 0.46, 0.08 * k], to: [frameW * 0.46, 0.08 * k] },
      dir: -Math.PI / 2,
      spread: 2.3,
      speed: calm ? [0.3 * k, 0.72 * k] : [0.55 * k, 1.35 * k],
      drag: 2.6,
      gravity: calm ? 0.6 * k : 1.15 * k,
      size: [0.16 * puffScale, 0.29 * puffScale],
      sizeOver: ramp(0.45, 1.2, ease.outCubic),
      rot: [0, 6.28],
      spin: [-0.8, 0.8],
      color: ['accent', 'accent', 'secondary'],
      alpha: 0.8,
      alphaOver: keys([0, 0], [0.18, 1], [0.64, 0.76], [1, 0]),
      glow: 0.24,
    });
  }

  // 6. Luminous morning dust motes turning lazily upward inside the growing sunrise beam.
  const moteCount = fx.p.sunMotes;
  if (moteCount >= 1) {
    const moteStart = hoistStart + 0.12;
    const moteEmit = Math.min(0.84, Math.max(0.35, 1.2 - moteStart));
    const moteLifeMax = Math.min(0.48, Math.max(0.24, 1.62 - moteStart - moteEmit));
    fx.sprites({
      name: 'sunMotes',
      sprite: 'flare',
      at: moteStart,
      count: Math.round(moteCount * n),
      emit: moteEmit,
      life: [moteLifeMax * 0.6, moteLifeMax],
      from: { shape: 'box', w: frameW * 0.88, h: Math.max(shutterH * 0.6, reach * 0.65), at: [0, shutterH * 0.1 - reach * 0.12] },
      dir: Math.PI / 2,
      spread: 1.6,
      speed: [0.18 * k, 0.62 * k],
      drag: 2.2,
      gravity: -0.65 * k,
      wobble: { amp: 0.04, freq: 1.8 },
      size: [0.08 * k, 0.15 * k],
      rot: [0, 6.28],
      spin: calm ? [-0.3, 0.3] : [-1.2, 1.2],
      sizeOver: bump(0.35),
      alphaOver: fade(0.18, 0.42),
      color: ['core', 'primary', 'accent'],
      glow: 0.92,
    });
  }

  // Dynamic morning sunlight warming the doorway as the shutters climb.
  fx.light({
    name: 'sunBar',
    at: hoistStart,
    dur: 1.52,
    pos: [0, 0.15 * k],
    color: 'primary',
    radius: Math.max(frameW, reach) * 1.85,
    intensity: keys([0, 0], [0.22, calm ? 1.1 : 1.85], [0.76, 1.35], [1, 0]),
  });

  // Gentle wooden hoist sounds: rope pull, slat climb, dry rattle click, and morning sunlight chime.
  fx.sound('whoosh', { at: 0.06, pitch: 0.88, volume: 0.55 });
  fx.sound('rise', { at: hoistStart + 0.02, pitch: clamp01((speed - 0.5) / 1.35) * 0.6 + 0.65, volume: 0.72 });
  fx.sound('pop', { at: hoistStart + clampedHoist * 0.45, pitch: 0.72, volume: 0.48 });
  fx.sound('sparkle', { at: hoistEnd, pitch: 1.08, volume: 0.62 });
}

export default defineEffect({
  id: 'light.shop-shutter-sunrise-rise',
  title: 'Shop Shutter Sunrise Rise',
  category: 'light',
  kind: 'lightcast',
  objects: ['shutters', 'hoistRope'],
  use: 'Wooden shopfront shutters climb on a hand-cranked hoist rope with a dry slat rattle, spreading a bar of morning sunlight across the stone step as slat shadows retreat. Play it centred on the shop threshold.',
  find: {
    en: ['shop shutter', 'sunrise', 'wooden slats', 'rope hoist', 'morning light', 'sunbeam wedge', 'market stall', 'shutter rise', 'dawn opening'],
    zh: ['店铺卷帘', '晨光升起', '木百叶窗', '绳索拉闸', '朝阳门槛', '早市开铺'],
  },
  events: ['level.start', 'chest.open'],
  timing: 'once',
  duration: DUR,
  extent: 2.95,
  extentMax: 4.55,
  center: [0, 0.08],
  elemental: true,
  source: 'shop-shutter-sunrise-rise/lath-shutter-rope-hoist',
  params: {
    shutterCount: { default: 2, min: 1, max: 3, about: 'Number of side-by-side wooden shopfront shutters hoisted open in sequence; rounded to a whole number.' },
    hoistSpeed: { default: 1.0, min: 0.5, max: 1.85, about: 'How briskly the hand-cranked rope pulls the wooden slats upward: lower is a slow creak, higher zips open.' },
    ropeSlack: { default: 0.24, min: 0.04, max: 0.62, about: 'How far the hanging hoist rope bows outward in a slack curve beside the shutter frame.' },
    frameWidth: { default: 3.1, min: 1.8, max: 4.4, about: 'Total horizontal width of the shopfront shutter bay row, in units.' },
    shutterHeight: { default: 1.9, min: 1.15, max: 2.75, about: 'Vertical height of the wooden lath shutters above the stone step, in units.' },
    beamReach: { default: 2.1, min: 1.1, max: 3.3, about: 'How far the wedge of morning sunlight and retreating slat shadows spread across the stone step, in units.' },
    rattleDust: { default: 18, min: 0, max: 40, about: 'How many dry dust puffs and flecks shake loose from the rattling shutter guides; 0 for none.' },
    sunMotes: { default: 16, min: 0, max: 36, about: 'How many bright dust motes turn in the growing bar of morning sunlight; 0 for none.' },
  },
  variants: {
    goldenDawn: {
      about: 'Warm market-lane sunrise: honey-gold morning light pouring under dark cedar shutters with heavy timber dust.',
      colors: ['#ffd966', '#6e3d20', '#ff9d3b'],
      params: { hoistSpeed: 0.78, beamReach: 2.8, rattleDust: 30, sunMotes: 26 },
      speed: 0.9,
    },
    blueHour: {
      about: 'Cool pre-dawn blue light slipping under three narrow market shutters hauled briskly on a taut rope.',
      colors: ['#7cd8ff', '#263866', '#d6f0ff'],
      params: { shutterCount: 3, hoistSpeed: 1.5, ropeSlack: 0.08, frameWidth: 3.9 },
    },
    singleStall: {
      about: 'A single intimate corner shop shutter pulled on a loose swinging rope with a focused doorway sunbeam.',
      scale: 0.82,
      params: { shutterCount: 1, frameWidth: 2.0, ropeSlack: 0.55, beamReach: 1.7 },
    },
    cleanShop: {
      about: 'A freshly swept storefront opening swiftly with crisp morning sunbeams and no rattling frame dust.',
      colors: ['#fff0a6', '#4a5c78', '#8ae8ff'],
      params: { hoistSpeed: 1.45, sunMotes: 28, beamReach: 2.7 },
      parts: { rattleDust: { off: true } },
    },
    darkShutter: {
      about: 'A wide charcoal shutter lifts to reveal the scene beneath its slats.',
      colors: ['#202632', '#2b333f', '#566477'],
      glow: 0,
      scale: 2.2,
      params: { shutterCount: 1, frameWidth: 3.25, shutterHeight: 2.75, hoistSpeed: 1.12, rattleDust: 0, sunMotes: 0 },
      parts: {
        shutters: { size: 1.65, offset: [0, -1.35], speed: 0.72 },
        sunBar: { off: true }, stepLight: { off: true }, hoistRope: { off: true },
      },
    },
    blindSlit: {
      about: 'A thin blade of morning light slipping under a lowered wide blind as it lifts off the threshold.',
      colors: ['#ffd98c', '#2a2f3a', '#ffab5e'],
      params: {
        shutterCount: 1, hoistSpeed: 0.62, ropeSlack: 0.1, frameWidth: 3.8, shutterHeight: 2.45,
        beamReach: 1.9, rattleDust: 0, sunMotes: 10,
      },
      speed: 0.92,
      glow: 0.95,
      parts: {
        sunBar: { stretch: [1, 0.26], offset: [0, -1.023] },
        stepLight: { stretch: [1.55, 0.22], offset: [0, 0.746], opacity: 0.82 },
      },
    },
  },
  build(fx) {
    shopShutterRise(fx, false);
  },
  reduced(fx) {
    shopShutterRise(fx, true);
  },
});
