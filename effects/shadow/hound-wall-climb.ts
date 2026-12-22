import { defineEffect, fall, type Fx } from '../../core/index.ts';
import { houndCast, lanternWall } from '../../shapes/hound-wall-climb.ts';

type Control = 'height' | 'breadth' | 'lean' | 'climbTime' | 'paw' | 'tail' | 'softness' | 'courses' | 'pool' | 'flicker' | 'dust';

const TAU = Math.PI * 2;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

function build(fx: Fx<Control>) {
  const { height, breadth, lean, climbTime, paw, tail, softness, courses, pool, flicker, dust } = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const phase0 = fx.rand.angle();
  const tilt = fx.rand.range(-0.025, 0.025);
  const aim = fx.rand.range(-0.035, 0.035);
  const grain = fx.rand.range(0, 18);

  const climb = (u: number) => smooth((u - 0.08) / climbTime);
  const rise = (u: number) => (calm ? 0.74 + 0.26 * climb(u) : climb(u));
  const span = 0.64;
  const shift = (u: number) => span * rise(u);
  const angle = (u: number) => lean * (0.35 + 0.65 * rise(u)) + tilt + (calm ? 0 : 0.026 * Math.sin(u * 6.2 + phase0));
  const phase = (u: number) => phase0 + TAU * (calm ? 0.4 : 2.6) * rise(u);

  // Keep the foot of the wall on the floor while the light opens and shuts.
  const size = (u: number) => 2.4 * k * smooth(u / 0.12) * smooth((0.90 - u) / 0.18);
  const pos = (u: number): [number, number] => [0, 0.8 * size(u)];
  const stage = { size, pos, glow: 0 };

  const wallAim = (u: number) => angle(u) * 0.34;
  const wall = { pool, courses: Math.round(courses), aim: wallAim, grain, flicker: calm ? 0 : flicker };
  fx.shape(lanternWall, { ...stage, name: 'lamplight', color: 'primary', color2: 'secondary', color3: 'accent', p: wall });
  fx.shape(lanternWall, { ...stage, name: 'masonry', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...wall, seams: 1 } });

  const cast = { shift, scale: height * 0.6, breadth, lean: angle, aim, phase, paw, tail, blur: softness, pool, wallAim };
  fx.shape(houndCast, { ...stage, name: 'penumbra', color: 'secondary', color2: 'accent', p: { ...cast, fringe: 1 } });
  fx.shape(houndCast, { ...stage, name: 'hound', color: 'secondary', color2: 'primary', color3: 'accent', p: cast });

  fx.sprites({
    name: 'dust', sprite: 'mote', count: Math.round(dust * fx.intensity), emit: calm ? 1.4 : 2.3, at: 0.3, dur: calm ? 1.4 : 2.3,
    from: { shape: 'box', w: 1.1, h: 1.3, at: [0, 1.15] }, dir: Math.PI / 2, spread: 1.15,
    speed: [0.3, 1.05], gravity: 1.6, drag: 1.2, life: [0.7, 1.25], size: [0.05, 0.11],
    sizeOver: fall(0.18), alphaOver: fall(0.35), color: ['accent', 'primary', 'secondary'], glow: 0.6,
  });

  fx.sound('rise', { at: 0.06, pitch: 0.6, volume: 0.16 });
  fx.sound('step', { at: 0.58, pitch: 0.56, volume: 0.12 });
  fx.sound('step', { at: 1.22, pitch: 0.5, volume: 0.09 });
}

export default defineEffect({
  id: 'shadow.hound-wall-climb',
  title: 'Hound shadow climbs a lanternlit wall',
  category: 'shadow',
  use: 'Place at the foot of a wall when a low lantern throws a hound’s climbing shadow up the masonry.',
  find: {
    en: ['hound shadow climbing wall', 'dog shadow on lanternlit wall', 'climbing hound silhouette', 'long dog shadow on brick wall', 'lantern shadow of a hound'],
    zh: ['猎犬影子爬上墙', '灯笼照墙的狗影', '爬上砖墙的猎犬剪影', '墙上的长狗影'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 3.4,
  extent: 2.4,
  center: [0, 1.92],
  kind: 'shadow',
  objects: ['masonry'],
  params: {
    height: { default: 1.56, min: 1.2, max: 1.72, about: 'Final height of the cast hound in lamp radii.' },
    breadth: { default: 1, min: 0.82, max: 1.08, about: 'Width of the hound silhouette relative to its ordinary proportions.' },
    lean: { default: 0.1, min: -0.16, max: 0.16, about: 'Horizontal offset of the head from the paws in lamp radii.' },
    climbTime: { default: 0.58, min: 0.32, max: 0.7, about: 'Share of the scene spent scrambling up the wall.' },
    paw: { default: 0.13, min: 0, max: 0.22, about: 'How high each paw lifts to claw the wall; 0 holds the paws still.' },
    tail: { default: 0.22, min: 0, max: 0.38, about: 'How far the tail sweeps up behind the rump; 0 streams it straight back.' },
    softness: { default: 0.04, min: 0.015, max: 0.075, about: 'Spread of the half-shadow around the silhouette.' },
    courses: { default: 7, min: 4, max: 11, about: 'Number of brick courses caught in the lantern light.' },
    pool: { default: 0.76, min: 0.68, max: 0.84, about: 'Width of the lamplit wall relative to its height.' },
    flicker: { default: 0.2, min: 0, max: 0.7, about: 'Wavery flicker of the lantern light; 0 holds it steady.' },
    dust: { default: 14, min: 0, max: 28, about: 'Motes of brick dust shaken loose during the climb; 0 for none.' },
  },
  variants: {
    nightWatch: {
      about: 'A tall, narrow hound climbs slowly inside a slim pool of dim lamplight.',
      speed: 0.84, params: { height: 1.7, breadth: 0.84, pool: 0.69, climbTime: 0.68, flicker: 0.12 },
    },
    fierce: {
      about: 'A short broad hound scrambles up fast with its paws raised and tail swept high.',
      colors: ['#ffb04f', '#e0662e', '#fff0c2'], params: { height: 1.26, breadth: 1.07, climbTime: 0.34, paw: 0.22, tail: 0.38, lean: 0.16 },
    },
    candle: {
      about: 'A wide steady candle pool lights a plain plaster wall with the masonry seams hidden.',
      parts: { masonry: { off: true } }, params: { pool: 0.84, softness: 0.075, flicker: 0.05, breadth: 1.05 },
    },
    moonlit: {
      about: 'Pale cold moonlight picks the hound cleanly off the wall with a tight half-shadow.',
      colors: ['#a9d7ff', '#3d5ea8', '#eef9ff'], params: { softness: 0.015, flicker: 0, pool: 0.82, courses: 9 },
    },
    sepiaPortrait: {
      about: 'A hound shadow creeps up a tall sepia portrait canvas under a steady gallery lamp, with the masonry hidden.',
      colors: ['#f0d89e', '#b07a42', '#2f1d12'], speed: 0.9,
      parts: { masonry: { off: true } },
      params: { height: 1.7, breadth: 0.9, lean: 0.05, climbTime: 0.66, paw: 0.17, tail: 0.28, softness: 0.028, pool: 0.68, flicker: 0.05, dust: 6 },
    },
  },
  build,
  reduced: build,
});
