import { defineEffect, keys } from '../../core/index.ts';
import { frostPickets, snowVeil } from '../../shapes/frost-pickets.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function gust(fx: Builder, calm: boolean) {
  const { strands, width, curl, spread, flakes, kick, picket, drift, travel } = fx.p as Record<'strands' | 'width' | 'curl' | 'spread' | 'flakes' | 'kick' | 'picket' | 'drift' | 'travel', number>;
  const k = Math.sqrt(fx.intensity);
  const windward = 0;
  const reach = 3.15;
  const count = Math.round(strands);
  const flat = fx.look.solid > 0;
  const turn = drift * Math.PI * 0.5;
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const run = travel * (calm ? 1.08 : 1);

  fx.shape(frostPickets, {
    name: 'fence', dur: 2.23, pos: [1.22, 0], size: [1.52, 1.85],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: keys([0, 0], [0.075, 1], [0.79, 1], [0.97, 0]), p: { thickness: picket, snow: width * 0.52 },
  });

  const halfRun = (reach + drift * 2.78) / 2;
  const mid = halfRun - reach;
  fx.shape(snowVeil, {
    name: 'flurries', at: 0.06, dur: run + 0.55,
    pos: [mid * cos, -mid * sin], rot: -turn, size: [halfRun, spread + 0.56],
    color: 'core', color2: 'accent', glow: 0.18,
    p: { density: flakes / 165, size: 0.18 * k, phase: u => u * (calm ? 0.37 : 3.65) },
  });
  // Each head banks up the near post. Its trailing end takes a beat to catch up.
  for (let i = 0; i < count; i++) {
    const level = 2 * i / (count - 1) - 1;
    const lane = level * spread + fx.rand.range(-0.07, 0.07);
    const phase = fx.rand.range(0, Math.PI * 2);
    const at = 0.06 + (i * 0.267) % 0.7;
    const bend = (lane > 0 ? 1 : -1) * kick * fx.rand.range(0.48, 0.92);
    const weight = width * fx.rand.range(1.08, 1.65) * k;
    const end = windward + drift * 2.78;
    const path = (s: number, u: number): [number, number] => {
      const x = -reach + (reach + end) * s;
      const wave = Math.sin(s * 6.9 - u * (calm ? 1.2 : 4.2) + phase) + 0.26 * Math.sin(s * 13 - u * 4 + phase);
      const y = lane + curl * wave * (1 - 0.85 * s) + bend * s ** 8 * (1 - drift);
      return [cos * x + sin * y, cos * y - sin * x];
    };
    fx.ribbon({
      name: 'streamers', at, dur: run, path,
      head: calm ? 1 : u => Math.min(1, 1.65 * u),
      tail: calm ? 0 : u => Math.max(0, (u - 0.32) / 0.68),
      width: keys([0, 0], [0.22, weight], [0.64, weight * 1.22], [1, 0]),
      taper: s => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.42) * (0.79 + 0.21 * Math.sin(15 * s + phase)),
      color: i % 2 ? ['secondary', 'primary', 'core'] : ['accent', 'core', 'primary'],
      glow: flat ? 0 : 0.26,
    });
  }
  fx.sprites({
    name: 'spray', at: 0.06 + 0.58 * run, emit: 0.68, count: Math.ceil(flakes * fx.intensity * 0.75),
    sprite: 'mote', life: [0.22, 0.46], dir: 2.66, spread: 2.58,
    speed: [0.75, (calm ? 1.3 : 4.8) * kick + 0.75], gravity: 5.4,
    size: [0.045, 0.115], sizeOver: keys([0, 0.35], [0.18, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.3,
  });
  fx.sound('whoosh', { at: 0.09, volume: 0.48, pitch: 0.76 });
}

export default defineEffect({
  id: 'weather.snow-streamers',
  title: 'Snow streamers',
  category: 'weather',
  use: 'Place just upwind of a fence for a gust of snow that breaks against its first picket.',
  find: {
    en: ['gusting snow streamers hitting fence', 'windblown snow', 'snow squall', 'spindrift against pickets', 'blowing powder'],
    zh: ['阵风卷雪撞上栅栏', '风吹雪', '飞雪飘带', '暴雪撞击木栏'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.4, extent: 3.45, extentMax: 3.85,
  kind: 'grains', objects: ['fence'],
  params: {
    strands: { default: 6, min: 3, max: 9, about: 'Number of staggered ribbons of windblown snow.' },
    width: { default: 0.16, min: 0.085, max: 0.26, about: 'Thickness of the snow streams and caps.' },
    curl: { default: 0.2, min: 0.06, max: 0.4, about: 'Height of the waves in the approaching gust.' },
    spread: { default: 0.94, min: 0.52, max: 1.17, about: 'Half the distance between the outermost streams.' },
    travel: { default: 1.15, min: 0.85, max: 1.36, about: 'Seconds for one strand to pass and disperse.' },
    flakes: { default: 82, min: 32, max: 152, about: 'Number of loose flakes carried with the gust.' },
    kick: { default: 0.52, min: 0.2, max: 0.85, about: 'How far the wind curls and throws powder back off the fence.' },
    picket: { default: 0.106, min: 0.075, max: 0.145, about: 'Width of each fence board relative to its spacing.' },
    drift: { default: 0, min: 0, max: 1, about: 'Turn the gust from horizontal at 0 to a full downward slide at 1.' },
  },
  variants: {
    snowSlide: {
      about: 'White snow streamers slide straight down a slope without the fence or impact spray.',
      colors: ['#f8fcff', '#91b8d7', '#cdeaff', '#ffffff'],
      params: { drift: 1, travel: 1.36, spread: 1.15, curl: 0.13, width: 0.21 },
      parts: { fence: { off: true }, spray: { off: true } },
    },
    whiteout: {
      about: 'A dense squall of broad, fast sheets throws powder high above the pickets.',
      params: { strands: 9, width: 0.25, flakes: 148, kick: 0.82, travel: 0.9 },
      colors: ['#bdeaff', '#42759f', '#8ad1ed', '#ffffff'],
    },
    dusting: {
      about: 'Three thin, low wisps skim the boards in a slow breeze.',
      params: { strands: 3, width: 0.1, spread: 0.52, curl: 0.1, flakes: 36, kick: 0.21 }, speed: 0.77,
    },
    cliffStream: {
      about: 'Unbroken pale streams spill over an unseen cliff edge at a steady gentle tilt, with no fence or impact spray.',
      colors: ['#dff4ff', '#5b8fb8', '#a6d9f5', '#f5fbff'],
      params: { drift: 0.45, strands: 9, width: 0.18, spread: 0.85, curl: 0.1, travel: 1.36, flakes: 140, kick: 0.2 },
      parts: { fence: { off: true }, spray: { off: true } },
      speed: 0.9,
    },
    roadDrift: {
      about: 'Low, slim ribbons of snow sweep horizontally and unobstructed across a road, with no fence, impact spray or haze.',
      colors: ['#eaf6ff', '#5f8fb8', '#a9d4f2', '#ffffff'],
      params: { drift: 0, strands: 7, width: 0.15, curl: 0.09, spread: 0.72, travel: 1.36, flakes: 48, kick: 0.2 },
      parts: { fence: { off: true }, spray: { off: true }, flurries: { off: true } },
    },
    saltWhip: {
      about: 'Free ropes of pale salt grains whip and kick up in fast, tight gusts without a fence or spray.',
      colors: ['#f2efe6', '#a9a294', '#ddd6c4', '#ffffff'],
      params: { drift: 0, strands: 8, width: 0.115, curl: 0.4, spread: 0.66, travel: 1.36, flakes: 38, kick: 0.85 },
      parts: { fence: { off: true }, spray: { off: true } },
    },
  },
  build(fx) { gust(fx, false); },
  reduced(fx) { gust(fx, true); },
});
