import { defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { alpenglowRidge, dawnSunCrest } from '../../shapes/weather-dawn-first-tracks-piste.ts';

type Param =
  | 'blushSpread'
  | 'warmthShift'
  | 'peakCount'
  | 'rangeWidth'
  | 'ridgeHeight'
  | 'carveWidth'
  | 'spindrift'
  | 'sparkles';

const DURATION = 1.45;
// All layers close cleanly before this share so stepped themes (12 fps pixel, 15 fps toon) end spotless.
const END_SHARE = 0.86;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function buildDawnPiste(fx: Fx<Param>, calm: boolean): void {
  const { blushSpread, warmthShift, rangeWidth, ridgeHeight, carveWidth } = fx.p;
  const peakCount = Math.round(fx.p.peakCount);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const endTime = DURATION * END_SHARE;
  const wScale = rangeWidth * (0.9 + 0.1 * k);
  const hScale = rangeWidth * 0.84 * (0.9 + 0.1 * k);
  const closeU = 0.72;

  const shrinkCurve = (u: number): number => {
    if (u < 0.08) return calm ? 1 : 0.82 + 0.18 * ease.outCubic(u / 0.08);
    if (u < closeU) return 1;
    const p = Math.min(1, (u - closeU) / Math.max(0.01, 0.95 - closeU));
    const s = 1 - ease.in(p);
    return flat && s < 0.34 ? 0 : Math.max(0, s);
  };

  // 1. Rising dawn sun crest peeking over the high alpine saddle right-of-centre behind the snowy massif.
  fx.shape(dawnSunCrest, {
    name: 'sunCrest',
    dur: endTime,
    pos: [wScale * 0.2, hScale * 0.25],
    size: [wScale * 0.64, hScale * 0.64],
    color: 'accent',
    color2: own('sunCrest') ? 'accent' : 'core',
    color3: 'primary',
    glow: soft ? 0.92 : 0.12,
    alpha: flat ? 1 : keys([0, 0.4], [0.16, 1], [closeU, 1], [0.95, 0]),
    p: {
      rise: calm ? 0.72 : ramp(0.08, 0.94, ease.outCubic),
      glint: keys([0, 0.35], [0.22, 1.05], [closeU, 0.82], [0.95, 0.2]),
      shrink: shrinkCurve,
      px,
    },
  });

  // 2. Sculpted snowy alpine massif and sweeping foreground snow bowl as rose alpenglow descends the flanks.
  fx.shape(alpenglowRidge, {
    name: 'ridge',
    dur: endTime,
    pos: [0, -hScale * 0.04],
    size: [wScale, hScale],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.6 : 0.08,
    alpha: flat ? 1 : keys([0, 0.78], [0.1, 1], [closeU, 1], [0.96, 0]),
    p: {
      // Alpenglow light line starts kissing only the highest summit (+0.58) and slides steadily down into the bowl (-0.72).
      blush: calm ? -0.18 : keys([0, 0.56], [0.74, -0.72], [1, -0.72]),
      spread: blushSpread,
      warmth: warmthShift,
      peaks: peakCount,
      steep: ridgeHeight,
      shrink: shrinkCurve,
      px,
    },
  });

  // 3. Twin graceful S-curve first-track ski carves descending from the alpine saddle across the wide sunlit snow bowl.
  // Finish retracting cleanly before the ridge recedes so tracks never poke outside the shrinking bowl rim.
  const trackAt = DURATION * 0.18;
  const trackDur = Math.max(0.38, endTime * closeU - trackAt + 0.08);
  const trackW = carveWidth * (0.88 + 0.12 * k);
  const trackHead = calm ? 0.94 : ramp(0.04, 1, ease.outCubic);
  const trackTail = calm ? 0.04 : keys([0, 0], [0.58, 0], [0.92, 1]);
  const trackTaper = (s: number): number => (0.48 + 0.62 * s) * Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.35;
  for (const lane of [-1, 1]) {
    fx.ribbon({
      name: 'tracks',
      at: trackAt,
      dur: trackDur,
      path: (s) => {
        // S-turn descent kept strictly inside the curved foreground snow bowl.
        const xBase = lerp(-wScale * 0.3, wScale * 0.34, s);
        const sTurn = Math.sin(s * Math.PI * 2.1 + 0.35) * wScale * 0.13 * (0.45 + 0.55 * s);
        const yBase = lerp(-hScale * 0.1, -hScale * 0.48, s);
        const railGap = trackW * (0.65 + 0.45 * s);
        return [xBase + sTurn + lane * railGap * 0.42, yBase + lane * railGap * 0.7];
      },
      head: trackHead,
      tail: trackTail,
      width: keys([0, trackW * 0.72], [0.22, trackW], [0.7, trackW * 0.8], [0.92, 0]),
      taper: trackTaper,
      color: own('tracks') ? ['secondary', 'primary', 'primary'] : soft ? ['secondary', 'accent', hot('tracks')] : 'accent',
      alpha: flat ? 1 : fall(0.74),
      glow: soft ? 0.86 : 0.14,
      segments: 28,
    });
  }

  // 4. Crisp alpine spindrift powder roost peeling off the high peaks and carved ski turns under real downward gravity.
  if (fx.p.spindrift >= 1) {
    fx.sprites({
      name: 'spindrift',
      sprite: 'puff',
      at: 0.12,
      count: fx.p.spindrift * n,
      emit: Math.max(0.22, endTime * 0.38),
      life: [0.22, 0.38],
      from: { shape: 'line', from: [-wScale * 0.38, hScale * 0.08], to: [wScale * 0.36, -hScale * 0.34] },
      dir: 0.3 + fx.rand.range(-0.18, 0.18),
      spread: 0.7,
      speed: [0.85 * k, 2.1 * k],
      drag: 2.3,
      gravity: 3.6,
      size: [0.09, 0.16],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.35], [0.24, 1], [0.75, 0.8], [1, 0.12]),
      alphaOver: pix ? undefined : fall(0.48),
      color: own('spindrift') ? ['primary', 'accent'] : ['accent', 'primary'],
      glow: soft ? 0.55 : 0,
    });
  }

  // 5. Virgin powder dawn sparkles twinkling across the untouched snow bowl as alpenglow arrives.
  if (fx.p.sparkles >= 1) {
    fx.sprites({
      name: 'snowGlints',
      sprite: 'flare',
      at: 0.16,
      count: fx.p.sparkles * n,
      emit: Math.max(0.24, endTime * 0.48),
      life: [0.18, 0.34],
      from: { shape: 'box', w: wScale * 1.25, h: hScale * 0.56, at: [0, -hScale * 0.24] },
      spread: 6.28,
      speed: [0.2 * k, 0.65 * k],
      drag: 2.6,
      gravity: -0.55,
      size: [0.09, 0.17],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.22], [0.24, 1], [0.68, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fall(0.5),
      color: own('snowGlints') ? ['primary', 'accent'] : soft ? ['core', 'accent'] : ['accent', 'primary'],
      glow: soft ? 0.95 : 0.15,
    });
  }

  // 6. Warm dawn sunlight climbing over the alpine saddle and illuminating the snowfield.
  fx.light({
    name: 'light',
    dur: endTime - 0.04,
    pos: [wScale * 0.16, hScale * 0.28],
    color: 'accent',
    intensity: keys([0, 0.45 * k], [0.35, 1.75 * k], [closeU, 1.3 * k], [1, 0]),
    radius: Math.max(3.8, wScale * 2.5),
  });

  fx.sound('whoosh', { at: 0, pitch: 0.85, volume: 0.5 });
  fx.sound('rise', { at: 0.15, pitch: 1.1, volume: 0.6 });
  fx.sound('sparkle', { at: 0.55, pitch: 1.25, volume: 0.6 });
}

export default defineEffect({
  id: 'weather.dawn-first-tracks-piste',
  title: 'Dawn First Tracks on the Piste',
  category: 'weather',
  kind: 'sky',
  objects: ['ridge'],
  use: 'Set an alpine sunrise or winter stage reveal: rose alpenglow touches snowy peaks and slides down into blue-hour bowls as twin first ski tracks carve across the fresh powder.',
  find: {
    en: ['alpenglow', 'dawn piste', 'first tracks', 'snowy ridge', 'ski carve', 'alpine sunrise', 'winter dawn'],
    zh: ['日照金山', '雪道晨曦', '初滑雪痕', '高山日出', '粉雪微光'],
  },
  events: ['level.start', 'checkpoint', 'victory'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.6,
  elemental: true,
  params: {
    blushSpread: {
      default: 0.34,
      min: 0.12,
      max: 0.65,
      about: 'Softness and width of the advancing rose alpenglow light band sliding down the mountain flanks.',
    },
    warmthShift: {
      default: 0.55,
      min: 0.1,
      max: 1,
      about: 'How strongly the sunlit snow warms toward rose-apricot alpenglow as dawn descends.',
    },
    peakCount: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of jagged snowy peaks rising along the alpine ridge line; rounded to a whole number.',
    },
    rangeWidth: {
      default: 2.05,
      min: 1.15,
      max: 2.8,
      about: 'Half-width of the snowy alpine mountain range and valley bowl in units.',
    },
    ridgeHeight: {
      default: 1.05,
      min: 0.65,
      max: 1.45,
      about: 'Vertical steepness and elevation of the alpine summits relative to the snow bowl.',
    },
    carveWidth: {
      default: 0.13,
      min: 0.05,
      max: 0.24,
      about: 'Width of the twin first-track ski lines carved across the sunlit snow bowl, in units.',
    },
    spindrift: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Fine powder spindrift puffs peeling off the ridge crest and carved turns; 0 for none.',
    },
    sparkles: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Crisp sunlight sparkles twinkling across the untouched dawn powder; 0 for none.',
    },
  },
  variants: {
    rockySunrise: {
      about: 'An orange sun rises behind jagged peaks as light spills down the rocky slope.',
      colors: ['#94543b', '#352738', '#ff8428'],
      speed: 0.8,
      glow: 0.55,
      params: { peakCount: 3, ridgeHeight: 1.3, warmthShift: 0.5, blushSpread: 0.32, spindrift: 6, sparkles: 0 },
      parts: {
        tracks: { off: true },
        sunCrest: { colors: ['#ff5510', '#ffa039', '#ff9b32'], size: 1.25, offset: [0, 0.06] },
        spindrift: { colors: ['#b46b42', '#8e553c', '#d78a4d'], size: 0.65 },
      },
    },
    sunFlicker: {
      about: 'Golden sunlight flickers across an untracked snowy slope beneath a row of peaks.',
      colors: ['#c3e9ff', '#4272af', '#ffce59'],
      params: { peakCount: 5, ridgeHeight: 1.1, warmthShift: 0.34, blushSpread: 0.46, spindrift: 0, sparkles: 34 },
      parts: {
        tracks: { off: true },
        snowGlints: { colors: ['#fffde5', '#ffdc76', '#ffbb34'], size: 1.55, offset: [0, -0.05] },
      },
    },
    twilightShadow: {
      about: 'A violet twilight shadow slides down a snow ridge into a still blue valley.',
      colors: ['#c9e4ff', '#6780af', '#29184e'],
      speed: 0.72,
      glow: 0.35,
      params: { peakCount: 4, ridgeHeight: 1.35, warmthShift: 0.92, blushSpread: 0.24, spindrift: 0, sparkles: 0 },
      parts: { tracks: { off: true }, sunCrest: { off: true }, light: { off: true } },
    },
    alpenglowRose: {
      about: 'Classic alpine sunrise: warm rose-pink summits descending over deep cobalt blue-hour shadows with apricot ridge highlights.',
      colors: ['#ff7a9e', '#26448a', '#ffd27a'],
      params: { warmthShift: 0.72, blushSpread: 0.42, peakCount: 4, sparkles: 24 },
    },
    glacierBlue: {
      about: 'Crisp high-altitude ice dawn: pale glacier-cyan light creeping over indigo valleys with bright frost sparkles and sparse spindrift.',
      colors: ['#68e4ff', '#1c3b7a', '#e8fbff'],
      params: { warmthShift: 0.28, ridgeHeight: 1.3, peakCount: 5, spindrift: 6, sparkles: 28 },
    },
    apricotGold: {
      about: 'Golden morning break: warm sunlit peach-gold sweeping briskly down steep peaks with wide first-track carves.',
      colors: ['#ffb347', '#3c4d7a', '#fff0a6'],
      speed: 1.2,
      params: { warmthShift: 0.92, blushSpread: 0.55, carveWidth: 0.22, spindrift: 24 },
    },
    twilightCalm: {
      about: 'Quiet lavender first light: slow gentle blush over twin distant peaks with spindrift and carved tracks switched off.',
      colors: ['#c78cff', '#282d6b', '#ffc4e6'],
      speed: 0.8,
      params: { peakCount: 2, blushSpread: 0.58, spindrift: 0 },
      parts: { spindrift: { off: true }, tracks: { off: true } },
    },
    freshPowder: {
      about: 'Deep powder piste run: wide open snow bowl beneath three low peaks with billowing spindrift and bold twin tracks.',
      colors: ['#ff9eb8', '#2f5ca8', '#ffffff'],
      params: { rangeWidth: 2.5, ridgeHeight: 0.75, carveWidth: 0.22, spindrift: 30 },
    },
    pinkSunset: {
      about: 'A rose-pink sun sinks behind the silent ridge as the valley shadow climbs uphill over the snow bowl in the evening.',
      colors: ['#ff66c4', '#3a215e', '#ffb07a'],
      speed: 0.85,
      reverse: true,
      glow: 0.7,
      params: { warmthShift: 0.78, blushSpread: 0.46, peakCount: 4, ridgeHeight: 1.2, spindrift: 6, sparkles: 6 },
      parts: {
        tracks: { off: true },
        sunCrest: { colors: ['#ff5fb8', '#ff9ed8', '#ffd9b0'], size: 1.22, offset: [0.02, -0.045], glow: 1.1 },
        snowGlints: { colors: ['#ffe1f2', '#ff8fd0', '#ffc07a'], size: 1.15 },
      },
    },
  },
  source: 'dawn-first-tracks-piste/alpenglow-first-ridge-blush',
  build(fx) {
    buildDawnPiste(fx, false);
  },
  reduced(fx) {
    buildDawnPiste(fx, true);
  },
});
