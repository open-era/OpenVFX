import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hornbeamEllRod, linenBoltCloth, notchFlare } from '../../shapes/light-measuring-rod-notches.ts';

type Param = 'sweepSpeed' | 'markGlow' | 'rodLength' | 'notchCount' | 'clothWidth' | 'slideTravel' | 'glintCount' | 'lintCount';

/**
 * A hornbeam ell rod slides forward along the upper edge of a woven bolt of linen; each carved notch on its
 * skyline catches a warm flash of light in sequence and goes dark behind it.
 * `calm` is the reduced-motion version: minimal rod slide, smooth gentle notch light sweep, calm lint motes.
 */
function measureRodSweep(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const speed = fx.p.sweepSpeed;
  const glowAmt = fx.p.markGlow;
  const rodL = fx.p.rodLength * k;
  const notches = Math.round(fx.p.notchCount);
  const clothW = fx.p.clothWidth * k;
  const slide = (calm ? 0.14 : fx.p.slideTravel) * k;

  const flat = fx.look.solid > 0;
  const totalDur = 1.24;
  const sweepDur = Math.max(0.4, Math.min(0.98, 0.8 / speed));
  const sweepStart = 0.07;
  const sweepEnd = Math.min(1.08, sweepStart + sweepDur);

  const SPAN_UV = 0.82;
  const rodQuadW = (rodL * 0.5) / SPAN_UV;
  const clothQuadW = ((rodL + slide * 0.8) * 0.48) / SPAN_UV;
  const clothQuadH = Math.max(0.62, clothW * 0.78);
  const rodQuadH = 0.52 * k;
  const rodY = 0.28 * k;
  const clothPosY = rodY - clothW * 0.48;

  // Progress of the warm light sweep across all notches from 0 (first notch) to 1 (last notch) and off the tip.
  const sweepAt = (t: number): number => {
    if (t <= sweepStart) return -0.1;
    const p = clamp01((t - sweepStart) / Math.max(0.2, sweepEnd - sweepStart));
    return -0.04 + 1.22 * ease.inOut(p);
  };
  // Forward slide of the hornbeam ell rod along the linen bolt.
  const rodXAt = (t: number): number => {
    const p = clamp01((t - 0.03) / Math.max(0.25, sweepEnd - 0.03));
    return -slide * 0.45 + slide * ease.outCubic(p);
  };

  // 1. Woven bolt of linen lying flat below the rod (`space: 'ground'`), anchored cleanly beneath the notched edge.
  fx.shape(linenBoltCloth, {
    name: 'linenBolt',
    space: 'ground',
    at: 0,
    dur: totalDur,
    pos: [slide * 0.06, clothPosY],
    size: [clothQuadW, clothQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: keys([0, 0.2], [0.08, 1], [0.76, 0.94], [0.92, 0.12], [1, 0]),
    glow: 0.16,
    p: {
      span: 0.8,
      halfH: (u) => {
        const base = 0.54 * (clothW / Math.max(0.62, clothW * 0.78));
        if (u > 0.8) return base * Math.max(0, 1 - (u - 0.8) / 0.16);
        return base;
      },
      sweep: (u) => clamp01(sweepAt(u * totalDur)),
      glowAmt,
    },
  });

  // 2. Hornbeam ell rod straddling the upper linen edge so its carved notches stand out cleanly in open silhouette.
  fx.shape(hornbeamEllRod, {
    name: 'ellRod',
    at: 0,
    dur: totalDur,
    pos: (u) => [rodXAt(u * totalDur), rodY],
    size: [rodQuadW, rodQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 0.3], [0.08, 1], [0.78, 0.96], [0.92, 0.14], [1, 0]),
    glow: 0.45,
    p: {
      span: SPAN_UV,
      halfH: (u) => {
        const h = 0.28;
        if (u > 0.8) return h * Math.max(0, 1 - (u - 0.8) / 0.16);
        return h;
      },
      notches,
      sweep: (u) => sweepAt(u * totalDur),
      glowAmt,
    },
  });

  // 3. Bold 4-point specular glint star riding along the open notched top skyline of the hornbeam rod.
  const markHalfWorld = rodQuadW * SPAN_UV * 0.8;
  const notchEdgeY = rodY + (-0.14 + 0.28) * rodQuadH;
  const glintDur = Math.max(0.32, sweepEnd - sweepStart + 0.08);
  fx.shape(notchFlare, {
    name: 'notchGlint',
    at: sweepStart,
    dur: glintDur,
    pos: (u) => {
      const t = sweepStart + u * glintDur;
      const sw = clamp01(sweepAt(t));
      const x = rodXAt(t) - markHalfWorld + sw * 2 * markHalfWorld;
      return [x, notchEdgeY];
    },
    size: (0.44 + 0.32 * glowAmt) * k,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: keys([0, 0], [0.08, 1], [0.8, 0.95], [0.94, 0.12], [1, 0]),
    glow: 0.92,
    p: {
      size: 0.72,
      pulse: (u) => {
        if (calm) return 0.75;
        const p = Math.sin(u * (notches - 1) * TAU * 0.5);
        return 0.45 + 0.55 * p * p;
      },
    },
  });

  // Warm traveling stall light synced to the active notch glint, sharing `notchGlint`.
  fx.light({
    name: 'notchGlint',
    at: sweepStart,
    dur: glintDur,
    pos: [slide * 0.1, notchEdgeY],
    color: 'accent',
    intensity: keys([0, 0], [0.15, 1.65 * glowAmt], [0.85, 1.25 * glowAmt], [1, 0]),
    radius: 2.9 * (0.7 + 0.3 * rodL / 2.9),
  });

  // 4. Warm specular notch flares popping off the carved skyline as the light passes, lifting gently with buoyant gravity.
  if (fx.p.glintCount >= 1) {
    const emitWin = Math.max(0.24, Math.min(0.82, sweepEnd - sweepStart));
    const maxLife = Math.max(0.24, Math.min(0.4, 1.22 - sweepStart - emitWin * 0.5));
    fx.sprites({
      name: 'glintSparks',
      sprite: 'flare',
      at: sweepStart + 0.02,
      count: fx.p.glintCount * n,
      emit: emitWin,
      life: [maxLife * 0.55, maxLife],
      from: { shape: 'line', from: [-markHalfWorld + slide * 0.05, notchEdgeY], to: [markHalfWorld + slide * 0.15, notchEdgeY] },
      dir: Math.PI / 2,
      spread: 1.05,
      speed: [0.35 * (0.7 + 0.3 * glowAmt), 1.05 * (0.7 + 0.3 * glowAmt)],
      drag: 2.0,
      // Buoyant upward lift so glints respond clearly to gravity: 0 and wind.
      gravity: -1.8,
      size: [0.11 * (0.72 + 0.28 * glowAmt), 0.2 * (0.72 + 0.28 * glowAmt)],
      rot: [0, 1.57],
      spin: calm ? [-0.3, 0.3] : [-1.4, 1.4],
      sizeOver: keys([0, 0.2], [0.24, 1], [0.7, 0.82], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0], [0.18, 1], [0.72, 0.78], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.94,
    });
  }

  // 5. Fine linen lint & stall dust motes stirred up as the hornbeam rod slides across the cloth, settling downward under gravity.
  if (fx.p.lintCount >= 1) {
    const lintEmit = Math.max(0.22, Math.min(0.66, sweepEnd - 0.06));
    fx.sprites({
      name: 'linenLint',
      sprite: 'mote',
      at: 0.05,
      count: fx.p.lintCount * n,
      emit: lintEmit,
      life: [0.32, 0.5],
      from: { shape: 'box', w: rodL * 0.86, h: clothW * 0.55, at: [slide * 0.08, clothPosY] },
      dir: Math.PI * 0.35,
      spread: 1.85,
      speed: [0.35, 1.05],
      drag: 2.2,
      // Real downward settling gravity so linen lint responds to gravity: 0 and floor.
      gravity: 2.4,
      size: [0.055, 0.092],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.74, 0.78], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0.08], [0.18, 0.92], [0.72, 0.68], [1, 0]),
      color: ['primary', 'secondary', 'accent'],
      glow: 0.34,
    });
  }

  fx.sound('whoosh', { at: 0.05, pitch: 1.12, volume: 0.45 });
  fx.sound('sparkle', { at: sweepStart + 0.14, pitch: 1.24, volume: 0.52 });
}

export default defineEffect({
  id: 'light.measuring-rod-notches',
  title: 'Measuring Rod Notches',
  category: 'light',
  kind: 'glints',
  objects: ['linenBolt', 'ellRod'],
  use: 'A notched hornbeam ell rod slides along a bolt of linen, each carved notch catching a warm flash of light in turn before going dark behind it. Place along +x over a counter or cloth.',
  find: {
    en: ['measuring rod', 'ell rod', 'notches flash', 'yardstick glint', 'linen bolt', 'cloth measure', 'notch light'],
    zh: ['量尺刻度', '木尺闪光', '布匹丈量', '刻痕微光', '集市尺码'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: 1.35,
  // Origin is near the middle of the stall bolt; the hornbeam rod slides gently along +x above the linen cloth.
  extent: 2.35,
  // At max rodLength 4.2, slideTravel 1.05, clothWidth 1.6 and markGlow 1.85 together, everything stays inside 4.0 units from centre.
  extentMax: 4.05,
  center: [0.18, 0.06],
  elemental: true,
  source: 'measuring-rod-notches/hornbeam-ell-rod-flash',
  params: {
    sweepSpeed: { default: 1, min: 0.55, max: 1.85, about: 'How briskly the hornbeam rod slides forward and the warm flash sweeps across its notches.' },
    markGlow: { default: 1, min: 0.35, max: 1.85, about: 'Size and brightness of the warm light catching each notch and its traveling star glint.' },
    rodLength: { default: 2.9, min: 1.8, max: 4.2, about: 'Length in units of the hornbeam ell rod laid along the linen bolt.' },
    notchCount: { default: 7, min: 4, max: 11, about: 'Number of carved measuring notches spaced along the rod edge; rounded to a whole number.' },
    clothWidth: { default: 1.05, min: 0.65, max: 1.6, about: 'Width in units of the woven linen bolt spread beneath the measuring rod.' },
    slideTravel: { default: 0.55, min: 0.15, max: 1.05, about: 'Forward distance in units that the ell rod slides along the cloth during the count.' },
    glintCount: { default: 14, min: 0, max: 32, about: 'Warm specular light flares popping off the lit notches along the rod; 0 for none.' },
    lintCount: { default: 14, min: 0, max: 32, about: 'Fine linen lint motes stirred off the cloth as the rod slides; 0 for none.' },
  },
  variants: {
    marketLamplight: {
      about: 'Warm tallow-lamp market stall: golden-honey hornbeam rod sliding over dark timber-toned linen with glowing amber notch flashes.',
      colors: ['#e8b366', '#6b4c35', '#fff099', '#fffdf0'],
      params: { markGlow: 1.45, notchCount: 8, glintCount: 22, lintCount: 18 },
    },
    silverRule: {
      about: 'A crisp tailor yardstick in cool silver and deep indigo silk, sweeping briskly across eleven fine notches with icy glints.',
      colors: ['#9fd8ff', '#314975', '#e0f7ff', '#ffffff'],
      params: { sweepSpeed: 1.6, notchCount: 11, rodLength: 3.6, lintCount: 0 },
    },
    slowCount: {
      about: 'Deliberate merchant check: slow careful rod slide over a broad bolt with five wide notches and heavy stirred lint.',
      colors: ['#d4925a', '#593d2b', '#7be0ff', '#fff6e0'],
      params: { sweepSpeed: 0.62, notchCount: 5, clothWidth: 1.45, slideTravel: 0.85, lintCount: 28, glintCount: 6 },
    },
    pocketEll: {
      about: 'A compact ribbon-stall measure scaled down for small cloth swatches, with quick glints and no stirred lint.',
      scale: 0.72,
      params: { rodLength: 2.0, clothWidth: 0.78, notchCount: 5, sweepSpeed: 1.35, lintCount: 0 },
    },
    saddleStuds: {
      about: 'Brass saddle studs across dark leather, each stud catching a quick warm sparkle in sequence along the row.',
      colors: ['#c7923a', '#2b1a10', '#ffd97a', '#fff6dc'],
      params: { notchCount: 9, sweepSpeed: 1.15, markGlow: 1.65, rodLength: 3.2, clothWidth: 1.05, slideTravel: 0.3, glintCount: 30, lintCount: 0 },
    },
    dawnSteel: {
      about: 'A brushed steel rule gliding over dusty rose dawn cloth, its long travel catching warm peach-gold glints across nine fine notches.',
      colors: ['#b8bfc4', '#8f5f68', '#ffc98a', '#fff7ea'],
      params: { sweepSpeed: 1.05, markGlow: 1.6, notchCount: 9, rodLength: 3.35, clothWidth: 1.02, slideTravel: 0.7, glintCount: 28, lintCount: 6 },
    },
    glowVeins: {
      about: 'A dark heartwood rod threaded with luminous green-gold veins that glow along the grain as the carved notches light in turn.',
      colors: ['#8a5630', '#331d10', '#c8ff5a', '#f4ffd0'],
      params: { sweepSpeed: 0.68, markGlow: 1.8, notchCount: 11, rodLength: 3.55, clothWidth: 0.85, slideTravel: 0.35, glintCount: 12, lintCount: 2 },
    },
  },
  build(fx) {
    measureRodSweep(fx, false);
  },
  reduced(fx) {
    measureRodSweep(fx, true);
  },
});
