import { bump, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'shakes' | 'beat' | 'spray' | 'reach' | 'arc' | 'fall' | 'dropSize' | 'mist' | 'splashes' | 'light' | 'size';

// Seconds before the first shake: a little twitch of the ears, then the shaking starts.
const LEAD = 0.05;

/**
 * A wet dog shakes from the ears down to the tail. Each shake is one burst of droplets thrown outward from a point
 * that runs along the body, head first. Every drop flashes bright once on its way (it catches the window light) and
 * falls away on a short curve; a few land as small ripples on the floor.
 */
function shake(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const R = fx.p.size;
  const shakes = Math.round(fx.p.shakes);
  // Seconds from one shake to the next. A calm version spaces them out so nothing flickers.
  const rawBeat = fx.p.beat * (calm ? 1.6 : 1);
  const maxBeat = shakes > 1 ? (fx.duration - LEAD - 0.12) / (shakes - 1) : rawBeat;
  const beat = Math.min(rawBeat, maxBeat);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  // Soft themes blur a small mark, so a drop is drawn a little larger there.
  const body = 1 + 0.35 * fx.look.edge;
  // Where the spray starts on the body: from the ears (left) to the tail (right), a step per shake.
  const spot = (i: number): number => lerp(-0.62 * R, 0.62 * R, shakes > 1 ? i / (shakes - 1) : 0.5);
  const arc = fx.p.arc;
  // The centre of the sprayed fan swings from one side to the other, shake after shake, like the dog's body does.
  const facing = (i: number): number => (i % 2 === 0 ? 0 : Math.PI);
  const reach = fx.p.reach * (calm ? 0.6 : 1);
  const pull = 11 * fx.p.fall;

  for (let i = 0; i < shakes; i += 1) {
    const at = LEAD + i * beat;
    const origin = (r: number) => ({
      shape: 'arc' as const, r: r * R, a0: facing(i) - arc / 2, a1: facing(i) + arc / 2, at: [spot(i), 0.15] as [number, number],
    });

    // The shake itself: a ring that leaves the body, quick and thin, so the burst has something to go out from.
    if (flat) {
      fx.shape(solidRing, {
        name: 'wave', at, dur: 0.22, pos: [spot(i), 0.15], size: 1.3 * R, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0,
        p: { radius: ramp(0.35, 0.95, ease.outCubic), width: ramp(0.1 * chunk, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'wave', at, dur: 0.26, pos: [spot(i), 0.15], size: 1.3 * R * 1.2, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.7,
        alpha: fall(0.15, ease.out), p: { radius: ramp(0.3 / 1.2, 0.95 / 1.2, ease.outCubic), width: ramp(0.07 / 1.2, 0.015 / 1.2, ease.out) },
      });
    }

    // The drops. Their colour runs from the water's tone to white at the middle of their flight and back: that is the
    // flash of window light on a drop. They are drops, so they keep their size almost to the floor.
    fx.sprites({
      name: 'spray', sprite: 'drop', at, count: fx.p.spray * n, emit: 0.04, life: [0.45, 0.8], from: origin(0.4),
      speed: [4.5 * reach, 9 * reach], gravity: pull, drag: 1.3, size: [0.1 * fx.p.dropSize * body, 0.17 * fx.p.dropSize * body], aspect: [1.1, 1.5], rot: 'velocity',
      sizeOver: keys([0, 0.6], [0.1, 1], [0.7, 0.9], [1, 0]), alphaOver: flat ? undefined : fade(0.05, 0.25),
      color: ['primary', 'core', 'secondary', 'accent', 'accent'], glow: 0.7,
    });

    // The glints: tiny stars that flash on the outer drops while they are fast, then go.
    fx.sprites({
      name: 'glints', sprite: 'flare', at: at + 0.03, count: Math.ceil(fx.p.spray * 0.45) * n, emit: 0.06, life: [0.12, 0.3], from: origin(0.55),
      speed: [5 * reach, 9 * reach], gravity: pull, drag: 1.6, size: [0.06, 0.12], rot: [0, TAU], spin: [-4, 4],
      sizeOver: bump(0.3), alphaOver: flat ? undefined : fade(0.1, 0.5), color: ['core', 'accent', 'accent'], glow: 1,
    });
  }

  // The mist: the finest drops, hanging in the air a moment after the shaking. A soft effect only in the sense that its
  // marks are big and faint; the flat themes draw them solid and smaller.
  if (fx.p.mist >= 1) {
    fx.sprites({
      name: 'mist', sprite: 'puff', at: LEAD + 0.1, count: fx.p.mist * n, emit: Math.max(0.1, (shakes - 1) * beat), life: [0.4, 0.75],
      from: { shape: 'disc', r: 0.8 * R, at: [0, 0.1] }, speed: [0.5, 1.6 * reach], drag: 2.2, gravity: -0.5 * fx.p.fall,
      size: [0.14, 0.22], sizeOver: keys([0, 0.6], [0.4, 1.1], [1, 0]), rot: [0, TAU], alpha: 0.5, alphaOver: bump(0.3),
      color: ['accent', 'secondary'], glow: 0.35,
    });
  }

  // Drops landing: small ripples on the floor, at places picked once for the play, each a little after the last.
  const landings = Math.round(fx.p.splashes);
  for (let k = 0; k < landings; k += 1) {
    const x = (fx.rand.range(-1, 1) * 1.7 + (k % 2 === 0 ? 0.3 : -0.3)) * R;
    const y = fx.rand.range(-0.25, 0.1);
    const when = LEAD + 0.3 + k * 0.075 + fx.rand.range(0, 0.04);
    const s = fx.rand.range(0.22, 0.42);
    if (flat) {
      fx.shape(solidRing, {
        name: 'ripples', at: when, dur: 0.28, space: 'ground', pos: [x, y - 0.5], size: s * 1.2, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0,
        p: { radius: ramp(0.2, 0.9, ease.outCubic), width: ramp(0.18 * chunk, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'ripples', at: when, dur: 0.34, space: 'ground', pos: [x, y - 0.5], size: s * 1.5, color: 'primary', color2: 'core', color3: 'accent', glow: 0.5,
        alpha: keys([0, 0.7], [1, 0]), p: { radius: ramp(0.16, 0.72, ease.outCubic), width: ramp(0.13, 0.03, ease.out) },
      });
    }
  }

  // The window light: a slanting pool of pale light on the dog that stays while it shakes and goes out after. Soft
  // themes get its glow; every theme gets the light for hosts that have lighting.
  const span = LEAD + shakes * beat + 0.6;
  if (soft) {
    fx.shape(glow, {
      name: 'windowLight', at: 0, dur: span, pos: [-0.2 * R, 0.9 * R], size: [1.9 * R, 1.1 * R], rot: -0.55, color: 'core', color2: 'secondary', glow: 1,
      alpha: (u) => fx.p.light * 0.26 * keys([0, 0], [0.12, 1], [0.7, 1], [1, 0])(u), p: { power: 1.5 },
    });
  }
  fx.light({
    name: 'windowLight', dur: span, pos: [-0.8 * R, 2 * R], color: 'core', radius: 4.5 * R + 1.5,
    intensity: (u) => fx.p.light * 0.9 * keys([0, 0], [0.12, 1], [0.7, 1], [1, 0])(u),
  });

  if (!calm) fx.feel({ shake: 0.1 });
  fx.sound('whoosh', { at: LEAD, volume: 0.5, pitch: 1.2 });
  fx.sound('pop', { at: LEAD + 0.2, volume: 0.35 });
}

export default defineEffect({
  id: 'light.pets',
  title: 'Wet dog shake',
  category: 'light',
  kind: 'spray',
  objects: [],
  use: 'A pet shakes water off its coat: a dog climbing out of a pond or a bath. Play it on the animal when it comes out of water.',
  find: {
    en: ['wet dog shake', 'shake off water', 'water droplets', 'dog shaking', 'pet bath', 'dripping fur', 'splash spray', 'pond dock'],
    zh: ['湿狗抖水', '抖水', '水珠飞溅', '宠物洗澡', '水滴'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 1.2,
  extent: 5.2,
  extentMax: 9,
  params: {
    shakes: { default: 4, min: 2, max: 7, about: 'How many shakes the dog does from its ears to its tail. Rounded to a whole number.' },
    beat: { default: 0.11, min: 0.06, max: 0.2, about: 'Seconds between one shake and the next: small is a frantic shiver, large a slow body roll.' },
    spray: { default: 16, min: 6, max: 30, about: 'Drops thrown out by each shake.' },
    reach: { default: 1, min: 0.6, max: 1.4, about: 'How hard the drops are thrown, so how far the spray reaches.' },
    arc: { default: 6.28, min: 2.4, max: 6.28, about: 'How much of a circle each shake throws drops over, in radians: 6.28 a full ring, 2.4 a fan to one side that swings from shake to shake.' },
    fall: { default: 1, min: 0.3, max: 1.6, about: 'How strongly the drops curve down: low floats them out in long arcs, high drops them quickly.' },
    dropSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of each water drop: small is a fine spray, large heavy beads.' },
    mist: { default: 8, min: 0, max: 16, about: 'Puffs of fine mist that hang in the air after the shaking; 0 for none.' },
    splashes: { default: 5, min: 0, max: 8, about: 'Small ripples where drops land on the floor; 0 for none. Rounded to a whole number.' },
    light: { default: 1, min: 0.4, max: 1.6, about: 'Strength of the window light the drops catch.' },
    size: { default: 0.8, min: 0.5, max: 1.2, about: 'Size of the animal, as the radius of the shake in units: 0.8 suits a dog about a unit and a half long.' },
  },
  variants: {
    soapy: {
      about: 'A bath-time shake: pink and blue suds, big beads and a lot of mist.',
      colors: ['#7fd7ff', '#ff9bd2', '#fff2fb', '#ffffff'], params: { dropSize: 1.6, mist: 16, spray: 20 },
    },
    coatFoam: {
      about: 'Blue water splashes across the coat and leaves a cluster of white suds.',
      colors: ['#128ecd', '#44c3f4', '#b3f3ff', '#ffffff'],
      glow: 0.5, speed: 0.9, intensity: 2.6, scale: 1.5,
      params: {
        shakes: 6, beat: 0.06, spray: 6, reach: 0.6, arc: 2.4, fall: 0.85,
        dropSize: 0.92, mist: 16, splashes: 0, size: 0.78,
      },
      parts: {
        wave: { size: 0.32, colors: ['#daffff', '#ffffff', '#a1e7ff'] },
        glints: { off: true }, windowLight: { off: true },
        mist: { size: 3.25, colors: ['#ffffff', '#c1efff'] },
      },
    },
    muddy: {
      about: 'A muddy puddle shake: heavy brown drops that fall fast and no sparkle of light.',
      colors: ['#8a5a2b', '#5a3a1c', '#c89a63'], params: { fall: 1.6, dropSize: 1.4, reach: 0.8, light: 0.4 },
      parts: { glints: { off: true } },
    },
    shiver: {
      about: 'A quick shiver: many fast shakes of fine drops, thrown only to the side.',
      params: { shakes: 7, beat: 0.06, spray: 10, dropSize: 0.7, arc: 2.6, splashes: 2 },
    },
    drizzle: {
      about: 'A lazy slow shake that floats a wide fan of drops far across, lit by a bright window.',
      params: { shakes: 3, beat: 0.2, reach: 1.4, fall: 0.4, light: 1.6, spray: 22 },
    },
    wetHair: {
      about: 'Wet hair whipped side to side, spraying wide fans of sparkling water droplets and fine surf mist.',
      colors: ['#48c8ff', '#8ae6ff', '#d8f8ff', '#ffffff'],
      speed: 1.15,
      params: {
        shakes: 3, beat: 0.13, spray: 26, reach: 1.3, arc: 2.8, fall: 0.75,
        dropSize: 0.95, mist: 12, splashes: 0, light: 0.8, size: 0.65,
      },
      parts: { wave: { off: true } },
    },
    backlitSpray: {
      about: 'Fast droplets fan out through a shaft of light, softening it into a pale blue haze.',
      colors: ['#399edb', '#9fe2ff', '#75c4ef', '#ffedc2'],
      speed: 1.55, glow: 1.65,
      params: {
        shakes: 4, beat: 0.07, spray: 23, reach: 1.35, arc: 2.5, fall: 0.48,
        dropSize: 1.45, mist: 16, splashes: 0, light: 1.55, size: 0.9,
      },
      parts: {
        wave: { off: true }, glints: { off: true },
        mist: { size: 5.2, colors: ['#dbf6ff', '#79bce6'] }, windowLight: { size: 2.25 },
      },
    },
    birdSleet: {
      about: 'A bird shakes sleet from its feathers in quick side bursts that glitter in warm light.',
      colors: ['#77c5ff', '#c9ecff', '#70a7e3', '#e8faff'],
      scale: 0.95, speed: 1.12,
      params: {
        shakes: 4, beat: 0.085, spray: 19, reach: 1.04, arc: 2.4, fall: 1.5,
        dropSize: 0.86, mist: 0, splashes: 0, light: 1.6, size: 0.5,
      },
      parts: {
        wave: { off: true }, glints: { size: 2, colors: ['#fffce5', '#e6faff'] },
        windowLight: { size: 3.4, colors: ['#fff0be', '#ffda94'] },
      },
    },
    tinyBird: {
      about: 'A tiny bird ruffling wet feathers, scattering a small quick burst of fine sunlit water drops.',
      colors: ['#2ea8e8', '#68d4ff', '#ffd966', '#ffffff'],
      scale: 0.9,
      speed: 1.2,
      params: {
        shakes: 6, beat: 0.07, spray: 24, reach: 0.88, arc: 6.28, fall: 0.9,
        dropSize: 0.88, mist: 10, splashes: 3, light: 1.1, size: 0.52,
      },
    },
    backRipple: {
      about: 'A fast ripple in warm fur tones runs backward through the coat from the tail to the shoulders, shedding only a few tiny drops.',
      colors: ['#b8621a', '#ffd27a', '#ff9d2e', '#fff3d6'],
      reverse: true,
      glow: 2.4,
      stretch: [2.2, 1],
      params: {
        shakes: 6, beat: 0.17, spray: 6, reach: 0.7, arc: 2.4, fall: 0.9,
        dropSize: 0.6, mist: 0, splashes: 0, light: 1, size: 0.85,
      },
      parts: {
        glints: { off: true }, windowLight: { off: true }, spray: { density: 0.5, size: 0.8 },
        wave: { size: 2, colors: ['#ffd27a', '#ff9d2e', '#b8621a'] },
      },
    },
  },
  build(fx) {
    shake(fx, false);
  },
  reduced(fx) {
    shake(fx, true);
  },
});
