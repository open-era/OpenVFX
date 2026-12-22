import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { hoppingBird, songbirdWing } from '../../shapes/bird-hop-flight.ts';

const duration = 1.92;
const jump = 0.13;
const land = 0.35;
const launch = 0.46;
const arc = (s: number) => 4 * s * (1 - s);
const phase = (u: number, a: number, b: number) => clamp01((u - a) / (b - a));

function build(fx: Fx) {
  const { size, hop, step, climb, reach, beats, span, grit } = fx.p as Record<
    'size' | 'hop' | 'step' | 'climb' | 'reach' | 'beats' | 'span' | 'grit', number>;
  const calm = fx.reduced;
  const travel = calm ? 0.48 : 1;
  const scale = size * fx.rand.range(0.965, 1.035) * Math.pow(fx.intensity, 0.2);
  const rhythm = fx.rand.range(0.95, 1.05) * beats * (calm ? 0.48 : 1);
  const stepX = step * travel;
  const hopping = (u: number) => phase(u, jump, land);
  const flying = (u: number) => phase(u, launch, 1);
  const open = (u: number) => ease.smooth(phase(u, land + 0.035, launch + 0.024));
  const beat = (u: number) => Math.cos(TAU * flying(u) * rhythm);
  const crouch = (u: number) => arc(phase(u, 0.05, jump)) + arc(phase(u, land, launch));
  const appear = (u: number) => ease.outCubic(phase(u, 0, 0.075));
  const radius = (u: number) => scale * appear(u) * (1 - 0.28 * flying(u)) * (1 - ease.smooth(phase(u, 0.795, 0.962)));
  const height = (u: number) => radius(u) * (1 - 0.19 * crouch(u) + 0.054 * arc(hopping(u)));
  const x = (u: number) => stepX * hopping(u) + travel * reach * flying(u) ** 1.27;
  const y = (u: number) => 0.48 * height(u) + travel * (hop * arc(hopping(u))
    + climb * flying(u) * (1.26 - 0.26 * flying(u)) + 0.064 * (1 - beat(u)));
  const pitch = (u: number) => travel * (0.12 * Math.sin(TAU * hopping(u))
    + open(u) * (0.36 - 0.21 * flying(u)) - 0.11 * crouch(u));

  // The shadow loses contact on the hop but comes back to the toes for the second push.
  const shade = (u: number) => scale * appear(u) * (1 - 0.5 * arc(hopping(u))) * (1 - ease.out(phase(u, launch, 0.68)));
  fx.shape(disc, {
    name: 'shadow', dur: duration, pos: u => [x(u), 0], size: [u => shade(u) * 0.65, u => shade(u) * 0.084],
    color: 'secondary', color2: 'secondary', alpha: 0.58, glow: 0, p: { radius: 0.88, hole: -0.1, bloom: 0 },
  });
  for (const at of [jump, launch]) {
    const kick = at === launch ? 1 : 0.56;
    fx.sprites({
      name: 'dust', at: at * duration, from: { shape: 'point', at: [x(at), 0.036] },
      sprite: 'mote', count: grit * kick * fx.intensity, life: [0.17, 0.39], size: [0.035, 0.075],
      dir: 2.1, spread: 1.04, speed: [0.62 * kick, 2.1 * kick], gravity: 4.4, drag: 1.7,
      color: ['accent', 'primary', 'secondary'], sizeOver: u => 1 - u * u, glow: 0.12,
    });
  }
  const pose = {
    dur: duration, pos: (u: number) => [x(u), y(u)] as const,
    size: [radius, height] as const, rot: pitch, glow: 0,
  };
  const wing = (u: number) => -0.05 + open(u) * (0.32 + (calm ? 0.48 : 1.01) * beat(u));
  fx.shape(songbirdWing, {
    ...pose, name: 'wings', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { angle: u => wing(u) + 0.64 * open(u), open, span: span * 0.9 },
  });
  fx.shape(hoppingBird, {
    ...pose, name: 'bird', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { tuck: u => 0.59 * arc(hopping(u)) + ease.out(phase(u, launch, launch + 0.1)),
      flick: u => 0.13 * crouch(u) - 0.17 * open(u) + 0.08 * arc(hopping(u)) },
  });
  fx.shape(songbirdWing, {
    ...pose, name: 'wings', color: 'secondary', color2: 'primary', color3: 'core',
    p: { angle: wing, open, span },
  });
  fx.signal('takeoff', launch * duration);
  fx.sound('hit', { at: land * duration, volume: 0.12, pitch: 1.75 });
  fx.sound('whoosh', { at: launch * duration, volume: 0.42, pitch: 1.65 });
}

export default defineEffect({
  id: 'nature.bird-hop-flight', category: 'nature', title: 'Bird hops and takes flight',
  use: 'Place at a songbird’s feet when it hops forward, touches down and flaps away to the upper right.',
  find: {
    en: ['bird hops and takes flight', 'single bird taking off', 'sparrow jumps then flies away', 'songbird hop and flutter'],
    zh: ['小鸟跳一下再起飞', '麻雀蹦跳后飞走', '一只小鸟振翅飞起'],
  },
  kind: 'figure', objects: ['wings', 'bird'], events: ['charge.release'],
  timing: 'once', duration, center: [1.26, 1.54], extent: 2.45, extentMax: 3.3,
  params: {
    size: { default: 1.15, min: 0.84, max: 1.46, about: 'Size of the bird at ground level.' },
    hop: { default: 0.69, min: 0.32, max: 1.16, about: 'Height of the first hop above the ground.' },
    step: { default: 0.94, min: 0.55, max: 1.34, about: 'Distance covered before the feet touch down.' },
    climb: { default: 2.77, min: 1.85, max: 3.57, about: 'Height gained after taking off.' },
    reach: { default: 2.4, min: 1.45, max: 3.03, about: 'Horizontal flight distance after takeoff.' },
    beats: { default: 3.2, min: 2, max: 4.1, about: 'Number of wing strokes during the climb.' },
    span: { default: 1, min: 0.78, max: 1.13, about: 'Length of the outstretched flight feathers.' },
    grit: { default: 8, min: 4, max: 16, about: 'Dust motes kicked up by the final push.' },
  },
  variants: {
    fledgling: { about: 'A small bird makes an outsized hop and flutters low to the ground.',
      params: { size: 0.85, hop: 1.02, climb: 1.95, beats: 4, span: 0.83 }, colors: ['#86bca9', '#275668', '#ffdc88'] },
    skylark: { about: 'A golden songbird springs almost vertically into a steep climb.',
      params: { step: 0.58, climb: 3.53, reach: 1.47, grit: 13 }, colors: ['#f6b449', '#72362d', '#fff1c5'] },
    glider: { about: 'A broad-winged bird crosses the ground in long, unhurried strokes.',
      params: { size: 1.36, step: 1.26, reach: 2.96, span: 1.12, beats: 2.1, hop: 0.38 }, speed: 0.82 },
    darkStreak: { about: 'A dark slate bird skims a low push and streaks off fast on broad, brisk wingbeats.',
      params: { size: 1.2, hop: 0.38, step: 0.68, climb: 3.12, reach: 2.8, beats: 2.15, span: 1.1, grit: 13 },
      colors: ['#151821', '#3a4050', '#6e778c'], speed: 1.35 },
  },
  build, reduced: build,
});
