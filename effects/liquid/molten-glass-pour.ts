import { defineEffect, keys } from '../../core/index.ts';
import { glassFeed, pourPearl } from '../../shapes/liquid-molten-glass-pour.ts';

export default defineEffect({
  id: 'liquid.molten-glass-pour',
  title: 'Molten glass pouring into beads',
  category: 'liquid',
  use: 'Place the origin at the pinch point below a glass furnace to pour a continuous thread that separates into polished beads.',
  find: {
    en: ['molten glass pouring into beads', 'glassmaking', 'glass stream breaking into drops', 'dripping molten glass', 'liquid bead formation'],
    zh: ['熔融玻璃浇成珠子', '玻璃液滴落', '熔浆成珠', '玻璃珠制作'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: 2, release: 0.52, attack: 0.18,
  center: [-0.38, -0.19], extent: 2.65, extentMax: 3.35,
  elemental: true, kind: 'drops', objects: [],
  params: {
    count: { default: 8, min: 5, max: 11, about: 'Beads per two seconds for one jet, shared across a wider sheet.' },
    strands: { default: 1, min: 1, max: 3, about: 'Number of adjacent streams sharing the pouring lip.' },
    width: { default: 0.46, min: 0.25, max: 0.57, about: 'Half width of the molten sheet at its lip.' },
    radius: { default: 0.26, min: 0.17, max: 0.35, about: 'Radius of a detached bead before it cools.' },
    bend: { default: 1.22, min: 0.42, max: 1.62, about: 'Horizontal travel from the lip to the pinch.' },
    length: { default: 1.87, min: 1.32, max: 2.38, about: 'Height of the stream above the pinch.' },
    fall: { default: 2.48, min: 1.7, max: 2.95, about: 'Drop distance before the beads shrink away.' },
    shine: { default: 1, min: 0.35, max: 1.35, about: 'Strength of the reflections in each pearl.' },
    flecks: { default: 10, min: 3, max: 21, about: 'Small satellite droplets shed per second.' },
  },
  variants: {
    waterSheet: {
      about: 'A broad blue sheet splits into three staggered strings of water droplets.',
      colors: ['#46cfff', '#1562b4', '#affaff', '#f6ffff'],
      params: { strands: 3, width: 0.5, bend: 0.59, count: 10, radius: 0.18, flecks: 19 },
    },
    furnace: {
      about: 'A thick amber pour stretches into large slow beads straight from the furnace.',
      colors: ['#ff8d19', '#c42f13', '#ffe47c', '#fff9d7'], speed: 0.76,
      params: { count: 5, width: 0.52, radius: 0.34, length: 1.6, bend: 1.55 },
    },
    silverThreads: {
      about: 'Twin narrow metallic threads cast small bright pearls in quick succession.',
      colors: ['#a8afda', '#463d71', '#f9ebff'], speed: 1.2,
      params: { strands: 2, width: 0.26, radius: 0.18, length: 2.3, count: 11, shine: 1.3 },
    },
    coffeePour: {
      about: 'A dark coffee ribbon breaks into warm amber drops with a golden crema sheen.',
      colors: ['#4b2410', '#170802', '#c48a4c', '#ffe6bc'], speed: 0.88,
      params: { count: 8, width: 0.4, radius: 0.24, bend: 1.34, flecks: 9, shine: 0.9 },
    },
  },
  build(fx) {
    const { count, strands, width, radius, bend, length, fall, shine, flecks } = fx.p as Record<
      'count' | 'strands' | 'width' | 'radius' | 'bend' | 'length' | 'fall' | 'shine' | 'flecks', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const lanes = Math.round(strands);
    // A sheet splits its supply between the strands, so each sheds fewer beads than a single jet.
    const beats = Math.round(count * (calm ? 0.52 : 1) / Math.sqrt(lanes));
    const flight = calm ? 1.08 : 0.81;
    const span = 1.65;
    const halfH = length / 1.73;
    const laneWidth = width * (0.8 + 0.2*k) / Math.pow(lanes, 0.32);
    const spacing = fall * 2 / (beats * flight);
    const bead = Math.min(radius * (0.82 + 0.18*k) / Math.pow(lanes, 0.2), 0.36*spacing);
    const close = { size: keys([0, 1], [0.28, 0.76], [0.58, 0.32], [0.65, 0]) };
    const start = fx.rand.range(0, 1);
    const { gravity, wind, lift, floor } = fx.look;
    for (let j = 0; j < lanes; ++j) {
      const index = j - (lanes - 1) / 2;
      const x = index * laneWidth * 1.6;
      // The pouring lip is a short row in depth: each strand hangs at its own depth and fans out sideways, so
      // several strands leave the furnace side by side in space. The sheet then leans forward as it falls, its
      // lip set back behind the pinch and the molten glass swinging toward the viewer on the way down.
      const laneZ = index * laneWidth * 1.55;
      const yaw = lanes > 1 ? index * 0.42 : 0;
      const lean = 0.34;
      const face: [number, number, number] = [Math.sin(yaw) * Math.cos(lean), Math.sin(lean), Math.cos(yaw) * Math.cos(lean)];
      // Centre depth that keeps the sheet's pinch (uv.y = -0.86) on laneZ, where the pearls detach.
      const sheetZ = laneZ - 0.86 * halfH * Math.sin(lean) * Math.cos(yaw);
      const offset = start + j * 0.41;
      const phase = (u: number) => (u * beats + offset) % 1;
      const tilt = fx.rand.range(-0.025, 0.025) - index * laneWidth * 0.38 / span;
      fx.shape(glassFeed, {
        name: 'stream', size: [span, halfH], pos: [x - bend/2, halfH*0.86, sheetZ], facing: face,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.18,
        p: { bend: bend/span, breadth: laneWidth/span, tilt, phase, feed: 1,
          pinch: u => 0.12 + 0.92 * Math.sin(Math.PI*phase(u))**2 },
        close: {
          p: { feed: keys([0, 1], [0.44, 0]), breadth: keys([0, 1], [0.44, 0.54]) },
          size: keys([0, 1], [0.44, 1], [0.45, 0]),
        },
      });
      // Each pearl fattens on the same clock that pulls the neck closed. Wrap only while invisible.
      for (let i = 0; i < beats; ++i) {
        const r = bead * fx.rand.range(0.83, 1.11);
        const drift = fx.rand.range(-0.16, 0.22) + index * 0.12;
        const time = (u: number) => ((u + (offset - i + 0.86)/beats + 1) % 1)*2;
        const age = (u: number) => Math.max(0, (time(u) - 1.72/beats) / flight);
        const size = (u: number) => {
          const growth = Math.min(1, time(u)*beats/1.72);
          const cool = Math.max(0, Math.min(1, (1-age(u))/0.27));
          return 1.32*r/0.78 * Math.sqrt(growth) * cool;
        };
        const stretch = (u: number) => 1 + 0.31 * Math.exp(-13*age(u));
        // Each detached bead carries on forward out of the leaning sheet: beads with a sideways drift swing
        // farther toward the viewer, so the chain opens into depth as it falls.
        const zEsc = 0.56 + drift * 1.8;
        fx.shape(pourPearl, {
          name: 'beads', close,
          pos: u => {
            const f = Math.min(1, age(u));
            const t = f*flight;
            const y = r*(0.35 - 1.12*Math.min(1, time(u)*beats/1.72))
              - fall*(0.55*f + 0.45*gravity*f*f) + 0.5*lift*t*t;
            return [x + drift*f + 0.5*wind*t*t, floor ? Math.max(y, floor.y) : y,
              laneZ + zEsc * (0.5*f + 0.5*f*f)];
          },
          size: [u => size(u)/Math.sqrt(stretch(u)), u => size(u)*stretch(u)],
          color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
          p: { pull: u => 0.85*Math.exp(-14*age(u)), shine, heat: u => Math.max(0, 1-age(u)) },
        });
      }
    }
    const fan = Math.max(0.04, (lanes-1)*laneWidth*0.8);
    fx.sprites({
      name: 'satellites', sprite: 'disc', rate: flecks*fx.intensity, life: [0.28, 0.5],
      from: { shape: 'line', from: [-fan, 0], to: [fan, 0] },
      dir: -Math.PI/2, spread: 1.45, speed: [0.45, 1.85], gravity: calm ? 2 : 6,
      size: [bead*0.14, bead*0.34], sizeOver: keys([0, 0], [0.14, 1], [0.66, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.36, close: { size: keys([0, 1], [0.34, 0]) },
      // Sparkle shed from the strands follows the same diagonal lip in depth, scatters around it and drifts
      // toward the viewer as it falls.
      depthOffset: p => p.x * 0.95 + (p.r[1] - 0.5) * (0.28 + fan) + 0.3 * p.u,
    });
    fx.sound('drip', { loop: true, volume: 0.24, pitch: 0.8 + 0.035*beats });
    fx.sound('sparkle', { when: 'stop', volume: 0.16, pitch: 1.15 });
  },
});
