import { clamp01, defineEffect, fade } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { glow } from '../../shapes/basic.ts';

type Strand = {
  point: (s: number) => Vec3;
  start: number;
  finish: number;
  girth: number;
  fine: boolean;
};

const arch = (s: number) => Math.sin(Math.PI * s);
const envelope = fade(0.12, 0.24);

export default defineEffect({
  id: 'light.root-ascent', title: 'Faint light sliding up roots', category: 'light',
  use: 'Place at the soil line of an awakening tree as light gathers from the root tips and slips up the trunk.',
  find: {
    en: ['faint light sliding up roots', 'glowing sap drawn into a tree', 'dim light tracing branching roots', 'tree roots drinking magic', 'energy rising from the soil'],
    zh: ['微光沿树根向上滑动', '光沿根须汇入树干', '树根吸收能量', '树液发光', '古树苏醒'],
  },
  kind: 'pathpulse', objects: ['roots', 'bark'], events: ['spell.cast', 'spawn'],
  timing: 'once', duration: 2.6, center: [0, -0.36], extent: 2.28, extentMax: 2.97,
  elemental: true,
  params: {
    spread: { default: 2.03, min: 1.38, max: 2.56, about: 'Reach of the lateral roots to either side of the tree.' },
    depth: { default: 2.28, min: 1.58, max: 2.82, about: 'Depth of the longest taproot below the soil line.' },
    forks: { default: 8, min: 4, max: 10, about: 'Number of fine feeder roots joining the five main roots.' },
    curl: { default: 1, min: 0.32, max: 1.42, about: 'Amount the roots wind around underground obstacles.' },
    girth: { default: 0.21, min: 0.14, max: 0.29, about: 'Thickness of the roots where they meet the trunk.' },
    thread: { default: 0.085, min: 0.055, max: 0.13, about: 'Width of the moving thread of light.' },
    length: { default: 0.35, min: 0.19, max: 0.58, about: 'Length of the lit wake as a fraction of each root.' },
    gather: { default: 1.42, min: 1.05, max: 1.63, about: 'Seconds for the light to travel from the tips to the root collar.' },
  },
  variants: {
    dew: { about: 'A quick silver sip through a shallow web of fine blue roots.', colors: ['#82dcee', '#284278', '#b0f6e2', '#f0ffff'], params: { depth: 1.62, spread: 2.48, girth: 0.15, gather: 1.09, forks: 10 } },
    deepTap: { about: 'A slow gold current follows a few deep, heavy taproots.', colors: ['#e6a44b', '#754233', '#ffca63', '#fff6b0'], params: { depth: 2.78, spread: 1.44, girth: 0.28, forks: 4, gather: 1.62, length: 0.54 } },
    wildwood: { about: 'Short green pulses pick out the twists in a spreading tangle of roots.', colors: ['#5ad794', '#215768', '#c5f975', '#fcffde'], params: { spread: 2.5, forks: 10, curl: 1.4, length: 0.21, thread: 0.12 } },
    amberPulse: { about: 'Short amber pulses beat quickly up thick, nearly straight roots.', colors: ['#ffbf00', '#4a230c', '#ff8c1a', '#ffdf8a'], params: { spread: 1.78, depth: 2.34, forks: 7, curl: 0.62, girth: 0.24, thread: 0.12, length: 0.2, gather: 1.07 }, glow: 1.05 },
    airways: { about: 'Thin rose airways branch densely from warm, glowing tips that draw the light inward.', colors: ['#ffcf70', '#45203f', '#ff9fb8', '#fff7e8'], params: { spread: 2.34, depth: 1.58, forks: 10, curl: 0.5, girth: 0.14, thread: 0.09, length: 0.24, gather: 1.28 }, glow: 1.3 },
  },
  build(fx) {
    const { spread, depth, forks, curl, girth, thread, length, gather } = fx.p as Record<
      'spread' | 'depth' | 'forks' | 'curl' | 'girth' | 'thread' | 'length' | 'gather', number>;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const strength = Math.sqrt(fx.intensity);
    const lean = fx.rand.range(-0.12, 0.16);
    const trunk = (s: number): Vec3 => [lean * s * s - 0.075 * curl * s * Math.sin(5.2 * s), 1.32 * s, 0];
    const all: Strand[] = [];
    const arrival = 0.12 + gather;
    // From a shallow spreading pair to a crooked central taproot. The last
    // stretch of each root turns vertical to become a buttress of the trunk.
    const tips = [[-1, 0.43], [0.94, 0.53], [-0.53, 0.84], [0.43, 0.91], [-0.055, 1]] as const;
    const zTips = [-0.55, 0.5, -0.78, 0.72, 0.35] as const;
    for (let i = 0; i < tips.length; i++) {
      const [dx, dy] = tips[i]!;
      const endX = spread * (dx + fx.rand.range(-0.045, 0.045));
      const endY = -depth * dy * fx.rand.range(0.93, 1.04);
      const endZ = spread * zTips[i]! * 0.45 * fx.rand.range(0.9, 1.1);
      const phase = fx.rand.range(0, 6.28);
      const side = i % 2 ? 1 : -1;
      const start = 0.12 + gather * fx.rand.range(0, 0.15);
      const point = (s: number): Vec3 => {
        const t = 1 - s;
        const kink = curl * arch(t) * (0.093 * Math.sin(10 * t + phase) + 0.032 * Math.sin(19 * t + phase));
        return [endX * t * (1.18 - 0.18 * t) + kink * dy + side * 0.28 * girth * s,
          endY * t * (1 - 0.24 * Math.abs(dx) * Math.sin(5 * t)) + kink * dx,
          endZ * t * (1.12 - 0.12 * t) + kink * 0.45 * side];
      };
      all.push({ point, start, finish: arrival, girth: girth * fx.rand.range(0.86, 1.12), fine: false });
      for (let j = i; j < Math.round(forks); j += 5) {
        const joint = (j < 5 ? 0.38 : 0.65) + fx.rand.range(-0.05, 0.05);
        const [x, y, z] = point(joint);
        const out = i === 4 && j < 5 ? 1 : side;
        const reach = spread * out * (i < 2 ? 0.12 : 0.3) * fx.rand.range(0.68, 1.12);
        const drop = depth * (i < 2 ? 0.34 : 0.14) * fx.rand.range(0.72, 1.12);
        const reachZ = spread * (j < 5 ? -out : out) * 0.18 * fx.rand.range(0.7, 1.15);
        const wave = fx.rand.range(0.04, 0.09) * curl;
        all.push({ fine: true, girth: girth * 0.54, start: 0.08 + fx.rand.range(0, 0.1), finish: start + joint * (arrival - start),
          point: s => [x + reach * (1 - s) ** 1.4 + wave * Math.sin(8 * s) * arch(s),
            y - drop * (1 - s) + out * wave * arch(s) * Math.cos(6 * s),
            z + reachZ * (1 - s) ** 1.4 + wave * 0.4 * Math.cos(7 * s) * arch(s)] });
      }
    }
    const life = arrival + 0.78;
    const wood = fade(0.085, 0.23);
    const weight = (u: number) => wood(u) * girth;
    for (const root of all) {
      const retreat = (u: number) => calm ? 0 : clamp01((u - (root.fine ? 0.71 : 0.8)) / (root.fine ? 0.1 : 0.17));
      fx.ribbon({ name: 'roots', dur: life, path: root.point, segments: root.fine ? 8 : 22, head: 1, tail: retreat,
        width: u => root.girth * wood(u), taper: s => (0.34 + 0.66 * s) * clamp01(s * 9) * (1 + 0.08 * Math.sin(19 * s)),
        color: ['accent', 'secondary', 'secondary'], alpha: flat ? 1 : 0.54, glow: 0 });
    }
    const shoulder = (s: number) => (1.96 + 1.75 * (1 - s) ** 5) * clamp01((1 - s) * 4);
    fx.ribbon({ name: 'bark', dur: life, path: trunk, head: 1, tail: 0, segments: 24,
      width: weight, taper: shoulder, color: ['secondary', 'secondary', 'primary'], alpha: flat ? 1 : 0.55, glow: 0 });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'bark', dur: life, head: 1, tail: 0, segments: 22,
        path: (s, u): Vec3 => {
          const [x, y] = trunk(s);
          return [x + side * weight(u) * (0.29 + 0.055 * Math.cos(9 * s)) * shoulder(s), y, side * 0.14 * weight(u)];
        }, width: u => 0.29 * weight(u), taper: s => arch(s) ** 0.7,
        color: side < 0 ? 'accent' : 'primary', alpha: flat ? 1 : 0.42, glow: 0 });
    }
    // A sliding window keeps the bright crest attached to its dimmer wake.
    // Feeder crests hit each fork just as the main current passes through it.
    all.push({ point: trunk, start: arrival - 0.04, finish: arrival + 0.52, fine: false, girth: girth * 1.55 });
    for (const root of all) {
      const leader = root.point === trunk;
      const span = calm ? 0.8 : length * (root.fine ? 1.3 : 1);
      const travel = root.finish - root.start;
      const linger = leader ? 0.19 : 0.12;
      const dur = travel + linger;
      const front = (u: number) => calm ? 0.88 : Math.min(1, u * dur / travel);
      const trail = (s: number, u: number) => root.point(clamp01(front(u) - span * (1 - s)));
      const width = (u: number) => thread * strength * (flat ? 1.48 : 1) * (root.girth / girth) ** 0.66 * envelope(u);
      fx.ribbon({ name: 'current', at: root.start, dur, path: trail, head: 1, tail: 0, segments: root.fine ? 6 : 10,
        width, taper: s => Math.sqrt(arch(s)) * (0.38 + 1.15 * s), color: ['primary', 'accent', 'core', 'core'],
        alpha: flat ? 1 : 0.86, glow: 0.46 });
      if (!root.fine) {
        fx.ribbon({ name: 'aureole', at: root.start, dur, path: trail, head: 1, tail: 0, segments: 9,
          width: u => width(u) * (flat ? 0.47 : 2.45), taper: s => arch(s) ** 1.5,
          color: flat ? ['accent', 'core', 'core'] : ['primary', 'primary', 'core'], alpha: flat ? 1 : 0.22, glow: 0.58 });
        if (!flat) fx.shape(glow, { name: 'aureole', facing: 'camera', at: root.start, dur, pos: u => trail(0.8, u),
          size: u => 4.3 * width(u), color: 'primary', color2: 'core', alpha: 0.43, glow: 0.76 });
      }
    }
    fx.sound('rise', { at: 0.12, pitch: 0.79, volume: 0.23 });
  },
});
