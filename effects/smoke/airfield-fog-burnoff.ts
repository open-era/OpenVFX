import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { apronEdgeLamps, apronTarmacSlab, mistCurlRoll, mistPeelSheet } from '../../shapes/smoke-airfield-fog-burnoff.ts';

const HALF_PI = Math.PI * 0.5;
const PEEL_SLICES = 6;

type Params =
  | 'peelWidth'
  | 'driftSpeed'
  | 'tarmacGloss'
  | 'slabWidth'
  | 'slabDepth'
  | 'lampCount'
  | 'wispCount'
  | 'dewCount';

function compose(fx: Fx<Params>, calm: boolean): void {
  const { peelWidth, driftSpeed, tarmacGloss, slabWidth, slabDepth, lampCount, wispCount, dewCount } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Shared timeline over duration = 1.75 s so all layers clear cleanly well before the end even at min driftSpeed.
  const endAt = fx.duration - 0.16;
  const tPeel0 = 0.16;
  const peelDur = 0.86 / driftSpeed;
  const tPeelEnd = Math.min(endAt - 0.18, tPeel0 + peelDur);
  const actualPeelDur = Math.max(0.32, tPeelEnd - tPeel0);

  // Quad framing for the wet concrete airfield apron slab & mist sheet.
  const slabPadX = 0.24;
  const slabPadY = 0.24;
  const quadW = slabWidth + slabPadX;
  const quadH = slabDepth + slabPadY;
  const hxUv = slabWidth / quadW;
  const hyUv = slabDepth / quadH;
  const slabPos: Vec2 = [0, -0.14];

  // Normalized peel progress along slab width (-1.15 left edge -> +1.18 past right edge).
  const uPeel0 = clamp01(tPeel0 / endAt);
  const uPeelEnd = clamp01(tPeelEnd / endAt);
  const peelFracAtTime = (u: number): number => {
    if (u <= uPeel0) return 0;
    if (u >= uPeelEnd) return 1;
    const pu = (u - uPeel0) / Math.max(0.01, uPeelEnd - uPeel0);
    return calm ? pu : ease.inOut(pu);
  };
  const peelNormX = (u: number): number => lerp(-1.14, 1.18, peelFracAtTime(u));

  // Synchronized flat-theme shrink curve for slab & lamps so the whole apron exits cleanly with zero ghosts.
  const slabScale = flat
    ? keys([0, 0.82], [0.08, 1], [0.8, 1], [0.88, 0.48], [0.885, 0], [1, 0])
    : keys([0, 0.9], [0.1, 1], [0.84, 1], [1, 0.94]);
  const slabAlpha = flat ? fade(0.03, 0) : fade(0.08, 0.24);

  // 1. Wet dark concrete apron slab shining underneath as the dawn mist peels back.
  fx.shape(apronTarmacSlab, {
    name: 'tarmacSlab',
    at: 0,
    dur: endAt,
    pos: slabPos,
    size: [(u) => quadW * slabScale(u), (u) => quadH * slabScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: slabAlpha,
    glow: soft ? 0.34 : 0,
    p: {
      hx: hxUv,
      hy: hyUv,
      peelX: peelNormX,
      gloss: tarmacGloss,
      sheenPos: (u) => lerp(-1.25, 1.2, peelFracAtTime(u)),
    },
  });

  // 2. Emerging airfield apron edge lights & shimmering wet concrete reflections behind the retreating mist.
  fx.shape(apronEdgeLamps, {
    name: 'apronLamps',
    at: 0,
    dur: endAt,
    pos: slabPos,
    size: [(u) => quadW * slabScale(u), (u) => quadH * slabScale(u)],
    color: 'accent',
    color2: 'primary',
    color3: hot('apronLamps'),
    alpha: slabAlpha,
    glow: soft ? 0.85 : 0,
    p: {
      hx: hxUv,
      hy: hyUv,
      count: lampCount,
      peelX: peelNormX,
      gloss: tarmacGloss,
    },
  });
  fx.light({
    name: 'apronLamps',
    at: tPeel0,
    dur: Math.max(0.35, endAt - tPeel0),
    pos: [0, slabPos[1] + slabDepth * 0.4],
    color: 'accent',
    intensity: keys([0, 0], [0.3, 0.95 * fx.intensity * (0.65 + 0.35 * tarmacGloss)], [0.75, 0.65 * fx.intensity], [1, 0]),
    radius: slabWidth * 1.45,
  });

  // 3. Low pale white mist blanket lying across the concrete apron before peeling off the right edge.
  const mistDur = Math.min(endAt - 0.04, tPeelEnd + 0.06);
  const mistAlpha = flat ? keys([0, 1], [0.92, 1], [0.95, 0], [1, 0]) : fade(0.06, 0.16);
  const mistPeelU = (u: number): number => {
    const t = u * mistDur;
    if (t <= tPeel0) return -1.14;
    const pu = clamp01((t - tPeel0) / actualPeelDur);
    return lerp(-1.14, 1.18, calm ? pu : ease.inOut(pu));
  };
  fx.shape(mistPeelSheet, {
    name: 'mistBlanket',
    at: 0,
    dur: mistDur,
    pos: [slabPos[0], slabPos[1] + 0.04],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: hot('mistBlanket'),
    alpha: mistAlpha,
    glow: soft ? 0.55 : 0,
    p: {
      hx: hxUv,
      hy: hyUv,
      peelX: mistPeelU,
      drift: calm ? 0 : ramp(0, 1.2, ease.linear),
      fillAmt: soft ? 0.84 : 1,
    },
  });

  // 4. Billowing rolled-up mist lip riding the retreating peel boundary cleanly across the apron slab.
  const curlDur = actualPeelDur + 0.1;
  const curlQuadW = peelWidth * 1.15 + 0.26;
  const curlQuadH = slabDepth * 1.06 + 0.24;
  const curlRx = (peelWidth * 0.96) / curlQuadW;
  const curlRy = (slabDepth * 0.94) / curlQuadH;
  const curlProgress = (u: number): number => {
    const pu = clamp01(u / (actualPeelDur / curlDur));
    return calm ? pu : ease.inOut(pu);
  };
  const curlScaleCurve = (u: number): number => {
    const enter = clamp01(u / 0.14);
    const exit = u < 0.78 ? 1 : clamp01((1 - u) / 0.22);
    const s = Math.min(enter, exit);
    return flat && s < 0.44 ? 0 : s;
  };
  const curlLiftY = (u: number): number => {
    const p = curlProgress(u);
    return slabPos[1] + 0.06 + (calm ? 0.02 : 0.09 * Math.sin(p * Math.PI));
  };
  fx.shape(mistCurlRoll, {
    name: 'peelCurl',
    at: tPeel0,
    dur: curlDur,
    pos: (u) => [lerp(-slabWidth * 0.96, slabWidth * 1.0, curlProgress(u)), curlLiftY(u)],
    size: [(u) => curlQuadW * curlScaleCurve(u), (u) => curlQuadH * curlScaleCurve(u)],
    rot: (u) => (calm ? -0.04 : lerp(-0.04, -0.11, curlProgress(u))),
    color: 'primary',
    color2: 'accent',
    color3: hot('peelCurl'),
    alpha: flat ? 1 : keys([0, 0.2], [0.14, 1], [0.76, 1], [1, 0]),
    glow: soft ? 0.56 : 0,
    p: {
      rx: curlRx,
      ry: curlRy,
      curlPhase: calm ? 0 : ramp(0, 1.6, ease.linear),
      fillAmt: soft ? 0.92 : 1,
    },
  });

  // 5. Buoyant pale mist wisps curling upward off the rolling peel crest as it moves left to right.
  const totalWisps = Math.round(wispCount * fx.intensity * (calm ? 0.45 : 1));
  if (totalWisps > 0) {
    const share = (i: number): number =>
      Math.round((totalWisps * (i + 1)) / PEEL_SLICES) - Math.round((totalWisps * i) / PEEL_SLICES);
    const wispSizeCurve = flat
      ? keys([0, 0.65], [0.22, 1], [0.7, 0.5], [0.705, 0])
      : keys([0, 0.45], [0.22, 1], [0.72, 0.72], [1, 0]);

    for (let i = 0; i < PEEL_SLICES; i += 1) {
      const n = share(i);
      if (n > 0) {
        const s0 = i / PEEL_SLICES;
        const s1 = (i + 1) / PEEL_SLICES;
        const pieceAt = tPeel0 + s0 * actualPeelDur;
        const pieceEmit = Math.max(0.02, (s1 - s0) * actualPeelDur);
        const maxLife = Math.max(0.16, endAt - pieceAt - pieceEmit);
        const x0 = lerp(-slabWidth * 0.92, slabWidth * 0.96, s0);
        const x1 = lerp(-slabWidth * 0.92, slabWidth * 0.96, s1);

        fx.sprites({
          name: 'mistWisps',
          sprite: 'puff',
          count: n,
          at: pieceAt,
          emit: pieceEmit,
          life: [Math.min(0.28, maxLife * 0.65), Math.min(0.48, maxLife)],
          from: {
            shape: 'line',
            from: [x0, slabPos[1] - slabDepth * 0.48],
            to: [x1, slabPos[1] + slabDepth * 0.62],
          },
          dir: HALF_PI - 0.35,
          spread: calm ? 0.6 : 1.1,
          speed: calm ? [0.18, 0.45] : [0.35, 0.95],
          gravity: -1.65,
          drag: 1.9,
          size: pixel ? [0.11, 0.17] : [0.14, 0.24],
          sizeOver: wispSizeCurve,
          color: i % 2 === 0 ? [hot('mistWisps'), 'primary'] : ['primary', 'accent'],
          alphaOver: flat ? fade(0, 0) : fade(0.12, 0.42),
          glow: soft ? 0.55 : 0,
        });
      }
    }
  }

  // 6. Wet dawn condensation beads settling onto the freshly uncovered concrete under real downward gravity.
  const totalDew = Math.round(dewCount * fx.intensity * (calm ? 0.45 : 1));
  if (totalDew > 0) {
    const share = (i: number): number =>
      Math.round((totalDew * (i + 1)) / PEEL_SLICES) - Math.round((totalDew * i) / PEEL_SLICES);
    const dewSizeCurve = flat
      ? keys([0, 0.72], [0.2, 1], [0.7, 0.52], [0.705, 0])
      : keys([0, 0.5], [0.18, 1], [0.75, 0.6], [1, 0]);

    for (let i = 0; i < PEEL_SLICES; i += 1) {
      const n = share(i);
      if (n > 0) {
        const s0 = i / PEEL_SLICES;
        const s1 = (i + 1) / PEEL_SLICES;
        const pieceAt = tPeel0 + s0 * actualPeelDur + 0.04;
        const pieceEmit = Math.max(0.02, (s1 - s0) * actualPeelDur);
        const maxLife = Math.max(0.14, endAt - pieceAt - pieceEmit);
        const x0 = lerp(-slabWidth * 0.85, slabWidth * 0.85, s0);
        const x1 = lerp(-slabWidth * 0.85, slabWidth * 0.85, s1);

        fx.sprites({
          name: 'dewSparkles',
          sprite: 'mote',
          count: n,
          at: pieceAt,
          emit: pieceEmit,
          life: [Math.min(0.24, maxLife * 0.65), Math.min(0.42, maxLife)],
          from: {
            shape: 'line',
            from: [x0, slabPos[1] + slabDepth * 0.35],
            to: [x1, slabPos[1] + slabDepth * 0.35],
          },
          dir: -HALF_PI,
          spread: 1.15,
          speed: calm ? [0.1, 0.3] : [0.2, 0.62],
          gravity: 2.9,
          drag: 1.75,
          size: pixel ? [0.06, 0.09] : [0.065, 0.105],
          sizeOver: dewSizeCurve,
          color: ['accent', 'secondary'],
          alphaOver: flat ? fade(0, 0) : fall(0.35),
          glow: soft ? 0.75 : 0,
        });
      }
    }
  }

  // Quiet pre-dawn breeze & tarmac reveal audio with delicate tactile feel.
  fx.sound('whoosh', { at: tPeel0, pitch: 0.72 * Math.min(1.4, driftSpeed), volume: 0.42 });
  fx.sound('sweep', { at: tPeel0 + actualPeelDur * 0.35, pitch: 0.92, volume: 0.38 });
  fx.sound('sparkle', { at: tPeelEnd - 0.06, pitch: 1.18, volume: 0.45 });

  if (!calm) {
    fx.feel({ at: tPeel0, shake: 0.025 });
    fx.feel({ at: tPeelEnd, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'smoke.airfield-fog-burnoff',
  title: 'Airfield Fog Burnoff',
  category: 'smoke',
  kind: 'fog',
  objects: ['tarmacSlab', 'apronLamps'],
  use: 'A low pre-dawn white mist sheet lifts and rolls back across a wet concrete airfield apron, uncovering the shining dark tarmac and emerging edge lights underneath.',
  find: {
    en: ['airfield fog', 'mist peel', 'fog burnoff', 'wet tarmac', 'dawn mist', 'runway fog', 'concrete apron', 'fog lift'],
    zh: ['机场晨雾', '雾气消散', '湿润跑道', '薄雾卷起', '黎明停机坪'],
  },
  events: ['level.start', 'spawn', 'ui.ready'],
  timing: 'once',
  duration: 1.75,
  extent: 2.35,
  extentMax: 3.45,
  elemental: true,
  params: {
    peelWidth: {
      default: 0.42,
      min: 0.2,
      max: 0.78,
      about: 'Thickness and curl width of the lifting mist strip rolling back across the concrete apron, in units.',
    },
    driftSpeed: {
      default: 1.0,
      min: 0.65,
      max: 1.75,
      about: 'How briskly the mist sheet peels across the apron slab; higher values uncover the tarmac sooner.',
    },
    tarmacGloss: {
      default: 1.0,
      min: 0.25,
      max: 1.9,
      about: 'Strength of the wet dawn sheen and reflected lamp streaks shining across the uncovered concrete.',
    },
    slabWidth: {
      default: 1.85,
      min: 1.15,
      max: 2.65,
      about: 'Half-width of the wet concrete airfield apron slab, in units.',
    },
    slabDepth: {
      default: 0.92,
      min: 0.58,
      max: 1.38,
      about: 'Foreshortened half-depth of the concrete apron slab, in units.',
    },
    lampCount: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of airfield apron edge lights emerging along the far rim as the mist clears.',
    },
    wispCount: {
      default: 18,
      min: 0,
      max: 42,
      about: 'Buoyant mist wisps curling upward off the rolling fog strip; 0 for none.',
    },
    dewCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Wet condensation specks settling onto the uncovered tarmac behind the peel; 0 for none.',
    },
  },
  variants: {
    amberDawn: {
      about: 'First golden sunlight breaking over the apron with warm amber mist curls and gleaming wet tarmac.',
      colors: ['#ffd98a', '#263a5c', '#ff9248'],
      params: { tarmacGloss: 1.65, peelWidth: 0.5, lampCount: 5 },
    },
    coldMarine: {
      about: 'Heavy coastal marine fog rolling slowly off a chilly slate tarmac with thick curls and dense rising wisps.',
      colors: ['#b5ecff', '#1b4a66', '#66f2d4'],
      speed: 0.78,
      params: { peelWidth: 0.7, driftSpeed: 0.75, wispCount: 38 },
    },
    runwayClear: {
      about: 'A brisk crosswind burnoff uncovering wide runway markings and six bright edge lights quickly.',
      colors: ['#e0f4ff', '#2d3f6b', '#7cff5c'],
      speed: 1.35,
      params: { driftSpeed: 1.65, slabWidth: 2.25, lampCount: 6, tarmacGloss: 1.5 },
    },
    compactPad: {
      about: 'A compact helipad apron clear with a narrow lifting strip and no settling dew specks.',
      scale: 0.75,
      params: { slabWidth: 1.25, slabDepth: 0.68, peelWidth: 0.25, wispCount: 10 },
      parts: { dewSparkles: { off: true } },
    },
    silentApron: {
      about: 'Pure rolling mist and shining dark concrete with the apron edge lamps switched off.',
      colors: ['#d4e8ff', '#28364d', '#92c4ff'],
      parts: { apronLamps: { off: true } },
      params: { tarmacGloss: 1.4, peelWidth: 0.55 },
    },
    hillsideMist: {
      about: 'A low bank of blue-grey morning mist lifts in sunlit wisps along a hillside.',
      colors: ['#b7d0dc', '#8eaabe', '#ffe0b4'],
      speed: 0.32,
      intensity: 1.6,
      glow: 0,
      opacity: 0.25,
      params: { slabWidth: 2.36, slabDepth: 0.58, driftSpeed: 1.72, wispCount: 42, dewCount: 0 },
      parts: {
        tarmacSlab: { off: true },
        apronLamps: { off: true },
        mistBlanket: { off: true },
        peelCurl: { off: true },
        mistWisps: { size: 5 },
      },
    },
    grassMist: {
      about: 'A thin veil of pale green mist lifts slowly from the grass in soft wisps.',
      colors: ['#b9d9bf', '#8da88b', '#dce8ca'],
      speed: 0.4,
      intensity: 1.3,
      glow: 0,
      opacity: 0.36,
      params: { slabWidth: 2.32, slabDepth: 0.58, driftSpeed: 1.38, wispCount: 42, dewCount: 0 },
      parts: {
        tarmacSlab: { off: true },
        apronLamps: { off: true },
        mistBlanket: { off: true },
        peelCurl: { off: true },
        mistWisps: { size: 4.6 },
      },
    },
    treetopFog: {
      about: 'A translucent bank of silver-green fog rolls left to right in rising wisps for layering over treetops.',
      colors: ['#b0d2cc', '#769c96', '#dbeae0'],
      speed: 0.5,
      intensity: 1.6,
      glow: 0,
      opacity: 0.32,
      params: { slabWidth: 2.57, slabDepth: 0.62, driftSpeed: 1.12, wispCount: 42, dewCount: 0 },
      parts: {
        tarmacSlab: { off: true },
        apronLamps: { off: true },
        mistBlanket: { off: true },
        peelCurl: { off: true },
        mistWisps: { size: 6.5 },
      },
    },
    groundSpray: {
      about: 'A low sweep of water spray throws up pale mist as fine droplets fall back to the ground.',
      colors: ['#c7e6ed', '#679db4', '#edfcff'],
      speed: 1.12,
      intensity: 1.55,
      glow: 0,
      opacity: 0.38,
      params: { slabWidth: 2.16, slabDepth: 0.58, driftSpeed: 1.7, wispCount: 42, dewCount: 28 },
      parts: {
        tarmacSlab: { off: true },
        apronLamps: { off: true },
        mistBlanket: { off: true },
        peelCurl: { off: true },
        mistWisps: { size: 4.1, colors: ['#78acc2', '#6094a7', '#acd1dd'] },
        dewSparkles: { size: 1.65 },
      },
    },
    shadePull: {
      about: 'Grey smoke pulls back into a strip of deep shade and fades to wisps.',
      colors: ['#58586d', '#171827', '#343449'],
      glow: 0,
      intensity: 1.45,
      opacity: 0.58,
      params: { slabWidth: 1.92, slabDepth: 0.65, driftSpeed: 1.46, wispCount: 42, dewCount: 0 },
      parts: {
        tarmacSlab: { off: true },
        apronLamps: { off: true },
        mistBlanket: { colors: ['#242636', '#0c0d17', '#252636'] },
        peelCurl: { off: true },
        mistWisps: { size: 6.35, colors: ['#686a77', '#313146', '#151625'] },
      },
    },
    riverMist: {
      about: 'A low pale morning mist bank rolling slowly off a wide river channel with rising vapor wisps and glistening water sparkles.',
      colors: ['#e6f7fa', '#4d9eb0', '#b8f0f8'],
      speed: 0.82,
      glow: 0.35,
      opacity: 0.88,
      params: {
        slabWidth: 2.4,
        slabDepth: 0.78,
        peelWidth: 0.34,
        driftSpeed: 0.75,
        wispCount: 42,
        dewCount: 22,
      },
      parts: {
        tarmacSlab: { off: true },
        apronLamps: { off: true },
        peelCurl: { colors: ['#e8f8fa', '#b5e1e8', '#f5feff'] },
        mistWisps: { size: 1.9, colors: ['#edfafe', '#9ad4e0', '#ffffff'] },
      },
    },
    lanternDawn: {
      about: 'Pale morning mist parts over dark wet ground and uncovers a row of six warm amber lanterns with long glowing reflections.',
      colors: ['#f7eedb', '#2b2238', '#ffb24d'],
      speed: 0.85,
      intensity: 1.15,
      glow: 0.55,
      params: {
        slabWidth: 2.05,
        peelWidth: 0.44,
        driftSpeed: 0.78,
        tarmacGloss: 1.9,
        lampCount: 6,
        wispCount: 24,
        dewCount: 12,
      },
      parts: {
        apronLamps: { size: 1.12, glow: 1.6 },
        peelCurl: { colors: ['#faf0de', '#e6d2b8', '#fffaf0'] },
        mistWisps: { colors: ['#fff5e3', '#f0dfc7', '#ffdcaa'] },
      },
    },
  },
  source: 'airfield-fog-burnoff/tarmac-mist-peel-strip',
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
