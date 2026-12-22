import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { clatteringSpoon, spoonOxide } from '../../shapes/clattering-spoons.ts';

type Knob = 'radius' | 'travel' | 'count' | 'spread' | 'bowl' | 'width' | 'linger' | 'splay';
const duration = 1.65;
const smooth = (t: number) => ease.smooth(clamp01(t));

function clatter(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { radius, travel, count, spread, bowl, width, linger, splay } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-2.9, 2.9);
    const bias = fx.rand.range(-0.05, 0.05);
    const r = k*radius;
    const run = travel*k;
    const beats = Math.round(count);
    const gap = k*spread*(calm ? 0.24 : 1);
    const base = r*0.246*bowl;
    const x = (s: number) => (s-0.5)*run + 0.48*r;
    const drift = (s: number) => 0.085*k*Math.sin(5.5*s+phase);
    const moving = (u: number) => clamp01((u-0.045)/0.665);
    const advance = (u: number) => calm ? 0.46 + 0.22*moving(u) : moving(u);
    const swing = (s: number) => Math.cos(Math.PI*beats*s)**2*(0.94+0.17*Math.sin(8*s+phase)-0.23*s);
    const open = (u: number) => smooth(u/0.1);
    const size = (u: number) => r*open(u)*smooth((0.865-u)/0.16);
    const dry = (u: number) => smooth((0.92-u)/(1-linger));
    const high = base + gap + k*(0.14+width*1.3);
    const last = (u: number) => calm ? smooth(u/0.22)*advance(u) : advance(u);
    const first = (u: number) => last(u)*(1-dry(u));

    // Deposit two tracks in table coordinates. The advancing edge shares the bowls' contact path.
    fx.shape(spoonOxide, {
      name: 'tarnish', facing: 'upright', dur: duration, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      pos: [x(0.5), 0, -0.05 * k], size: [u => 0.54*run*smooth((0.96-u)/0.06),u => high*smooth((0.96-u)/0.06)],
      p: { head: last, tail: first, span: run/high, base: base/high, gap: gap/high, beats, phase,
        breadth: u => k*width*open(u)*dry(u)/high, drift: k/high },
    });
    for (const side of [-1,1]) {
      const scar = fx.rand.range(0,6.28);
      fx.ribbon({
        name: 'scratches', dur: duration, head: last, tail: first, segments: 90,
        path: s => [x(s), drift(s)+side*(base+gap*swing(s)+k*width*(0.91+0.08*Math.sin(43*s+scar))), (side*0.025-0.01)*k],
        width: u => k*width*0.29*open(u)*dry(u), taper: s => Math.max(0,Math.sin(31*s+scar)+0.33),
        color: side < 0 ? 'secondary' : 'accent', glow: 0,
      });
    }
    for (const side of [-1,1]) {
      const angle = (u: number) => bias-side*splay*(calm ? 0.54 : 0.48+0.6*(1-swing(advance(u))));
      fx.shape(clatteringSpoon, {
        name: side < 0 ? 'lowerSpoon' : 'upperSpoon', facing: 'upright', dur: duration,
        size: [size,u => 0.36*size(u)], rot: angle, glow: 0,
        pos: u => {
          const s = advance(u);
          return [x(s)-0.57*size(u)*Math.cos(angle(u)),
            drift(s)+side*(base+gap*swing(s))-0.57*size(u)*Math.sin(angle(u)),
            side*(0.05+0.12*swing(s))*k];
        },
        color: side < 0 ? 'secondary' : 'primary', color2: side < 0 ? 'primary' : 'secondary', color3: 'core',
        p: { breadth: bowl, roll: u => side*(2*swing(advance(u))-1), stain: u => 0.88*smooth(moving(u)) },
      });
    }
    // The little paired ticks open out from the point where the two beaten rims meet.
    for (let i = 0; i < beats; i++) {
      const s = (i+0.5)/beats;
      const at = duration*(0.045+0.665*s);
      const hit = calm ? 0.46+0.22*s : s;
      const reach = fx.rand.range(0.43,0.58)*r*(calm ? 0.5 : 1);
      for (const side of [-1,1]) {
        fx.ribbon({
          name: 'clacks', at, dur: 0.17, segments: 6, head: ease.outCubic, tail: u => u*u,
          path: t => [x(hit)+r*0.22+reach*t, drift(hit)+side*r*(0.034+0.25*t), 0.06*k+side*0.24*k*t],
          width: u => 0.115*r*(1-u*u), taper: t => 1.25-t, color: ['core','accent'], glow: 0.12,
        });
      }
      fx.sound('hit', { at, volume: 0.32-0.04*i, pitch: 1.55+0.18*(i%2) });
    }
  };
}

export default defineEffect({
  id: 'trail.clattering-spoons', category: 'trail', title: 'Clattering spoons and tarnish trails',
  use: 'Place at the middle of a tabletop skid when two spoons knock together and leave dark streaks of tarnish.',
  find: {
    en: ['clattering spoons leaving tarnish streaks', 'spoons clacking together', 'tarnished silverware skid marks', 'cutlery scraping a table'],
    zh: ['汤匙碰撞留下氧化黑痕', '勺子叮当作响', '银器拖痕', '餐具刮过桌面'],
  },
  kind: 'trail', objects: ['lowerSpoon', 'upperSpoon'], events: ['hit.light'], timing: 'once', duration,
  extent: 2.78, extentMax: 3.55,
  params: {
    radius: { default: 1.04, min: 0.81, max: 1.28, about: 'Half the length of each spoon and the reach of its knock.' },
    travel: { default: 3.1, min: 2.35, max: 3.95, about: 'Distance scraped across the table.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of contacts along the scrape.' },
    spread: { default: 0.42, min: 0.22, max: 0.65, about: 'Distance each bowl rebounds after a clack.' },
    bowl: { default: 1, min: 0.82, max: 1.21, about: 'Breadth of the spoon bowls relative to their handles.' },
    width: { default: 0.22, min: 0.14, max: 0.32, about: 'Width of the tarnish left by the rims.' },
    linger: { default: 0.68, min: 0.46, max: 0.8, about: 'How late the streaks begin to recede.' },
    splay: { default: 0.48, min: 0.24, max: 0.76, about: 'Angle in radians through which the handles fan apart.' },
  },
  variants: {
    teaspoons: { about: 'Small teaspoons chatter rapidly, leaving narrow scratches.', speed: 1.24, params: { radius: 0.82, count: 4, width: 0.14, spread: 0.23 } },
    verdigris: { about: 'Old copper spoons drag a thick green patina across the table.', colors: ['#c38756','#1a6459','#65ecc6','#fff1d5'], params: { width: 0.32, linger: 0.8, bowl: 1.19 } },
    servingPair: { about: 'Large serving spoons knock twice in a wide slow sweep.', speed: 0.8, params: { count: 2, radius: 1.26, splay: 0.73, spread: 0.6, travel: 3.8 } },
    darkRain: { about: 'Raindrops patter down in a quick narrow scrape, leaving long dark tarnish trails on wet steel.', colors: ['#93b3cc','#2c4359','#c4eeff','#ffffff'], speed: 1.38, params: { count: 4, radius: 0.92, width: 0.17, spread: 0.26, linger: 0.79, splay: 0.34, travel: 2.8 } },
  },
  build: clatter(false), reduced: clatter(true),
});
