import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { siltBank } from '../../shapes/silt-bank.ts';

function cloud(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const radius = p.radius! * Math.sqrt(fx.intensity);
  const motion = calm ? 0.24 : 1;
  const flat = fx.look.solid > 0;
  const sand = fx.recoloured('billows') ? 'primary' : 'gold';
  const expansion = (u: number) => radius * (0.32 + 0.68 * ease.outCubic(Math.min(1, u * 1.85)));
  fx.shape(siltBank, {
    name: 'billows', dur: 2.85, size: expansion,
    color: sand, color2: 'secondary', color3: 'accent', glow: 0,
    alpha: fade(0.09, 0.65),
    p: { age: u => u, curl: p.curl! * motion, loft: p.loft!, fray: p.fray!, flat: flat ? 1 : 0, drift: 0.09 * motion },
  });

  // A slow return current catches the fine grains before the heavier sand settles.
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'grains', sprite: 'mote', count: 0.5 * p.count! * fx.intensity, emit: 0.92,
      life: [0.96, 1.68], speed: [0.34 * radius * motion, 1.12 * radius * motion],
      dir: Math.PI / 2 - side * 0.9, spread: 0.72, drag: 1.55, gravity: 0.32 * radius * p.settle!,
      orbit: side * 0.35 * motion * p.curl!, size: [0.012 * radius, 0.023 * radius],
      sizeOver: keys([0, 0.22], [0.16, 1], [0.56, 0.84], [1, 0]),
      color: ['accent', 'primary', 'secondary'], alphaOver: fade(0.09, 0.68), glow: 0.12,
    });
  }
  fx.sprites({
    name: 'bubbles', sprite: 'mote', count: p.bubbles! * fx.intensity, emit: 0.89,
    life: [1.02, 1.64], speed: [0.08 * radius, 0.41 * radius], spread: Math.PI,
    dir: Math.PI / 2, gravity: -0.56 * radius * motion, drag: 0.75,
    size: [0.025 * radius, 0.055 * radius], sizeOver: keys([0, 0], [0.17, 1], [0.7, 0.8], [1, 0]),
    alphaOver: fade(0.07, 0.72), color: ['secondary', 'accent', 'core'], glow: 0.24,
  });
  fx.sound('whoosh', { pitch: 0.62, volume: 0.32 });
}

export default defineEffect({
  id: 'water.silt-cloud',
  title: 'Swirling underwater sand cloud',
  category: 'water',
  use: 'Play at the seabed where a fin kick or landing stirs sand into two rolling clouds that slowly settle.',
  find: {
    en: ['underwater sand clouds swirling', 'seabed sediment plume', 'stirred up silt', 'diver fin kick sand', 'murky water cloud'],
    zh: ['水下泥沙翻腾', '海底沙雾', '水底沉积物扬起', '潜水扬沙', '浑水沙云'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 3, extent: 2.4, extentMax: 3.3, center: [0, 0.68],
  kind: 'vapour', objects: [], elemental: true,
  params: {
    radius: { default: 2.2, min: 1.45, max: 3, about: 'Width from the disturbance to the edge of the sand bank in units.' },
    curl: { default: 1, min: 0.42, max: 1.65, about: 'How tightly the two opposing currents roll the cloud inward.' },
    loft: { default: 1, min: 0.65, max: 1.32, about: 'Height of the billows above the bed relative to their width.' },
    fray: { default: 1, min: 0.4, max: 1.55, about: 'How deeply the water cuts into the edges of the sediment.' },
    count: { default: 72, min: 24, max: 130, about: 'Number of loose sand grains caught in the rolls.' },
    settle: { default: 1, min: 0.35, max: 1.45, about: 'Weight of the grains as they fall back out of suspension.' },
    bubbles: { default: 13, min: 4, max: 25, about: 'Number of tiny air pockets released from the bed.' },
  },
  variants: {
    smallSilt: {
      about: 'A small soft puff of tan silt for a single fin brushing the bottom.',
      colors: ['#c9ab7b', '#776956', '#83c5cb', '#f9e5b9'], scale: 0.62, speed: 1.18,
      params: { radius: 1.65, count: 32, curl: 0.55, bubbles: 5, fray: 0.65 },
    },
    undertow: {
      about: 'A wide, low bank of red sand dragged sideways by a strong undertow.',
      colors: ['#cd8152', '#743f38', '#86c8c9', '#ffdb9d'],
      params: { radius: 2.86, loft: 0.67, count: 115, settle: 1.4, curl: 1.55 },
    },
    glacial: {
      about: 'A high, lingering plume of pale rock flour suspended in cold meltwater.',
      colors: ['#98c7bf', '#427188', '#c2fbef', '#e3f5d9'], speed: 0.74,
      params: { loft: 1.28, fray: 1.38, settle: 0.45, bubbles: 22, count: 48 },
    },
    draggedWake: {
      about: 'A long, low sediment wake of stirred silt trailing behind a dragged anchor.',
      colors: ['#b8a274', '#5f5140', '#93b4a6', '#f4e6c4'],
      stretch: [2.15, 0.66], speed: 1.08,
      params: { radius: 2.35, loft: 0.8, curl: 1.32, fray: 1.35, count: 106, settle: 1.36, bubbles: 19 },
      parts: {
        billows: { offset: [-0.24, -0.04], size: 1.03 },
        grains: { offset: [0.34, 0.08], size: 1.05 },
        bubbles: { offset: [0.16, 0.04], density: 1.2 },
      },
    },
    soapSwirl: {
      about: 'A pale milky curl of soap drifting and folding through water instead of settling as sand.',
      colors: ['#eff5f4', '#cfe0e2', '#a8e4ec', '#ffffff'],
      speed: 0.86,
      params: { radius: 2.2, curl: 1.65, loft: 1.14, fray: 0.9, count: 24, settle: 0.35, bubbles: 25 },
      parts: { grains: { off: true }, bubbles: { size: 1.5, density: 1.2 } },
    },
    clayInMud: {
      about: 'Pale clay winding slowly in curling ribbons through a darker muddy swirl.',
      colors: ['#b89d76', '#3f2f22', '#efe3c8', '#f8f1e2'],
      speed: 0.78, scale: 1.02,
      params: { radius: 2.35, curl: 1.55, loft: 1.04, fray: 1.05, count: 64, settle: 0.5, bubbles: 6 },
      parts: { billows: { size: 1.03 }, bubbles: { size: 1.2 } },
    },
    pipeLeak: {
      about: 'Fine pale sediment streams from a pipe seam in a narrow drifting jet with only a trace of tiny bubbles.',
      colors: ['#d4b77c', '#6b5a3d', '#8fd8dc', '#fbf0d2'],
      stretch: [0.72, 1.38], speed: 1.08, wind: 1.2,
      params: { radius: 2.3, curl: 0.42, loft: 1.3, fray: 0.4, count: 130, settle: 0.7, bubbles: 4 },
      parts: {
        billows: { off: true },
        grains: { size: 2.2, density: 1.8, glow: 1.2 },
        bubbles: { size: 0.35 },
      },
    },
  },
  build(fx) { cloud(fx, false); },
  reduced(fx) { cloud(fx, true); },
});
