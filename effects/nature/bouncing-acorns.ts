import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { acorn, oakLeaf } from '../../shapes/bouncing-acorns.ts';

// Flight time is measured in first-drop intervals. Each rebound loses the same
// fraction of velocity, so its height shrinks with the square of that fraction.
function flight(t: number, spring: number): number {
  if (t < 1) return 1 - t*t;
  let elapsed = t - 1;
  let velocity = spring;
  for (let j = 0; j < 3; j++) {
    if (elapsed < 2 * velocity) return elapsed * (2 * velocity - elapsed);
    elapsed -= 2 * velocity;
    velocity *= spring;
  }
  return 0;
}

function ripple(t: number): number {
  return t < 0 ? 0 : Math.sin(t*26) * Math.exp(-7*t);
}

export default defineEffect({
  id: 'nature.bouncing-acorns',
  title: 'Bouncing acorns on sunlit leaves',
  category: 'nature',
  use: 'Place at the leaf litter beneath a shaken oak as acorns patter down and rock to a stop.',
  find: {
    en: ['bouncing acorns on sunlit leaves', 'falling acorns', 'oak nuts bouncing', 'acorn drop', 'dappled oak leaves', 'autumn forest floor'],
    zh: ['橡果在阳光下的树叶上弹跳', '橡实落下', '橡果弹跳', '斑驳阳光', '秋日橡树叶'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.4, extent: 2.45, extentMax: 3.15, center: [0, 0.86],
  kind: 'debris', objects: ['leaves'],
  params: {
    count: { default: 3, min: 1, max: 5, about: 'Number of nuts dropping in sequence.' },
    radius: { default: 0.54, min: 0.38, max: 0.68, about: 'Size of the capped acorns in units.' },
    height: { default: 2.25, min: 1.25, max: 2.8, about: 'Height above the leaves from which each nut drops.' },
    spring: { default: 0.64, min: 0.34, max: 0.76, about: 'Fraction of falling speed returned by each bounce.' },
    spread: { default: 1.08, min: 0.78, max: 1.45, about: 'Distance from the middle to the outside landing spots.' },
    leafSize: { default: 1.02, min: 0.74, max: 1.28, about: 'Half length of the leaves cushioning each landing.' },
    sunlight: { default: 0.84, min: 0.28, max: 1, about: 'Strength of the moving sun patches, shell highlights and lit pollen.' },
    stagger: { default: 0.37, min: 0.16, max: 0.56, about: 'Seconds separating the first and last drops.' },
  },
  variants: {
    harvest: { about: 'A shower of small amber nuts over red autumn leaves.', colors: ['#ed7141','#822a32','#fbb536','#fff7aa'], params: { count: 5, radius: 0.4, spread: 1.43, stagger: 0.54 } },
    heavy: { about: 'One large acorn lands with a short, heavy bounce.', params: { count: 1, radius: 0.68, spring: 0.35, leafSize: 1.26 }, speed: 0.85 },
    moonlit: { about: 'Two silvery nuts skip high on a pair of blue leaves.', colors: ['#58a1ad','#343467','#a4caff','#effaff'], params: { count: 2, spring: 0.75, sunlight: 0.52, spread: 0.8 } },
    rooftop: { about: 'Acorns patter and ricochet off a bare hard roof with no leaf litter.', parts: { leaves: { off: true }, pollen: { colors: ['#e2ecf7','#9fb4c9'] } }, params: { count: 5, height: 1.8, spring: 0.76, stagger: 0.2, spread: 1.3 }, speed: 1.12 },
  },
  build(fx) {
    const { count, radius, height, spring, spread, leafSize, sunlight, stagger } = fx.p as Record<
      'count' | 'radius' | 'height' | 'spring' | 'spread' | 'leafSize' | 'sunlight' | 'stagger', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const total = Math.round(count);
    const duration = fx.duration;
    const gravity = fx.look.gravity;
    const rebound = calm ? spring*0.42 : spring;
    const leafColor = fx.recoloured('leaves') ? 'primary' : 'good';
    const shellColor = fx.recoloured('acorns') ? 'accent' : 'gold';
    const fade = (t: number) => ease.smooth(clamp01((duration - 0.1 - t) / 0.43));
    const nuts = Array.from({ length: total }, (_, i) => {
      const lane = total === 1 ? 0 : 2*i/(total-1) - 1;
      const x = lane*spread;
      const y = fx.rand.range(-0.09,0.09) + (i%2 ? -0.1 : 0.08);
      const r = radius*fx.rand.range(0.91,1.04) * Math.min(1, 4/total);
      const drop = height*fx.rand.range(0.84,1)*(calm ? 0.18 : 1);
      const start = 0.04 + (total === 1 ? 0 : stagger*i/(total-1));
      const interval = 0.4*Math.sqrt(drop/2.25) / Math.sqrt(Math.max(0.001, Math.abs(gravity))) * (calm ? 2 : 1);
      const land = start + interval;
      const slope = fx.rand.range(0.16,0.42)*(i%2 ? -1 : 1);
      const tilt = fx.rand.range(0.28,0.71)*fx.rand.sign();
      const phase = fx.rand.angle();
      const wind = (t: number) => 0.5*fx.look.wind*Math.min(interval, Math.max(0,t-start))**2;
      const offset = (t: number) => x + wind(t) + (calm ? 0 : (0.14*lane + 0.17*tilt)*clamp01((t-land)*1.6)*fade(t));
      const lift = (t: number) => {
        const age = Math.max(0, t-start)/interval;
        return drop * (gravity > 0 ? flight(age, rebound) : 1 + (gravity < 0 ? age*age : 0));
      };
      const dip = (t: number) => gravity <= 0 ? 0 : (calm ? 0.035 : 0.15) *
        (ripple(t-land) + rebound*ripple(t-land-2*interval*rebound));
      return { x, y, r, start, land, interval, slope, tilt, phase, offset, lift, dip };
    });

    for (const { x, y, slope, phase, dip, offset, lift } of nuts) {
      const unfurl = (u: number) => leafSize*k*ease.outCubic(clamp01(u*duration/0.26))*fade(u*duration);
      fx.shape(oakLeaf, {
        name: 'leaves', color: leafColor, color2: 'secondary', color3: fx.recoloured('leaves') ? 'accent' : 'gold',
        pos: u => [x*k, (y - 0.21*fade(u*duration) - dip(u*duration))*k],
        size: [unfurl, u => 0.77*unfurl(u)], rot: u => slope*(0.88 + dip(u*duration)),
        p: {
          light: sunlight, bend: u => dip(u*duration)*1.6, phase: u => phase + u*(calm ? 0.28 : 2.6),
          shade: u => 1/(1+3*lift(u*duration)), drift: u => (offset(u*duration)-x)/leafSize,
        },
      });
    }

    for (const { y, r, start, land, interval, tilt, offset, lift, dip } of nuts) {
      const width = (u: number) => r*k*ease.outCubic(clamp01((u*duration-start)/0.16))*fade(u*duration);
      fx.shape(acorn, {
        name: 'acorns', color: shellColor, color2: 'secondary', color3: 'core', p: { sheen: sunlight },
        pos: u => [k*offset(u*duration), k*(y + lift(u*duration) - dip(u*duration)) + 0.77*width(u)],
        size: [u => width(u)*(1 + dip(u*duration)), u => width(u)*(1 - dip(u*duration))],
        rot: u => tilt * (calm ? 0.5 : 1.35 - 2.2*clamp01((u*duration-start)/interval) +
          1.9*ease.out(clamp01((u*duration-land)/(2*interval*rebound))) + 2*dip(u*duration)),
      });
      if (gravity > 0 && land < duration-0.45) {
        fx.sprites({
          name: 'pollen', at: land, from: { shape: 'point', at: [k*offset(land),k*y] },
          sprite: 'mote', count: 8*fx.intensity, life: [0.25,0.44], size: [0.048*sunlight,0.096*sunlight],
          dir: Math.PI/2, spread: 2.9, speed: [1.4,3.5], gravity: 6, drag: 2, sizeOver: u => 1-u*u,
          color: ['core','accent','primary'], glow: 0.48,
        });
        fx.sound('hit', { at: land, volume: 0.22, pitch: 1.34 + tilt*0.24 });
        const tap = land + 2*interval*rebound;
        if (tap < duration-0.18) fx.sound('hit', { at: tap, volume: 0.11*rebound, pitch: 1.54 + tilt*0.2 });
      }
    }
  },
});
