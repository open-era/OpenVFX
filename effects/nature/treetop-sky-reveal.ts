import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { crownDaylight, crownSpray } from '../../shapes/treetop-sky-reveal.ts';

type Controls = 'radius' | 'boughs' | 'leafSize' | 'fullness' | 'opening' | 'travel' | 'sun' | 'count' | 'sway';
const smooth = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'nature.treetop-sky-reveal', category: 'nature', title: 'Treetop leaves thinning to sky',
  use: 'Center above a forest path when the overhead canopy thins to reveal daylight between the branches.',
  find: {
    en: ['treetop leaves thinning to sky', 'looking up through trees', 'canopy opening to sunlight', 'foliage parting overhead', 'sky through the branches'],
    zh: ['树梢叶片渐疏露出天空', '仰望树冠', '树叶散开露出阳光', '枝叶间的天空', '林间天光'],
  },
  events: ['spawn'], timing: 'once', duration: 3, extent: 3.85, extentMax: 4.9,
  kind: 'sky', objects: ['sky'],
  params: {
    radius: { default: 2.05, min: 1.42, max: 2.55, about: 'Radius of the surrounding tree crowns in units.' },
    boughs: { default: 7, min: 5, max: 9, about: 'Number of branches leaning into the opening.' },
    leafSize: { default: 0.39, min: 0.32, max: 0.46, about: 'Length of each leafy spray relative to the crown diameter.' },
    fullness: { default: 1.04, min: 0.7, max: 1.25, about: 'Breadth of the individual leaf blades.' },
    opening: { default: 0.76, min: 0.52, max: 1, about: 'How much of the outer foliage thins after the inner leaves go.' },
    travel: { default: 1.38, min: 0.88, max: 1.75, about: 'Seconds for the clearing to spread across the canopy.' },
    sun: { default: 0.155, min: 0.08, max: 0.24, about: 'Sun radius relative to the patch of sky.' },
    count: { default: 21, min: 7, max: 42, about: 'Number of loose leaves tumbling through the opening.' },
    sway: { default: 0.09, min: 0.02, max: 0.22, about: 'Angular swing of the flexible twigs in radians.' },
  },
  variants: {
    summer: { about: 'Large green leaves frame a small blue opening on a still summer day.',
      colors: ['#419c50', '#164832', '#caeb71', '#fff9cd'], parts: { sky: { colors: ['#aadff9', '#388cdb', '#fff9da'] } },
      params: { boughs: 9, opening: 0.52, fullness: 1.23, sway: 0.03, travel: 1.7 } },
    autumnGust: { about: 'A brisk gust strips copper leaves from the branches around a large setting sun.',
      colors: ['#e75d25', '#77302a', '#ffbd3f', '#fff5bb'], parts: { sky: { colors: ['#ffd791', '#de694a', '#fff1bc'] } },
      params: { boughs: 6, opening: 1, travel: 0.92, count: 41, sun: 0.23, sway: 0.2 } },
    moonrise: { about: 'Thin violet branches reveal a little moon with just a few falling leaves.',
      colors: ['#6668be', '#262253', '#af93dd', '#e7faff'], parts: { sky: { colors: ['#594e93', '#171945', '#efffff'] } },
      params: { boughs: 5, radius: 1.65, leafSize: 0.33, count: 8, sun: 0.1, fullness: 0.76 }, speed: 0.82 },
  },
  build(fx) {
    const { radius, boughs, leafSize, fullness, opening, travel, sun, count, sway } = fx.p as Record<Controls, number>;
    const R = radius * Math.sqrt(fx.intensity);
    const start = fx.rand.angle();
    const calm = fx.reduced;
    const envelope = (u: number) => ease.outCubic(clamp01(u / 0.1)) * smooth((0.97-u)/0.17);
    const clear = (u: number) => smooth((u*fx.duration-0.38)/travel);
    fx.shape(crownDaylight, { name: 'sky', size: u => R*envelope(u)*(0.86+0.12*clear(u)),
      color: 'primary', color2: 'secondary', color3: fx.recoloured('sky') ? 'accent' : 'core', glow: 0,
      p: { sun, phase: start, drift: u => (calm ? 0 : 0.24)*(u-0.5) } });

    // The canopy is a tilted crown: foreshorten distant forks and paint them back to front.
    const n = Math.round(boughs);
    const crown = Array.from({ length: n }, (_, i) => {
      const angle = start + TAU*(i+fx.rand.range(-0.14,0.14))/n;
      const z = 0.29*Math.sin(angle+start)+fx.rand.range(-0.14,0.14);
      return { angle, z, bow: fx.rand.range(-0.14,0.14), fork: fx.rand.sign(), phase: fx.rand.angle() };
    }).sort((a,b) => a.z-b.z);
    for (const { angle, z, bow, fork, phase } of crown) {
      const scale = R/(1-0.21*z);
      const reach = (u: number) => scale*envelope(u);
      const drift = (u: number) => (calm ? 0 : sway)*Math.sin(6*u+phase);
      const rot = (u: number) => angle+Math.PI+bow+drift(u);
      const recoloured = fx.recoloured('leaves');
      fx.shape(crownSpray, { name: 'leaves', size: u => 0.91*reach(u), rot,
        pos: u => [reach(u)*(0.94*Math.cos(angle)+0.47*Math.cos(rot(u))),
          reach(u)*(0.94*Math.sin(angle)+0.47*Math.sin(rot(u)))],
        color: recoloured ? 'primary' : 'good', color2: 'secondary', color3: recoloured ? 'accent' : 'gold', glow: 0,
        p: { phase, fullness, progress: clear, fork, span: leafSize, opening, bend: u => bow+drift(u) } });
    }
    fx.field({ name: 'fallingLeaves', at: 0.44, emit: travel*0.82, life: [0.55,0.91], count: count*fx.intensity,
      from3d: { shape: 'box', at: [0,0.21*R,0.13*R], w: 1.18*R, h: 0.76*R, d: 0.78*R },
      sprite: 'shard', size: [0.023*R,0.049*R], aspect: [1.3,2.1], rot: [-3,3], spin: calm ? [-1,1] : [-6,6],
      speed: [0.04*R,0.27*R], tilt: 0.62, drag: 1.1, gravity: (calm ? 0.7 : 2.1)*R,
      flow: { strength: R*(calm ? 0.025 : sway), scale: 1.7, z: 0.12*R },
      sizeOver: u => smooth(u/0.13)*smooth((1-u)/0.41), color: ['accent','primary','secondary'], glow: 0 });
    fx.sound('wind', { at: 0.36, volume: 0.23, pitch: 0.95 });
  },
});
