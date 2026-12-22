import { bump, clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { lampSpillPools, taxiwayLampPairs, taxiwayTarmac } from '../../shapes/light-taxiway-light-chase.ts';

type TaxiParams =
  | 'runLength'
  | 'stepDelay'
  | 'lampBrightness'
  | 'pairCount'
  | 'laneWidth'
  | 'perspective'
  | 'lineGlow'
  | 'mistMotes';

const DURATION = 1.8;

function buildTaxiChase(fx: Fx<TaxiParams>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const runL = fx.p.runLength * (0.9 + 0.1 * k);
  const stepDelay = fx.p.stepDelay;
  const brightness = fx.p.lampBrightness;
  const pairs = Math.max(4, Math.min(10, Math.round(fx.p.pairCount)));
  const laneW = fx.p.laneWidth * (0.88 + 0.12 * k);
  const taper = fx.p.perspective;
  const lineGlow = fx.p.lineGlow;

  // Perspective geometry shared identically across tarmac, pools, lamps, edge ribbons and switch-on flares.
  // Padded uv span (0.80 horizontally, 0.54 vertically) leaves full headroom for circular lamp blooms without border clipping.
  const quadHalfW = runL / 1.6;
  const quadHalfH = (laneW * 0.5) / 0.54;
  const farRatio = Math.max(0.25, Math.min(0.92, 1 - 0.62 * taper));
  const edgeYAt = (s: number): number => lerp(laneW * 0.5, laneW * 0.5 * farRatio, s);
  const worldXAt = (s: number): number => lerp(-runL * 0.5, runL * 0.5, s);

  // Timing beats inside duration = 1.8 s:
  // 1) Sequential pair switch-on cascade from near edge (t = 0.06 s) to far edge (chaseEnd = 0.44..1.20 s; ~0.88 s default)
  // 2) Hold: both edges read clearly as two glowing perspective lines running into the dark (~chaseEnd..1.40 s)
  // 3) Clean close before 1.8 s (1.40..1.72 s)
  const chaseStart = 0.06;
  const chaseSpan = clamp01((stepDelay - 0.35) / 1.35) * 0.74 + 0.44;
  const chaseEnd = Math.min(1.2, chaseStart + chaseSpan);
  const exitStart = 1.4;
  const exitEnd = flat ? 1.68 : 1.73;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const progressAt = (t: number): number => {
    if (calm) return ease.outCubic(clamp01(t / 0.32));
    if (t <= chaseStart) return 0;
    if (t >= chaseEnd) return 1.15;
    const f = (t - chaseStart) / Math.max(1e-4, chaseEnd - chaseStart);
    return f * 1.05;
  };

  const exitAt = (t: number): number => {
    if (t <= exitStart) return 0;
    if (t >= exitEnd) return 1;
    return ease.inOut((t - exitStart) / Math.max(1e-4, exitEnd - exitStart));
  };

  // 1. Dark airfield taxiway tarmac strip with painted centreline and damp shoulder reflections.
  const durMain = exitEnd;
  fx.shape(taxiwayTarmac, {
    name: 'tarmac',
    space: 'ground',
    at: 0,
    dur: durMain,
    pos: [0, 0, 0.01],
    size: [quadHalfW, quadHalfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : (u) => fade(0.08, 0)(u) * (1 - exitAt(u * durMain)),
    glow: soft ? 0.18 : 0,
    p: {
      progress: (u) => clamp01(progressAt(u * durMain)),
      taper,
      brightness,
      close: (u) => exitAt(u * durMain),
      solid: flat ? 1 : 0,
    },
  });

  // 2. Perspective light-spill pools shimmering inward across both damp taxiway shoulders + tracking host light.
  fx.shape(lampSpillPools, {
    name: 'pools',
    space: 'ground',
    at: 0,
    dur: durMain,
    pos: [0, 0, 0.025],
    size: [quadHalfW, quadHalfH],
    color: 'accent',
    color2: 'primary',
    color3: hot('pools'),
    alpha: flat ? 1 : (u) => 1 - exitAt(u * durMain),
    glow: soft ? 0.65 : 0,
    p: {
      progress: (u) => progressAt(u * durMain),
      pairs,
      taper,
      brightness,
      close: (u) => exitAt(u * durMain),
      solid: flat ? 1 : 0,
    },
  });
  fx.light({
    name: 'pools',
    at: chaseStart,
    dur: exitEnd - chaseStart,
    pos: [0, 0],
    color: 'primary',
    intensity: keys([0, 0], [0.25, 0.85 * brightness * k], [0.78, 0.9 * brightness * k], [1, 0]),
    radius: runL * 0.95,
  });

  // 3. Two glowing perspective edge lines connecting the lit pairs along both sides of the taxiway.
  const lineColors: readonly Role[] = own('edgeLines')
    ? ['secondary', 'primary', 'primary']
    : ['primary', hot('edgeLines'), 'accent'];
  const baseLineW = (0.06 + 0.055 * lineGlow) * (pixel ? 1.2 : 1);
  for (let side = -1; side <= 1; side += 2) {
    fx.ribbon({
      name: 'edgeLines',
      space: 'ground',
      at: chaseStart,
      dur: exitEnd - chaseStart,
      path: (s, u) => {
        const t = chaseStart + u * (exitEnd - chaseStart);
        const openY = 1 - exitAt(t);
        return [worldXAt(s), side * edgeYAt(s) * openY, 0.04];
      },
      head: (u) => {
        const t = chaseStart + u * (exitEnd - chaseStart);
        return clamp01(progressAt(t));
      },
      tail: 0,
      width: (u) => {
        const t = chaseStart + u * (exitEnd - chaseStart);
        const fadeOut = 1 - exitAt(t);
        const w = baseLineW * fadeOut;
        return flat && w < 0.022 ? 0 : w;
      },
      // Perspective thickness narrows cleanly toward the dark far end (s = 1)
      taper: (s) => lerp(1.0, 0.45, s),
      color: lineColors,
      alpha: (u) => {
        const t = chaseStart + u * (exitEnd - chaseStart);
        const out = 1 - exitAt(t);
        return flat ? (out > 0.12 ? 1 : 0) : 0.92 * out;
      },
      glow: soft ? 0.88 : 0,
      segments: 20,
    });
  }

  // 4. Hero paired edge lamps switching on sequentially one pair at a time along both sides of the taxiway.
  fx.shape(taxiwayLampPairs, {
    name: 'lamps',
    space: 'ground',
    at: 0,
    dur: durMain,
    pos: [0, 0, 0.055],
    size: [quadHalfW, quadHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: hot('lamps'),
    alpha: flat ? 1 : (u) => 1 - exitAt(u * durMain),
    glow: soft ? 0.72 : 0,
    p: {
      progress: (u) => progressAt(u * durMain),
      pairs,
      taper,
      brightness,
      close: (u) => exitAt(u * durMain),
      solid: flat ? 1 : 0,
    },
  });

  // 5. Crisp star-glint switch-on flashes popping at each lamp pair the instant it lights up.
  const flareColors: readonly Role[] = own('flares')
    ? ['primary', 'primary', 'secondary']
    : [hot('flares'), 'accent', 'primary'];
  const flareSizeBase = (0.11 + 0.05 * brightness) * (pixel ? 0.8 : 1);
  for (let i = 0; i < pairs; i += 1) {
    const sPair = (i + 0.5) / pairs;
    const onNorm = i / Math.max(pairs - 1, 1);
    const pairAt = calm ? 0.08 + onNorm * 0.24 : lerp(chaseStart, chaseEnd, onNorm / 1.05);
    const xPos = worldXAt(sPair);
    const yPos = edgeYAt(sPair);
    const perspScale = lerp(1.05, 0.62, sPair);
    const maxLife = Math.max(0.16, Math.min(0.32, exitStart - pairAt + 0.08));

    for (let side = -1; side <= 1; side += 2) {
      fx.sprites({
        name: 'flares',
        space: 'ground',
        sprite: 'flare',
        at: pairAt,
        count: 1,
        life: maxLife,
        from: { shape: 'point', at: [xPos, side * yPos] },
        dir: Math.PI * 0.5,
        spread: 0.6,
        speed: calm ? 0.12 : [0.22, 0.55],
        drag: 3.5,
        gravity: calm ? 0.6 : 1.5,
        size: flareSizeBase * perspScale,
        sizeOver: flat ? keys([0, 0.3], [0.2, 1], [0.7, 0.5], [0.701, 0]) : bump(0.22),
        rot: pixel ? 0 : 0.78,
        color: flareColors,
        alphaOver: flat ? fade(0, 0) : fade(0.06, 0.4),
        glow: soft ? 0.95 : 0,
        depthOffset: 0.08,
      });
    }
  }

  // 6. Fine night airfield mist motes glistening above the lit shoulders and settling under real gravity.
  const totalMist = Math.round(fx.p.mistMotes * fx.intensity * (pixel ? 0.78 : 1));
  if (totalMist >= 1) {
    const mistColors: readonly Role[] = own('mist')
      ? ['primary', 'primary', 'secondary']
      : [hot('mist'), 'accent', 'secondary'];
    const mistSize: readonly [number, number] = pixel
      ? [0.055, 0.085]
      : flat
        ? [0.065, 0.105]
        : [0.065, 0.115];
    const mistSizeOver = flat ? keys([0, 0.25], [0.22, 1], [0.72, 0.52], [0.721, 0]) : bump(0.28);
    const mistAlphaOver = flat ? fade(0, 0) : fade(0.1, 0.38);
    const segs = 4;
    const share = (i: number): number => Math.round((totalMist * (i + 1)) / segs) - Math.round((totalMist * i) / segs);

    for (let i = 0; i < segs; i += 1) {
      const count = share(i);
      if (count >= 1) {
        const s0 = i / segs;
        const s1 = (i + 1) / segs;
        const segAt = lerp(chaseStart, chaseEnd, s0);
        const segEmit = Math.max(0.03, lerp(chaseStart, chaseEnd, s1) - segAt);
        const maxLife = Math.max(0.2, Math.min(0.46, exitStart - segAt - segEmit + 0.12));
        const ySpan = edgeYAt(0.5 * (s0 + s1));

        fx.sprites({
          name: 'mist',
          space: 'ground',
          sprite: 'mote',
          at: segAt,
          emit: segEmit,
          count,
          life: [Math.min(0.22, maxLife * 0.65), maxLife],
          from: { shape: 'line', from: [worldXAt(s0), -ySpan], to: [worldXAt(s1), ySpan] },
          dir: Math.PI * 0.45,
          spread: calm ? 0.9 : 1.5,
          speed: calm ? [0.35, 0.85] : [1.25, 2.55],
          drag: 1.9,
          gravity: calm ? 1.8 : 4.6,
          size: mistSize,
          sizeOver: mistSizeOver,
          color: mistColors,
          alphaOver: mistAlphaOver,
          glow: soft ? 0.85 : 0,
          depthOffset: (p) => 0.08 + p.r[3] * 0.24,
        });
      }
    }
  }

  // Subtle camera feel and sequential relay switch-on sounds (kept in reduced motion).
  fx.feel({ at: chaseStart, zoom: 0.012 });
  fx.sound('pop', { at: chaseStart, pitch: 1.15, volume: 0.45 });
  fx.sound('rise', { at: chaseStart + 0.06, pitch: 0.95, volume: 0.5 });
  fx.sound('sparkle', { at: Math.min(1.22, chaseEnd), pitch: 1.2, volume: 0.42 });
}

export default defineEffect<TaxiParams>({
  id: 'light.taxiway-light-chase',
  title: 'Taxiway Light Chase',
  category: 'light',
  kind: 'lamprow',
  objects: ['tarmac'],
  use: 'Paired blue edge lamps along a converging airfield taxiway switch on sequentially from near to far until both edges glow as two lines running into the dark.',
  find: {
    en: ['taxiway', 'runway lights', 'light chase', 'edge lamps', 'airfield', 'blue lamps', 'sequence lights', 'landing strip'],
    zh: ['滑行道灯', '跑道追光', '机场边灯', '蓝色跑道灯', '顺序点亮'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 3.6,
  elemental: true,
  source: 'taxiway-light-chase/taxiway-blue-edge-run',
  params: {
    runLength: {
      default: 3.1,
      min: 1.8,
      max: 4.1,
      about: 'Total length of the taxiway run in units from the near apron to the far dark horizon.',
    },
    stepDelay: {
      default: 1,
      min: 0.4,
      max: 1.65,
      about: 'Delay pacing between successive lamp pairs switching on; lower snaps quickly down the line, higher steps deliberately.',
    },
    lampBrightness: {
      default: 1.1,
      min: 0.45,
      max: 1.85,
      about: 'Brightness, lens bloom and shoulder light-spill intensity of each lit edge lamp.',
    },
    pairCount: {
      default: 7,
      min: 4,
      max: 10,
      about: 'Number of paired edge lamps set along both sides of the taxiway; rounded to a whole number.',
    },
    laneWidth: {
      default: 1.25,
      min: 0.7,
      max: 1.85,
      about: 'Near-edge width between the two rows of taxiway edge lamps, in units.',
    },
    perspective: {
      default: 0.58,
      min: 0.15,
      max: 0.85,
      about: 'How steeply the two glowing edge lines converge into the distance; low is nearly parallel, high tapers sharply.',
    },
    lineGlow: {
      default: 1,
      min: 0.35,
      max: 1.75,
      about: 'Thickness and glow strength of the two continuous edge lines connecting the lit lamp pairs.',
    },
    mistMotes: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Fine damp night-air mist motes glistening above the lit edge lamps; 0 for none.',
    },
  },
  variants: {
    overheadCables: {
      about: 'Two bright overhead cables draw together as they recede into the distance.',
      colors: ['#8fdcff', '#488ed1', '#b0f4ff', '#f6ffff'],
      params: { runLength: 3.55, laneWidth: 1.85, perspective: 0.85, lineGlow: 1.25, stepDelay: 0.4, mistMotes: 0, pairCount: 4, lampBrightness: 0.45 },
      parts: {
        tarmac: { off: true },
        pools: { off: true },
        lamps: { rotation: -Math.PI / 2, colors: ['#28517b', '#172f55', '#46739a', '#85bbdb'] },
        flares: { off: true },
        edgeLines: { rotation: -Math.PI / 2 },
      },
      glow: 1.25,
    },
    amberSteps: {
      about: 'Dim amber lights mark both edges of a short flight of steps, one pair at a time.',
      colors: ['#cc7113', '#5f2804', '#e38d23', '#ffb84b'],
      params: { runLength: 2.85, laneWidth: 1.8, perspective: 0.55, pairCount: 7, stepDelay: 1.22, lampBrightness: 0.55, mistMotes: 0 },
      parts: {
        lamps: { rotation: Math.PI / 2 },
        tarmac: { off: true },
        edgeLines: { off: true },
        flares: { off: true },
        pools: { off: true },
      },
      intensity: 0.66,
      glow: 0.4,
    },
    overheadWave: {
      about: 'Two rows of cool white overhead lights switch on in a wave down a hall.',
      colors: ['#c3ddff', '#727e9d', '#e5eeff', '#fffdfa'],
      params: { runLength: 3.9, laneWidth: 1.48, perspective: 0.17, pairCount: 6, stepDelay: 1.55, lampBrightness: 1.1, mistMotes: 0 },
      glow: 0.7,
      parts: { tarmac: { off: true }, edgeLines: { off: true }, flares: { off: true } },
      speed: 0.88,
    },
    airfieldBlue: {
      about: 'Classic cobalt-blue taxiway edge lamps with bright cyan-white switch-on surges and crisp illuminated shoulders.',
      colors: ['#3b8eff', '#122b66', '#66f0ff', '#eef8ff'],
      params: { lampBrightness: 1.45, pairCount: 8, lineGlow: 1.35, mistMotes: 24 },
    },
    rainyApron: {
      about: 'Storm-wet midnight taxiway in deep teal and emerald with wide shimmering shoulder pools and heavy mist motes.',
      colors: ['#2ed4c6', '#0e3c47', '#7affd4', '#e8fffb'],
      params: { runLength: 3.7, laneWidth: 1.55, lampBrightness: 1.7, lineGlow: 1.6, mistMotes: 34, stepDelay: 1.35 },
      speed: 0.85,
    },
    pyramidSteps: {
      about: 'Two golden lamp pairs advance together up a steep stone stairway toward the top of a pyramid.',
      colors: ['#ffb347', '#5b3719', '#3fd6c0', '#fff3cf'],
      params: {
        runLength: 3.45,
        laneWidth: 1.4,
        perspective: 0.84,
        pairCount: 5,
        stepDelay: 0.95,
        lampBrightness: 1.6,
        lineGlow: 0.8,
        mistMotes: 0,
      },
      parts: {
        tarmac: { rotation: Math.PI / 2 },
        pools: { rotation: Math.PI / 2 },
        lamps: { rotation: Math.PI / 2 },
        edgeLines: { rotation: Math.PI / 2 },
        flares: { rotation: Math.PI / 2 },
      },
      glow: 1.05,
    },
    amberHold: {
      about: 'Rapid golden-amber runway clearance chase stepping quickly down a steep narrow corridor with no mist.',
      colors: ['#ffb732', '#6e320b', '#ffe17a', '#fff9e0'],
      params: { stepDelay: 0.5, perspective: 0.8, pairCount: 10, laneWidth: 0.9, mistMotes: 0 },
      speed: 1.2,
    },
    fogApproach: {
      about: 'Compact wide-laned pale violet approach lamps switching on slowly with soft light pools and no tarmac bed.',
      colors: ['#a694ff', '#2c2266', '#d4c4ff', '#ffffff'],
      params: { runLength: 2.3, laneWidth: 1.65, perspective: 0.25, pairCount: 5, stepDelay: 1.5, lampBrightness: 1.5 },
      parts: { tarmac: { off: true } },
    },
    heatMirage: {
      about: 'Shimmering heat-mirage tarmac where the airfield lamps appear inverted as wobbling rows of reflection pools.',
      colors: ['#8fe3ff', '#7a5a4a', '#ffd489', '#fff7e8'],
      params: { runLength: 3.4, laneWidth: 1.45, pairCount: 9, stepDelay: 1.3, lampBrightness: 1.5, perspective: 0.68, lineGlow: 1.25, mistMotes: 38 },
      parts: {
        edgeLines: { off: true },
        lamps: { size: 0.82, brightness: 0.85 },
        pools: { size: 1.26, glow: 1.5, brightness: 1.08 },
        flares: { size: 0.85, brightness: 1.05 },
        tarmac: { brightness: 0.95 },
      },
      speed: 0.85,
      glow: 1.2,
    },
  },
  build(fx) {
    buildTaxiChase(fx, false);
  },
  reduced(fx) {
    buildTaxiChase(fx, true);
  },
});
