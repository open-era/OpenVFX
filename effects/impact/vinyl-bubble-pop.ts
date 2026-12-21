import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { vinylBacking, vinylPocket, vinylPocketSolid } from '../../shapes/vinyl-bubble-pop.ts';

export default defineEffect({
  id: 'impact.vinyl-bubble-pop',
  title: 'Air bubble popping on vinyl',
  category: 'impact',
  use: 'Play at a trapped pocket as the air escapes and a glossy adhesive sheet snaps flat.',
  find: {
    en: ['air bubble popping on vinyl', 'trapped air pocket', 'sticker bubble pop', 'vinyl wrap blister', 'decal pressed flat'],
    zh: ['贴膜气泡破裂', '贴纸排气', '压平鼓包', '乙烯基膜气泡'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.12,
  extent: 1.75, extentMax: 2.1, kind: 'deform', objects: ['surface'],
  params: {
    radius: { default: 0.83, min: 0.56, max: 1, about: 'Half-width of the trapped air before release.' },
    height: { default: 0.91, min: 0.53, max: 1.13, about: 'Height of the crown relative to its width.' },
    hold: { default: 0.41, min: 0.25, max: 0.5, about: 'Seconds of tension before the first puncture.' },
    count: { default: 1, min: 1, max: 3, about: 'Number of attached pockets that give way in succession.' },
    reach: { default: 1.45, min: 1.1, max: 1.78, about: 'How far the air flicks travel in bubble radii.' },
    rays: { default: 7, min: 4, max: 10, about: 'Number of tapered ticks that mark each snap.' },
    roughness: { default: 0, min: 0, max: 1, about: 'Backing texture, from zero for smooth vinyl to a chipped stone face.' },
  },
  variants: {
    greenRock: {
      about: 'Three green gas bubbles pop across a piece of stone without damaging it.',
      colors: ['#84fa37', '#146738', '#d7ff58', '#f7ffcb'],
      parts: { surface: { colors: ['#817b72', '#373440', '#c7bfa2'] } },
      params: { count: 3, roughness: 1, height: 1.1, rays: 5, hold: 0.32 },
    },
    pinprick: {
      about: 'A tiny raised spot on pink foil gives way at a touch.',
      colors: ['#ff7b97', '#8e2457', '#ffb342', '#fff3d4'],
      params: { radius: 0.56, height: 0.71, hold: 0.26, rays: 4, reach: 1.14 }, speed: 1.3,
    },
    slowPress: {
      about: 'A wide shallow blister stretches under pressure before snapping flat on silver film.',
      colors: ['#a4e3ff', '#364578', '#8096cd', '#ffffff'],
      params: { radius: 1, height: 0.55, hold: 0.5, rays: 9, reach: 1.68 }, speed: 0.78,
    },
  },
  build(fx) {
    const { radius, height, hold, count, reach, rays, roughness } = fx.p as Record<
      'radius' | 'height' | 'hold' | 'count' | 'reach' | 'rays' | 'roughness', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const last = hold + (n - 1) * 0.084;
    const end = 1.065;
    const settle = keys([0, 0.94], [0.12, 1], [(last + 0.245) / end, 1], [0.93, 0.38], [1, 0]);
    fx.shape(vinylBacking, {
      name: 'surface', space: 'ground', dur: end, size: [u => 1.75*k*settle(u), u => 1.14*k*settle(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { rough: roughness, grain: fx.rand.next(), drift: ramp(-0.13, 0.19),
        tension: keys([0, 0.46], [hold/end, 1], [(last+0.1)/end, 0], [1, 0]) },
    });
    for (let i = 0; i < n; i++) {
      const x = (i - (n-1)/2) * (n === 2 ? 1.04 : 0.83) * k;
      const y = (-0.08 - 0.12*x + (i % 2 ? -0.12 : 0.04)) * k;
      const r = radius*k*(n === 1 ? 1 : n === 2 ? 0.63 : i === 1 ? 0.54 : 0.43);
      const pop = hold + 0.084*i;
      const life = pop + 0.125;
      const lean = (fx.rand.next()-0.5)*0.21;
      const spread = keys([0, 0.76], [0.37, 1], [pop/life, 0.94], [(pop+0.059)/life, 1.07], [1, 0]);
      const crown = keys([0, 0.54], [0.38, 0.91], [pop/life, 1.07], [(pop+0.075)/life, 0.09], [1, 0]);
      fx.shape(disc, {
        name: 'contact', space: 'ground', dur: life, pos: [x, y-0.09*r], size: [u => 1.19*r*spread(u), u => 0.44*r*spread(u)],
        color: 'accent', color2: 'secondary', p: { hole: -0.1, radius: 0.82, bloom: 0 }, glow: 0,
      });
      const inflation = (u: number) => 0.84*Math.sqrt(spread(u)*height*crown(u));
      fx.mesh({
        name: 'bubble', geometry: vinylPocketSolid, dur: life, pos: [x, y, 0],
        size: u => r*inflation(u),
        color: 'primary', color2: 'secondary', color3: 'core', rim: 0.54, emissive: 0.04,
        fallback: { shape: vinylPocket, spec: {
          name: 'bubble', dur: life, pos: [x,y], size: [u => r*spread(u), u => r*height*crown(u)],
          color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
          p: { lean, gleam: ramp(0.12, -0.1), pinch: keys([0, 0], [pop/life, 0], [(pop+0.04)/life, 1], [1, 1]) },
        } },
      });
      // A short reflection follows the curved face; the flat host sees its projected arc.
      fx.sprites({
        name: 'bubble', sprite: 'disc', life, count: 7, size: 0.062*r, color: 'core', glow: 0.12,
        from: { shape: 'point', at: [x, y+0.54*r] },
        flight: { from3d: { shape: 'sphere', at: [x, y, 0.55*r], r: 0 } },
        each(p) {
          const scale = inflation(p.u), s = p.i / Math.max(1, p.n-1);
          const a = 0.16 + 0.66*s + lean - 0.18*p.u;
          if (p.z) {
            // Spatial view: the glints ride the upper front of the leaning pocket.
            const R3 = 1.12*r*scale, H3 = 0.95*r*scale;
            p.x = x - 0.56*R3*Math.sin(a);
            p.y = 0.10*r*scale + H3*(0.38 + 0.25*Math.cos(a));
            p.z = 0.35*r*scale + 0.22*R3*Math.cos(a);
          } else {
            p.x -= 0.84*r*scale*Math.sin(a);
            p.y += 0.54*r*(scale*Math.cos(a)-1);
          }
          p.size *= scale*(0.65 + 0.55*Math.sin(Math.PI*s));
        },
      });
      const ripple = ramp(0.42, 0.9, ease.outCubic);
      fx.mesh({
        name: 'crease', geometry: 'ring3', at: pop+0.045, dur: 0.28, pos: [x,y,0],
        size: u => 0.74*r*reach*ripple(u), alpha: ramp(1,0,ease.in),
        color: 'accent', color2: 'primary', color3: 'core', rim: 0.36, emissive: 0.08,
        fallback: { shape: ring, spec: {
          name: 'crease', at: pop+0.045, dur: 0.28, pos: [x,y], size: [r*reach, 0.41*r*reach],
          color: 'accent', color2: 'primary', glow: 0.08, alpha: ramp(1,0,ease.in),
          p: { radius: ripple, width: ramp(0.145,0.009), bloom: 0 },
        } },
      });
      const steps = Math.max(3, Math.round(rays*k));
      const turn = fx.rand.angle();
      for (let j = 0; j < steps; j++) {
        const angle = turn + (j + fx.rand.next()*0.33)*Math.PI*2/steps;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const length = r*reach*(0.77 + 0.23*fx.rand.next());
        const tick = 0.19 + fx.rand.next()*0.075;
        fx.sprites({
          name: 'snap', at: pop, life: tick, count: 1, sprite: 'spark',
          from: { shape: 'point', at: [x + dx*length*0.28, y + 0.36*r*height + dy*length*0.28] },
          flight: { from3d: { shape: 'sphere', at: [x + dx*length*0.26, 0.30*r*height + dy*length*0.26*0.55, 0.42*r*height], r: 0.06*r }, tilt: 0.52 },
          dir: angle, spread: 0, speed: 1.46*length/tick, drag: 10, rot: 'velocity',
          size: 0.064*r + 0.019*k, aspect: 3.6, sizeOver: u => 1-u*u,
          color: ['primary','core','accent'], glow: 0.35,
        });
      }
      fx.sound('hit', { at: pop, pitch: 1.55 + 0.15*i, volume: 0.34 });
    }
    fx.signal('pop', hold);
  },
});
