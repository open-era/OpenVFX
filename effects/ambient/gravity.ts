import { defineEffect, ease, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { teaBubble, teaRipple, teaSphere } from '../../shapes/ambient-tea-sphere.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'amplitude'
  | 'radius'
  | 'travelSpeed'
  | 'spring'
  | 'damping'
  | 'shading'
  | 'wrinkleFreq'
  | 'tapSpacing'
  | 'rippleRings'
  | 'bubbles'
  | 'bubbleSize'
  | 'droplets';

// One slow cycle. 3 s is a whole number of drawings at 12 and 15 a second, and the sphere's wobble modes turn a
// whole number of times in it (3 and 2), so the loop closes.
const PERIOD = 3;
// The sphere inside its quad, as a share of the quad's half-size; the rest is room for bulge, inflation and wobble.
const SPHERE = 0.66;
// Seconds a bubble takes to climb from the rim to the middle.
const CLIMB = 1.7;
const GOLDEN = 2.399963;

/** Both versions share one builder; `calm` is the reduced-motion one: the sphere holds its shape, nothing sheds. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const spring = fx.p.spring;
  const damping = fx.p.damping;
  const wrinkleFreq = fx.p.wrinkleFreq;
  const inflate = 1 + (spring - 1) * 0.11;
  const liveR = R * inflate;
  const quad = R / SPHERE;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const flat = fx.look.solid > 0;
  const wobble = calm ? 0 : fx.p.amplitude;
  const shine = 0.6 + 0.4 * Math.min(spring, 1.6);
  // The play's own number decides which side the first tap lands on; the next ones follow the golden angle, so
  // taps never fall in the same place twice in a row.
  const side = fx.rand.next() * TAU;
  const taps = Math.max(1, Math.min(6, Math.round(PERIOD / fx.p.tapSpacing)));
  const nTaps = calm ? Math.min(taps, 2) : taps;
  const tapAt = (i: number): number => 0.2 + (i * PERIOD) / taps;
  const tapAngle = (i: number): number => side + i * GOLDEN;
  const phase = ramp(0, 1);
  // Seconds a ripple lives; higher damping cuts travel short, lower damping lets waves ring across the whole drop.
  const speed = fx.p.travelSpeed;
  const life = Math.max(0.55, Math.min((1.8 / speed) / Math.pow(damping, 0.55), 2.8));
  const lifeU = life / PERIOD;
  const rippleGap = 0.26 / (0.4 + 0.6 * wrinkleFreq);
  const rippleWidth = 0.056 * (0.5 + 0.5 * chunk) * (0.72 + 0.28 * spring);
  const dimplePeak = 0.065 * (0.55 + 0.45 * fx.p.amplitude) * (0.65 + 0.35 * spring);

  // ---- the halo: a soft light round the sphere in soft themes, a thin breathing line in flat ones
  const breathe = pulse(1);
  if (flat) {
    const haloSize = R * 1.68 * Math.max(0.9, inflate);
    fx.shape(solidRing, {
      name: 'halo', size: haloSize, pos: [0, 0, -0.05 * R], color: 'accent', color2: 'accent', glow: 0,
      p: { radius: (u) => (liveR * (1.22 + 0.05 * spring * breathe(u))) / haloSize, width: 0.035 * chunk },
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  } else {
    fx.shape(glow, {
      name: 'halo', size: R * (1.72 + 0.18 * inflate), pos: [0, 0, -0.05 * R], color: 'accent', color2: 'primary', glow: 1,
      alpha: (u) => 0.3 + 0.12 * breathe(u), p: { power: 1.6 }, close: { alpha: keys([0, 1], [0.5, 0]) },
    });
  }
  fx.light({ name: 'halo', color: 'primary', intensity: 0.7, radius: R * 3 });

  // ---- the sphere: it holds, trembling, and swells and bursts when stopped
  fx.shape(teaSphere, {
    name: 'sphere', size: quad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.35,
    p: { radius: SPHERE, wobble, phase, shade: fx.p.shading, solid: flat ? 1 : 0, shine, spring, wrinkleFreq },
    close: { size: keys([0, 1], [0.12, 1.05 + 0.04 * spring], [0.5, 0]) },
  });

  // ---- taps: each one a ripple across the sphere from a point on its rim, with a few drops shaken off there
  for (let i = 0; i < nTaps; i += 1) {
    const a = tapAngle(i);
    const at = tapAt(i);
    const tx = Math.cos(a) * SPHERE * inflate * 0.95;
    const ty = Math.sin(a) * SPHERE * inflate * 0.95;
    fx.shape(teaRipple, {
      name: 'ripples', at, size: quad, color: 'core', color2: 'accent', glow: 0.3,
      alpha: keys([0, 1], [lifeU * 0.55, 0.9], [lifeU, 0]),
      p: {
        radius: SPHERE, wobble, phase: (u) => (at / PERIOD + u) % 1, tapX: tx, tapY: ty,
        front: (u) => Math.min(u, lifeU) * PERIOD * speed, width: rippleWidth,
        rings: Math.round(fx.p.rippleRings), gap: rippleGap, solid: flat ? 1 : 0,
        dimple: keys([0, dimplePeak], [lifeU * 0.3, 0]), spring, wrinkleFreq, damping,
      },
      close: { size: keys([0, 1], [0.25, 0]) },
    });
    if (!calm) {
      const sparkKick = 0.72 + 0.28 * spring;
      fx.sprites({
        name: 'taps', at, sprite: 'spark', count: 5 * k, life: [0.18, 0.34],
        from: { shape: 'point', at: [tx * quad, ty * quad] },
        flight: { from3d: { shape: 'sphere', at: [tx * quad, ty * quad, 0], r: 0.07 * R }, dragZ: 4 * (0.5 + 0.5 * damping) },
        dir: a, spread: 1.1, speed: [0.5 * R * sparkKick, 1.3 * R * sparkKick], drag: 4 * (0.5 + 0.5 * damping),
        size: [0.04, 0.07], aspect: [1.5, 2.5], sizeOver: fall(0.3),
        color: ['core', 'accent'], glow: 1,
      });
    }
    fx.sound('pop', { at, volume: 0.25, pitch: 1.7 });
  }

  // ---- bubbles: each one climbs from the rim toward the middle through the 3D volume, wobbling a little
  const nBub = Math.round(fx.p.bubbles);
  const lifeB = CLIMB / PERIOD;
  const bubbleR = 0.19 * fx.p.bubbleSize * (0.6 + 0.4 * chunk) * Math.sqrt(R);
  for (let j = 0; j < nBub; j += 1) {
    const a = side + 1.7 + j * GOLDEN * 1.3;
    const at = 0.4 + (j * PERIOD) / nBub;
    const zSign = j % 2 === 0 ? 1 : -0.65;
    const climb = (u: number): number => ease.inOut(Math.min(1, u / lifeB));
    fx.shape(teaBubble, {
      name: 'bubbles', at, size: (u) => (bubbleR / 0.62) * keys([0, 0.2], [0.12, 1], [0.8, 1], [1, 0.25])(Math.min(1, u / lifeB)) * (u > lifeB ? 0 : 1),
      pos: (u) => {
        const c = climb(u);
        const r = liveR * (0.78 * (1 - c) + 0.04);
        const sway = 0.05 * R * Math.sin(TAU * 1.5 * Math.min(1, u / lifeB)) * (1 - c);
        const z = Math.sin(Math.PI * c) * 0.42 * liveR * zSign;
        return [Math.cos(a) * r - Math.sin(a) * sway, Math.sin(a) * r + Math.cos(a) * sway, z];
      },
      color: 'accent', color2: 'core', glow: 0.4, alpha: keys([0, 0], [0.1 * lifeB, 0.85], [lifeB * 0.8, 0.85], [lifeB, 0]),
      p: { inside: flat ? 0 : 0.3 }, close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- droplets: a few specks shaken loose now and then drift around the sphere in 3D space
  if (!calm) {
    const dropDrag = 0.6 * (0.4 + 0.6 * damping);
    fx.sprites({
      name: 'droplets', sprite: 'mote', rate: fx.p.droplets * fx.intensity, life: [0.8, 1.5],
      from: { shape: 'ring', r: liveR * 1.04 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: liveR * 1.04 }, dragZ: dropDrag, flowZ: 0.2 },
      speed: [0.1 * R, 0.4 * R], drag: dropDrag, orbit: [-0.25, 0.25], size: [0.04, 0.085],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.75, 1], [1, 0]),
      color: ['accent', 'primary'], glow: 0.5, close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- when stopped: the sphere swells, bursts into drops that fly out in 3D and hang, and a ring leaves its edge
  const popR = R * (1.35 + 0.1 * inflate);
  const popSize = popR * 1.18;
  if (flat) {
    fx.shape(solidRing, {
      name: 'pop', when: 'stop', dur: 0.26, size: popSize, color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(liveR / popSize, popR / popSize, ease.outCubic), width: ramp(0.09, 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'pop', when: 'stop', dur: 0.32, size: popSize, color: 'core', color2: 'accent', glow: 1, alpha: keys([0, 0.9], [1, 0]),
      p: { radius: ramp(liveR / popSize, (popR * 0.96) / popSize, ease.outCubic), width: ramp(0.1, 0.02, ease.outCubic) },
    });
  }
  const stopDrag = 2.6 * (0.65 + 0.35 * damping);
  fx.sprites({
    name: 'droplets', when: 'stop', at: 0.04, sprite: 'mote', count: (12 + fx.p.droplets * 3) * k, life: [0.35, 0.7],
    from: { shape: 'disc', r: liveR * 0.85 },
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: liveR * 0.85 }, dragZ: stopDrag },
    speed: [0.8 * R, 2.2 * R], drag: stopDrag, size: [0.05, 0.11 * Math.sqrt(R)], sizeOver: fall(0.3),
    color: ['core', 'accent', 'primary'], glow: 0.7,
  });

  fx.sound('rise', { volume: 0.4, pitch: 0.8 });
  fx.sound('pop', { when: 'stop', volume: 0.6, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.gravity',
  title: 'Weightless liquid sphere',
  category: 'ambient',
  kind: 'deform',
  objects: [],
  use: 'Something floats weightless: a drop of liquid hangs as a trembling sphere, gentle taps send ripples across it, and a bubble drifts toward its middle. Play it where the thing floats and stop it when gravity returns.',
  find: {
    en: [
      'zero gravity', 'weightless', 'floating liquid', 'water sphere', 'tea sphere', 'orbit', 'space station', 'floating drop',
      'levitation', 'microgravity', 'liquid ripple', 'floating bubble', 'surface deform', 'bulge', 'inflate', 'deflate', 'wrinkle',
    ],
    zh: ['零重力', '失重', '漂浮水球', '悬浮液体', '太空', '水滴涟漪', '微重力', '表面形变', '鼓包', '褶皱'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.6,
  attack: 0.5,
  extent: 2,
  // The halo and stop burst reach about 3.1 units at the largest radius and inflation.
  extentMax: 3.2,
  source: 'gravity/tea-sphere-in-orbit',
  params: {
    amplitude: { default: 1, min: 0, max: 2, about: 'Amplitude of the surface bulge, wobble and tap dents; 0 holds a smooth sphere, 2 sloshes deeply.' },
    radius: { default: 1, min: 0.5, max: 1.6, about: 'Radius of the sphere in units; 1 is about a character wide.' },
    travelSpeed: { default: 1, min: 0.5, max: 2, about: 'How fast ripples and travelling humps run across the surface; 2 is twice as fast.' },
    spring: { default: 1, min: 0.2, max: 2.2, about: 'Elastic tension and inflation; below 1 sags and deflates, above 1 swells taut with sharper rebounds.' },
    damping: { default: 1, min: 0.2, max: 2.4, about: 'How quickly travelling ripples and loose specks die out; 0.2 rings freely, 2.4 damps near the tap.' },
    shading: { default: 1, min: 0.3, max: 1.5, about: 'Depth of surface shading toward the rim and wrinkle creases; 1.5 gives deep relief, 0.3 an even body.' },
    wrinkleFreq: { default: 1, min: 0.5, max: 3, about: 'Spatial frequency of surface wrinkles, lobes and ripple bands; 0.5 gives broad humps, 3 fine creases.' },
    tapSpacing: {
      default: 1, min: 0.5, max: 3,
      about: 'Seconds between taps. A whole number of taps fits in 3 seconds, so 1 gives three, 0.5 six and 3 one.',
    },
    rippleRings: { default: 3, min: 1, max: 4, about: 'Rings in each ripple, the first leading and the others trailing; rounded to a whole number.' },
    bubbles: { default: 1, min: 1, max: 5, about: 'Bubbles climbing toward the middle at the same time; rounded to a whole number.' },
    bubbleSize: { default: 1, min: 0.5, max: 2, about: 'Size of the bubbles; 2 makes them twice as big.' },
    droplets: { default: 4, min: 0, max: 14, about: 'Specks shaken loose per second that hang near the sphere; 0 for none.' },
  },
  variants: {
    matcha: {
      about: 'Thick green matcha: a bigger, heavy sphere with a deep edge and slow, damped ripples.',
      colors: ['#9ad65a', '#3f7d2a', '#d9ff9a', '#f4ffe0'], params: { radius: 1.2, shading: 1.4, travelSpeed: 0.7, amplitude: 0.6, damping: 1.5 },
    },
    hibiscus: {
      about: 'A red hibiscus infusion with large bubbles and a fast, quick-tapped surface.',
      colors: ['#e0245e', '#8a1240', '#ff9ab8', '#fff0f4'], params: { bubbles: 3, bubbleSize: 1.5, tapSpacing: 0.6, travelSpeed: 1.5 },
    },
    mini: {
      about: 'A small bead of liquid that shivers fast, for a drop in a tight corner of the screen.',
      params: { radius: 0.55, amplitude: 1.5, travelSpeed: 1.6, rippleRings: 2, bubbleSize: 0.7, droplets: 1 }, volume: 0.7,
    },
    still: {
      about: 'A calm, clear sphere with one slow ripple at a time and no loose specks, for a quiet moment.',
      params: { amplitude: 0.3, tapSpacing: 3, travelSpeed: 0.6, droplets: 0, shading: 0.5, damping: 1.5 }, parts: { taps: { off: true } },
    },
    churning: {
      about: 'A shaken, sloshing sphere with rapid taps, many bubbles and a spray of specks.',
      params: { amplitude: 2, tapSpacing: 0.5, travelSpeed: 1.8, bubbles: 5, droplets: 14, damping: 0.45 }, shake: 0,
    },
    vapor: {
      about: 'A pale, soft cloud of water vapor floating weightless, with loose specks drifting off and no hard ripples.',
      colors: ['#cfe8f5', '#8fb8d0', '#c2e0f2', '#f2fbff'],
      params: { radius: 1.2, bubbles: 5, bubbleSize: 1.8, droplets: 10 },
      sounds: { pop: false },
      parts: {
        sphere: { off: true }, ripples: { off: true }, taps: { off: true }, pop: { off: true },
        // Keep the seeded drift paths, but replace each bubble with a diffuse puff.
        halo: { off: true },
        bubbles: { sprite: 'glow', size: 2.45, stretch: [1.08, 0.94], glow: 0.15 },
        droplets: { stretch: [1.04, 0.65], opacity: 0.8 },
      },
    },
    inflate: {
      about: 'An inflated, high-tension bulge swelling outward smoothly with bright specular shine.',
      colors: ['#ffb84d', '#b84a14', '#ffe599', '#fffbf0'],
      params: { radius: 1.45, spring: 2.2, amplitude: 0.5, damping: 0.6, shading: 0.55, wrinkleFreq: 0.5, droplets: 2 },
      parts: { ripples: { opacity: 0.45 } },
    },
    dentPop: {
      about: 'Sharp surface dents that dimple inward on each tap and snap back with brisk sparks.',
      colors: ['#ff5e3a', '#7d1822', '#ffd166', '#fff7e6'],
      params: { radius: 1.05, amplitude: 1.65, spring: 2, damping: 2.2, tapSpacing: 0.5, rippleRings: 1, travelSpeed: 1.7, droplets: 8 },
      parts: { halo: { off: true }, bubbles: { opacity: 0.35 } },
    },
    travellingHump: {
      about: 'Broad underdamped surface humps gliding smoothly across the body from edge to edge.',
      colors: ['#6b5bff', '#261782', '#9ef0ff', '#f2f6ff'],
      params: { radius: 1.15, amplitude: 1.8, travelSpeed: 1.9, damping: 0.25, spring: 1.3, rippleRings: 4, tapSpacing: 1.5, wrinkleFreq: 0.65, droplets: 2 },
      parts: { taps: { off: true }, halo: { off: true } },
    },
    wrinkle: {
      about: 'Fine high-frequency creases and tight ripple bands across a deeply shaded surface.',
      colors: ['#a875ff', '#3b1566', '#f2b8ff', '#fcf2ff'],
      params: { radius: 1.1, amplitude: 1.75, wrinkleFreq: 3, shading: 1.5, spring: 0.75, damping: 1.35, rippleRings: 4, bubbles: 2, droplets: 2 },
      parts: { halo: { off: true }, taps: { off: true } },
    },
    deflate: {
      about: 'A slack, low-tension surface sagging inward with heavy damping and muted ripples.',
      colors: ['#7a96ad', '#2c3d4f', '#b5c9d9', '#e6eff5'],
      params: { radius: 0.72, spring: 0.2, amplitude: 0.8, damping: 2.4, travelSpeed: 0.55, shading: 1.35, wrinkleFreq: 1.8, droplets: 0, bubbles: 1, bubbleSize: 0.6 },
      parts: { halo: { off: true }, taps: { off: true } },
      speed: 0.75,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
