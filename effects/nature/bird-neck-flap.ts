import { defineEffect, keys } from '../../core/index.ts';
import { birdNeckFlap } from '../../shapes/bird-neck-flap.ts';

type BirdBuilder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function bird(fx: BirdBuilder, calm: boolean) {
  const { beats, amplitude, length, width, nod, crest, bill, flex } = fx.p as Record<'beats' | 'amplitude' | 'length' | 'width' | 'nod' | 'crest' | 'bill' | 'flex', number>;
  const energy = calm ? 0.22 : Math.min(1.15, Math.sqrt(fx.intensity));
  const phase = fx.rand.range(0, Math.PI * 2);
  const angle = (u: number) => phase + u * Math.PI * 2 * (calm ? 1 : Math.round(beats));
  const pose = (u: number) => energy * nod * Math.sin(angle(u) + 1.3);
  const common = {
    dur: 2, size: 1.52, glow: 0, facing: 'upright' as const,
    close: { size: keys([0, 1], [0.14, 1.04], [0.61, 0], [1, 0]) },
  };
  for (const cz of [-0.02, 0.02] as const) {
    fx.shape(birdNeckFlap, {
      ...common, name: 'comb', pos: [0, 0, cz * 1.52],
      color: 'accent', color2: 'secondary', color3: 'core',
      p: { piece: 0, nod: pose, crest },
    });
  }
  // Stacked rounded cheek and ruff slices sculpt the head and hackles in 3D while preserving the 2D profile.
  for (const [pz, pscale] of [[-0.072, 0.92], [-0.036, 0.975], [0, 1], [0.036, 0.975], [0.072, 0.92]] as const) {
    fx.shape(birdNeckFlap, {
      ...common, name: 'plumage', size: 1.52 * pscale, pos: [0, 0, pz * 1.52],
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { piece: 1, nod: pose },
    });
  }
  // The shorter lobe reverses first. Both lobes carry layered thickness and counter-swing gently in depth.
  for (const rear of [true, false]) {
    const beat = (u: number) => angle(u) + (rear ? 0.76 : 0);
    const travel = energy * amplitude * Math.min(1, length / 0.72) * (rear ? 0.63 : 1);
    const slices = rear ? ([-0.068, -0.036] as const) : ([0.036, 0.068] as const);
    const zAmp = energy * Math.min(0.03, amplitude * 0.08) * (rear ? -1 : 1);
    for (const [idx, wz] of slices.entries()) {
      fx.shape(birdNeckFlap, {
        ...common, name: rear ? 'backFold' : 'wattle',
        pos: u => [0, 0, (wz + zAmp * Math.sin(beat(u) + 0.4)) * 1.52],
        color: rear ? 'secondary' : 'accent', color2: rear ? 'accent' : 'secondary', color3: 'core',
        p: {
          piece: rear ? 2 : 3, nod: pose, breadth: width * (idx === (rear ? 0 : 1) ? 0.88 : 1),
          reach: u => length * (1 + energy * 0.088 * Math.cos(2 * beat(u) - 0.52)),
          swing: u => travel * Math.sin(beat(u)),
          curl: u => travel * flex * Math.cos(beat(u) + 0.3),
        },
      });
    }
  }
  // Recessed side plates taper the beak horizontally toward its pointed central ridge in 3D.
  for (const [bz, bscale] of [[-0.036, 0.84], [0, 1], [0.036, 0.84]] as const) {
    fx.shape(birdNeckFlap, {
      ...common, name: 'beak', pos: [0, 0, bz * 1.52],
      color: 'core', color2: 'primary', color3: 'secondary',
      p: { piece: 4, nod: pose, bill: bill * bscale },
    });
  }
  fx.shape(birdNeckFlap, {
    ...common, name: 'eye', pos: [0, 0, 0.082 * 1.52],
    color: 'accent', color2: 'secondary', color3: 'core',
    p: { piece: 5, nod: pose },
  });
  fx.sound('whoosh', {});
}

export default defineEffect({
  id: 'nature.bird-neck-flap',
  title: 'Bird neck flap oscillation',
  category: 'nature',
  use: 'Anchor the swinging wattle below the beak when a bird appears, hide the bird for your own sprite, and set a hold or stop the loop when the call ends.',
  find: {
    en: ['bird neck flap oscillation', 'rooster wattle jiggle', 'chicken throat wobble', 'swinging dewlap', 'gobbler neck skin', 'bird head bob'],
    zh: ['鸟颈肉垂摆动', '公鸡肉髯抖动', '鸡冠晃动', '鸟喉囊颤动', '火鸡脖子摆动'],
  },
  events: ['spawn'],
  timing: 'loop', duration: 2, release: 0.42,
  extent: 1.55, extentMax: 1.55,
  kind: 'deform', objects: ['comb', 'plumage', 'beak', 'eye'],
  params: {
    beats: { default: 4, min: 2, max: 6, about: 'Number of complete swings in two seconds, rounded to whole beats.' },
    amplitude: { default: 0.32, min: 0.12, max: 0.45, about: 'Sideways throw at the free end of the flap.' },
    length: { default: 0.72, min: 0.48, max: 0.86, about: 'Hanging length of the two lobes.' },
    width: { default: 0.195, min: 0.13, max: 0.26, about: 'Fullness of each fleshy fold.' },
    flex: { default: 0.46, min: 0.12, max: 0.76, about: 'Bend in the middle as the tip reverses.' },
    nod: { default: 0.046, min: 0.012, max: 0.08, about: 'Upward head bob that leads the swing.' },
    crest: { default: 0.93, min: 0.55, max: 1.04, about: 'Height of the scalloped comb.' },
    bill: { default: 1, min: 0.72, max: 1.42, about: 'Length of the pointed beak.' },
  },
  variants: {
    barnyard: { about: 'A scarlet comb and a brisk double chin for a barnyard call.', colors: ['#ffcf65', '#99392e', '#f43232', '#fff0bb'], params: { beats: 5, amplitude: 0.39, crest: 1.04 } },
    gobbler: { about: 'A broad, slow turkey wattle under a short crown.', colors: ['#5bbfc5', '#24446c', '#ef5475', '#ffe5b4'], params: { length: 0.86, width: 0.26, beats: 2, crest: 0.56 } },
    chick: { about: 'A small, quick flutter with a short bill for a young bird.', scale: 0.72, params: { length: 0.49, width: 0.14, bill: 0.74, beats: 6, amplitude: 0.18 }, parts: { comb: { off: true } } },
  },
  build(fx) { bird(fx, false); },
  reduced(fx) { bird(fx, true); },
});
