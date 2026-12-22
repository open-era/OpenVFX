import { defineEffect, type Fx } from '../../core/index.ts';
import { foldingHerring, shoalShade } from '../../shapes/silver-shoal-fold.ts';

const halfTurn = Math.PI / 2;
const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t*t*(3 - 2*t);
};

function build(fx: Fx) {
  const { count, length, radius, spread, train, pace, flick, shadow } = fx.p as Record<
    'count' | 'length' | 'radius' | 'spread' | 'train' | 'pace' | 'flick' | 'shadow', number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(5, Math.round(count * k)));
  const calm = fx.reduced === true;
  const sweep = (u: number) => (0.5 - u) * (calm ? 1.8 : 3.6);
  const veil = (u: number) => smooth(u*8) * smooth((1-u)*8);
  const turn = fx.rand.range(-0.14, 0.14);
  const box = 3.6;
  if (shadow > 0) {
    fx.shape(shoalShade, {
      name: 'shadow', color: fx.recoloured('shadow') ? 'secondary' : 'dark',
      size: u => box*k*veil(u), p: { crossing: sweep, depth: shadow },
    });
  }

  // Measure distance along the middle lane. Offsetting the radius keeps the three
  // lanes nested through the hairpin, with the outside fish swimming faster.
  for (const lane of [1, -1, 0]) {
    const name = lane === 1 ? 'outerRank' : lane === -1 ? 'innerRank' : 'leaders';
    for (let i = 0; i < n; i++) {
      const offset = (i/(n-1) - 0.5)*train + lane*0.32 + fx.rand.range(-0.14,0.14);
      const r = radius + spread*(lane + fx.rand.range(-0.16,0.16));
      const phase = fx.rand.range(0, 2*Math.PI);
      const size = 1.24 * length * k * (lane === 0 ? 1 : 0.82) * fx.rand.range(0.88,1.09);
      const beat = (u: number) => Math.sin(phase + u*(calm ? 6 : 38));
      const distance = (u: number) => offset + (u - 0.5)*(calm ? 1.3 : pace);
      const angle = (u: number) => Math.max(-halfTurn,Math.min(halfTurn,distance(u)/radius));
      const x = (u: number) => 0.52 + turn + r*Math.cos(angle(u)) - Math.max(0,Math.abs(distance(u))-radius*halfTurn);
      const y = (u: number) => r*Math.sin(angle(u)) + 0.06*Math.sin(phase + 5*u);
      const bank = (u: number) => Math.pow(Math.cos(angle(u)), 4);
      const darkness = (u: number) => {
        const dy = Math.abs(y(u)/box);
        const dx = x(u)/box - sweep(u) + 0.12*y(u)/box - 0.36*dy*dy - 0.13*dy;
        return shadow*0.76*smooth((0.39 - Math.abs(dx) - 0.26*smooth(dy/0.76))/0.22);
      };
      fx.shape(foldingHerring, {
        name, pos: u => [k*x(u), k*y(u)], rot: u => angle(u)+halfTurn + flick*0.42*beat(u),
        size: u => size * veil(u) * smooth((x(u)+3.2)/1.15) *
          (lane < 0 ? 1 - 0.25*Math.cos(angle(u)) : 1),
        color: 'primary', color2: lane === 1 ? 'accent' : 'secondary', color3: 'core',
        p: { bank, beat: u => flick*beat(u)*(calm ? 0.2 : 1), shade: darkness },
      });
    }
  }
  fx.sound('whoosh', { at: 1.34, volume: 0.16, pitch: 0.67 });
}

export default defineEffect({
  id: 'water.silver-shoal-fold', category: 'water', title: 'Silver fish school folding',
  use: 'Place at an underwater turn where the leading fish double back above the approaching school.',
  find: {
    en: ['silver fish school folding', 'shoal doubling back', 'sardine hairpin turn', 'school of herring reversing direction'],
    zh: ['银色鱼群折返', '鱼群回转', '沙丁鱼群掉头', '鲱鱼群集体转弯'],
  },
  events: ['spell.cast'], timing: 'once', duration: 4, extent: 3.6, extentMax: 4,
  kind: 'flock', objects: [],
  params: {
    count: { default: 5, min: 3, max: 5, about: 'Number of fish in each of the three ranks.' },
    length: { default: 0.62, min: 0.4, max: 0.7, about: 'Half length of a leading fish from snout to tail.' },
    radius: { default: 1.24, min: 1.02, max: 1.58, about: 'Radius of the bend in the middle of the school.' },
    spread: { default: 0.59, min: 0.43, max: 0.71, about: 'Water between neighbouring lanes on the straight.' },
    train: { default: 5.86, min: 4.8, max: 6.8, about: 'Length of the formation along the middle lane.' },
    pace: { default: 11.2, min: 8.5, max: 13.5, about: 'Distance swum by the middle rank during the turn.' },
    flick: { default: 0.135, min: 0.05, max: 0.23, about: 'Sideways swing of the forked tails.' },
    shadow: { default: 0, min: 0, max: 1, about: 'Depth of the moving overhead shadow, 0 for none.' },
  },
  variants: {
    passingShadow: { about: 'A broad shadow sweeps across the fish and briefly darkens their scales.',
      params: { shadow: 1, pace: 9.4, radius: 1.46 }, colors: ['#a8c7d4','#325477','#577f98','#f2ffff'] },
    reefTurn: { about: 'A few large copper fish make a slow turn around a reef.',
      params: { length: 0.64, count: 3, spread: 0.7, radius: 1.55 }, speed: 0.78, colors: ['#ffbd69','#96465e','#ec7134','#fff7d4'] },
    baitBall: { about: 'A compact school of small blue baitfish snaps around a tight bend.',
      params: { length: 0.4, count: 5, radius: 1.03, spread: 0.43, train: 4.85, flick: 0.21 }, speed: 1.25,
      colors: ['#74ceed','#274574','#196ab9','#e4ffff'] },
    kelpRise: { about: 'A silver shoal banks steeply upward under drifting canopy shadow, scales tinted green by kelp light.',
      params: { length: 0.6, radius: 1.3, spread: 0.55, train: 6.1, pace: 9.4, flick: 0.11, shadow: 0.45 }, speed: 0.85,
      colors: ['#c4d2d6','#2b5747','#6fae92','#f2fbf7'],
      parts: { leaders: { rotation: -0.78 }, outerRank: { rotation: -0.78 }, innerRank: { rotation: -0.78 }, shadow: { rotation: -0.78 } } },
  },
  build, reduced: build,
});
