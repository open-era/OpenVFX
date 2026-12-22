import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { solderIron, tipHeatHalo } from '../../shapes/smoke-solder-fume-ribbon.ts';

type Params =
  | 'heatSpeed'
  | 'glowPeak'
  | 'fumeHeight'
  | 'fumeCurl'
  | 'fumeWidth'
  | 'ironSize'
  | 'puffCount'
  | 'emberCount';

const DURATION = 1.36;

/** Shared builder for full and reduced-motion versions so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const heatSpeed = fx.p.heatSpeed;
  const glowPeak = fx.p.glowPeak;
  const fumeH = fx.p.fumeHeight;
  const curl = fx.p.fumeCurl * (calm ? 0.35 : 1);
  const fumeW = fx.p.fumeWidth;
  const ironS = fx.p.ironSize;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  // Single-colour part overrides use primary in place of core so single-part recolours keep their hue.
  const hot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : 'core');

  // Position the iron bench vignette slightly below centre so rising fume ribbons fill the upper frame.
  const ironPos: readonly [number, number] = [-0.42, -0.56];
  // Pointed tip of `solderIron` sits at uv (0.56, 0.38) inside its quad of half-size `ironS`.
  const tipX = ironPos[0] + 0.56 * ironS;
  const tipY = ironPos[1] + 0.38 * ironS;

  // Faster heatSpeed reaches incandescent peak sooner and kicks off the curling fumes earlier.
  const peakFrac = clamp01(0.42 / Math.pow(heatSpeed, 0.45));
  const coolEnd = 0.86;
  const peakTime = DURATION * peakFrac;

  /** Thermal glow curve over u in 0..1: climbs from dull (0) to peak incandescence, then cools back to dull. */
  const heatCurve = (u: number): number => {
    if (u <= 0) return 0;
    if (u < peakFrac) return ease.inOut(u / peakFrac);
    if (u < coolEnd) return Math.max(0, 1 - ease.inOut((u - peakFrac) / Math.max(0.1, coolEnd - peakFrac)));
    return 0;
  };

  // ---- 1. Radiant tip heat halo blooming around the heated soldering iron tip.
  const haloDur = DURATION * 0.88;
  fx.shape(tipHeatHalo, {
    name: 'tipGlow',
    at: 0,
    dur: haloDur,
    pos: [tipX, tipY],
    size: (u) => {
      const gu = (u * haloDur) / DURATION;
      const h = heatCurve(gu);
      const outCut = u > 0.86 ? clamp01((0.96 - u) / 0.1) : 1;
      return (0.48 + 0.38 * glowPeak) * ironS * (0.45 + 0.55 * h) * outCut;
    },
    color: 'primary',
    color2: 'accent',
    color3: hot('tipGlow'),
    alpha: flat ? 1 : (u) => clamp01(heatCurve((u * haloDur) / DURATION) * (lightBg ? 0.62 : 0.9)),
    glow: lightBg ? 0.14 : 0.92,
    p: {
      heat: (u) => heatCurve((u * haloDur) / DURATION) * glowPeak,
      radius: 0.68,
      bloom: soft && !lightBg ? 1 : 0.72,
    },
  });

  // ---- 2. Soldering iron resting on its bench stand, heating internally from dull metal to bright glow and cooling back.
  const ironDur = DURATION * 0.9;
  fx.shape(solderIron, {
    name: 'iron',
    at: 0,
    dur: ironDur,
    pos: ironPos,
    size: (u) => {
      const intro = u < 0.05 ? 0.74 + 0.26 * ease.outBack(u / 0.05) : 1;
      const outro = u > 0.84 ? clamp01((0.94 - u) / 0.1) : 1;
      return outro < 0.15 ? 0 : ironS * intro * outro;
    },
    color: 'primary',
    color2: 'secondary',
    color3: hot('iron'),
    alpha: flat ? 1 : keys([0, 0.76], [0.05, 0.98], [0.85, 0.96], [0.96, 0], [1, 0]),
    glow: lightBg ? 0.08 : 0.45,
    p: {
      heat: (u) => heatCurve((u * ironDur) / DURATION),
      peak: glowPeak,
      bloom: soft && !lightBg ? 1 : 0,
    },
  });

  // ---- 3. Curling solder fume ribbons: three laminar-to-curling smoke bands climbing gracefully off the hot tip.
  // Width always closes cleanly to 0 as tail sweeps up to head so flat themes never leave a grey smudge.
  const fumeStart = DURATION * Math.min(0.11, peakFrac * 0.26);
  const fumeDur = DURATION * 0.86 - fumeStart;
  const phaseSeed = fx.rand.next() * TAU;

  const makeFumeRibbon = (
    delay: number,
    heightScale: number,
    widthScale: number,
    curlSign: number,
    freq: number,
    driftX: number,
    colors: readonly Role[],
    glowAmt: number,
  ) => {
    const start = fumeStart + delay;
    const dur = Math.max(0.45, fumeDur - delay);
    fx.ribbon({
      name: 'fumes',
      at: start,
      dur,
      path: (s, u) => {
        // Laminar straight stem for the bottom 20%, opening into graceful curling rosin-smoke loops higher up.
        const climb = s * fumeH * heightScale * (0.42 + 0.58 * ease.out(u));
        const curlEnv = Math.pow(s, 1.32);
        const wave = Math.sin(s * Math.PI * freq - u * TAU * (calm ? 0.5 : 1.35) + phaseSeed) * curl * curlSign * curlEnv;
        const secondaryCurl = Math.cos(s * Math.PI * (freq * 0.65) - u * TAU * 0.7 + phaseSeed) * curl * 0.34 * curlEnv;
        const x = tipX + wave + secondaryCurl + driftX * curlEnv * (0.4 + 0.6 * u);
        const y = tipY + 0.04 + climb;
        return [x, y];
      },
      head: keys([0, 0.06], [0.56, 1], [1, 1]),
      tail: keys([0, 0], [0.46, 0], [0.95, 1], [1, 1]),
      width: keys([0, fumeW * widthScale * 0.52], [0.22, fumeW * widthScale], [0.74, fumeW * widthScale * 0.72], [0.94, 0], [1, 0]),
      taper: (s) => 0.34 + 0.76 * Math.sin(Math.pow(s, 0.74) * Math.PI),
      color: colors,
      alpha: flat ? 1 : keys([0, 0], [0.14, 0.94], [0.72, 0.82], [0.95, 0], [1, 0]),
      glow: lightBg ? 0.14 : glowAmt,
      segments: 34,
    });
  };

  // Primary silky solder fume ribbon.
  makeFumeRibbon(0, 1.0, 1.0, 1, 2.3, 0.2, ['primary', 'accent', 'secondary'], 0.66);
  // Secondary counter-curling rosin filament.
  makeFumeRibbon(0.055, 0.92, 0.7, -1, 2.8, -0.22, ['accent', 'secondary', 'primary'], 0.76);
  // Hot luminous vapour core thread rising directly off the glowing tip.
  makeFumeRibbon(0.025, 0.74, 0.48, 0.7, 3.1, 0.06, [hot('fumes'), 'accent', 'primary'], 0.92);

  // ---- 4. Buoyant rosin smoke puffs drifting upward off the curling plume under real negative gravity.
  // Timed after the ribbons climb into mid-height so puffs visibly peel directly off the curling plume and finish cleanly.
  const puffs = Math.round(fx.p.puffCount * k);
  if (puffs > 0) {
    const puffSize = pix
      ? keys([0, 0.52], [0.22, 1], [0.7, 0.78], [0.9, 0], [1, 0])
      : keys([0, 0.38], [0.24, 1], [0.74, 0.84], [0.95, 0], [1, 0]);
    fx.sprites({
      name: 'puffs',
      sprite: 'puff',
      at: fumeStart + fumeDur * 0.26,
      emit: Math.max(0.2, fumeDur * 0.34),
      count: puffs,
      life: [0.26, 0.42],
      from: { shape: 'box', w: Math.max(0.32, curl * 0.92), h: fumeH * 0.32, at: [tipX + 0.04, tipY + fumeH * 0.34] },
      dir: Math.PI * 0.5,
      spread: 0.72,
      speed: calm ? [0.24, 0.5] : [0.42, 0.95],
      gravity: -2.2,
      drag: 1.5,
      wobble: calm ? undefined : { amp: 0.14 * curl, freq: 1.4 },
      size: [0.12 * Math.sqrt(fumeW / 0.32), 0.22 * Math.sqrt(fumeW / 0.32)],
      sizeOver: puffSize,
      alphaOver: flat ? undefined : fade(0.14, 0.44),
      rot: [-1, 1],
      spin: [-1.8, 1.8],
      color: ['accent', 'secondary'],
      glow: lightBg ? 0.08 : 0.28,
    });
  }

  // ---- 5. Hot rosin flux flecks popping off the heated tip near peak heat, falling under real positive gravity.
  const embers = Math.round(fx.p.emberCount * fx.intensity);
  if (embers > 0) {
    const emberHot = hot('embers');
    const emberSize = pix
      ? keys([0, 0.65], [0.2, 1], [0.7, 0.74], [0.9, 0], [1, 0])
      : keys([0, 0.5], [0.18, 1], [0.94, 0], [1, 0]);
    fx.sprites({
      name: 'embers',
      sprite: 'spark',
      at: Math.max(0.08, peakTime - 0.06),
      emit: 0.22,
      count: embers,
      life: [0.2, 0.34],
      from: { shape: 'disc', r: 0.14 * ironS, at: [tipX, tipY] },
      dir: Math.PI * 0.42,
      spread: 1.45,
      speed: calm ? [0.8, 1.6] : [1.8, 3.6],
      gravity: 5.2,
      drag: 2.4,
      size: [0.05, 0.088],
      aspect: pix ? 1 : [1.8, 3.2],
      sizeOver: emberSize,
      alphaOver: flat ? undefined : fade(0.06, 0.36),
      rot: 'velocity',
      color: [emberHot, 'primary', 'accent'],
      glow: lightBg ? 0.2 : 1,
    });
  }

  // ---- 6. Dynamic tip glow light and subtle workbench audio.
  fx.light({
    name: 'light',
    at: 0,
    dur: DURATION * 0.86,
    pos: [tipX, tipY],
    color: 'primary',
    intensity: (u) => heatCurve((u * DURATION * 0.86) / DURATION) * 1.45 * glowPeak * k,
    radius: Math.max(2.2, 2.0 * ironS + glowPeak),
  });

  fx.sound('charge', { at: 0.04, volume: 0.38, pitch: 0.82 + 0.18 * heatSpeed });
  fx.sound('pop', { at: peakTime, volume: 0.44, pitch: 1.6 });
  fx.sound('whoosh', { at: peakTime + 0.06, volume: 0.32, pitch: 1.32 });
  if (!calm) {
    fx.feel({ at: peakTime, zoom: 0.02 });
  }
}

export default defineEffect({
  id: 'smoke.solder-fume-ribbon',
  title: 'Solder Fume Ribbon',
  category: 'smoke',
  kind: 'vapour',
  objects: ['iron'],
  use: 'A soldering iron tip warms from dull metal to incandescent glow on its stand, sending up curling solder fume ribbons, buoyant smoke puffs and popping flux flecks before cooling back down.',
  find: {
    en: ['solder fume', 'soldering iron', 'smoke ribbon', 'rosin smoke', 'curling smoke', 'hot iron tip', 'flux wisp', 'workbench'],
    zh: ['焊锡烟雾', '电烙铁', '丝带烟', '松香烟', '加热烙铁头', '袅袅青烟'],
  },
  events: ['charge.release', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [0, 0.35],
  // At fumeHeight 3.3, fumeCurl 1.05, ironSize 1.5, puffCount 24:
  // fumes + buoyant puffs rise up to ~3.75 (~3.4 above center y=0.35); iron bottom reaches ~-1.6 (~1.95 below center).
  extentMax: 3.9,
  elemental: true,
  source: 'solder-fume-ribbon/iron-tip-warm-up-glow',
  params: {
    heatSpeed: {
      default: 1.15,
      min: 0.5,
      max: 2.2,
      about: 'How quickly the iron tip climbs to peak heat and launches its curling fume ribbons.',
    },
    glowPeak: {
      default: 1.1,
      min: 0.35,
      max: 1.8,
      about: 'Intensity and reach of the internal incandescence along the soldering tip and thermal halo.',
    },
    fumeHeight: {
      default: 2.25,
      min: 1.15,
      max: 3.3,
      about: 'Vertical height in units that the curling solder fume ribbons rise above the tip.',
    },
    fumeCurl: {
      default: 0.64,
      min: 0.16,
      max: 1.05,
      about: 'Horizontal curl amplitude in units of the rising serpentine fume ribbons.',
    },
    fumeWidth: {
      default: 0.32,
      min: 0.12,
      max: 0.5,
      about: 'Thickness in units of the primary rising solder fume ribbon.',
    },
    ironSize: {
      default: 1.18,
      min: 0.72,
      max: 1.5,
      about: 'Scale in units of the soldering iron barrel, tapered tip and bench stand.',
    },
    puffCount: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Buoyant rosin smoke puffs drifting upward off the curling ribbons; 0 for none.',
    },
    emberCount: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Tiny hot flux flecks popping off the glowing tip at peak heat; 0 for none.',
    },
  },
  variants: {
    rosinForge: {
      about: 'A hot orange-amber bench iron: fast warm-up to blazing ember orange with wide slate-blue rosin ribbons and popping flux flecks.',
      colors: ['#ea580c', '#475569', '#0284c7'],
      params: { heatSpeed: 1.75, glowPeak: 1.65, fumeCurl: 0.82, emberCount: 22 },
    },
    coolTin: {
      about: 'A quiet indigo-and-cyan standby warm-up: slow heat climb, tall slender ribbons, buoyant puffs and no popping embers.',
      colors: ['#4f46e5', '#334155', '#06b6d4'],
      speed: 0.82,
      params: { heatSpeed: 0.65, glowPeak: 0.72, fumeHeight: 2.8, fumeWidth: 0.22, emberCount: 0, puffCount: 16 },
    },
    acidFlux: {
      about: 'A lively emerald-and-amber flux boil: thick billowing green-tinted fume ribbons, rapid warm-up and crackling flux beads.',
      colors: ['#16a34a', '#1e293b', '#f59e0b'],
      speed: 1.22,
      params: { heatSpeed: 1.9, fumeWidth: 0.44, fumeCurl: 0.92, puffCount: 20, emberCount: 20 },
    },
    twistingBlackSmoke: {
      about: 'A narrow streak of black smoke twists upward and unravels into wisps of charcoal grey.',
      colors: ['#08090b', '#55575b', '#292c31'],
      glow: 0,
      speed: 0.84,
      params: { ironSize: 0.75, fumeHeight: 2.5, fumeCurl: 0.48, fumeWidth: 0.34, puffCount: 18, emberCount: 0 },
      parts: {
        iron: { off: true },
        tipGlow: { off: true },
        light: { off: true },
        fumes: { colors: ['#303237'] },
        puffs: { size: 1.85 },
      },
    },
    windTwistedSpiral: {
      about: 'A pale wind-twisted smoke spiral rising high off an empty bench, with tall curling ribbons, soft drifting puffs and no iron or embers.',
      colors: ['#d7e3ee', '#7b93aa', '#a9c0d4'],
      glow: 0.34,
      speed: 0.95,
      params: { heatSpeed: 1.4, fumeHeight: 3.3, fumeCurl: 1.05, fumeWidth: 0.38, puffCount: 10, emberCount: 0 },
      parts: {
        iron: { off: true },
        tipGlow: { off: true },
        light: { off: true },
        puffs: { size: 1.25 },
      },
    },
    paleParticleStream: {
      about: 'A stream of pale pearly particles rises between twisting silver threads and drifts apart.',
      colors: ['#bdd9ec', '#7899b8', '#fff3dc'],
      speed: 0.72,
      glow: 0.76,
      density: 2,
      scale: 1.4,
      params: { ironSize: 0.75, fumeHeight: 1.94, fumeCurl: 0.56, fumeWidth: 0.23, puffCount: 24, emberCount: 9 },
      parts: {
        iron: { off: true },
        tipGlow: { off: true },
        light: { off: true },
        fumes: { size: 0.54 },
        puffs: { size: 0.86 },
        embers: { size: 0.42, colors: ['#c2d8e8'] },
      },
    },
    rosinPlume: {
      about: 'A bold magenta-and-rose curling rosin plume with wide serpentine ribbons, dense drifting puffs and the thermal halo switched off.',
      colors: ['#c026d3', '#3b0764', '#f43f5e'],
      params: { fumeHeight: 2.45, fumeCurl: 0.88, fumeWidth: 0.38, puffCount: 18 },
      parts: { tipGlow: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
