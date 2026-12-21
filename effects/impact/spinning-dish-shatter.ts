import { defineEffect, ease } from '../../core/index.ts';
import { spinningDish } from '../../shapes/spinning-dish.ts';

const strike = 0.52;
const turn = 2 * Math.PI;

function flight(u: number, reach: number, arc: number): [number, number] {
  return [(u - 1) * reach, arc * Math.sin(Math.PI * u)];
}

export default defineEffect({
  id: 'impact.spinning-dish-shatter',
  title: 'Spinning dish shatter',
  category: 'impact',
  use: 'Place at the breaking point of a thrown ceramic plate to show its spinning flight, trailing streaks and scattering fragments.',
  find: {
    en: ['spinning dish motion trail shatter', 'thrown plate breaking', 'flying saucer streaks', 'smashed crockery', 'ceramic shards'],
    zh: ['旋转飞盘拖尾碎裂', '瓷盘飞出摔碎', '盘子运动轨迹', '餐具破碎', '陶瓷碎片飞溅'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.18,
  kind: 'debris', objects: ['dish'],
  extent: 2.12, extentMax: 2.82, center: [-0.44, 0],
  params: {
    radius: { default: 0.75, min: 0.52, max: 0.96, about: 'Half width of the dish and the scale of its rim fragments.' },
    tilt: { default: 0.56, min: 0.34, max: 0.76, about: 'How much of the decorated face is visible in flight.' },
    turns: { default: 1.24, min: 0.42, max: 2.25, about: 'Revolutions of the glaze pattern before impact.' },
    reach: { default: 1.8, min: 1, max: 2.28, about: 'Distance the plate travels to the breaking point.' },
    arc: { default: 0.51, min: 0.16, max: 0.86, about: 'Height of the throw above its landing point.' },
    trail: { default: 0.6, min: 0.3, max: 0.92, about: 'Fraction of the flight traced by the longest streak.' },
    count: { default: 16, min: 8, max: 28, about: 'Number of small chips scattered between large pieces.' },
    scatter: { default: 4.3, min: 2.7, max: 5.6, about: 'Launch speed of the broken china in units per second.' },
  },
  variants: {
    silverDust: {
      about: 'A spinning silver plate shatters into a cloud of fine metallic dust.',
      colors: ['#c3ccd8', '#586575', '#e2ebf4', '#ffffff'], density: 5, intensity: 1.5, scale: 0.82, glow: 0.45,
      params: { radius: 0.91, tilt: 0.65, reach: 1.25, arc: 0.28, count: 28, scatter: 3.1 },
      parts: { rim: { off: true }, trail: { off: true }, chips: { size: 0.28 }, flecks: { size: 0.52, speed: 0.62 } },
    },
    porcelain: { about: 'A broad blue and white dinner plate glides in slowly and breaks into fine chips.', colors: ['#539de9', '#193c87', '#b0eaff', '#fffcf1'], speed: 0.82, params: { radius: 0.93, tilt: 0.69, turns: 0.73, count: 26 } },
    skippingStone: { about: 'A small saucer skips low and fast with a long narrow wake.', speed: 1.34, params: { radius: 0.53, arc: 0.19, tilt: 0.36, reach: 2.25, trail: 0.9, turns: 2.02 } },
    terracotta: { about: 'A heavy clay dish arcs high and breaks into a few close ochre pieces.', colors: ['#df6432', '#872f24', '#ffc051', '#ffe2ad'], params: { arc: 0.85, count: 8, scatter: 2.85, trail: 0.34 }, parts: { flecks: { off: true } } },
    rupturedTank: {
      about: 'A gunmetal tank shell spins short and bursts, ejecting large glowing steel shards and hot sparks.',
      colors: ['#8796a8', '#2c3644', '#ff7a1a', '#ffd27a'],
      glow: 0.7, intensity: 1.15,
      params: { radius: 0.78, tilt: 0.72, turns: 2.15, reach: 1.02, arc: 0.22, trail: 0.32, count: 22, scatter: 5.6 },
      parts: { trail: { off: true }, rim: { size: 1.62 }, chips: { size: 1.72 }, flecks: { size: 1.32, glow: 1.35 } },
    },
    pottery: {
      about: 'A matte clay vessel drops low onto stone and breaks into thick earthenware shards with no sparks or trail.',
      colors: ['#a85c34', '#5e311c', '#c07a4c', '#c98b5e'],
      glow: 0.04, intensity: 1.05, speed: 0.96,
      params: { radius: 0.68, tilt: 0.47, turns: 0.52, reach: 1.04, arc: 0.2, trail: 0.3, count: 18, scatter: 3.9 },
      parts: { flecks: { off: true }, trail: { off: true }, rim: { size: 1.42 }, chips: { size: 1.66 } },
    },
  },
  build(fx) {
    const { radius, tilt, turns, reach, arc, trail, count, scatter } = fx.p as Record<'radius' | 'tilt' | 'turns' | 'reach' | 'arc' | 'trail' | 'count' | 'scatter', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const phase = fx.rand.angle();
    const roll = fx.rand.range(-0.11, 0.11);
    const bank = (u: number) => roll + 0.24 * Math.cos(Math.PI * u);
    const face = (u: number) => tilt * (1 + 0.15 * Math.sin(turn * turns * u + phase));
    const path = (u: number) => flight(u, reach * k, arc * k);
    const wake = strike + 0.12;
    for (const lane of [-1, 0, 1]) {
      fx.ribbon({ name: 'trail', dur: wake, segments: 24,
        path: (s, u) => {
          const t = u * wake / strike;
          const head = Math.min(1, t);
          const tail = Math.max(0, head - trail * (lane === 0 ? 1 : 0.79) * (1 - Math.max(0, (u * wake - strike) / 0.12)));
          const age = tail + (head - tail) * s;
          const [x, y] = path(age);
          const spacing = tilt + (face(head) - tilt) * s * s;
          return [x - r * (0.26 + 0.58 * (1 - s)), y + lane * r * spacing * 0.82];
        },
        width: u => r * (lane === 0 ? 0.28 : 0.135) * Math.min(1, u * 6, (1 - u) * 6),
        taper: s => Math.sqrt(s), color: lane === 0 ? ['secondary', 'primary', 'core'] : ['accent', 'primary'], glow: 0.34,
      });
    }
    fx.shape(spinningDish, { name: 'dish', dur: strike, pos: path, rot: bank,
      size: [r * 1.15, u => r * 1.15 * face(u)], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { angle: u => phase - turn * turns * u },
    });
    // Short arcs keep the curvature and stripe of the rim as they peel apart.
    for (let i = 0; i < 7; i++) {
      const a = phase + (i + fx.rand.range(-0.14, 0.14)) * turn / 7;
      const span = fx.rand.range(0.43, 0.84);
      const drift = fx.rand.range(0.18, 0.29) * scatter * k;
      const spin = fx.rand.range(-3.7, 2.2);
      const life = fx.rand.range(0.28, 0.46);
      const edge = (s: number, u: number): [number, number] => {
        const b = a + (s - 0.5) * span;
        const out = drift * ease.outCubic(u);
        const x = r * 0.83 * (Math.cos(b) - Math.cos(a));
        const y = r * 0.83 * (Math.sin(b) - Math.sin(a));
        const ang = spin * u;
        const size = 1 - u * u * u;
        return [(r * 0.83 + out) * Math.cos(a) + (x * Math.cos(ang) - y * Math.sin(ang)) * size,
          (r * 0.83 * tilt + out) * Math.sin(a) + (x * Math.sin(ang) + y * Math.cos(ang)) * size * (tilt + (1 - tilt) * u)];
      };
      fx.ribbon({ name: 'rim', at: strike, dur: life, path: edge, segments: 8,
        width: u => r * 0.23 * (1 - u * u), taper: s => 0.26 + 0.74 * Math.sin(Math.PI * s),
        color: ['secondary', 'primary', 'accent'] });
      fx.ribbon({ name: 'rim', at: strike, dur: life, path: edge, segments: 8,
        width: u => r * 0.055 * (1 - u * u), taper: s => Math.sin(Math.PI * s), color: 'core' });
    }
    fx.sprites({ name: 'chips', at: strike, sprite: 'shard', count: count * fx.intensity,
      from: { shape: 'disc', r: r * 0.45 }, life: [0.33, 0.57], speed: [scatter * k * 0.45, scatter * k],
      drag: 2.75, gravity: 5.2 * k, rot: [0, turn], spin: [-13, 13], size: [r * 0.08, r * 0.2], aspect: [1.15, 2.05],
      sizeOver: u => 1 - u ** 3, color: ['core', 'accent', 'secondary'] });
    fx.sprites({ name: 'flecks', at: strike + 0.018, sprite: 'spark', count: count * 1.35 * fx.intensity,
      life: [0.14, 0.36], speed: [scatter * k, scatter * 1.8 * k], drag: 4.2, gravity: 3 * k,
      size: [0.032 * k, 0.062 * k], aspect: [1.5, 3.3], sizeOver: u => 1 - u * u, color: ['core', 'primary', 'accent'], glow: 0.54 });
    fx.signal('break', strike);
    fx.feel({ at: strike, shake: 0.12 });
    fx.sound('hit', { at: strike });
  },
  reduced(fx) {
    const { radius, tilt, count, scatter } = fx.p as Record<'radius' | 'tilt' | 'count' | 'scatter', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    fx.shape(spinningDish, { name: 'dish', dur: strike, size: [r * 1.15, r * 1.15 * tilt], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { angle: u => phase - 0.32 * u } });
    fx.sprites({ name: 'chips', at: strike, sprite: 'shard', count: count * fx.intensity, from: { shape: 'disc', r: r * 0.57 },
      life: [0.34, 0.52], speed: [scatter * 0.19, scatter * 0.46], drag: 3, gravity: 2.7,
      size: [r * 0.1, r * 0.2], sizeOver: u => 1 - u * u, color: ['core', 'primary', 'secondary'] });
    fx.signal('break', strike);
    fx.sound('hit', { at: strike });
  },
});
