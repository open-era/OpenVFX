import { defineEffect, type Fx } from '../../core/index.ts';
import { roastPeanut, skillet, skilletGrip } from '../../shapes/peanut-pan-swirl.ts';

const tau = 2 * Math.PI;

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x*x*(3 - 2*x);
}

function build(fx: Fx) {
  const { radius, count, kernel, turns, sweep, shake, handle, flakes } = fx.p as Record<
    'radius' | 'count' | 'kernel' | 'turns' | 'sweep' | 'shake' | 'handle' | 'flakes', number>;
  const calm = fx.reduced;
  const scale = radius * Math.pow(fx.intensity, 0.18);
  const phase = fx.rand.angle();
  const offset = fx.rand.angle();
  const envelope = (u: number) => scale * smooth(u / 0.125) * smooth((0.98-u)/0.21);
  const whirl = (u: number) => tau * turns * (calm ? 0.085 : 1) * smooth((u-0.045)/0.84);
  const rock = (u: number) => offset + 1.4*whirl(u);
  const sway = (u: number) => shake * (calm ? 0.08 : 1) * Math.sin(Math.PI*u);
  const x = (u: number) => sway(u) * Math.cos(rock(u));
  const y = (u: number) => sway(u) * Math.sin(rock(u));
  const grip = (u: number) => -0.72 + 0.8*y(u);
  const center = (u: number): [number, number] => [envelope(u)*x(u), envelope(u)*y(u)];

  fx.shape(skilletGrip, {
    name: 'handle', space: 'ground', rot: grip,
    pos: u => {
      const r = 0.83 + 0.43*handle;
      return [envelope(u)*(x(u)+r*Math.cos(grip(u))), envelope(u)*(y(u)+r*Math.sin(grip(u)))];
    },
    size: [u => envelope(u)*handle*0.57, u => envelope(u)*0.185],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0,
  });
  fx.shape(skillet, {
    name: 'pan', space: 'ground', pos: center, size: envelope,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { glint: u => x(u)*2, turn: whirl, streak: u => calm ? 0 : smooth((u-0.1)/0.23)*smooth((0.84-u)/0.22) },
  });

  // The outside lane crowds the upper rim on each stroke; the inside lane cuts the corner.
  const total = Math.max(4, Math.min(12, Math.round(count * Math.sqrt(fx.intensity))));
  const inside = Math.round(total*0.32);
  const crowding = Math.sqrt(Math.min(1, 11 / total));
  for (let i = 0; i < total; i++) {
    const inner = i < inside;
    const n = inner ? inside : total - inside;
    const index = inner ? i : i - inside;
    const lane = (inner ? 0.32 : 0.642) + fx.rand.range(-0.036, 0.036);
    const start = phase + tau*(index + fx.rand.range(-0.11,0.11))/n + (inner ? 0.76 : 0);
    const spin = fx.rand.range(-0.95,0.95);
    const toast = fx.rand.next();
    // Leave a transparent margin for the softened edge while the skillet opens.
    const length = 1.35 * kernel * crowding * fx.rand.range(0.88,1.07);
    const angle = (u: number) => start + whirl(u)*(inner ? 1.17 : 1) + 0.75*sweep*Math.sin(start + rock(u));
    const roll = (u: number) => Math.sin(2*whirl(u) + start + spin);
    const position = (u: number): [number, number] => {
      const a = angle(u);
      const r = lane + sweep*0.24*Math.sin(a + rock(u));
      return [envelope(u)*(x(u)+r*Math.cos(a)), envelope(u)*(y(u)+r*Math.sin(a))];
    };
    fx.shape(roastPeanut, {
      name: 'peanuts', space: 'ground', pos: position,
      size: [u => length*envelope(u), u => length*envelope(u)*(1.06 + 0.12*roll(u))],
      rot: u => angle(u) + 1.57 + spin + 0.68*roll(u),
      color: fx.recoloured('peanuts') ? 'primary' : 'gold', color2: 'accent', color3: 'core',
      glow: 0, p: { roll, toast },
    });
  }

  // Fine flakes detach from the skins and follow a short, shallow spiral above the pan.
  fx.field({
    name: 'skins', space: 'ground', at: 0.32, count: Math.round(flakes*fx.intensity), emit: 1.1,
    from3d: { shape: 'box', w: 0.86*scale, h: 0.86*scale, d: 0.045*scale, at: [0,0,0.04*scale] },
    life: [0.32,0.53], speed: [0.19*scale,0.55*scale], orbit: calm ? 0.3 : 3*turns,
    drag: 1.2, tilt: 0.42, gravityZ: -1.5*scale, sprite: 'shard', size: [0.022*scale,0.04*scale],
    spin: [-5,5], sizeOver: u => Math.sin(Math.PI*u), color: ['core','accent','primary'], glow: 0,
  });
  fx.sound('hit', { at: 0.28, pitch: 1.45, volume: 0.12 });
  fx.sound('hit', { at: 1.15, pitch: 1.65, volume: 0.08 });
}

export default defineEffect({
  id: 'ambient.peanut-pan-swirl', category: 'ambient', title: 'Peanuts swirling in a pan',
  use: 'Play at the centre of a skillet as a cook swirls a batch of peanuts to roast them evenly.',
  find: {
    en: ['peanuts swirling in pan', 'swirl peanuts in a skillet', 'stir frying peanuts', 'pan roasted groundnuts', 'roasting nuts in a frying pan'],
    zh: ['锅里翻炒花生', '花生在锅中打转', '炒花生米', '摇锅炒花生', '平底锅烘烤坚果'],
  },
  kind: 'orbit', objects: ['pan','handle'], events: ['spawn'],
  timing: 'once', duration: 2.5, extent: 2.08, extentMax: 2.96, center: [0.17,-0.15],
  params: {
    radius: { default: 1.46, min: 1.04, max: 1.84, about: 'Radius of the skillet and the batch it holds.' },
    count: { default: 10, min: 6, max: 12, about: 'Peanuts shared between the two lanes.' },
    kernel: { default: 0.187, min: 0.135, max: 0.225, about: 'Half length of each peanut relative to the pan radius.' },
    turns: { default: 1.65, min: 0.72, max: 2.45, about: 'Turns of the outer row before the nuts settle.' },
    sweep: { default: 0.23, min: 0.05, max: 0.39, about: 'How tightly the nuts bunch up along one side.' },
    shake: { default: 0.083, min: 0.02, max: 0.15, about: 'Radius of the circular shake of the skillet.' },
    handle: { default: 0.79, min: 0.55, max: 1.04, about: 'Length of the skillet grip in pan radii.' },
    flakes: { default: 26, min: 8, max: 54, about: 'Number of loose flakes of peanut skin.' },
  },
  variants: {
    handful: { about: 'Roll a few large peanuts slowly in a short handled pan.', params: { count: 6, kernel: 0.225, turns: 0.8, handle: 0.55 }, speed: 0.85 },
    quickFry: { about: 'Give a crowded pan of small nuts a brisk wrist swirl.', params: { count: 12, kernel: 0.14, shake: 0.145, turns: 2.3, flakes: 50 }, speed: 1.25 },
    deepRoast: { about: 'Roast copper coloured peanuts in dark iron until their skins come loose.', colors: ['#ef9445','#384353','#ae3917','#ffe9a2'], params: { sweep: 0.37, flakes: 54, handle: 1 } },
  },
  build, reduced: build,
});
