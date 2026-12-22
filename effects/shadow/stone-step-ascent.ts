import { defineEffect, keys } from '../../core/index.ts';
import { ASCENT_FLOOR_LIFT, ASCENT_MASONRY_DEPTH, ascentMasonry, ascentSky, ascentStone, ascentWalker } from '../../shapes/stone-step-ascent.ts';

function climb(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { count, rise, depth, wear, height, scarf, sun, steps } = fx.p as Record<'count' | 'rise' | 'depth' | 'wear' | 'height' | 'scarf' | 'sun' | 'steps', number>;
  const people = Math.round(count);
  const size = 3 * Math.sqrt(fx.intensity);
  const dur = 3.6;
  const open = keys([0, 0], [0.055, 0.83], [0.105, 1], [0.84, 1], [0.92, 0.64], [0.98, 0], [1, 0]);
  const span = (u: number) => size * open(u);
  // The stair flight is a solid block of masonry in space, its stepped profile extruded across the scene and
  // standing on the floor. The drawn slabs sit on its front face, the climbers walk out in front of it at their
  // own depths and the low sun stays behind the block. In flat hosts a solid's cutout is squashed by cos 30 and
  // shifted in `away` to line up with the drawn slabs, so the 2D picture keeps its exact place and size.
  const plan = ascentMasonry(rise, depth, wear);
  const lift = ASCENT_FLOOR_LIFT;
  const away = 2 * ((1 - Math.sqrt(0.75)) * lift + size * plan.shift);
  const front = (u: number) => (ASCENT_MASONRY_DEPTH / 2) * span(u);
  const face = (u: number) => front(u) - away;
  const phase = fx.rand.range(0, 1);
  fx.shape(ascentSky, {
    name: 'sun', dur, size: span, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    pos: u => [0, lift, -(front(u) + away + 0.4)],
    p: { radius: sun, drift: u => phase * 6.28 + u * (calm ? 0.2 : 2.5) },
  });
  fx.mesh({
    name: 'masonry', size: span,
    geometry: { kind: 'extrude', outline: plan.outline, depth: ASCENT_MASONRY_DEPTH },
    pos: [0, away, lift], color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.12,
    alpha: keys([0, 0], [0.088, 0], [0.104, 1], [0.836, 1], [0.851, 0], [1, 0]),
    fallback: 'none',
  });
  fx.shape(ascentStone, {
    name: 'steps', dur, size: span, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    pos: u => [0, lift, face(u) + 0.01], facing: [0, 0, 1],
    p: { rise, depth, wear },
  });
  const distance = calm ? 0.8 : steps;
  for (let i = 0; i < people; i++) {
    const lane = i / (people - 1) - 0.5;
    const start = 5.28 + lane * (7.98 - steps * 0.91) - distance * 0.5;
    const stature = height * (1 + 0.08 * lane + (fx.rand.range(0, 1) - 0.5) * 0.08);
    const tilt = 0.037 + fx.rand.range(0, 1) * 0.031;
    fx.shape(ascentWalker, {
      name: 'climbers', dur, size: span, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      // Upright cards fixed in the scene, spread across the width of the flight in front of its face.
      pos: u => [0, lift, face(u) + 0.02 + (0.5 - lane) * 0.16], facing: [0, 0, 1],
      p: {
        rise, height: stature, lean: tilt, scarf: scarf * (1 - 0.19 * lane),
        stride: u => start + distance * u,
      },
    });
  }
  fx.sound('hit', { at: 0.48, volume: 0.16 });
  fx.sound('hit', { at: 1.36, volume: 0.12 });
  fx.sound('hit', { at: 2.24, volume: 0.14 });
}

export default defineEffect({
  id: 'shadow.stone-step-ascent',
  title: 'Silhouettes climbing stone steps',
  category: 'shadow',
  use: 'Place at the middle of a stone stairway to show a party climbing toward the light.',
  find: {
    en: ['silhouettes climbing stone steps', 'hikers on stairs', 'climbing a stone staircase', 'backlit walkers ascending'],
    zh: ['人影登上石阶', '爬楼梯的剪影', '登山者', '逆光行人上台阶'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: 3.6,
  extent: 3,
  center: [0, ASCENT_FLOOR_LIFT],
  kind: 'figure',
  objects: ['masonry', 'steps', 'climbers'],
  params: {
    count: { default: 3, min: 2, max: 3, about: 'Number of walkers crossing the flight together.' },
    rise: { default: 0.082, min: 0.06, max: 0.098, about: 'Height gained on each successive slab.' },
    depth: { default: 0.245, min: 0.15, max: 0.31, about: 'Depth of the masonry under the steps.' },
    wear: { default: 0.75, min: 0.2, max: 1.4, about: 'Depth of chips and cracks in the stair edges.' },
    height: { default: 1, min: 0.84, max: 1.16, about: 'Height and build of the climbers.' },
    scarf: { default: 0.165, min: 0.08, max: 0.23, about: 'Length of each trailing scarf.' },
    sun: { default: 0.835, min: 0.55, max: 0.88, about: 'Radius of the backlighting sun.' },
    steps: { default: 3.6, min: 2.2, max: 4.2, about: 'How many treads each walker climbs during the crossing.' },
  },
  variants: {
    dusk: { about: 'A pair of hikers crosses a narrow ridge in the last orange light.', colors: ['#ff9251', '#462649', '#ffda82'], params: { count: 2, sun: 0.86, depth: 0.16 } },
    highPass: { about: 'A slow climb up steep ice-blue stairs with long scarves.', colors: ['#84cce3', '#253866', '#fbf2be'], speed: 0.8, params: { rise: 0.097, scarf: 0.22, steps: 2.4 } },
    sprint: { about: 'Two large runners hurry up low broad steps in green light.', colors: ['#69d2a4', '#1c4654', '#f8ea84'], speed: 1.4, params: { count: 2, rise: 0.062, height: 1.14, steps: 4.2, sun: 0.57 } },
    cloudGiant: { about: 'A giant walker silhouette strides across a pale cloud bank lit by a low warm sun.', colors: ['#f2e9dc', '#5c6684', '#ffc58a'], scale: 2.5, speed: 0.85, params: { count: 2, rise: 0.09, height: 1.16, scarf: 0.14, sun: 0.88, steps: 4.2 }, parts: { masonry: { off: true }, steps: { off: true } } },
  },
  build(fx) { climb(fx, false); },
  reduced(fx) { climb(fx, true); },
});
