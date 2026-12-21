import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { nestFish, nestStone } from '../../shapes/fish-pebble-nest.ts';

const turn = 2 * Math.PI;
const duration = 4.8;
const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

function build(fx: Fx) {
  const { count, radius, pebble, length, scatter, sweep, wag, wake } = fx.p as
    Record<'count' | 'radius' | 'pebble' | 'length' | 'scatter' | 'sweep' | 'wag' | 'wake', number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(count);
  const r = radius*k;
  const size = length*k;
  const start = fx.rand.range(0,turn);
  const stride = fx.rand.range(0,turn);
  const orbit = r * (1 - scatter);
  const pass = (u: number) => (u-0.075)/sweep;
  const angle = (u: number) => {
    const t = pass(u);
    const coast = Math.max(0,t-0.99);
    const travel = Math.min(t,0.99)+0.096*(1-Math.exp(-coast/0.096));
    return start + turn*(calm ? 0.17 : 1)*travel - Math.atan2(0.73*size,orbit);
  };
  const tuck = (u: number) => smooth((pass(u)-0.99)/0.18);
  const lane = (u: number) => orbit * (1 - (calm ? 0.1 : 0.66)*tuck(u));
  const beat = (u: number) => Math.sin(stride+turn*u*(calm ? 3 : 11));
  const show = (u: number) => smooth(u/0.07)*smooth((0.975-u)/0.11);

  // Each stone waits just inside the rim until the fish reaches its bearing.
  // A short tangential roll follows the shove, then it rocks back into place.
  for (let i = 0; i < n; i++) {
    const place = (i+0.5+fx.rand.range(-0.065,0.065))/n;
    const a = start + turn*place;
    const reach = r * fx.rand.range(0.975,1.025);
    const loose = orbit + (r-orbit)*fx.rand.range(-0.35,0.68);
    const approach = fx.rand.range(0.055,0.31);
    const from = calm ? reach*0.89 : loose;
    const twist = fx.rand.range(-0.48,0.48);
    const roll = fx.rand.range(0.55,1.55);
    const width = Math.min(pebble*k,3.45*r/n)*fx.rand.range(0.85,1.1);
    const contact = place - (calm ? 0.025 : approach)/turn;
    const push = (u: number) => smooth((pass(u)-contact+0.016)/0.098);
    const delay = fx.rand.range(0,0.033);
    // Each stone rests on the bed at its own relief height; the shove rolls it just off the
    // floor and back down, so the rim has real thickness in space as well as a readable top view.
    const seat = width*(0.12+0.20*Math.abs(twist)/0.48);
    const hop = width*(0.18+0.12*Math.abs(roll)/1.55);
    fx.shape(nestStone, {
      name: 'pebbles', space: 'ground', dur: duration,
      pos: u => {
        const t = push(u);
        const b = a - (calm ? 0.025 : approach)*(1-t);
        const d = from+(reach-from)*(t+0.14*Math.sin(Math.PI*t*2)*t);
        return [d*Math.cos(b),d*Math.sin(b),seat+hop*Math.sin(Math.PI*t)];
      },
      size: u => width*smooth((u-delay)/0.06)*smooth((0.99-u-delay)/0.095),
      rot: u => a+Math.PI/2+twist-(1-push(u))*roll*(calm ? 0.15 : 1),
      color: i%3 === 0 ? 'primary' : 'secondary', color2: i%3 === 0 ? 'secondary' : 'accent', color3: 'core',
      glow: 0, p: { depth: fx.rand.range(0.67,0.94), slant: fx.rand.range(-0.21,0.21) },
    });
  }

  // Paired bow waves follow the same curved lane as the fish. The outside
  // crest rakes the stones while the inside one tapers into the clear centre.
  const wakeEnd = 0.075 + 1.17*sweep;
  for (const side of [-1,1]) {
    fx.ribbon({
      name: 'wake', space: 'ground', dur: duration*wakeEnd, segments: 24,
      path: (s,t) => {
        const u = t*wakeEnd;
        const b = angle(u)+(s-0.46)*size*1.94/orbit;
        const d = lane(u)+side*size*(0.28+0.45*(1-s)+0.047*beat(u));
        // The bow wave is a crest lifted off the bed between the stones and the fish.
        const h = k*(0.16+0.10*Math.sin(Math.PI*s)+0.04*beat(u));
        return [d*Math.cos(b),d*Math.sin(b),h];
      },
      width: t => wake*k*show(t*wakeEnd)*(1-tuck(t*wakeEnd))*(calm ? 0.52 : 1),
      taper: s => Math.sin(Math.PI*s)**0.7,
      color: ['secondary','primary','core'], glow: 0.32,
    });
  }
  // The fish swims in the bed's water plane, hovering a hand's width above the stones,
  // with a gentle heave on each tail beat and a shallow dip as it tucks in.
  fx.shape(nestFish, {
    name: 'fish', space: 'ground', dur: duration,
    pos: u => [lane(u)*Math.cos(angle(u)),lane(u)*Math.sin(angle(u)),k*(0.46+0.07*beat(u)-0.08*tuck(u))],
    rot: u => angle(u)+Math.PI/2-0.12+(calm ? 0.06 : 0.68)*tuck(u),
    size: u => size*show(u), color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: { beat: u => wag*beat(u)*(calm ? 0.2 : 1), curl: Math.min(0.39,0.5*size/orbit), paddle: u => 0.23*beat(u) },
  });
  for (let j = 0; j < 4; j++) {
    fx.sound('hit', { at: duration*(0.075+sweep*(j+0.55)/4), volume: 0.09, pitch: 1.4+0.12*j });
  }
}

export default defineEffect({
  id: 'ambient.fish-pebble-nest', title: 'Fish sweeping pebbles into a nest', category: 'ambient',
  use: 'Place at the centre of a spawning bed as a fish clears the gravel into a circular rim.',
  find: {
    en: ['fish sweeping pebbles into circle', 'fish pushing stones into a ring', 'fish building a nest', 'spawning bed', 'clearing gravel with fins'],
    zh: ['鱼把卵石推成圆圈', '小鱼筑巢', '鱼鳍扫开砂砾', '环形产卵巢'],
  },
  events: ['water.splash'], timing: 'once', duration, extent: 2.55, extentMax: 3.15,
  kind: 'figure', objects: ['fish'], elemental: true,
  params: {
    count: { default: 12, min: 9, max: 14, about: 'Number of stones along the finished rim.' },
    radius: { default: 2, min: 1.65, max: 2.5, about: 'Radius of the cleared spawning bed.' },
    pebble: { default: 0.42, min: 0.29, max: 0.53, about: 'Half length of a loose stone before spacing it on the rim.' },
    length: { default: 1.02, min: 0.74, max: 1.18, about: 'Half length of the nesting fish including its tail.' },
    scatter: { default: 0.43, min: 0.32, max: 0.55, about: 'Fraction of the bed radius swept clear by the fish.' },
    sweep: { default: 0.68, min: 0.51, max: 0.74, about: 'Fraction of the play spent making one pass around the bed.' },
    wag: { default: 0.2, min: 0.08, max: 0.29, about: 'Sideways flex at the tip of the tail.' },
    wake: { default: 0.087, min: 0.044, max: 0.15, about: 'Width of the water displaced by each fin.' },
  },
  variants: {
    river: { about: 'A quick copper fish rolls a few large cobbles into a compact nest.', colors: ['#7dcac5','#446786','#ff893a'], params: { count: 9, pebble: 0.51, radius: 1.75, sweep: 0.54 } },
    lagoon: { about: 'A small bright fish clears fine gravel around a broad turquoise lagoon bed.', colors: ['#f6d48e','#338e98','#ff6681'], params: { count: 14, pebble: 0.32, radius: 2.46, length: 0.75 }, speed: 0.8 },
    flurry: { about: 'A broad tail beats hard and throws a strong wake through scattered stones.', params: { wag: 0.29, wake: 0.15, scatter: 0.54, length: 1.16 }, speed: 1.25 },
  },
  build, reduced: build,
});
