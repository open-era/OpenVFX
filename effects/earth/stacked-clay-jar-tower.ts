import { clamp01, defineEffect, ease, fade, fall, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { caravanseraiGateArch, sunlitDustPlume } from '../../shapes/earth-stacked-clay-jar-tower.ts';

type Param =
  | 'plumeDensity'
  | 'gateWidth'
  | 'settleTime'
  | 'sunWarmth'
  | 'archScale'
  | 'caravanSpeed'
  | 'plumeHeight'
  | 'moteCount';

function buildGatePlume(fx: Fx<Param>, calm: boolean): void {
  const { plumeDensity, gateWidth, settleTime, sunWarmth, archScale, caravanSpeed, plumeHeight, moteCount } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const lightBg = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;
  const own = (part: string): boolean => fx.recoloured(part, true);

  const TOTAL_DUR = 1.98;
  const PASS_START = 0.08;
  const PASS_DUR = Math.min(0.88, 0.68 / Math.max(0.55, caravanSpeed));
  const PLUME_AT = 0.12;
  const PLUME_DUR = Math.min(TOTAL_DUR - PLUME_AT - 0.06, 1.32 * settleTime);

  const archQuad = 1.72 * archScale;
  const archW = archQuad * (0.84 + 0.22 * gateWidth);
  const archH = archQuad * 0.96;

  // Clean geometric open/close for the caravanserai gateway arch so toon/pixel leave zero ghosts.
  const archOpen = (u: number): number => {
    const enter = ease.out(clamp01(u / 0.08));
    const exit = 1 - ease.inCubic(clamp01((u - 0.84) / 0.12));
    return enter * exit;
  };

  // 1. High roadside inn archway with flanking stacked terracotta clay jars and slanting low-sun beam.
  fx.shape(caravanseraiGateArch, {
    name: 'gateArch',
    at: 0,
    dur: TOTAL_DUR,
    pos: [0, 0.04 * archScale],
    size: [archW, archH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: keys([0, 0.2], [0.07, 1], [0.85, 1], [0.96, 0]),
    glow: soft && !lightBg ? clamp01(0.12 + 0.14 * sunWarmth) : 0,
    p: {
      scale: archOpen,
      width: gateWidth,
      sun: (u) => sunWarmth * (0.7 + 0.35 * Math.sin(clamp01(u) * Math.PI)),
    },
  });

  // 2. Rhythmic low caravan passage / hoof-kick ribbons filing left-to-right under the archway.
  const trailW = (0.095 + 0.045 * Math.min(1.5, plumeDensity)) * archScale * (soft ? 1.0 : 1.15);
  for (let i = 0; i < 2; i++) {
    const startAt = PASS_START + i * (PASS_DUR * 0.32);
    const dur = Math.min(TOTAL_DUR - startAt - 0.18, PASS_DUR);
    const yOff = (-0.36 + i * 0.09) * archScale;
    fx.ribbon({
      name: 'hoofTrails',
      at: startAt,
      dur,
      path: (s, u) => {
        const xSpan = 1.05 * archScale * (0.72 + 0.28 * gateWidth);
        const x = lerp(-xSpan, xSpan, s);
        const hoofHop = calm ? 0 : Math.abs(Math.sin(s * 11.0 + i * 1.4 - u * 4.5)) * 0.1 * archScale * plumeHeight;
        return [x, yOff + hoofHop + u * 0.12 * archScale * plumeHeight];
      },
      head: (u) => ease.out(clamp01(u / 0.52)),
      tail: (u) => ease.inOut(clamp01((u - 0.38) / 0.56)),
      width: keys([0, trailW * 0.45], [0.3, trailW], [0.76, trailW * 0.72], [0.96, 0]),
      taper: (s) => 0.25 + 0.75 * Math.sin(s * Math.PI),
      color: ['accent', 'primary', 'secondary'],
      alpha: soft ? fall(0.76) : fall(0.9),
      glow: soft && !lightBg ? 0.45 : 0,
      segments: 20,
    });
  }

  // 3. Billowy pale dust plume kicked up under the arch, hanging in the low sun and slowly thinning.
  const plumeW = (1.34 + 0.36 * plumeDensity) * archScale * (0.82 + 0.18 * gateWidth);
  const plumeH = (0.98 + 0.3 * plumeHeight) * archScale * (0.8 + 0.2 * plumeDensity);
  fx.shape(sunlitDustPlume, {
    name: 'dustPlume',
    at: PLUME_AT,
    dur: PLUME_DUR,
    pos: (u) => [
      lerp(-0.14, 0.22, ease.out(u)) * archScale,
      lerp(-0.24, 0.24 * plumeHeight, ease.outCubic(u)) * archScale,
    ],
    size: [plumeW, plumeH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: keys([0, 0.15], [0.16, clamp01(0.68 + 0.22 * plumeDensity)], [0.68, clamp01(0.58 + 0.18 * plumeDensity)], [0.96, 0]),
    glow: soft && !lightBg ? clamp01(0.18 + 0.18 * sunWarmth) : 0,
    p: {
      scale: (u) => {
        const up = ease.outCubic(clamp01(u / 0.22));
        const down = 1 - ease.in(clamp01((u - 0.76) / 0.2));
        return up * down;
      },
      rise: (u) => ease.out(u) * (0.55 + 0.55 * plumeHeight),
      thin: (u) => ease.in(clamp01((u - 0.42) / 0.54)),
      sun: sunWarmth,
    },
  });

  // 4. Low-sun gateway bloom & warm threshold ring illuminating the hanging plume.
  const haloDur = Math.min(TOTAL_DUR - 0.18, 0.95 * settleTime);
  if (soft) {
    fx.shape(glow, {
      name: 'sunShaft',
      at: 0.14,
      dur: haloDur,
      pos: [0.06 * archScale, 0.18 * archScale * plumeHeight],
      size: [(1.45 + 0.42 * sunWarmth) * archScale, (1.28 + 0.36 * plumeHeight) * archScale],
      color: 'accent',
      color2: 'primary',
      alpha: keys([0, 0], [0.25, clamp01(0.24 + 0.18 * sunWarmth) * (lightBg ? 0.5 : 1)], [0.75, 0.18], [1, 0]),
      glow: lightBg ? 0 : 0.7,
      p: { power: 1.75 },
    });
  }

  if (flat) {
    fx.shape(solidRing, {
      name: 'sunShaft',
      at: 0.14,
      dur: Math.min(0.68, haloDur),
      pos: [0.04 * archScale, 0.08 * archScale],
      size: (1.1 + 0.28 * sunWarmth) * archScale,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      glow: 0,
      p: {
        radius: (u) => lerp(0.26, 0.86, ease.outCubic(u)),
        width: keys([0, 0], [0.16, 0.06 * chunk], [0.85, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'sunShaft',
      at: 0.14,
      dur: Math.min(0.68, haloDur),
      pos: [0.04 * archScale, 0.08 * archScale],
      size: (1.2 + 0.3 * sunWarmth) * archScale,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      alpha: keys([0, 0], [0.2, clamp01(0.32 + 0.16 * sunWarmth)], [0.95, 0]),
      glow: lightBg ? 0 : 0.62,
      p: {
        radius: (u) => lerp(0.22, 0.82, ease.outCubic(u)),
        width: (u) => lerp(0.12, 0.02, ease.out(u)),
        bloom: 0.55,
      },
    });
  }

  fx.light({
    name: 'sunShaft',
    at: 0.1,
    dur: Math.min(TOTAL_DUR - 0.16, 1.35 * settleTime),
    pos: [0.05 * archScale, 0.12 * archScale],
    color: 'accent',
    radius: (2.4 + 0.85 * sunWarmth) * archScale,
    intensity: keys([0, 0.25 * fx.intensity], [0.35, (0.65 + 0.35 * sunWarmth) * fx.intensity], [1, 0]),
  });

  // 5. Kicked-up hoof dust puffs & golden sunlit air motes settling under real gravity.
  if (moteCount >= 1) {
    const total = Math.max(4, Math.round(moteCount * (calm ? 0.45 : 1) * fx.intensity));
    const puffN = Math.max(2, Math.round(total * 0.58));
    const glintN = Math.max(2, total - puffN);
    const sz = (0.11 + 0.04 * archScale) * (soft ? 1.28 : 1.08);
    const emitSpan = Math.min(0.55, PASS_DUR * 0.72);
    const maxLife = Math.min(0.86, Math.max(0.34, TOTAL_DUR - PASS_START - emitSpan - 0.24) * clamp01(0.55 + 0.35 * settleTime));

    fx.sprites({
      name: 'dustMotes',
      sprite: 'mote',
      at: PASS_START + 0.04,
      emit: emitSpan,
      count: puffN,
      life: [maxLife * 0.55, maxLife],
      from: {
        shape: 'line',
        from: [-0.66 * archScale * gateWidth, -0.42 * archScale],
        to: [0.66 * archScale * gateWidth, -0.34 * archScale],
      },
      dir: Math.PI * 0.42,
      spread: 1.05,
      speed: calm ? [0.55, 1.05] : [1.05 * plumeHeight, 2.2 * plumeHeight],
      gravity: calm ? 1.3 : 2.8,
      drag: 1.45,
      size: [sz * 0.85, sz * 1.52],
      sizeOver: keys([0, 0.3], [0.22, 1], [0.74, 0.82], [1, 0]),
      alpha: 0.96,
      alphaOver: fade(0.12, 0.42),
      color: own('dustMotes') ? ['primary', 'secondary'] : ['primary', 'accent', 'secondary'],
      glow: soft && !lightBg ? 0.45 : 0,
    });

    const glintLife = Math.min(0.78, Math.max(0.3, TOTAL_DUR - 0.24 - 0.48));
    fx.sprites({
      name: 'dustMotes',
      sprite: 'flare',
      at: 0.24,
      emit: 0.42,
      count: glintN,
      life: [glintLife * 0.55, glintLife],
      from: { shape: 'box', w: 1.15 * archScale * gateWidth, h: 0.75 * archScale * plumeHeight, at: [0.05 * archScale, 0.14 * archScale] },
      dir: Math.PI * 0.3,
      spread: 1.6,
      speed: calm ? [0.25, 0.55] : [0.45, 1.05],
      gravity: calm ? 0.55 : 1.25,
      drag: 1.65,
      size: [sz * 0.78, sz * 1.38],
      sizeOver: keys([0, 0.25], [0.3, 1], [0.76, 0.74], [1, 0]),
      rot: [0, 6.28],
      spin: calm ? 0 : [-2.4, 2.4],
      alpha: 0.98,
      alphaOver: fade(0.15, 0.4),
      color: own('dustMotes') ? ['accent', 'primary'] : ['accent', 'primary'],
      glow: soft && !lightBg ? 0.74 : 0,
    });
  }

  fx.sound('whoosh', { at: PASS_START, pitch: 0.78, volume: 0.32 });
  fx.sound('hit', { at: PASS_START + 0.12, pitch: 0.72, volume: 0.22 });
  fx.sound('sparkle', { at: 0.42, pitch: 0.85, volume: 0.24 });
}

export default defineEffect({
  id: 'earth.stacked-clay-jar-tower',
  title: 'Stacked clay jar tower',
  category: 'earth',
  kind: 'vapour',
  objects: ['gateArch'],
  use: 'A laden caravan files under the high arched gate of a dusty roadside caravanserai flanked by stacked clay jars, kicking up a pale sunlit dust plume that hangs and slowly settles.',
  find: {
    en: ['clay jar tower', 'caravanserai gate', 'dust plume', 'roadside inn', 'archway dust', 'donkey caravan', 'sunlit dust'],
    zh: ['陶罐塔', '驿站拱门尘雾', '商队扬尘', '夕阳尘柱'],
  },
  events: ['footstep', 'land'],
  timing: 'once',
  duration: 2.05,
  extent: 2.35,
  extentMax: 4.2,
  elemental: false,
  params: {
    plumeDensity: {
      default: 1.0,
      min: 0.35,
      max: 1.8,
      about: 'Thickness and billow breadth of the pale dust plume kicked up under the gateway arch.',
    },
    gateWidth: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Width of the high roadside inn archway opening and packed-earth courtyard threshold.',
    },
    settleTime: {
      default: 1.0,
      min: 0.55,
      max: 1.45,
      about: 'How long the hanging sunlit dust plume lingers over the gateway before thinning away.',
    },
    sunWarmth: {
      default: 1.0,
      min: 0.3,
      max: 1.8,
      about: 'Strength of the low afternoon sunbeam pouring through the arch and gilding the dust.',
    },
    archScale: {
      default: 1.0,
      min: 0.68,
      max: 1.42,
      about: 'Overall scale of the caravanserai gatehouse arch, flanking clay jars and dust plume.',
    },
    caravanSpeed: {
      default: 1.0,
      min: 0.6,
      max: 1.65,
      about: 'Pace at which the laden caravan trails sweep through under the archway.',
    },
    plumeHeight: {
      default: 1.0,
      min: 0.55,
      max: 1.55,
      about: 'How high the pale hoof-kicked dust cloud rises into the gateway sunbeam.',
    },
    moteCount: {
      default: 24,
      min: 0,
      max: 48,
      about: 'Number of kicked-up earth dust puffs and sunlit air motes drifting through the gate; 0 for none.',
    },
  },
  variants: {
    lowSunOchre: {
      about: 'A golden late-afternoon roadside inn archway with a thick sunlit ochre dust plume.',
      colors: ['#e8b66b', '#7a3e2d', '#fff0a8'],
      params: { plumeDensity: 1.45, sunWarmth: 1.65, moteCount: 38 },
    },
    desertSquall: {
      about: 'A wide windswept sandstone gateway with a brisk caravan pass and high billowing sand motes.',
      colors: ['#f0d6a3', '#6b5c4f', '#ffe88a'],
      params: { gateWidth: 1.35, caravanSpeed: 1.5, plumeHeight: 1.45, moteCount: 44 },
    },
    duskQuiet: {
      about: 'A narrow twilight archway where a thin settling veil hangs quietly with no loose dust motes.',
      colors: ['#c49bb8', '#3c3154', '#f7c57c'],
      params: { gateWidth: 0.72, sunWarmth: 0.45, settleTime: 1.35 },
      parts: { dustMotes: { off: true } },
    },
    terracottaCourt: {
      about: 'A grand terracotta courtyard gateway framed by stacked clay jars with no hoof-trail ribbons.',
      colors: ['#df7e52', '#522c24', '#ffd87a'],
      params: { archScale: 1.28, plumeDensity: 1.5 },
      parts: { hoofTrails: { off: true } },
    },
  },
  source: 'stacked-clay-jar-tower/halvera-gate-dust-plume',
  build(fx) {
    buildGatePlume(fx, false);
  },
  reduced(fx) {
    buildGatePlume(fx, true);
  },
});
