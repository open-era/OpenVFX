import { defineEffect, keys } from '../../core/index.ts';

const turn = 2 * Math.PI;
const settle = {
  size: keys([0, 1], [0.26, 0.78], [0.72, 0], [1, 0]),
  alpha: keys([0, 1], [0.43, 1], [0.72, 0], [1, 0]),
};
const pointed = (s: number) => Math.sin(Math.PI * s) ** 0.64;

function drifts(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { span, height, spacing, crest, depth, speed, flakes, grain } = fx.p as Record<
      'span' | 'height' | 'spacing' | 'crest' | 'depth' | 'speed' | 'flakes' | 'grain', number>;
    const phase = fx.rand.range(0, 1) * turn;
    const strength = Math.sqrt(fx.intensity);
    const size = Math.min(1.3, strength);
    const flat = fx.look.solid > 0;
    const travel = (u: number) => calm ? 0.22 * Math.sin(turn * u) : turn * u;

    // Two trains of wind-packed snow straddle the marker line. A steep lee face
    // and a long windward slope keep the peaks pointing downwind. In space each band lies on the snow floor
    // (space: 'ground'): its flat wave profile becomes depth across the floor while the free third coordinate
    // lifts the rolling crests above it, so the 2D projection stays exact.
    function bank(near: boolean) {
      const reach = span * (near ? 1 : 0.92);
      const level = near ? -0.4 : 0.025;
      const thickness = depth * (near ? 1 : 0.74) * size;
      const wave = (s: number, u: number) => {
        const a = turn * s * (near ? 1.95 : 2.45) - travel(u) * (near ? 2 : 1) + phase + (near ? 0 : 2);
        const scallop = 0.09 * Math.sin(4 * a + s * 7) + 0.055 * Math.cos(7 * a - s * 9);
        const ridge = Math.sin(a - 0.39 * Math.cos(a)) + 0.19 * Math.sin(2 * a + 0.6) + scallop;
        return level + (0.33 - s) * 0.32 + pointed(s) * crest * (near ? 1 : 0.73) * ridge;
      };
      const lift = (s: number, u: number) => {
        const a = turn * s * (near ? 1.7 : 2.2) - travel(u) * (near ? 1.5 : 1) + phase + (near ? 0.4 : 1.4);
        return (near ? 0.07 : 0.045) + (near ? 0.3 : 0.21) * pointed(s) * (0.55 + 0.45 * Math.sin(a));
      };
      fx.ribbon({
        name: near ? 'drift' : 'farDrift', color: near ? ['primary', 'core', 'primary'] : ['secondary', 'primary', 'secondary'],
        width: thickness, segments: 64, taper: pointed, glow: 0, close: settle, space: 'ground',
        path: (s, u) => [(2 * s - 1) * reach, wave(s, u), lift(s, u)],
      });
      fx.ribbon({
        name: 'snowCaps', color: near ? 'core' : 'accent', width: thickness * 0.34, space: 'ground',
        segments: 64, taper: pointed, glow: flat ? 0 : 0.12, close: settle,
        path: (s, u) => [(2 * s - 1) * reach, wave(s, u) + thickness * 0.36 * pointed(s), lift(s, u) + 0.05 * pointed(s)],
      });
    }
    bank(false);
    for (let i = -1; i <= 1; i++) {
      const x = spacing * i;
      const foot = -0.55 - i * 0.17;
      const h = height * (1 + i * 0.14 + 0.05 * (fx.rand.range(0, 1) - 0.5));
      const lean = h * (0.026 + fx.rand.range(0, 1) * 0.032);
      const w = (0.19 + 0.021 * i) * size;
      // The stakes stand in space at staggered depths across the trail. Each stripe is a 3D ribbon path: it
      // leans and sways both downwind (x) and toward/away from the viewer (z), and its flat x/y projection is
      // exactly the drawn stake.
      const zPole = -0.45 * i;
      const zLean = lean * (0.35 + 0.4 * Math.abs(Math.sin(phase + i * 1.7)));
      function stripe(bottom: number, top: number, width: number, color: 'secondary' | 'accent' | 'core') {
        fx.ribbon({
          name: 'poles', color, width: w * width, segments: 2, taper: () => 1, glow: 0, close: settle,
          path: (s, u) => {
            const t = bottom + (top - bottom) * s;
            const flex = (calm ? 0.003 : 0.022) * h * Math.sin(2 * turn * u - i + phase);
            const sway = (calm ? 0.004 : 0.034) * h * Math.sin(2 * turn * u - i + phase + 1.25);
            return [x + lean * t + flex * t * t, foot + h * t, zPole + zLean * t + sway * t * t];
          },
        });
      }
      stripe(0, 1, 1, 'secondary');
      stripe(0.54, 0.68, 1.03, 'core');
      stripe(0.68, 0.82, 1.04, 'accent');
      stripe(0.82, 0.91, 1.03, 'core');
      stripe(0.91, 1.02, 1.32, 'accent');
      // Powder peels off the lee side of each stake just above the snow floor, fanning out in depth and height.
      fx.sprites({
        name: 'eddies', sprite: 'puff', rate: flakes * 0.23 * fx.intensity, life: [0.31, 0.5],
        from: { shape: 'point', at: [x, foot + 0.61] },
        flight: { from3d: { shape: 'sphere', at: [x, 0.3, 0], r: 0.09 }, tilt: 0.42, dragZ: 1.4 },
        dir: 0.62, spread: 0.38, speed: [0.28 * speed, 0.58 * speed], gravity: 3.8,
        depthOffset: p => (p.r[3] - 0.5) * 0.34 * p.u,
        size: [grain * 1.18, grain * 2.45], sizeOver: keys([0, 0], [0.22, 1], [0.58, 0.72], [1, 0]),
        color: ['primary', 'core', 'accent'], glow: 0, close: { size: u => Math.max(0, 1 - 3 * u) },
      });
    }
    bank(true);

    // Loose spindrift is free to blow away from the shaped banks.
    const velocity = speed * (calm ? 0.23 : 1);
    fx.sprites({
      name: 'powder', sprite: 'mote', rate: flakes * fx.intensity, life: [0.32, 0.5],
      from: { shape: 'line', from: [-span * 0.93, 0.87], to: [span * 0.93 - velocity * 0.5, 0.58] },
      dir: 0, spread: 0.68, speed: [velocity * 0.54, velocity], gravity: calm ? 0.8 : 4.6,
      depthOffset: p => (p.r[3] - 0.5) * 0.85 * (0.2 + 0.8 * p.u),
      size: [grain * 0.5, grain], sizeOver: keys([0, 0], [0.16, 1], [0.62, 0.87], [1, 0]),
      color: ['accent', 'core', 'primary'], glow: 0.14, close: { size: u => Math.max(0, 1 - 3 * u) },
    });
    fx.sound('whoosh', { loop: true, volume: 0.18, pitch: 0.72 });
  };
}

export default defineEffect({
  id: 'weather.snow-pole-drifts',
  title: 'Snow waves drifting past poles',
  category: 'weather',
  use: 'Place the origin on a snowbound trail where crosswinds sweep powder past striped route markers.',
  find: {
    en: ['snow waves drifting past poles', 'blowing snow around ski markers', 'spindrift crossing a trail', 'windblown snowbanks', 'snow stakes in a blizzard'],
    zh: ['雪浪掠过标杆', '风吹积雪', '滑雪道标杆', '风卷雪粉', '路标旁的飞雪'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: 4, release: 0.55,
  extent: 3.45, extentMax: 4.4, center: [0, 0.55],
  kind: 'grains', objects: ['poles'], elemental: true,
  params: {
    span: { default: 3.2, min: 2.65, max: 4.15, about: 'Half the width of the drifting snow.' },
    height: { default: 2.45, min: 1.85, max: 3.25, about: 'Height of the middle trail marker.' },
    spacing: { default: 1.65, min: 1.05, max: 2.04, about: 'Distance between neighbouring poles.' },
    crest: { default: 0.39, min: 0.16, max: 0.62, about: 'How high each wave rolls above the drift.' },
    depth: { default: 0.72, min: 0.46, max: 1, about: 'Thickness of the moving banks of snow.' },
    speed: { default: 2.6, min: 1.1, max: 3.7, about: 'Crosswind speed of the loose powder.' },
    flakes: { default: 65, min: 24, max: 125, about: 'Number of loose snow grains blown across the trail each second.' },
    grain: { default: 0.067, min: 0.04, max: 0.1, about: 'Radius of the largest airborne flake.' },
  },
  variants: {
    groundFog: { about: 'A low skim of powder moves slowly across widely spaced markers.', speed: 0.65, params: { depth: 0.46, crest: 0.17, spacing: 2, flakes: 28 } },
    whiteout: { about: 'High banks and dense spray almost bury a line of short poles.', params: { height: 1.92, depth: 1, flakes: 125, grain: 0.092, crest: 0.57, speed: 3.6 }, speed: 1.35 },
    twilight: { about: 'Lilac shadows and peach caps catch the last light on a long ridge.', colors: ['#a9c4ef', '#53467e', '#ff906c', '#fff4ee'], params: { span: 4.1, height: 3, spacing: 1.35 } },
    windRipples: { about: 'Shallow fast wind ripples skim a firm packed-snow surface with no marker poles.', colors: ['#bcd8f4', '#54749c', '#e9f6ff', '#ffffff'], speed: 1.4, parts: { poles: { off: true } }, params: { span: 4.1, spacing: 2.04, crest: 0.16, depth: 0.46, speed: 3.5, flakes: 26, grain: 0.042 } },
    receding: { about: 'Snow ridges slide backwards past the markers like receding snow terrain.', reverse: true, speed: 0.82, params: { crest: 0.5, depth: 0.86 } },
    rooftopSpindrift: {
      about: 'Snow spins off a rooftop edge in fast pale gusts of spindrift with no marker poles.',
      colors: ['#cfe9ff', '#6f9fd8', '#f4fbff', '#ffffff'], speed: 1.4, gravity: 0.34,
      parts: { poles: { off: true }, eddies: { size: 1.55, density: 1.6 }, powder: { size: 1.15, density: 1.1 } },
      params: { span: 3.9, spacing: 1.35, crest: 0.24, depth: 0.5, speed: 3.7, flakes: 125, grain: 0.092 },
    },
    iridescentMirror: {
      about: 'Iridescent powder shifts through rainbow pastel hues as it blows past mirror-silver markers.',
      colors: [{ at: 0, color: '#ff6fd0' }, { at: 0.28, color: '#37d6ff' }, { at: 0.52, color: '#9b6bff' }, { at: 0.76, color: '#ffe14d' }, { at: 1, color: '#45f2b4' }],
      glow: 1.15, speed: 1.15,
      parts: {
        poles: { colors: { primary: '#eef7ff', secondary: '#4d6f9c', accent: '#f8fcff', core: '#7d9fc8' }, saturation: 0.5, brightness: 1.05, size: 1.25, glow: 0.7 },
        snowCaps: { size: 1.12, glow: 1.3 },
        powder: { density: 1.5, size: 1.55, saturation: 1.3, brightness: 1.02, glow: 0.8 },
        eddies: { density: 1.35, size: 1.3, saturation: 1.2, brightness: 1.02, glow: 1 },
      },
      params: { span: 3.4, height: 2.6, crest: 0.42, depth: 0.56, speed: 3.3, flakes: 125, grain: 0.095 },
    },
  },
  build: drifts(false),
  reduced: drifts(true),
});
