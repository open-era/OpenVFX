import { defineEffect, fade } from '../../core/index.ts';
import { sunbreakRush, sunbreakShaft, sunbreakWater } from '../../shapes/reed-sunbreak.ts';

export default defineEffect({
  id: 'light.reed-sunbreak', title: 'Sunlight moving across reeds', category: 'light',
  kind: 'sweep', objects: ['reeds', 'rushes'],
  use: 'Place at the waterline of a marsh as a gap in the clouds sends sunlight across the reed bed.',
  find: {
    en: ['sunlight moves across reeds', 'shaft of light sweeping a reed bed', 'sunbeam over marsh grass', 'sunlit rushes swaying by water'],
    zh: ['阳光掠过芦苇丛', '日光扫过芦苇荡', '水边摇曳的芦苇', '湿地草丛间的光束'],
  },
  events: ['level.start'], timing: 'once', duration: 3, center: [0, 1.28], extent: 2.35, extentMax: 3.05,
  params: {
    count: { default: 9, min: 5, max: 13, about: 'Number of flowering and leafy reeds along the bank.' },
    span: { default: 1.54, min: 1.05, max: 1.92, about: 'Half the width of the reed bed.' },
    height: { default: 2.8, min: 2.1, max: 3.42, about: 'Height of the tallest plumes above the water.' },
    fan: { default: 0.77, min: 0.48, max: 0.95, about: 'How far the sword leaves open away from the stalks.' },
    sway: { default: 0.19, min: 0.04, max: 0.36, about: 'Bending of the plumes as a breeze crosses the bed.' },
    band: { default: 0.6, min: 0.34, max: 0.86, about: 'Half-width of the band of sunlight across the leaves.' },
    slant: { default: 0.36, min: -0.44, max: 0.55, about: 'Sideways shift of the sunbeam per unit of height.' },
    crossing: { default: 0.74, min: 0.48, max: 0.88, about: 'Fraction of the play spent crossing the stand.' },
    pollen: { default: 21, min: 6, max: 42, about: 'Grains of pollen lifted from the plumes into the light.' },
  },
  variants: {
    lateSummer: {
      about: 'A slow, low sweep of honey light through tall tawny reeds in a summer marsh.',
      colors: ['#ce943d', '#64502b', '#ffe084', '#fffad8'], speed: 0.77,
      params: { height: 3.32, count: 12, slant: 0.52, band: 0.77, pollen: 38 },
    },
    dawn: {
      about: 'A narrow rose sunrise crosses a sparse fringe of blue rushes from the opposite bank.',
      colors: ['#668baf', '#313865', '#ffaf87', '#fff4d6'], reverse: true,
      params: { count: 6, slant: -0.38, band: 0.39, sway: 0.08, span: 1.29 },
    },
    windyBank: {
      about: 'A brisk gust carries a cloud of pollen through short green reeds under broken clouds.',
      colors: ['#64b768', '#194c51', '#e3e875', '#fffbd8'], speed: 1.2,
      params: { crossing: 0.5, sway: 0.35, height: 2.12, fan: 0.94, pollen: 42, span: 1.88 },
    },
    doorway: {
      about: 'A wide, low amber shaft of doorway sunlight sweeps slowly across a sparse quiet stand, dust motes hanging in the beam.',
      colors: ['#d07832', '#432b1f', '#ffbe63', '#fff4dc'], speed: 0.86, glow: 1.15,
      params: { count: 6, span: 1.9, height: 2.12, fan: 0.58, sway: 0.04, band: 0.86, slant: 0.06, crossing: 0.88, pollen: 40 },
    },
  },
  build(fx) {
    const { count, span, height, fan, sway, band, slant, crossing, pollen } = fx.p as Record<
      'count' | 'span' | 'height' | 'fan' | 'sway' | 'band' | 'slant' | 'crossing' | 'pollen', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const breeze = fx.rand.range(0, Math.PI*2);
    const angle = slant * (calm ? 0.65 : 1);
    const middle = height*0.46;
    const range = span*(calm ? 0.25 : 1.02);
    const center = (u: number) => {
      const t = Math.min(1, Math.max(0, (u-0.5)/crossing+0.5));
      return range*(2*t-1-0.065*Math.sin(t*2*Math.PI));
    };
    const envelope = fade(0.17, 0.24);
    const show = (u: number) => envelope(u/0.96);
    const beam = (u: number) => show(u)**2;
    const waterX = (u: number) => center(u) + angle*middle;
    const width = band*(calm ? 1.25 : 1)*k;
    const w = (u: number) => width*beam(u);
    fx.shape(sunbreakShaft, {
      name: 'sunlight', pos: u => [waterX(u) - angle*middle*show(u), middle*show(u)], rot: Math.atan(angle),
      size: [u => 1.12*w(u), u => 0.56*height*Math.hypot(1,angle)*show(u)],
      color: 'gold', color2: 'core', glow: 0.74, p: { split: fx.rand.range(0.31,0.55) },
    });
    fx.shape(sunbreakWater, {
      name: 'reflection', space: 'ground', pos: u => [waterX(u), 0],
      size: [u => 1.2*w(u), u => 0.4*beam(u)], color: 'accent', color2: 'core', glow: 0.48,
      p: { wave: u => breeze + (calm ? 1 : 8)*u },
    });
    // The two ranks project to staggered roots. The light plane intersects
    // them at different depths within the shared volume of pollen.
    const n = Math.round(count);
    for (let rank = 0; rank < 2; rank++) {
      for (let i = rank; i < n; i += 2) {
        const s = 2*i/(n-1)-1;
        const z = fx.rand.range(0.06,0.36)*(rank ? -1 : 1);
        const root = span*s + fx.rand.range(-0.065,0.065);
        const foot = z*0.28;
        const h = height * fx.rand.range(0.79,1.0) * (rank ? 0.81 : 1);
        const breadth = h*fx.rand.range(0.19,0.235);
        const lean = s*0.24 + fx.rand.range(-0.19,0.19);
        const phase = breeze - root*1.4 + z;
        const grow = fade(0.105 + 0.024*(s+1), 0.23-0.035*s);
        const half = (u: number) => h*0.53*grow(u);
        const y = (u: number) => foot + 0.96*half(u);
        fx.shape(sunbreakRush, {
          name: rank ? 'rushes' : 'reeds', pos: u => [root,y(u)], size: [u => breadth*grow(u), half],
          color: 'secondary', color2: rank ? 'primary' : 'accent', color3: 'core',
          p: {
            bow: u => lean + sway*(calm ? 0.12 : 1)*Math.sin(phase + u*7.4),
            fan, side: i%4 < 2 ? -1 : 1, head: i%3 === 1 ? 0 : fx.rand.range(0.82,1.12),
            plane: u => root - center(u) + (y(u)-middle)*angle + z*0.24,
            slope: u => angle*half(u), beam: width, breadth: u => breadth*grow(u),
          },
        });
      }
    }
    fx.field({
      name: 'pollen', sprite: 'mote', count: Math.round(pollen*fx.intensity),
      at: 1.22 - crossing, emit: 2*crossing, life: [0.34,0.65],
      from3d: { shape: 'box', w: 1.68*range, h: 0.42*height, d: 0.78, at: [-angle*0.18*height,0.67*height,0] },
      dir: 0.12, spread: 1.1, speed: calm ? 0.04 : [0.08,0.38], gravity: calm ? -0.08 : -0.78,
      flow: { strength: calm ? 0.01 : 0.12, z: 0.15, scale: 0.42 },
      size: [0.044,0.075], sizeOver: fade(0.23,0.46), color: ['accent','core','gold'], glow: 0.82,
    });
    fx.sound('sweep', { volume: 0.12, pitch: 0.72, at: 0.28 });
    fx.sound('sparkle', { volume: 0.065, pitch: 0.85, at: 1.24 });
  },
});
