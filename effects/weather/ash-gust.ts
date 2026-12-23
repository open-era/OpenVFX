import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';

type GustParam = 'reach' | 'curl' | 'lift' | 'ash' | 'scraps' | 'scrapSize' | 'tumble' | 'thickness';

function gust(fx: Fx<GustParam>, calm: boolean) {
  const { reach, curl, lift, ash, scraps, scrapSize, tumble, thickness } = fx.p;
  const power = Math.sqrt(fx.intensity);
  const motion = calm ? 0.48 : 1;
  const span = reach * (calm ? 0.75 : 1);
  const radius = curl * (calm ? 0.74 : 1);

  // A ground-hugging tongue of wind rolls over into a tightening scroll.
  function stream(s: number, lane: number): Vec2 {
    const y = 0.18 + lane;
    if (s < 0.44) {
      const t = s / 0.44;
      return [span * (1.18 * t - 1), y + 0.1 * (1 - Math.cos(t * TAU))];
    }
    const t = (s - 0.44) / 0.56;
    const angle = 5.65 * t;
    const r = (radius - lane) * (1 - 0.65 * t * t);
    return [span * (0.18 + t * t * 0.17) + r * Math.sin(angle),
      0.18 + radius - r * Math.cos(angle) + 0.24 * t];
  }

  // A dark, broken bank of soot rolls ahead of the hot specks.
  for (let i = 0; i < 13; i++) {
    const t = (i + 0.25) / 14;
    const at = 0.025 + t * 0.69;
    fx.sprites({
      name: 'soot', sprite: 'puff', count: 2 * ash * fx.intensity, at, emit: 0.105,
      from: { shape: 'disc', r: 0.11, at: stream(t, fx.rand.range(-0.09, 0.07)) },
      life: [0.35, 0.61], dir: 0.45 + t, spread: 0.9, speed: [0.18, 0.64 * motion],
      gravity: -0.62 * motion, drag: 1, rot: [0, TAU], spin: [-2, 2],
      size: [0.23 * thickness, 0.4 * thickness], sizeOver: keys([0, 0.24], [0.46, 1], [1, 0]),
      alpha: 0.95, alphaOver: fade(0.16, 0.38), glow: 0,
      color: fx.recoloured('soot') ? ['secondary', 'primary', 'secondary'] : ['dark', 'secondary', 'dark'],
    });
  }

  for (const lane of [-0.115, 0.02, 0.17]) {
    fx.ribbon({
      name: 'gust', at: 0.035 + (lane + 0.115) * 0.45, dur: 1.08,
      path: s => stream(s, lane), segments: 56,
      head: u => clamp01(u * 1.52), tail: u => clamp01((u - 0.19) * 1.28),
      width: keys([0, 0], [0.21, 1], [0.6, 0.78], [0.96, 0]),
      taper: s => thickness * power * (lane === 0.02 ? 0.19 : 0.081) * Math.sin(Math.PI * s),
      color: lane > 0.1 ? 'accent' : ['secondary', 'primary', 'core', 'primary'], glow: 0.22,
    });
  }

  // Loose paper and metal washers lie still until the advancing front catches them.
  const count = Math.max(1, Math.round(scraps * fx.intensity));
  fx.sim({
    name: 'items',
    init(rng) {
      return Array.from({ length: count }, (_, i) => {
        const f = (i % 2 === 0 ? i / 2 + 0.5 : count - i / 2) / count;
        const x = (f * 1.13 - 0.85) * span;
        return {
          x, y: rng.range(0.06, 0.14), vx: 0, vy: 0, launched: false, start: 0.12 + f * 0.26,
          turn: rng.sign() * rng.range(4, 9) * tumble * motion, roll: rng.range(-0.28, 0.28),
          radius: scrapSize * rng.range(0.82, 1.13) * power, washer: i % 3 === 1,
          kick: rng.range(0.73, 1.04), drift: rng.range(0.49, 1.62) + f * 0.18,
        };
      });
    },
    step(items, dt, t, _rng, io) {
      for (const item of items) {
        const a = t - item.start;
        if (a >= 0) {
          if (!item.launched) {
            item.launched = true;
            item.vx = item.drift * span * motion;
            item.vy = item.kick * lift * motion;
          }
          item.vx += dt * (io.wind - 1.45 * item.vx - motion * Math.sin(4.3 * a) * radius);
          item.vy -= dt * Math.min(7.3, 1.46 * lift) * io.gravity * motion;
          item.x += dt * item.vx;
          item.y += dt * item.vy;
          const floor = io.floor;
          if (floor && item.y < floor.y) {
            item.y = floor.y;
            item.vy = Math.abs(item.vy) * floor.bounce;
            item.vx *= 1 - floor.friction;
          }
          item.roll += dt * item.turn;
        }
      }
    },
    draw(items, pen, t, io) {
      for (const item of items.slice(0, Math.ceil(count * io.density))) {
        const a = Math.max(0, t - item.start);
        const size = item.radius * ease.out(clamp01(t * 12)) * clamp01((1.02 - a) * 4);
        const { x, y, roll: rot } = item;
        if (size > 0 && item.washer) {
          pen.mark({ x, y, rot, size, sprite: 'ring', color: 'accent', aspect: 1.15 });
        } else if (size > 0) {
          const w = size * (0.48 + 0.52 * Math.abs(Math.sin(1.7 * rot)));
          const aspect = 1.32 * size / w;
          pen.mark({ x, y, rot, size: w, aspect, sprite: 'square', color: 'accent' });
          pen.mark({ x, y, rot, size: w * 0.72, aspect: aspect * 1.04, sprite: 'square', color: 'core' });
          pen.mark({ x, y, rot, size: w * 0.15, aspect: 3.9 * aspect, sprite: 'square', color: 'secondary' });
        }
      }
    },
  });

  fx.sprites({
    name: 'cinders', at: 0.11, emit: 0.43, count: 40 * ash * fx.intensity, sprite: 'shard',
    from: { shape: 'line', from: [-span * 0.78, 0.12], to: [span * 0.22, 0.1] },
    dir: 1.15, spread: 0.48, speed: [lift * motion * 0.48, lift * motion],
    gravity: 4 * motion, drag: 0.95, wobble: { amp: 0.095 * motion, freq: 2.2 },
    size: [0.052, 0.108], aspect: [1.1, 1.95], spin: [-6 * motion, 6 * motion],
    life: [0.55, 0.99], color: ['accent', 'primary', 'secondary'], alphaOver: fade(0.09, 0.38),
    sizeOver: keys([0, 0.5], [0.23, 1], [0.93, 0]), glow: 0.32,
  });
  fx.sound('whoosh', { at: 0.035, pitch: 0.74, volume: 0.72 });
  fx.sound('sweep', { at: 0.29, pitch: 1.38, volume: 0.37 });
}

export default defineEffect({
  id: 'weather.ash-gust',
  title: 'Ash gust lifting small items',
  category: 'weather',
  use: 'Place at ground level where a curl of hot ash sweeps up loose paper and washers.',
  find: {
    en: ['ash gust lifting small items', 'wind blowing scraps of paper', 'soot swirl picking up debris', 'cinders in an updraft'],
    zh: ['灰烬阵风卷起小物件', '风卷纸片', '飞灰旋涡', '余烬随风飘起'],
  },
  events: ['dash', 'explode.small'],
  timing: 'once',
  duration: 1.6,
  extent: 1.96,
  extentMax: 3.05,
  center: [0.08, 1],
  kind: 'vapour',
  objects: [],
  elemental: true,
  params: {
    reach: { default: 1.52, min: 1.05, max: 2.05, about: 'Ground distance swept before the gust turns upward.' },
    curl: { default: 0.94, min: 0.6, max: 1.32, about: 'Radius of the rolling head of the gust.' },
    lift: { default: 5.15, min: 3.95, max: 6.45, about: 'Launch speed of the scraps and hot ash.' },
    ash: { default: 1, min: 0.53, max: 1.9, about: 'Density of the soot and flying cinders.' },
    scraps: { default: 7, min: 3, max: 12, about: 'Number of loose items on the ground.' },
    scrapSize: { default: 0.148, min: 0.09, max: 0.2, about: 'Size of the paper scraps and washers.' },
    tumble: { default: 1, min: 0.25, max: 1.65, about: 'How fast the papers turn in flight.' },
    thickness: { default: 1, min: 0.62, max: 1.55, about: 'Width of the wind streaks and soot billows.' },
  },
  variants: {
    kiln: {
      about: 'A dense smoky gust with orange cinders for a furnace door opening.',
      colors: ['#fe8128', '#623e45', '#ffcf58', '#fff0ce'], params: { ash: 1.7, thickness: 1.38, lift: 6 },
    },
    street: {
      about: 'A low grey curl sends heaps of newsprint skidding down a street.',
      colors: ['#b3bcc5', '#515465', '#c69261', '#fff3d9'], params: { scraps: 11, reach: 1.95, lift: 4.15, curl: 0.67 },
    },
    eddy: {
      about: 'A narrow slow eddy lifts a few oversized scraps high above the ground.',
      speed: 0.78, params: { reach: 1.12, curl: 1.2, scraps: 4, scrapSize: 0.16, lift: 6.15, ash: 0.6 },
    },
    leafCurl: {
      about: 'A small curl of green leaves spiralling upward on a light breeze.',
      colors: ['#16c949', '#0f6b2e', '#4ade80', '#a7f3d0'],
      glow: 0.15, scale: 0.92, gravity: 0.28,
      params: { reach: 1.08, curl: 0.86, lift: 4.6, ash: 1.45, thickness: 0.88 },
      parts: {
        soot: { off: true },
        items: { off: true },
        gust: { opacity: 0.85 },
        cinders: { sprite: 'diamond', size: 1.25, offset: [0.22, 0.08] },
      },
    },
    foilBreeze: {
      about: 'A light breeze lifts tumbling foil flakes that flash pink and turquoise.',
      colors: ['#13faff', '#ffe247', '#ff2987', '#fffbe0'],
      speed: 0.72, glow: 0.08, gravity: 0.42,
      params: { reach: 1.76, curl: 0.81, lift: 4.55, ash: 1.17, thickness: 0.62 },
      parts: {
        soot: { off: true },
        items: { off: true },
        gust: { colors: ['#94dcf7', '#779ae5', '#aecdfa', '#ffffff'], size: 0.5 },
        cinders: { sprite: 'square', size: 2 },
      },
    },
    looseHay: {
      about: 'A low gust scatters loose golden hay across the ground and into the air.',
      colors: ['#d9a137', '#98702b', '#ffe592', '#fff1c3'],
      speed: 0.82, glow: 0, wind: 1.8, gravity: 0.74,
      params: { reach: 1.72, curl: 0.61, lift: 6.1, ash: 1.74, thickness: 0.62 },
      parts: {
        soot: { off: true },
        items: { off: true },
        gust: { opacity: 0.32, size: 0.52 },
        cinders: { sprite: 'square', size: 1.8, stretch: [1.24, 0.46] },
      },
    },
    lightningGust: {
      about: 'A blue-white lightning flash rides a hard wind that scatters loose sheets of paper.',
      colors: ['#d4ecff', '#4a6bff', '#d7b8ff', '#ffffff'],
      speed: 1.05, glow: 1.4, wind: 1.6, gravity: 0.7,
      params: { reach: 1.88, curl: 1.05, lift: 5.9, ash: 1.15, scraps: 12, scrapSize: 0.2, tumble: 1.5, thickness: 1.15 },
      parts: {
        soot: { colors: ['#2c3558', '#1d2340', '#46527e'], opacity: 0.75 },
        gust: { colors: ['#f4fbff', '#8fbcff', '#e2d4ff', '#ffffff'], opacity: 1, size: 1.15 },
        items: { colors: ['#eaf4ff', '#5c78b0', '#a9c4ee', '#ffffff'], size: 1.12 },
        cinders: { sprite: 'streak', colors: ['#ffffff', '#7fb6ff', '#c9a8ff', '#ffffff'], size: 1.5, glow: 1.8 },
      },
    },
    origamiRoofs: {
      about: 'A clean pale breeze lifts a row of folded paper roofs one after another like a pop-up paper town.',
      colors: ['#f6e8c8', '#c96b4a', '#fbf4e4', '#ffffff'],
      speed: 0.86, glow: 0.04, gravity: 0.55,
      params: { reach: 1.95, curl: 0.78, lift: 4.4, ash: 0.53, scraps: 12, scrapSize: 0.2, tumble: 0.62, thickness: 0.82 },
      parts: {
        soot: { off: true },
        gust: { colors: ['#e6f2fb', '#b9d8ee', '#ffffff', '#d6ecf8'], opacity: 0.72, size: 1.0 },
        cinders: { sprite: 'square', colors: ['#fff3da', '#e0b98e', '#d97852', '#ffffff'], size: 0.9, glow: 0.1 },
      },
    },
    ashSheets: {
      about: 'A dry gust peels wide grey sheets of ash off the ground and lifts them into the air.',
      colors: ['#9d9e9b', '#4f5152', '#d4d5d2', '#f4f4f2'],
      speed: 0.84, glow: 0, gravity: 0.42,
      params: { reach: 1.78, curl: 0.84, lift: 5.1, ash: 1.08, thickness: 1.18, tumble: 0.58 },
      parts: {
        items: { off: true },
        soot: { colors: ['#55575a', '#7b7d7f', '#9a9c9d'], opacity: 0.82 },
        gust: { colors: ['#e4e6e5', '#aeb3b4', '#f4f6f5', '#ffffff'], opacity: 0.78, size: 1.05 },
        cinders: {
          sprite: 'square', size: 3.3, stretch: [1.55, 0.74], glow: 0.02,
          colors: ['#bdbdba', '#747577', '#e2e2df', '#f8f8f6'],
        },
      },
    },
  },
  build(fx) { gust(fx, false); },
  reduced(fx) { gust(fx, true); },
});
