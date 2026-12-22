import { bump, clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { flueHearthGlow, rooftopClayFlue } from '../../shapes/smoke-rooftop-cooking-smoke.ts';

type Param =
  | 'threadCount'
  | 'riseSpeed'
  | 'threadThinness'
  | 'plumeHeight'
  | 'windDrift'
  | 'hearthGlow'
  | 'puffRate'
  | 'emberRate';

function buildRooftopSmoke(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  const threads = Math.max(1, Math.round(fx.p.threadCount));
  const speed = Math.max(1, Math.round(calm ? 1 : fx.p.riseSpeed));
  const thin = fx.p.threadThinness;
  const plumeH = fx.p.plumeHeight;
  const drift = fx.p.windDrift;
  const hearth = fx.p.hearthGlow;

  // Shared chimney & parapet anchors centred around [0, 0.4] so the rising smoke fills the frame cleanly.
  const fluePosY = -1.06 * k;
  const flueW = 1.92 * k;
  const flueH = 1.28 * k;
  const mouthY = fluePosY + flueH * 0.46;
  const riseSpan = 2.62 * plumeH * k;

  // Periodic hearth draft flicker repeating `speed` whole times per 3 s cycle.
  const draftFlicker = (u: number): number => {
    const w1 = 0.5 - 0.5 * Math.cos(u * speed * 6.2831853);
    const w2 = 0.5 + 0.5 * Math.sin(u * 6.2831853);
    return calm ? 0.55 + 0.2 * w2 : clamp01(0.35 + 0.45 * w1 + 0.2 * w2);
  };

  // Clean release closing: smoke threads disconnect smoothly first, then clay flue & hearth glow close cleanly.
  const bodyClose = {
    size: (e: number): number => (e < 0.7 ? 1 + 0.025 * ease.out(e / 0.7) : 1.025 * (1 - (e - 0.7) / 0.3)),
    alpha: solid ? 1 : keys([0, 1], [0.38, 1], [0.64, 0]),
    p: {
      open: keys([0, 1], [0.16, 1], [0.54, 0]),
    },
  };
  const threadClose = {
    size: keys([0, 1], [0.1, 0.85], [0.18, 0]),
    alpha: solid ? keys([0, 1], [0.18, 1], [0.24, 0]) : keys([0, 1], [0.24, 0]),
  };

  // 1. Rising braided cooking-smoke threads climbing out of the clay flue, swaying and thinning into the air.
  const threadPalettes: readonly (readonly Role[])[] = [
    ['accent', 'primary', 'core'],
    ['primary', 'accent', 'secondary'],
    ['secondary', 'primary', 'accent'],
  ];
  const baseThreadW = (0.24 / Math.pow(thin, 0.76)) * k * (solid ? Math.min(1.22, chunk * 0.8) : 1);
  for (let i = 0; i < threads; i += 1) {
    const frac = threads > 1 ? i / (threads - 1) - 0.5 : 0;
    const laneOffX = frac * 0.24 * k;
    const phase = i * 1.85 + fx.rand.angle();
    const swayAmp = (calm ? 0.08 : 0.22 + 0.08 * (i % 2)) * k;
    const freq = 1.65 + 0.35 * (i % 3);
    const heightMul = 0.86 + 0.22 * (1 - Math.abs(frac) * 1.4);
    const wMul = 0.84 + 0.28 * (1 - Math.abs(frac));
    const palette = threadPalettes[i % threadPalettes.length]!;

    fx.ribbon({
      name: 'smokeThreads',
      segments: 24,
      path: (s, u) => {
        // Exact U-periodic upward travelling sine wave along the climbing smoke thread.
        const travel = 6.2831853 * (s * freq - u * speed) + phase;
        const breeze = drift * 1.25 * s * s * k;
        const spreadX = frac * 0.52 * s * s * k;
        const curl = Math.sin(travel) * swayAmp * Math.pow(s, 0.85) * (1 - 0.2 * s);
        const x = laneOffX + breeze + spreadX + curl;
        const y = mouthY + riseSpan * heightMul * s;
        return [x, y];
      },
      head: 1,
      tail: 0,
      width: (u) => baseThreadW * wMul * (0.86 + 0.18 * draftFlicker(u)),
      taper: (s) => Math.sin(Math.pow(s, 0.75) * Math.PI) * (1.28 - 0.86 * s),
      color: palette,
      alpha: solid ? 1 : 0.74,
      glow: soft ? 0.36 : 0,
      close: threadClose,
    });
  }

  // 2. Soft buoyant evening smoke puffs curling up out of the clay chimney flue lip; 0 for none.
  // Max life 1.5 s divides the 3 s period cleanly.
  if (fx.p.puffRate >= 1) {
    const puffScale = (solid ? 0.72 : 1.08) * k / Math.sqrt(chunk);
    const puffSizeMul = 1 / Math.pow(thin, 0.32);
    fx.sprites({
      name: 'smokePuffs',
      sprite: 'puff',
      rate: fx.p.puffRate * n,
      life: [0.65, 1.5],
      from: { shape: 'disc', r: 0.18 * k, at: [0, mouthY + 0.08 * k] },
      dir: Math.PI * 0.5 - drift * 0.44,
      spread: 0.46,
      speed: [0.6 * plumeH * k, 1.35 * plumeH * k],
      drag: 1.15,
      gravity: -1.42 * plumeH * k,
      size: [0.21 * puffScale * puffSizeMul, 0.36 * puffScale * puffSizeMul],
      sizeOver: ramp(0.48, 1.52, ease.outCubic),
      rot: [0, 6.283],
      spin: calm ? [-0.25, 0.25] : [-0.7, 0.7],
      color: ['primary', 'accent', 'secondary'],
      alpha: solid ? 0.85 : 0.62,
      alphaOver: bump(0.3),
      glow: soft ? 0.24 : 0,
      wobble: calm ? undefined : { amp: 0.09, freq: 1.6 },
      close: { size: keys([0, 1], [0.32, 0]) },
    });

    // Final quiet puff sigh when the evening fire is banked.
    fx.sprites({
      name: 'smokePuffs',
      when: 'stop',
      at: 0.02,
      sprite: 'puff',
      count: Math.max(3, Math.round(fx.p.puffRate * 0.35 * n)),
      life: [0.22, 0.42],
      from: { shape: 'disc', r: 0.16 * k, at: [0, mouthY + 0.06 * k] },
      dir: Math.PI * 0.5 - drift * 0.35,
      spread: 0.6,
      speed: [0.5 * k, 1.1 * k],
      drag: 1.8,
      gravity: -1.1 * k,
      size: [0.16 * puffScale, 0.26 * puffScale],
      sizeOver: bump(0.32),
      rot: [0, 6.283],
      color: ['primary', 'secondary'],
      alpha: solid ? 0.85 : 0.55,
      alphaOver: fall(0.35),
      glow: soft ? 0.2 : 0,
    });
  }

  // 3. Tiny glowing hearth embers lifting up the clay flue draft (buoyant negative gravity); 0 for none.
  // Max life 0.75 s divides the 3 s period cleanly.
  if (fx.p.emberRate >= 1) {
    fx.sprites({
      name: 'hearthSparks',
      sprite: 'spark',
      rate: fx.p.emberRate * n,
      life: [0.3, 0.75],
      from: { shape: 'disc', r: 0.14 * k, at: [0, mouthY] },
      dir: Math.PI * 0.5 - drift * 0.38,
      spread: 0.58,
      speed: calm ? [0.5 * k, 1.1 * k] : [0.9 * k, 2.0 * k],
      drag: 1.8,
      gravity: -2.1 * k,
      size: [0.055 * k, 0.095 * k],
      aspect: [1.5, 2.6],
      rot: 'velocity',
      sizeOver: bump(0.28),
      alphaOver: solid ? 1 : fall(0.45),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.94 : 0,
      wobble: calm ? undefined : { amp: 0.06, freq: 2.8 },
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // 4. Stepped rooftop parapet wall and tapered terracotta clay chimney flue in the foreground.
  fx.shape(rooftopClayFlue, {
    name: 'clayFlue',
    pos: [0, fluePosY],
    size: [flueW, flueH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: solid ? 1 : 0.98,
    glow: soft ? 0.2 : 0,
    p: {
      hearth,
      open: 1,
      bloom: soft ? 0.78 : 0,
    },
    close: bodyClose,
  });

  // 5. Glowing cooking-fire throat sitting inside the mouth of the clay flue.
  fx.shape(flueHearthGlow, {
    name: 'hearthMouth',
    pos: [0, mouthY + 0.04 * k],
    size: [0.58 * k, 0.44 * k],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: solid ? 1 : 0.94,
    glow: soft ? 0.92 : 0,
    p: {
      hearth,
      flicker: draftFlicker,
      open: 1,
      bloom: soft ? 0.92 : 0,
    },
    close: {
      size: keys([0, 1], [0.46, 0]),
      alpha: solid ? 1 : keys([0, 1], [0.42, 0]),
      p: { open: keys([0, 1], [0.1, 1], [0.38, 0]) },
    },
  });

  // 6. Warm evening hearth light radiating from the clay flue mouth.
  fx.light({
    name: 'hearthLight',
    pos: [0, mouthY + 0.1 * k],
    color: 'accent',
    radius: 4.2 * k,
    intensity: (u) => (calm ? 0.75 : 1.25) * draftFlicker(u) * Math.min(hearth, 1.8),
    close: { alpha: keys([0, 1], [0.42, 0]) },
  });

  fx.sound('rain', { loop: true, pitch: 0.72, volume: 0.26 });
  fx.sound('whoosh', { at: 0.05, pitch: 0.82, volume: 0.38 });
  fx.sound('pop', { when: 'stop', pitch: 0.76, volume: 0.36 });
}

export default defineEffect({
  id: 'smoke.rooftop-cooking-smoke',
  title: 'Rooftop Cooking Smoke',
  category: 'smoke',
  kind: 'vapour',
  objects: ['clayFlue', 'hearthMouth'],
  use: 'Slender braided threads of evening cooking smoke climb out of a terracotta clay flue past a rooftop parapet, thinning into the air as the hearth catches. Place it on a rooftop chimney or stove vent.',
  find: {
    en: [
      'rooftop cooking smoke',
      'chimney smoke',
      'clay flue',
      'smoke thread',
      'hearth smoke',
      'parapet chimney',
      'evening fire',
      'cooking smoke',
      'rising wisp',
      'village chimney',
    ],
    zh: ['屋顶炊烟', '烟囱青烟', '陶土烟道', '袅袅炊烟', '傍晚炉烟', '屋檐烟柱'],
  },
  events: ['fire.burn', 'ambient.dust', 'weather.fog'],
  timing: 'sustained',
  duration: 3,
  release: 0.55,
  attack: 0.18,
  extent: 2.8,
  extentMax: 4.4,
  center: [0, 0.4],
  elemental: true,
  source: 'rooftop-cooking-smoke/clay-flue-first-thread',
  params: {
    threadCount: {
      default: 3,
      min: 1,
      max: 6,
      about: 'How many slender braided smoke threads climb upward out of the clay chimney flue.',
    },
    riseSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Upward wave cycles travelling along the rising smoke threads every 3 seconds; rounded to a whole number for a seamless loop.',
    },
    threadThinness: {
      default: 1,
      min: 0.45,
      max: 1.85,
      about: 'How slender each smoke thread tapers as it climbs: 0.45 draws broad thick plumes, 1.85 draws delicate hairline threads.',
    },
    plumeHeight: {
      default: 1,
      min: 0.55,
      max: 1.55,
      about: 'How high the rising cooking smoke threads and buoyant puffs climb past the rooftop parapet.',
    },
    windDrift: {
      default: 0.32,
      min: -1,
      max: 1,
      about: 'Evening breeze leaning the rising smoke threads left (negative) or right (positive) above the parapet.',
    },
    hearthGlow: {
      default: 1,
      min: 0.3,
      max: 1.9,
      about: 'Warmth and brightness of the catching cooking fire glowing inside the mouth of the clay flue.',
    },
    puffRate: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Soft buoyant smoke puffs curling out of the clay flue lip per second; 0 for none.',
    },
    emberRate: {
      default: 8,
      min: 0,
      max: 24,
      about: 'Tiny glowing cooking-fire sparks drifting up from the chimney mouth per second; 0 for none.',
    },
  },
  variants: {
    eveningSupper: {
      about: 'Warm terracotta rooftop at dusk with pale ivory-amber cooking smoke and a glowing hearth fire.',
      colors: ['#ffd29d', '#9e523a', '#ff9b42', '#fff7e6'],
      params: { threadCount: 4, hearthGlow: 1.55, windDrift: 0.45, puffRate: 14 },
    },
    firstThread: {
      about: 'A single delicate hairline thread rising straight up in still evening air as the kindling catches.',
      colors: ['#c8d6e5', '#6b5b6e', '#ffb36b', '#fff5e6'],
      params: { threadCount: 1, threadThinness: 1.75, windDrift: 0, puffRate: 4, emberRate: 4 },
    },
    hearthGust: {
      about: 'Brisk rooftop crosswind bending thick smoky plumes sideways with lively sparks off a roaring clay flue.',
      colors: ['#ff884d', '#5c3c4c', '#ffe066', '#ffffff'],
      params: { threadCount: 5, threadThinness: 0.55, windDrift: 0.92, riseSpeed: 4, emberRate: 22, puffRate: 20 },
    },
    incenseWisps: {
      about: 'Fine wisps of incense smoke curl around one another and fade as they drift upward.',
      colors: ['#96a9bd', '#708597', '#bdcad5', '#8196ae'],
      scale: 1.18,
      speed: 0.8,
      glow: 0.3,
      params: {
        threadCount: 3, riseSpeed: 1, threadThinness: 1.7, plumeHeight: 1.12, windDrift: 0.35,
        puffRate: 0, emberRate: 0,
      },
      parts: { clayFlue: { off: true }, hearthMouth: { off: true }, hearthLight: { off: true } },
    },
    canopyFog: {
      about: 'A thin veil of cool mist rises slowly through the treetops and fades into the air.',
      colors: ['#628b83', '#486777', '#849f9b', '#c3d8d4'],
      speed: 0.4,
      glow: 0,
      scale: 1.45,
      params: {
        threadCount: 2, riseSpeed: 1, threadThinness: 1.5, plumeHeight: 0.78, windDrift: 0.23,
        puffRate: 10, emberRate: 0,
      },
      parts: {
        clayFlue: { off: true }, hearthMouth: { off: true }, hearthLight: { off: true },
        smokeThreads: { size: 0.56, colors: ['#426561', '#537472', '#486966', '#72918e'] },
        smokePuffs: { size: 3.4 },
      },
    },
    eveningMist: {
      about: 'A thin veil of blue-violet mist rises slowly and drifts sideways in the evening air.',
      colors: ['#35405b', '#594f68', '#56637c', '#b5b3ca'],
      speed: 0.38,
      glow: 0,
      scale: 1.3,
      params: {
        threadCount: 1, riseSpeed: 1, threadThinness: 1.65, plumeHeight: 0.72, windDrift: 0.35,
        puffRate: 16, emberRate: 0,
      },
      parts: {
        clayFlue: { off: true }, hearthMouth: { off: true }, hearthLight: { off: true },
        smokeThreads: { size: 0.65, colors: ['#323f56', '#43425c', '#45506a', '#534e68'] },
        smokePuffs: { size: 2.9 },
      },
    },
    burntMetal: {
      about: 'A thin thread of blue-gray smoke curls up from scorched metal as it cools.',
      colors: ['#96a6b6', '#656d75', '#626873', '#b0becb'],
      scale: 1.42,
      glow: 0,
      speed: 0.86,
      params: {
        threadCount: 1, riseSpeed: 2, threadThinness: 1.8, plumeHeight: 0.96, windDrift: 0.23,
        puffRate: 7, emberRate: 0,
      },
      parts: {
        clayFlue: { off: true }, hearthMouth: { off: true }, hearthLight: { off: true },
        smokeThreads: { size: 0.9 }, smokePuffs: { size: 1.04 },
      },
    },
    steamThread: {
      about: 'A single thin thread of pale steam curls upward and vanishes into the air.',
      colors: ['#9fbcca', '#849eae', '#e0f2f7', '#8098ac'],
      scale: 1.6,
      speed: 0.68,
      glow: 0.45,
      params: {
        threadCount: 1, riseSpeed: 2, threadThinness: 1.85, plumeHeight: 0.82, windDrift: 0.14,
        puffRate: 8, emberRate: 0,
      },
      parts: {
        clayFlue: { off: true }, hearthMouth: { off: true }, hearthLight: { off: true },
        smokePuffs: { size: 0.82 },
      },
    },
    quietEmber: {
      about: 'Compact, sleepy late-evening chimney releasing two thin slow threads with no drifting puffs or sparks.',
      scale: 0.8,
      params: { threadCount: 2, riseSpeed: 1, plumeHeight: 0.72, puffRate: 0, emberRate: 0 },
    },
    marketHaze: {
      about: 'Warm cooking haze drifts slowly around the amber glow of a market stall lamp, softening its light into broad clouds.',
      colors: ['#ffc487', '#a06e52', '#ff9a2e', '#ffe8bc'],
      scale: 1.8,
      speed: 0.45,
      glow: 0.25,
      params: {
        threadCount: 3, riseSpeed: 1, threadThinness: 1.35, plumeHeight: 1.1, windDrift: 0.55,
        hearthGlow: 1.45, puffRate: 14, emberRate: 0,
      },
      parts: {
        clayFlue: { off: true },
        hearthMouth: { size: 1.25 },
        smokeThreads: { size: 0.95, colors: ['#ffc98f', '#d9a074', '#ffe0b4', '#a87850'] },
        smokePuffs: { size: 4.0, colors: ['#ffd09a', '#d9a074', '#ffe6bc', '#9c7050'] },
      },
    },
  },
  build(fx) {
    buildRooftopSmoke(fx, false);
  },
  reduced(fx) {
    buildRooftopSmoke(fx, true);
  },
});
