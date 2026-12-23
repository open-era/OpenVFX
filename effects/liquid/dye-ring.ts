import { defineEffect, ease, keys } from '../../core/index.ts';
import { dyeMeniscus } from '../../shapes/dye-meniscus.ts';

function ripple(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, width, wave, roll, spread, beads, echoes } = fx.p as Record<'radius' | 'width' | 'wave' | 'roll' | 'spread' | 'beads' | 'echoes', number>;
  const size = radius * 1.5 * Math.sqrt(fx.intensity);
  const phase = (u: number) => roll * u * (calm ? 0.18 : 1);
  const front = (u: number) => (1 - spread * (calm ? 0.32 : 1) * (1 - ease.outCubic(u))) / 1.5;
  const body = keys([0, 0.25], [0.1, 1], [0.34, 0.84], [0.7, 0.35], [1, 0]);
  const profile = {
    radius: front, phase, wave: wave * (calm ? 0.45 : 1),
    width: (u: number) => width * body(u),
  };
  for (let i = 0; i < Math.round(echoes); i++) {
    const at = 0.09 + i * 0.085;
    const reach = 0.81 - i * 0.15;
    fx.shape(dyeMeniscus, {
      name: 'ripples', space: 'ground', at, dur: 1.08 - at, size,
      color: 'secondary', color2: 'accent', glow: 0.06,
      p: { band: 2, phase, wave: wave * 0.68,
        radius: u => front(u) * reach,
        width: u => width * 0.36 * body(u) },
    });
  }
  fx.shape(dyeMeniscus, {
    name: 'dye', space: 'ground', dur: 1.02, size,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08, p: profile,
  });
  fx.shape(dyeMeniscus, {
    name: 'reflections', space: 'ground', dur: 1.02, size,
    color: 'core', color2: 'primary', glow: 0.22, p: { ...profile, band: 1 },
  });
  fx.shape(dyeMeniscus, {
    name: 'beads', space: 'ground', at: 0.035, dur: 0.76, size,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.05,
    p: { band: 3, count: Math.max(1, Math.round(beads * fx.intensity)),
      radius: u => front((0.035 + 0.76 * u) / 1.02),
      drift: u => 0.27 * ease.outCubic(Math.min(1, u * 2.2)) * (calm ? 0.48 : 1),
      width: u => width * 0.88 * body(u) * (0.25 + 0.75 * Math.min(1, u * 3)) },
  });
  fx.sound('splash' as Parameters<typeof fx.sound>[0]);
}

export default defineEffect({
  id: 'liquid.dye-ring',
  title: 'Small colored liquid ring',
  category: 'liquid',
  use: 'Place at the point where a drop of dye hits water to send a glossy wavering ring across the surface.',
  find: {
    en: ['small colored liquid ring', 'dye ripple', 'ink ring on water', 'wet paint ripple', 'puddle rings', 'colored oil film'],
    zh: ['彩色液环', '水面染料涟漪', '彩墨水波', '油膜波纹', '水洼波纹'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.15, extent: 1.08, extentMax: 1.87,
  kind: 'rings', objects: [], elemental: true,
  params: {
    radius: { default: 0.76, min: 0.48, max: 1.32, about: 'Radius of the wet edge at rest, in units.' },
    width: { default: 0.17, min: 0.1, max: 0.24, about: 'Thickness of the dye film and its rim beads.' },
    wave: { default: 0.09, min: 0.015, max: 0.18, about: 'How deeply the waves scallop the edge.' },
    roll: { default: 3.8, min: 1, max: 8, about: 'How far the swells travel around the rim, in radians.' },
    spread: { default: 0.76, min: 0.38, max: 0.88, about: 'Fraction of the final radius gained after contact.' },
    beads: { default: 7, min: 3, max: 14, about: 'Number of beads that separate from the wet edge.' },
    echoes: { default: 1, min: 1, max: 3, about: 'Number of thinner ripples following the dye.' },
  },
  variants: {
    slate: {
      about: 'Wide steel-blue rings spread in succession over a wet slate surface.',
      colors: ['#81d2e9', '#39506c', '#bddae5', '#f6ffff'],
      params: { radius: 1.24, width: 0.12, echoes: 3, wave: 0.026, spread: 0.86, beads: 3 },
    },
    puddle: {
      about: 'A slow violet and turquoise film wavers on a shallow puddle.',
      colors: ['#1fdbcb', '#5136a3', '#f286d3', '#fff8ce'], speed: 0.76,
      params: { spread: 0.42, wave: 0.17, roll: 7.4, width: 0.21, beads: 4 },
    },
    paint: {
      about: 'A tight vermilion paint ring sheds a crown of thick golden beads.',
      colors: ['#f05226', '#9f143c', '#ffb528', '#fff2b6'], speed: 1.25,
      params: { radius: 0.57, beads: 13, width: 0.24, roll: 1.4, wave: 0.06 },
    },
    milkFilm: {
      about: 'A deep violet drop tears a smooth opening through a thick cream-white milk film.',
      colors: ['#6a3ab2', '#f6f1e4', '#d8c9a8', '#fffdf5'], speed: 0.86,
      params: { radius: 0.94, width: 0.21, wave: 0.04, roll: 2.1, spread: 0.7, beads: 5, echoes: 2 },
    },
    seep: {
      about: 'A dark damp stain seeps slowly out from under a flowerpot base with a soft wet sheen.',
      colors: ['#63482b', '#2b2118', '#6e7a45', '#d6e0cb'], speed: 0.45, glow: 0.8,
      params: { radius: 0.9, width: 0.24, wave: 0.015, roll: 1, spread: 0.62, beads: 3, echoes: 1 },
      parts: { ripples: { off: true }, beads: { off: true }, reflections: { opacity: 0.8 } },
    },
    paintDrops: {
      about: 'Glossy cobalt paint pools open one after another in a slow chain of smooth spreading rings.',
      colors: ['#1e90ff', '#0b3d91', '#7ef0ff', '#ffffff'], speed: 0.55, glow: 1.35,
      params: { radius: 0.5, width: 0.23, wave: 0.015, roll: 1.1, spread: 0.88, beads: 5, echoes: 3 },
    },
  },
  build(fx) { ripple(fx, false); },
  reduced(fx) { ripple(fx, true); },
});
