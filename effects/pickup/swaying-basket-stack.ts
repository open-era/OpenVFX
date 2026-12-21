import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { stackedWicker } from '../../shapes/swaying-basket-stack.ts';

function build(fx: Fx) {
  const { count, radius, height, sway, swings, reeds, nesting, chaff } = fx.p as Record<
    'count' | 'radius' | 'height' | 'sway' | 'swings' | 'reeds' | 'nesting' | 'chaff', number>;
  const n = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const r = radius*k;
  const phase = fx.rand.range(-0.45, 0.45);
  const side = fx.rand.sign();
  const calm = fx.reduced ? 0.17 : 1;
  const spacing = 0.56 - nesting;
  const mid = 0.41 + (n - 1)*spacing*0.5;
  const rise = (u: number) => ease.smooth(clamp01((u - 0.055)/0.91));
  const open = (u: number) => ease.outCubic(clamp01(u/0.115));
  const close = (u: number) => ease.smooth(clamp01((0.985-u)/0.225));
  const scale = (u: number) => r*open(u)*close(u);
  const swing = (u: number) => phase + u*swings*2*Math.PI;
  const weight = (u: number) => calm*sway*ease.smooth(clamp01(u/0.22))*(1-0.36*rise(u));
  const x = (u: number) => side*r*weight(u)*Math.sin(swing(u));
  const z = (u: number) => 0.36*r*weight(u)*Math.cos(swing(u));
  const altitude = (u: number) => k*height*rise(u)*(fx.reduced ? 0.37 : 1);

  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: u => [x(u), z(u)],
    size: [u => scale(u)*(1-0.67*rise(u)), u => scale(u)*0.33*(1-0.67*rise(u))],
    color: fx.recoloured('shadow', true) ? 'primary' : 'dark',
    color2: fx.recoloured('shadow', true) ? 'secondary' : 'dark',
    alpha: u => 0.52*(1-rise(u)), glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0 },
  });

  // Pivot each tier on the one beneath it. The roll and fore-aft rock lag
  // progressively towards the top; shape and ribbon positions take xy only.
  const roll = (u: number, i: number) => -side*weight(u)*0.39*Math.sin(swing(u)-0.23*i-0.6);
  const rock = (u: number, i: number) => 0.14*weight(u)*Math.cos(swing(u)-0.23*i);
  const point = (u: number, i: number, dx: number, dy: number): [number, number] => {
    const size = scale(u);
    let right = x(u), away = z(u);
    let up = altitude(u) + r*mid*open(u) - size*(mid-0.41);
    for (let j=0; j<i; j++) {
      const a = roll(u,j), b = rock(u,j);
      right -= size*spacing*Math.sin(a)*Math.cos(b);
      up += size*spacing*Math.cos(a)*Math.cos(b);
      away += size*spacing*Math.sin(b);
    }
    const a = roll(u,i), b = rock(u,i);
    right += size*(dx*Math.cos(a) - dy*Math.sin(a)*Math.cos(b));
    up += size*(dx*Math.sin(a) + dy*Math.cos(a)*Math.cos(b));
    away += size*dy*Math.sin(b);
    return [right, up + 0.18*away];
  };
  for (let i=0; i<n; i++) {
    const twist = fx.rand.range(-0.15, 0.15);
    if (i === n-1) {
      fx.ribbon({
        name: 'handle', segments: 24, width: u => 0.132*scale(u), taper: () => 1,
        path: (s,u) => point(u, i, 0.77*Math.cos(Math.PI*s), 0.23 + 0.66*Math.sin(Math.PI*s)),
        alpha: close, color: ['secondary', 'accent', 'primary', 'accent', 'secondary'], glow: 0,
      });
    }
    fx.shape(stackedWicker, {
      name: 'baskets', pos: u => point(u,i,0,0), size: scale, rot: u => roll(u,i), glow: 0,
      color: i%2 ? 'accent' : 'primary', color2: 'secondary', color3: i%2 ? 'primary' : 'accent',
      p: { pitch: u => 0.19 + rock(u,i), reeds, turn: u => twist + 0.14*weight(u)*Math.sin(swing(u)-0.23*i) },
    });
  }

  // Loose straw shakes free near the lower rim at each change of direction.
  const lastTurn = 0.76*swings*2 + phase/Math.PI - 0.5;
  for (let i=0; i<=lastTurn; i++) {
    const u = (Math.PI*(0.5+i)-phase)/(swings*2*Math.PI);
    const [px,py] = point(u,0,0,-0.21);
    fx.field({
      name: 'straw', at: u*fx.duration, count: chaff*fx.intensity, sprite: 'shard',
      from3d: { shape: 'box', at: [px,py,z(u)], w: 1.24*r, h: 0.17*r, d: 0.76*r },
      life: [0.28,0.49], speed: [0.28*k,1.05*k], gravity: 4.6*k, drag: 1.1,
      size: [0.047*r,0.074*r], aspect: [1.45,2.4], spin: [-7,7], sizeOver: t => 1-t*t,
      color: ['accent','primary','secondary'], glow: 0,
    });
  }
  fx.sound('hit', { at: 0.12, pitch: 0.82, volume: 0.29 });
  fx.sound('hit', { at: 0.22, pitch: 1.24, volume: 0.18 });
}

export default defineEffect({
  id: 'pickup.swaying-basket-stack', category: 'pickup', title: 'Swaying stack of baskets rising',
  use: 'Place at the foot of a stack of market baskets when a player lifts the load or collects a delivery.',
  find: {
    en: ['swaying stacked baskets rising', 'wobbling basket tower', 'lift nested wicker baskets', 'stack of hampers swinging up'],
    zh: ['一摞竹篮摇晃着升起', '提起叠放的篮子', '藤篮堆左右摇摆', '升起的一叠竹筐'],
  },
  events: ['pickup.item'], kind: 'figure', objects: ['baskets', 'handle'],
  timing: 'once', duration: 2.6, center: [0,1.9], extent: 2.4, extentMax: 4.2,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of baskets balanced on one another.' },
    radius: { default: 0.92, min: 0.72, max: 1.08, about: 'Half span of a basket including the ear loops.' },
    height: { default: 1.92, min: 1.12, max: 2.68, about: 'Vertical travel of the load in units.' },
    sway: { default: 0.55, min: 0.19, max: 0.82, about: 'Sideways swing in basket radii and the resulting lean.' },
    swings: { default: 1.8, min: 1.1, max: 2.35, about: 'Side to side cycles during the ascent.' },
    reeds: { default: 10, min: 6, max: 15, about: 'Density of the upright reeds around each basket.' },
    nesting: { default: 0.08, min: 0.03, max: 0.15, about: 'How far each basket sits inside the one below in basket radii.' },
    chaff: { default: 8, min: 3, max: 16, about: 'Loose straw flecks shaken free on each swing.' },
  },
  variants: {
    harvest: { about: 'A tall, unsteady stack of honey and chestnut wicker for a big harvest.',
      colors: ['#e29b42','#753b25','#ffe599'], params: { count: 4, sway: 0.78, nesting: 0.06, chaff: 15 } },
    courier: { about: 'Two tight little baskets whisked up quickly for a small delivery.',
      speed: 1.35, params: { count: 2, radius: 0.75, height: 2.6, swings: 1.2 } },
    laden: { about: 'Broad, deeply nested baskets lifted slowly with a careful sway.',
      speed: 0.79, params: { radius: 1.08, height: 1.22, nesting: 0.15, sway: 0.23, reeds: 7 } },
  },
  build, reduced: build,
});
