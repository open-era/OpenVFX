import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { bulbGnat } from '../../shapes/bulb-insects.ts';

type Param = 'count' | 'radius' | 'tilt' | 'trailLength' | 'trailWidth' | 'bulbSize' | 'post' | 'glow' | 'flicker';

/** Seconds of one complete orbit cycle. */
const DURATION = 6;
/** Height a view-space shape rides at to sit on the floor mesh in both the lit floor view (1) and 2D (0.866). */
const RIDE = 0.93;
/** Height of the bulb solid per bulbSize. */
const BULB_H = 0.62;
/** Share of its height where the glass bulb is widest. */
const BULB_MID = 0.55;

/** Standing lamp fixture, normalized height 1: stepped foot, slim stem, flared socket. */
const LAMP_PROFILE: readonly Vec2[] = [
  [0.27, 0.0], [0.28, 0.03], [0.22, 0.065], [0.12, 0.115], [0.07, 0.19],
  [0.052, 0.42], [0.044, 0.74], [0.05, 0.80], [0.085, 0.845], [0.09, 0.95], [0.06, 1.0],
];
/** Glass bulb solid, normalized height 1: narrow neck widening to a round globe and a soft crown. */
const BULB_PROFILE: readonly Vec2[] = [
  [0.10, 0.0], [0.13, 0.035], [0.22, 0.11], [0.33, 0.24], [0.40, 0.40],
  [0.42, 0.55], [0.39, 0.70], [0.31, 0.83], [0.18, 0.94], [0.0, 1.0],
];
const LAMP_SOLID = { kind: 'lathe' as const, profile: LAMP_PROFILE, segments: 16 };

interface Flyer {
  phase: number;
  roll: number;
  dir: number;
  turns: number;
  rFac: number;
  tilt: number;
  cosYaw: number;
  sinYaw: number;
  bob: number;
  bobPhase: number;
  beats: number;
  wingPhase: number;
  sizeFac: number;
}

function draw(fx: Fx<Param>, calm: boolean): void {
  const { count, radius, tilt, trailLength, trailWidth, bulbSize, post, glow: glowReach, flicker } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const playPhase = fx.rand.range(0, TAU);
  const close = {
    size: keys([0, 1], [0.12, 0.96], [0.44, 0]),
    alpha: keys([0, 1], [0.08, 1], [0.38, 0]),
  };

  const postH = post * k;
  const b = bulbSize * k;
  const bulbH = BULB_H * b;
  const bulbPos = postH;
  const H = RIDE * (bulbPos + BULB_MID * bulbH);
  const R = radius * k;
  const pulse = (u: number): number => 1 + flicker * 0.5 * Math.sin(TAU * 2 * u + playPhase);
  // The glass solid is built in floor-centred units with the stand, so a closing scale shrinks both together.
  const bulbSolid = {
    kind: 'lathe' as const, segments: 16,
    profile: BULB_PROFILE.map(([r, h]): Vec2 => [r * bulbH, bulbPos + h * bulbH]),
  };

  // Light pool on the floor under the stand, and the bulb's halo. The soft and flat themes each get one shape,
  // so a part always draws one item in every theme.
  const poolW = k * glowReach * (0.62 + 0.12 * post);
  const poolD = poolW * 0.4;
  if (flat) {
    fx.shape(disc, {
      name: 'lightPool', space: 'ground', pos: [0, 0, 0.012], size: [poolW, poolD],
      color: 'secondary', color2: 'primary', glow: 0.25,
      p: { radius: 0.88, hole: -0.1, bloom: 0.5 }, close,
    });
  } else {
    fx.shape(glow, {
      name: 'lightPool', space: 'ground', pos: [0, 0, 0.012], size: [poolW, poolD],
      color: 'secondary', color2: 'primary', alpha: 0.55, glow: 0.45,
      p: { power: 2.1, radius: 1 }, close,
    });
  }

  const haloSize = k * glowReach * (0.55 + 0.24 * bulbSize);
  if (flat) {
    fx.shape(burst, {
      name: 'halo', pos: [0, H, 0], size: u => haloSize * 1.02 * pulse(u),
      color: 'primary', color2: 'accent', glow: 0.4,
      p: { spikes: 10, inner: 0.32, sharp: 2.2, jitter: 0.3, radius: 0.92 }, close,
    });
  } else {
    fx.shape(glow, {
      name: 'halo', pos: [0, H, 0], size: u => haloSize * pulse(u),
      color: 'secondary', color2: 'primary', alpha: 0.62, glow: 0.6,
      p: { power: 2.5, radius: 1 }, close,
    });
  }

  // The standing lamp and the glowing globe: solid lathe meshes, upright on the floor.
  fx.mesh({
    name: 'lamp', geometry: LAMP_SOLID, pos: [0, 0, 0], size: postH,
    color: 'secondary', color2: 'primary', color3: 'accent',
    variation: 0, rim: 0.45, emissive: 0.12, fallback: 'none', close,
  });
  fx.mesh({
    name: 'bulb', geometry: bulbSolid, pos: [0, 0, 0], size: 1,
    color: 'core', color2: 'primary', color3: 'accent',
    variation: 0, rim: 0.55, emissive: 0.38, fallback: 'none', close,
  });
  fx.light({
    name: 'halo', pos: [0, H, 0], radius: 1.45 * glowReach * k,
    color: 'primary', intensity: u => 0.42 * k * pulse(u),
  });

  // Insects and their glowing trails circle the globe on inclined orbits in space.
  const n = Math.max(3, Math.round(count * Math.min(1, k) * (calm ? 0.75 : 1)));
  const trailSpan = trailLength * (calm ? 0.42 : 1);
  const trailW = trailWidth * (calm ? 0.75 : 1);
  const flyers: Flyer[] = [];
  for (let i = 0; i < n; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1;
    const yaw = i * 1.15 + fx.rand.range(-0.35, 0.35);
    flyers.push({
      phase: TAU * (i + 0.18 + 0.64 * fx.rand.next()) / n,
      roll: fx.rand.range(0, TAU),
      dir,
      turns: dir * (i === 2 ? 5 : 1),
      rFac: fx.rand.range(0.82, 1.05),
      tilt: tilt * fx.rand.range(0.76, 1.14),
      cosYaw: Math.cos(yaw),
      sinYaw: Math.sin(yaw),
      bob: (calm ? 0.025 : 0.05) * fx.rand.range(0.6, 1.1),
      bobPhase: fx.rand.range(0, TAU),
      beats: 7 + (i % 3),
      wingPhase: fx.rand.range(0, TAU),
      sizeFac: fx.rand.range(0.86, 1.16),
    });
  }
  const angleAt = (f: Flyer, u: number): number => calm
    ? f.phase + f.dir * 0.36 * Math.sin(TAU * u + f.roll)
    : f.phase + TAU * f.turns * u;
  const travelSign = (f: Flyer, u: number): number => calm
    ? f.dir * Math.cos(TAU * u + f.roll)
    : Math.sign(f.turns);
  const orbitPoint = (f: Flyer, a: number): Vec3 => {
    const r = f.rFac * R * (1 + 0.06 * Math.sin(3 * a + f.roll));
    const st = Math.sin(f.tilt), ct = Math.cos(f.tilt);
    const px = r * Math.cos(a);
    const pd = r * Math.sin(a) * ct;
    const y = H + r * Math.sin(a) * st + f.bob * Math.sin(2 * a + f.bobPhase);
    return [
      px * f.cosYaw - pd * f.sinYaw,
      y,
      px * f.sinYaw + pd * f.cosYaw,
    ];
  };
  for (const f of flyers) {
    fx.ribbon({
      name: 'trails', segments: 20, width: trailW * f.sizeFac,
      taper: s => 0.18 + 0.82 * Math.pow(s, 0.55),
      color: ['secondary', 'primary', 'accent', 'core'], glow: 0.9, close,
      path: (s, u): Vec3 => {
        const head = angleAt(f, u);
        const tail = head - f.dir * trailSpan * (1 - s);
        return orbitPoint(f, tail);
      },
    });
    const st = Math.sin(f.tilt), ct = Math.cos(f.tilt);
    fx.shape(bulbGnat, {
      name: 'insects',
      pos: (u: number): Vec3 => orbitPoint(f, angleAt(f, u)),
      rot: (u: number): number => {
        const a = angleAt(f, u);
        const sign = travelSign(f, u);
        const dx = -Math.sin(a) * f.cosYaw - Math.cos(a) * ct * f.sinYaw;
        const dy = Math.cos(a) * st;
        return Math.atan2(dy * sign, dx * sign);
      },
      size: 0.21 * k * f.sizeFac,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.35,
      p: { spread: u => calm
        ? 0.82 + 0.1 * Math.sin(TAU * u + f.wingPhase)
        : 0.66 + 0.34 * Math.sin(TAU * f.beats * u + f.wingPhase) },
      close,
    });
  }
  fx.sound('hum', { loop: true, pitch: calm ? 1.28 : 1.72, volume: calm ? 0.045 : 0.085 });
}

export default defineEffect({
  id: 'ambient.bulb-insect-trails',
  title: 'Insects circling a glowing bulb',
  category: 'ambient',
  use: 'Place at the foot of a standing lamp at dusk for a looping swarm of insects circling its glowing bulb with luminous trails.',
  find: {
    en: ['insects orbiting bulb glowing trails', 'bugs circling a light bulb with glowing trails', 'moths and gnats around a lamp light trails', 'glowing insect orbits around lamp'],
    zh: ['飞虫绕着灯泡发光轨迹', '昆虫围绕发光灯泡飞行', '绕灯飞虫发光尾迹', '灯泡周围的虫群'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  extent: 1.3,
  extentMax: 2.25,
  center: [0, 0.95],
  kind: 'trail',
  objects: ['lamp', 'bulb'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of insects circling the bulb at normal intensity.' },
    radius: { default: 0.74, min: 0.54, max: 0.95, about: 'Typical orbit radius around the bulb in units.' },
    tilt: { default: 0.55, min: 0.3, max: 0.9, about: 'How steeply the orbits tip out of the horizontal, in radians.' },
    trailLength: { default: 1.65, min: 0.75, max: 2.5, about: 'Angular length of each glowing trail behind its insect, in radians.' },
    trailWidth: { default: 0.12, min: 0.06, max: 0.17, about: 'Width of each glowing trail in units.' },
    bulbSize: { default: 1, min: 0.8, max: 1.25, about: 'Size of the glowing glass bulb and of its halo.' },
    post: { default: 1.15, min: 0.9, max: 1.4, about: 'Height of the lamp post from the floor to the bulb.' },
    glow: { default: 1, min: 0.65, max: 1.5, about: 'Reach of the bulb halo and of the pool of light on the floor.' },
    flicker: { default: 0.1, min: 0, max: 0.28, about: 'How much the bulb halo and floor light pulse; 0 for a steady glow.' },
  },
  variants: {
    mothNight: {
      about: 'Large pale moths drift on wide, high orbits with long lavender-gold trails.',
      colors: ['#cfc7ff', '#4a2a8c', '#ffe08a', '#fffdf2'],
      params: { count: 4, radius: 0.84, tilt: 0.68, trailLength: 1.9, trailWidth: 0.14, bulbSize: 1.15, glow: 1.2, flicker: 0.05 },
    },
    streetLamp: {
      about: 'A tall amber streetlight draws a low, wide ring of insects with short warm trails.',
      colors: ['#ffb347', '#6e2f12', '#ffe58a', '#fff7d6'],
      params: { post: 1.38, radius: 0.9, tilt: 0.32, trailLength: 1.05, trailWidth: 0.08, bulbSize: 0.9, glow: 1.35, flicker: 0.08 },
    },
    emberSwarm: {
      about: 'A dense red-hot swarm of small flies whips tightly around a dim bulb with long ember trails.',
      colors: ['#ff5a36', '#7a1020', '#ffb347', '#fff0c8'],
      params: { count: 6, radius: 0.58, tilt: 0.82, trailLength: 2.15, trailWidth: 0.06, bulbSize: 0.85, glow: 0.82, flicker: 0.25, post: 1.05 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
