import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ashwoodScoop, grainMeasure } from '../../shapes/ambient-weigh-grain-scoop-fill.ts';

type Params =
  | 'tiltAngle'
  | 'kernelCount'
  | 'spillSpread'
  | 'scoopScale'
  | 'measureSize'
  | 'ribbonWidth'
  | 'heapFill'
  | 'chaffDust';

// 1.55 s total: scoop lifts and tips, rattling grain ribbon pours into the hooped measure, golden heap crowns and settles cleanly.
const DURATION = 1.55;
const UP = Math.PI / 2;

/** Shared builder for standard and reduced-motion (`calm`) modes so both stay visually aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const tilt = fx.p.tiltAngle;
  const kernels = fx.p.kernelCount;
  const spread = fx.p.spillSpread;
  const sc = fx.p.scoopScale * (0.86 + 0.14 * k);
  const ms = fx.p.measureSize * (0.86 + 0.14 * k);
  const ribW = fx.p.ribbonWidth * (0.88 + 0.12 * k);
  const heapH = fx.p.heapFill;
  const chaff = fx.p.chaffDust;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Asymmetric side-view bench composition: ashwood scoop upper-left tilting toward the hooped bushel measure lower-right.
  const scoopX = -0.68 - 0.1 * sc;
  const scoopY = 0.62 + 0.08 * sc;
  const measureX = 0.52 + 0.1 * ms;
  const measureY = -0.46 - 0.08 * ms;

  // Compute exact pouring lip position of the tilted deep scoop so the ribbon and rattling kernels leave right from the lip.
  const scoopHalfW = 0.82 * sc;
  const scoopHalfH = 0.6 * sc;
  const tipAngle = calm ? -tilt * 0.72 : -tilt;
  const lipOffset = 0.65 * sc;
  const lipX = scoopX + Math.cos(tipAngle) * lipOffset;
  const lipY = scoopY + Math.sin(tipAngle) * lipOffset - 0.06 * sc;
  const catchX = measureX - 0.04 * ms;
  const catchY = measureY + 0.08 * ms;

  // ---- 1. Hooped wooden bushel measure tub & rising golden barley heap (`measure`): receives the pouring grain.
  const measureDur = flat ? 1.26 : 1.44;
  fx.shape(grainMeasure, {
    name: 'measure',
    dur: measureDur,
    pos: [measureX, measureY],
    size: [0.76 * ms, 0.72 * ms],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.72], [0.08, 1], [0.8, 0.94], [1, 0]),
    glow: 0.45,
    p: {
      fill: keys([0, 0.12], [0.18, 0.14], [0.68, 1], [1, 1]),
      heap: heapH,
      open: (u) => {
        const s = u < 0.08 ? 0.72 + 0.28 * ease.out(u / 0.08) : u > 0.82 ? 1 - ease.in((u - 0.82) / 0.18) : 1;
        return flat && s < 0.38 ? 0 : s;
      },
      bloom: 0.75,
    },
  });
  fx.light({
    name: 'measure',
    at: 0.16,
    dur: 1.24,
    pos: [measureX, measureY + 0.18 * ms],
    color: 'primary',
    intensity: keys([0, 0.25], [0.35, 1.05], [0.78, 0.7], [1, 0]),
    radius: (ms + sc) * 1.9,
  });

  // ---- 2. Curved rattling pouring ribbon of pale barley kernels (`stream`): arches cleanly from scoop lip into measure.
  // Ends by closing tail up to head and tapering width to 0 so flat themes never draw a semi-transparent streak.
  const ctrlX = lipX + (catchX - lipX) * 0.56;
  const ctrlY = lipY + 0.08 * sc;
  fx.ribbon({
    name: 'stream',
    at: 0.14,
    dur: 0.86,
    path: (s, u) => {
      const omt = 1 - s;
      // Subtle organic rattling flutter along the mid-stream when not in reduced-motion.
      const rattle = calm ? 0 : Math.sin(s * 14 - u * 26) * 0.025 * Math.sin(s * Math.PI);
      const px = omt * omt * lipX + 2 * omt * s * ctrlX + s * s * catchX + rattle;
      const py = omt * omt * lipY + 2 * omt * s * ctrlY + s * s * catchY;
      return [px, py];
    },
    head: keys([0, 0], [0.22, 1], [1, 1]),
    tail: keys([0, 0], [0.7, 0], [0.96, 1], [1, 1]),
    width: (u) => {
      const env = u < 0.15 ? ease.out(u / 0.15) : u < 0.72 ? 1 : Math.max(0, 1 - ease.in((u - 0.72) / 0.26));
      return ribW * (flat ? Math.sqrt(chunk) : 1) * env;
    },
    taper: (s) => 0.75 + 0.35 * Math.sin(s * Math.PI),
    color: ['core', 'primary', 'accent'],
    alpha: 1,
    glow: 0.65,
    segments: 18,
  });

  // ---- 3. Worn ashwood grain scoop (`scoop`): lifts slightly, tips smoothly toward the measure, then retracts cleanly.
  const scoopDur = flat ? 1.06 : 1.16;
  fx.shape(ashwoodScoop, {
    name: 'scoop',
    dur: scoopDur,
    pos: (u) => {
      const liftY = calm ? 0 : 0.08 * Math.sin(Math.min(1, u / 0.4) * Math.PI);
      return [scoopX, scoopY + liftY];
    },
    size: [scoopHalfW, scoopHalfH],
    rot: (u) => {
      const startRot = calm ? tipAngle * 0.6 : 0.18;
      if (u < 0.18) return startRot + (tipAngle - startRot) * ease.outCubic(u / 0.18);
      if (u < 0.78) return tipAngle;
      return tipAngle + (0.05 - tipAngle) * ease.inOut((u - 0.78) / 0.22);
    },
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.75], [0.08, 1], [0.78, 0.9], [1, 0]),
    glow: 0.4,
    p: {
      load: keys([0, 1], [0.16, 1], [0.74, 0.12], [1, 0]),
      open: (u) => {
        const s = u < 0.08 ? 0.72 + 0.28 * ease.out(u / 0.08) : u > 0.82 ? 1 - ease.in((u - 0.82) / 0.18) : 1;
        return flat && s < 0.34 ? 0 : s;
      },
      bloom: 0.65,
    },
  });

  // ---- 4. Rattling barley kernels (`kernels`): spilling off the scoop lip & hopping around the measure rim under real gravity.
  if (kernels >= 1) {
    const spillN = Math.max(2, Math.round(kernels * 0.62 * fx.intensity));
    const hopN = Math.max(2, Math.round(kernels * 0.38 * fx.intensity));
    const pourDir = Math.atan2(catchY - lipY, catchX - lipX);
    const pixSize = keys([0, 0.65], [0.12, 1], [0.76, 0.88], [1, 0]);

    // Kernels pouring off the tilted lip in a rattling spray under real downward gravity (finishes before tub closes).
    fx.sprites({
      name: 'kernels',
      at: 0.15,
      sprite: 'spark',
      count: spillN,
      emit: 0.52,
      life: [0.3, 0.48],
      from: { shape: 'disc', r: 0.09 * sc, at: [lipX, lipY] },
      dir: pourDir,
      spread: calm ? spread * 0.5 : spread,
      speed: calm ? [0.8, 1.5] : [1.3, 2.5],
      gravity: 6.8,
      drag: 0.9,
      size: [0.052, 0.082],
      aspect: [1.5, 2.2],
      rot: 'velocity',
      sizeOver: pix ? pixSize : keys([0, 0.75], [0.12, 1], [0.8, 0.9], [1, 0.18]),
      alphaOver: pix ? undefined : fade(0.05, 0.28),
      color: ['core', 'primary', 'accent'],
      glow: 0.55,
    });

    // Rim kernels bouncing lightly off the growing golden barley dome under real gravity.
    fx.sprites({
      name: 'kernels',
      at: 0.26,
      sprite: 'mote',
      count: hopN,
      emit: 0.48,
      life: [0.24, 0.4],
      from: { shape: 'line', from: [measureX - 0.32 * ms, catchY], to: [measureX + 0.32 * ms, catchY] },
      dir: UP,
      spread: calm ? 0.9 : 1.7,
      speed: calm ? [0.55, 1.05] : [1.05, 2.15],
      gravity: 7.5,
      drag: 1.6,
      size: [0.055, 0.085],
      aspect: [1.3, 1.7],
      sizeOver: pix ? pixSize : keys([0, 0.8], [0.14, 1], [0.78, 0.85], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.05, 0.32),
      color: ['accent', 'secondary'],
      glow: 0.5,
    });
  }

  // ---- 5. Sunlit barley chaff dust (`chaff`): soft grain dust lifting off the measure mouth and settling under real gravity.
  if (chaff >= 1) {
    const puffN = Math.max(2, Math.round(chaff * 0.45 * fx.intensity));
    const moteN = Math.max(2, Math.round(chaff * 0.55 * fx.intensity));
    const pixSize = keys([0, 0.5], [0.18, 1], [0.74, 0.82], [1, 0]);

    fx.sprites({
      name: 'chaff',
      at: 0.24,
      sprite: 'puff',
      count: puffN,
      emit: 0.42,
      life: [0.3, 0.48],
      from: { shape: 'line', from: [measureX - 0.36 * ms, catchY + 0.06], to: [measureX + 0.36 * ms, catchY + 0.06] },
      dir: UP,
      spread: 1.6,
      speed: calm ? [0.3, 0.6] : [0.55, 1.2],
      gravity: 1.5,
      drag: 2.8,
      size: [0.085, 0.15],
      sizeOver: pix ? pixSize : keys([0, 0.45], [0.22, 1], [0.74, 0.88], [1, 0.2]),
      alphaOver: pix ? undefined : fade(0.1, 0.45),
      color: ['accent', 'secondary'],
      glow: 0.35,
    });
    fx.sprites({
      name: 'chaff',
      at: 0.28,
      sprite: 'mote',
      count: moteN,
      emit: 0.42,
      life: [0.3, 0.46],
      from: { shape: 'box', w: 0.8 * ms, h: 0.4 * ms, at: [measureX, catchY + 0.16] },
      dir: UP,
      spread: 2.0,
      speed: calm ? [0.22, 0.48] : [0.4, 0.95],
      gravity: 1.8,
      drag: 2.2,
      size: [0.052, 0.085],
      sizeOver: pix ? pixSize : keys([0, 0.4], [0.2, 1], [0.75, 0.82], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.1, 0.4),
      wobble: calm ? undefined : { amp: 0.06, freq: 1.5 },
      color: ['core', 'accent', 'secondary'],
      glow: 0.6,
    });
  }

  // ---- 6. Subtle tactile feel and grain-rattle audio.
  fx.feel({ at: 0.24, shake: 0.04, zoom: 0.01 });
  fx.sound('whoosh', { at: 0.04, pitch: 1.12, volume: 0.32 });
  fx.sound('rain', { at: 0.18, pitch: 1.25, volume: 0.42 });
  fx.sound('pop', { at: 0.72, pitch: 0.96, volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.weigh-grain-scoop-fill',
  title: 'Grain Scoop Measure Fill',
  category: 'ambient',
  kind: 'grains',
  objects: ['measure', 'scoop'],
  use: 'A market trader measures out dry grain: a worn ashwood scoop lifts and tips toward a hooped wooden bushel tub as a rattling ribbon of pale kernels pours in and settles into a small golden heap.',
  source: 'weigh-grain-scoop-fill/ashwood-scoop-tilt',
  find: {
    en: ['grain scoop', 'barley', 'measure fill', 'wooden scoop', 'pour grain', 'bushel measure', 'market trade', 'harvest pour', 'chaff dust'],
    zh: ['谷物木勺', '量斗装满', '倾倒麦粒', '集市称量', '谷粒倾泻', '麦糠微尘'],
  },
  events: ['pickup.item', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  // At max scoopScale=1.4, measureSize=1.5, spillSpread=1.15, scoop reaches (-1.87, +1.41) and kernels/measure reach (+2.2, -2.2).
  extentMax: 2.85,
  elemental: true,
  params: {
    tiltAngle: { default: 0.62, min: 0.3, max: 0.95, about: 'How steeply the ashwood scoop tips downward toward the bushel measure, in radians.' },
    kernelCount: { default: 28, min: 0, max: 56, about: 'Number of pale barley kernels rattling off the scoop lip and measure rim; 0 for none.' },
    spillSpread: { default: 0.55, min: 0.2, max: 1.15, about: 'Angular spread of the rattling kernels spilling off the scoop lip, in radians.' },
    scoopScale: { default: 1.0, min: 0.65, max: 1.4, about: 'Overall scale of the carved ashwood grain scoop.' },
    measureSize: { default: 1.05, min: 0.65, max: 1.5, about: 'Size of the hooped wooden bushel measure tub and its crowning grain heap.' },
    ribbonWidth: { default: 0.22, min: 0.1, max: 0.4, about: 'Thickness of the curved pouring grain ribbon arching from the scoop lip into the tub, in units.' },
    heapFill: { default: 0.9, min: 0.35, max: 1.35, about: 'How high the settled golden dome of barley crowns above the measure rim.' },
    chaffDust: { default: 14, min: 0, max: 32, about: 'Warm sunlit chaff dust motes lifting off the measure mouth as kernels land; 0 for none.' },
  },
  variants: {
    goldenBarley: {
      about: 'Warm sun-dried barley: pale wheat-gold ribbon pouring from a honey-ash scoop into a brimming bushel measure.',
      colors: ['#f5c542', '#7c4a1d', '#fff0a8'],
      params: { heapFill: 1.25, kernelCount: 40, ribbonWidth: 0.28, chaffDust: 20 },
    },
    oatFlour: {
      about: 'Soft mill-ground oats: slow gentle tip with a wide pale ribbon and a thick cloud of rising flour chaff.',
      colors: ['#f1e8d8', '#8b7355', '#ffffff'],
      speed: 0.8,
      params: { tiltAngle: 0.42, ribbonWidth: 0.34, chaffDust: 30, spillSpread: 0.85 },
    },
    redLentils: {
      about: 'Brisk terracotta lentils: steep rapid scoop tip throwing a lively wide spray of kernels with no chaff dust.',
      colors: ['#ea580c', '#6c240c', '#fdba74'],
      speed: 1.3,
      params: { tiltAngle: 0.9, spillSpread: 1.05, kernelCount: 50, chaffDust: 0 },
    },
    dryMeasure: {
      about: 'A clean minimal scoop-and-ribbon pour with flying kernels and chaff dust switched off.',
      params: { kernelCount: 0, chaffDust: 0, ribbonWidth: 0.26, heapFill: 1.0 },
    },
    alchemistSalt: {
      about: 'Luminous cyan-silver crystal grain: narrow precise ribbon pouring into an oversize glowing measure.',
      colors: ['#67e8f9', '#1e3a5f', '#e0f2fe'],
      params: { measureSize: 1.4, ribbonWidth: 0.14, spillSpread: 0.25, heapFill: 1.2, kernelCount: 32 },
    },
    goldenSyrup: {
      about: 'A wooden scoop tipping thick golden syrup: slow heavy amber ribbon pouring into a brimming tub with almost no dry dust.',
      colors: ['#ffd700', '#8a4b00', '#fff3b0'],
      speed: 0.85,
      params: { tiltAngle: 0.55, ribbonWidth: 0.4, spillSpread: 0.2, kernelCount: 10, chaffDust: 0, heapFill: 1.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
