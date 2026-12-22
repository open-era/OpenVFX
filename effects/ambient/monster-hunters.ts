import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { printRow } from '../../shapes/ambient-prints.ts';

// The whole play, in seconds.
const DURATION = 2.8;
// The prints start taking water here; the rain starts before.
const FILL_AT = 0.3;
// The prints shrink away over this last stretch.
const CLOSE = 0.45;
// Where the rain stops and how long it falls before it lands.
const RAIN_UNTIL = 2.1;
// The row of prints lies on the ground plane; the rain falls onto it from RAIN_TOP above it.
const ROW_Y = 0;
const RAIN_TOP = 1.15;

const cl = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number): number => {
  const t = cl(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.monster-hunters',
  title: 'Monster Hunters',
  category: 'ambient',
  kind: 'drops',
  objects: ['prints'],
  source: 'monster-hunters/prints-filling-with-rain',
  use: 'A trail of monster tracks is found on a river bank or a muddy path, and rain washes it out. Play it where the trail should lie; the footprints run along the x axis below the origin.',
  find: {
    en: ['monster tracks', 'footprints in rain', 'rain filling footprints', 'trail', 'tracking', 'hunter', 'muddy footprints', 'puddles', 'beast trail', 'rain on mud'],
    zh: ['怪物脚印', '雨水积满脚印', '足迹', '追踪', '猎人', '泥地脚印', '雨中足迹'],
  },
  events: ['level.start', 'checkpoint', 'weather.thunder', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [0, 0.3],
  // rowLength 4 with the biggest prints.
  extentMax: 2.7,
  params: {
    prints: { default: 4, min: 3, max: 10, about: 'How many footprints are in the line. Rounded to a whole number.' },
    printSize: { default: 1, min: 0.6, max: 1.5, about: 'How large each footprint is; they shrink to fit when there are many.' },
    rowLength: { default: 3.2, min: 1.8, max: 4, about: 'Length of the line of footprints, in units.' },
    depth: { default: 1, min: 0.4, max: 1.6, about: 'How deeply the prints are pressed: the thickness of the dark wall left round the water.' },
    fillRate: { default: 1.3, min: 0.8, max: 2, about: 'Seconds the prints take to fill with water, one after another.' },
    edgeSoften: { default: 1, min: 0, max: 1.5, about: 'How far the edges slump, soften and shrink as the water rises; 0 keeps them crisp.' },
    rain: { default: 50, min: 20, max: 160, about: 'How many raindrops fall in all.' },
    slant: { default: 0.15, min: -0.6, max: 0.6, about: 'How far the rain leans from straight down, in radians; negative leans the other way.' },
    splash: { default: 12, min: 0, max: 30, about: 'Splashes thrown up where the rain lands; 0 for none.' },
    stride: { default: 0.12, min: 0, max: 0.3, about: 'How far the prints step left and right of the line; 0 for a straight line.' },
  },
  variants: {
    doubleMud: {
      about: 'Two staggered rows of muddy paw prints soften and fade into the ground.',
      colors: ['#c48752', '#97532d', '#e3b282', '#efcd9d'], glow: 0.25,
      params: { prints: 6, stride: 0.3, rowLength: 3.25, printSize: 1.35, depth: 0.85, edgeSoften: 1.15, fillRate: 1.5, splash: 0 },
      parts: { rain: { off: true }, mist: { off: true }, light: { off: true } },
    },
    ultravioletSand: {
      about: 'A trail of luminous violet paw prints fades into golden sand.',
      colors: ['#6e29ff', '#b24cff', '#e9bb77', '#ffe7b6'], glow: 1.3,
      params: { prints: 5, stride: 0.18, rowLength: 3.5, printSize: 1.3, depth: 1.2, fillRate: 1.25, edgeSoften: 1.15, splash: 26 },
      parts: { rain: { off: true }, mist: { off: true }, splash: { size: 0.75 } },
    },
    downpour: {
      about: 'A hard downpour: thick, leaning rain and a fast fill, with many splashes.',
      params: { rain: 150, fillRate: 0.8, splash: 28, slant: 0.4 },
    },
    drizzle: {
      about: 'A light drizzle: a few drops, a slow fill and edges that slump gently.',
      params: { rain: 25, fillRate: 2, splash: 3, edgeSoften: 1.3, depth: 0.6 }, scale: 0.9,
    },
    swamp: {
      about: 'Swamp tracks in murky green: four deep, big prints and a slow, heavy fill.',
      colors: ['#6aa84f', '#33502a', '#d7f2a0', '#a9c26a'], params: { prints: 4, printSize: 1.4, depth: 1.5, fillRate: 1.7, rain: 40 },
    },
    mudflat: {
      about: 'A long mudflat trail in brown: ten small prints, with no rain drawn, only the splashes.',
      colors: ['#b08a5a', '#5d4126', '#f4e2c0', '#d9b27a'], params: { prints: 10, printSize: 0.8, rowLength: 3.6, splash: 20 }, parts: { rain: { off: true } },
    },
    mossyPrints: {
      about: 'A staggered trail of mossy green prints that soften and fade into the forest floor.',
      colors: ['#78b84c', '#3d6e2e', '#b6e07a', '#dff5b3'], glow: 0.35,
      params: { prints: 6, printSize: 1.15, rowLength: 3.4, stride: 0.22, depth: 1.0, edgeSoften: 1.35, fillRate: 1.5, splash: 0 },
      parts: { rain: { off: true }, mist: { off: true }, light: { off: true } },
    },
    dustTrail: {
      about: 'A trail of dusty paw prints puffs up and softens away into drifting dust.',
      colors: ['#d2b183', '#9a7f5c', '#e9d9b8', '#fbf3e2'], glow: 0.3,
      params: { prints: 5, stride: 0.24, rowLength: 3.4, printSize: 1.35, depth: 0.45, fillRate: 1.7, edgeSoften: 1.5, splash: 30 },
      parts: { rain: { off: true }, mist: { opacity: 0.65 }, splash: { size: 1.4 }, light: { off: true } },
    },
  },
  build(fx) {
    const n = Math.max(3, Math.round(fx.p.prints));
    const L = fx.p.rowLength;
    const F = fx.p.fillRate;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const span = L / 2;
    const size = 0.5 * fx.p.printSize * Math.sqrt(chunk);
    const stride = fx.p.stride;
    const halfH = size * 1.5 + stride + 0.2;
    const edgeK = Math.min(1, 0.85 * fx.p.edgeSoften);

    // Every curve below reads the absolute second.
    const filled = (u: number): number => cl((u * DURATION - FILL_AT) / F);
    const slumped = (u: number): number => edgeK * smooth((u * DURATION - FILL_AT - 0.55 * F) / (DURATION - CLOSE - FILL_AT - 0.55 * F));
    const stamp = (u: number): number => {
      const t = u * DURATION;
      const grow = ease.outBack(cl(t / 0.25));
      const shut = 1 - ease.in(cl((t - (DURATION - CLOSE)) / (CLOSE - 0.1)));
      return grow * shut;
    };

    // The row of hollows, lying flat on the ground, filling one after another and slumping.
    fx.shape(printRow, {
      name: 'prints', space: 'ground', dur: DURATION, pos: [0, ROW_Y, 0.02], size: [span + 0.35, halfH],
      color: 'secondary', color2: fx.recoloured('prints') ? 'accent' : 'primary', color3: fx.recoloured('prints') ? 'core' : 'accent', glow: 0.35,
      alpha: keys([0, 1], [0.94, 1], [1, 0]),
      p: {
        n, span, size, stride, fill: filled, slump: slumped, stag: 0.55, scale: stamp, phase: (u: number) => (u * DURATION * 0.9) % 1,
        depth: fx.p.depth, ripple: 1,
      },
    });

    // Rain falling onto the bank. A real fall: a small launch and gravity, so a game's gravity and wind reach it.
    fx.sprites({
      name: 'rain', sprite: 'spark', count: fx.p.rain * fx.intensity, emit: RAIN_UNTIL, life: [0.45, 0.55],
      from: { shape: 'line', from: [-span - 0.35, ROW_Y + RAIN_TOP], to: [span + 0.35, ROW_Y + RAIN_TOP] }, dir: -Math.PI / 2 + fx.p.slant, spread: 0.06, speed: [1.8, 2.4], gravity: 6,
      size: [0.035, 0.05], aspect: [4, 6], sizeOver: keys([0, 1], [0.85, 1], [1, 0]), alphaOver: pix ? undefined : fade(0.1, 0.2),
      color: ['core', 'primary'], glow: 0.7,
      depthOffset: (p) => (p.r[3] - 0.5) * halfH * 1.6,
    });

    // Splashes where the drops land on the line.
    if (fx.p.splash >= 1) {
      fx.sprites({
        name: 'splash', sprite: 'mote', at: 0.45, count: fx.p.splash * fx.intensity, emit: RAIN_UNTIL - 0.45, life: [0.2, 0.35],
        from: { shape: 'line', from: [-span, ROW_Y + 0.02], to: [span, ROW_Y + 0.02] }, dir: Math.PI / 2, spread: 1.4, speed: [0.8, 1.8], gravity: 8,
        size: [0.04, 0.07], sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), color: ['accent', 'core'], glow: 0.8,
        depthOffset: (p) => (p.r[3] - 0.5) * (halfH * 1.2 + 0.8 * p.u),
      });
    }

    // The grey sky: a low mist over the line, only where light can be soft.
    if (soft) {
      fx.shape(glow, {
        name: 'mist', dur: DURATION, pos: [0, ROW_Y + 0.55], size: [span + 0.6, 0.8], color: fx.recoloured('mist') ? 'accent' : 'secondary', color2: 'primary', glow: 1,
        alpha: (u) => 0.3 * bump(0.45)(u), p: { power: 1.8 },
      });
    }

    fx.light({ name: 'light', dur: DURATION, pos: [0, ROW_Y + 0.3], color: 'secondary', intensity: keys([0, 0], [0.2, 0.5], [0.85, 0.4], [1, 0]), radius: span * 1.6 + 1 });
    fx.sound('rain', { at: 0, volume: 0.35 });
    fx.sound('pop', { at: FILL_AT + 0.3 * F, volume: 0.3, pitch: 0.8 });
  },
});
