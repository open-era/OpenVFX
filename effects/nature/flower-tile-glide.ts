import { clamp01, defineEffect, ease, keys, TAU, type Fx, type SimIo, type Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { blossom, stem, tileFloor } from '../../shapes/gliding-flower.ts';

type Params = 'span' | 'size' | 'petals' | 'lift' | 'tile' | 'glide' | 'trail' | 'shed' | 'bob' | 'wakeWidth';

interface Shed {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  spin: number;
  size: number;
  aspect: number;
  age: number;
  life: number;
  color: 'core' | 'primary' | 'accent';
  settled: boolean;
}

interface Flight {
  petals: Shed[];
  next: number;
  left: number;
  interval: number;
}

/** One flower gliding across a tiled floor: the floor lights under it, a wake trails in space, petals are shed. */
function glide(fx: Fx<Params>, calm: boolean): void {
  const { span, size, petals, lift, tile, glide: glideTime, trail, shed, bob, wakeWidth } = fx.p as Record<Params, number>;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const R = size * k;
  const liftY = lift * k;
  const bobA = (calm ? bob * 0.3 : bob) * k;
  const weave = calm ? 0 : 0.12 * k;
  const phase = fx.rand.angle();
  const twist = fx.rand.range(-0.4, 0.4) + phase;

  // The glide: a graceful cross of the floor strip from -span to +span, settling at the far end.
  const gStart = calm ? 0 : 0.12;
  const gTime = calm ? D * 0.82 : glideTime;
  const gEnd = gStart + gTime;
  const sAt = (t: number): number => clamp01((t - gStart) / gTime);
  const xOf = (s: number): number => (calm ? span * 0.5 * (ease.smooth(s) - 0.5) : span * (2 * ease.smooth(s) - 1));
  const yOf = (s: number): number => liftY + bobA * Math.sin(TAU * 1.5 * s + phase);
  const zOf = (s: number): number => weave * Math.sin(TAU * 1.1 * s + phase * 1.7);
  const sway = (s: number): number => (calm ? 0.05 : 0.11) * Math.sin(TAU * 1.4 * s + phase + 0.8);
  const bend = (s: number): number => (calm ? -0.24 : -0.42) + (calm ? 0.08 : 0.14) * Math.sin(TAU * 1.4 * s + phase + 2.1);
  // The plant appears out of its heart and folds back into it at the end.
  const env = (t: number): number => ease.outCubic(clamp01(t / 0.16))
    * (1 - ease.inCubic(clamp01((t - (gEnd - 0.02)) / 0.26)));

  const tileSw = span + 0.45;
  const tileSh = 0.62;
  const nx = Math.max(2, Math.round((2 * tileSw) / tile));
  const tw = (2 * tileSw) / nx;
  const ny = Math.max(1, Math.round((2 * tileSh) / tile));
  const th = (2 * tileSh) / ny;
  const floorHw = tileSw + 0.16;
  const floorHh = tileSh + 0.16;
  const hh = floorHh;
  const arriveU = clamp01(gEnd / D);
  const litCurve = keys(
    [0, 0.85],
    [Math.max(0, arriveU - 0.06), 1],
    [Math.min(0.9, arriveU + 0.08), 0.6],
    [Math.min(0.97, arriveU + 0.28), 0],
    [1, 0],
  );

  // --- Tiled floor on the ground plane, lighting under the flower and trailing behind it.
  fx.shape(tileFloor, {
    name: 'tiles', space: 'ground', dur: D, size: [floorHw, floorHh],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.25,
    alpha: keys([0, 0], [0.05, 1], [0.74, 1], [0.93, 0], [1, 0]),
    p: {
      nx, ny, tw: tw / hh, th: th / hh, sw: tileSw / hh, sh: tileSh / hh, asp: floorHw / hh, gap: 0.05,
      headX: (u: number): number => xOf(sAt(u * D)) / hh,
      headY: (u: number): number => -zOf(sAt(u * D)) / hh,
      reach: (1.7 * R) / hh, wake: (trail * k) / hh,
      lit: litCurve,
    },
  });

  // --- Soft pool of light on the floor under the flower (soft themes; flat themes draw it on the tiles themselves).
  if (fx.look.solid === 0) {
    fx.shape(glow, {
      name: 'glow', space: 'ground', dur: D,
      pos: (u: number): Vec3 => {
        const s = sAt(u * D);
        return [xOf(s), -zOf(s), 0.03];
      },
      size: (u: number): number => 0.55 * R * env(u * D),
      color: 'accent', color2: 'core', glow: 0.5,
      p: { radius: 1, power: 3 },
    });
  }

  // --- Wake ribbon behind the flower in space: a glowing band at its height, weaving in depth with it.
  const trackLen = calm ? span * 0.5 : span * 2;
  const trailFrac = Math.min(0.85, (trail * k) / Math.max(0.2, trackLen));
  const wakeEnv = keys([0, 0], [0.05, 1], [0.52, 1], [0.66, 0.85], [0.86, 0], [1, 0]);
  const headOf = (u: number): number => sAt(u * D);
  const tailOf = (u: number): number => clamp01(headOf(u) - trailFrac * Math.min(1, wakeEnv(u) * 1.25));
  fx.ribbon({
    name: 'wake', dur: D, segments: 28,
    path: (s: number): Vec3 => [xOf(s), yOf(s) - 0.4 * k, zOf(s)],
    head: headOf, tail: tailOf,
    width: (u: number): number => wakeWidth * k * wakeEnv(u),
    taper: (q: number): number => Math.pow(clamp01(q), 0.35) * (0.5 + 0.5 * q),
    color: ['secondary', 'accent', 'core'],
    glow: 0.8,
  });

  // --- Stem and leaves, a plane just behind the front bloom; it folds with the plant and trails its base.
  const stemGeom = (u: number) => {
    const t = u * D;
    const s = sAt(t);
    const e = env(t);
    const head = yOf(s);
    const top = head - 0.02 * k * e;
    const bot = head - (head - 0.08 * k) * e;
    return { x: xOf(s), y: (top + bot) / 2, z: zOf(s) - 0.07 * k * e, halfH: Math.max(0, (top - bot) / (2 * 0.86)), e, s };
  };
  fx.shape(stem, {
    name: 'stem', dur: D, facing: 'upright',
    pos: (u: number): Vec3 => {
      const g = stemGeom(u);
      return [g.x, g.y, g.z];
    },
    size: [
      (u: number): number => 0.52 * k * stemGeom(u).e,
      (u: number): number => stemGeom(u).halfH,
    ],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.1,
    p: { bend: (u: number): number => bend(sAt(u * D)) },
  });

  // --- Back petals (outer ring only), set behind the stem plane so the head has depth.
  const petalCount = Math.max(3, Math.round(petals));
  fx.shape(blossom, {
    name: 'flower', dur: D, facing: 'upright',
    pos: (u: number): Vec3 => {
      const t = u * D;
      const s = sAt(t);
      return [xOf(s), yOf(s), zOf(s) - 0.07 * k * env(t)];
    },
    size: (u: number): number => 1.1 * R * env(u * D),
    rot: (u: number): number => sway(sAt(u * D)),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.12,
    p: { petals: petalCount, open: 0.68, radius: 1, twist: twist + Math.PI / petalCount, inner: 0, heart: 0.24 },
  });

  // --- Shed petals, stepped in space above the tiles and settling on the floor as the flower passes.
  const shedTotal = Math.max(1, Math.round(shed * fx.intensity));
  const emitStart = calm ? 0.1 : gStart + 0.04;
  const emitEnd = Math.min(gStart + gTime * 0.82, D - 0.95);
  const interval = Math.max(0.02, (emitEnd - emitStart) / shedTotal);
  const landY = (io: SimIo): number => (io.floor ? io.floor.y : 0.045 * k);
  fx.sim<Flight>({
    name: 'petals', facing: 'upright',
    init: (): Flight => ({ petals: [], next: emitStart, left: shedTotal, interval }),
    step(state, dt, t, rng, io) {
      const g = 2.6 * k * io.gravity;
      const fy = landY(io);
      for (const p of state.petals) {
        p.age += dt;
        if (p.age < p.life) {
          if (!p.settled) {
            p.vy -= g * dt;
            p.vx += io.wind * dt;
            const drag = Math.exp(-1.5 * dt);
            p.vx *= drag;
            p.vz *= drag;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            p.rot += p.spin * dt;
            if (p.y <= fy) {
              p.y = fy;
              if (io.floor && p.vy < -0.4 && io.floor.bounce > 0.05) {
                p.vy = -p.vy * io.floor.bounce;
                p.vx *= io.floor.friction;
                p.vz *= io.floor.friction;
              } else {
                p.vy = 0;
                p.vx *= 0.8;
                p.vz *= 0.8;
                p.settled = true;
              }
            }
          } else {
            p.vx += io.wind * dt;
            const drag = Math.exp(-2.4 * dt);
            p.vx *= drag;
            p.vz *= drag;
            p.x += p.vx * dt;
            p.z += p.vz * dt;
            p.spin *= Math.exp(-3 * dt);
            p.rot += p.spin * dt;
          }
        }
      }
      if (state.petals.length > 0) state.petals = state.petals.filter((p) => p.age < p.life);
      if (!io.stopped && state.left > 0 && t >= state.next) {
        state.left -= 1;
        state.next += state.interval;
        if (rng.next() <= io.density) {
          const s = sAt(t);
          const a = rng.angle();
          const rad = R * rng.range(0.15, 0.75);
          const pick = rng.next();
          const life = rng.range(0.55, 0.9);
          const petal: Shed = {
            x: xOf(s) + Math.cos(a) * rad,
            y: yOf(s) + Math.sin(a) * rad * 0.75,
            z: zOf(s) + 0.07 * k + rng.range(-0.04, 0.12) * k,
            vx: rng.range(-0.6, -0.1) * k,
            vy: rng.range(-0.1, 0.5) * k,
            vz: rng.range(-0.3, 0.35) * k,
            rot: rng.angle(),
            spin: rng.range(-3.2, 3.2),
            size: k * rng.range(0.06, 0.09),
            aspect: rng.range(1.35, 1.75),
            age: 0,
            life,
            color: pick < 0.55 ? 'accent' : pick < 0.85 ? 'primary' : 'core',
            settled: false,
          };
          state.petals.push(petal);
        }
      }
    },
    draw(state, pen) {
      for (const p of state.petals) {
        const sc = ease.outCubic(clamp01(p.age / 0.07)) * clamp01((p.life - p.age) / 0.26);
        if (sc > 0.04) {
          pen.mark({
            x: p.x, y: p.y, z: p.z, size: p.size * sc, sprite: 'petal',
            color: p.color, alpha: 1, rot: p.rot, aspect: p.aspect, glow: 0.35,
          });
        }
      }
    },
  });

  // --- Front bloom, the main flower head, in front of the back petals and the stem.
  fx.shape(blossom, {
    name: 'flower', dur: D, facing: 'upright',
    pos: (u: number): Vec3 => {
      const t = u * D;
      const s = sAt(t);
      return [xOf(s), yOf(s), zOf(s) + 0.07 * k * env(t)];
    },
    size: (u: number): number => R * env(u * D),
    rot: (u: number): number => sway(sAt(u * D)),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3,
    p: { petals: petalCount, open: 0.68, radius: 1, twist, inner: 1, heart: 0.24 },
  });

  fx.light({
    name: 'glow', color: 'accent', pos: [0, 0.3, 0], radius: 2.6 * k,
    intensity: keys([0, 0], [0.1, 0.7], [0.52, 0.95], [0.66, 0.6], [0.86, 0], [1, 0]),
  });

  fx.sound('whoosh', { at: calm ? 0.05 : 0.12, volume: 0.18, pitch: 1.25 });
  fx.sound('sparkle', { at: gStart + gTime * 0.45, volume: 0.26 });
  fx.sound('shimmer', { at: calm ? 1.4 : gEnd, volume: 0.2, pitch: 1.1 });
}

export default defineEffect({
  id: 'nature.flower-tile-glide',
  title: 'Flower glide across tiles',
  category: 'nature',
  use: 'Place over a tiled floor strip to send an upright flower gliding across it, lighting each tile as it passes and shedding petals behind it.',
  find: {
    en: ['flower glides across tiles', 'gliding blossom on tiled floor', 'floating flower over floor tiles', 'petals trailing across floor'],
    zh: ['花朵滑过瓷砖', '花飘过地砖', '花朵滑行地砖', '花瓣滑过地面'],
  },
  events: ['level.start', 'dash'],
  timing: 'once',
  duration: 2.5,
  extent: 2.4,
  extentMax: 2.95,
  elemental: true,
  kind: 'trail',
  objects: ['flower', 'stem', 'tiles'],
  params: {
    span: { default: 1.75, min: 1.1, max: 2.25, about: 'Half-length of the glide track across the tiles.' },
    size: { default: 0.48, min: 0.36, max: 0.6, about: 'Radius of the flower head.' },
    petals: { default: 6, min: 5, max: 9, about: 'Petals around the blossom, rounded to a whole number.' },
    lift: { default: 0.86, min: 0.72, max: 1.0, about: 'Height of the flower head above the tiles.' },
    tile: { default: 0.55, min: 0.4, max: 0.8, about: 'Size of a floor tile in world units.' },
    glide: { default: 1.2, min: 0.8, max: 1.45, about: 'Seconds the flower takes to cross the tiles.' },
    trail: { default: 1, min: 0.5, max: 1.6, about: 'Length of the wake and tile glow behind the flower.' },
    shed: { default: 20, min: 6, max: 32, about: 'Petals shed along the glide.' },
    bob: { default: 0.03, min: 0, max: 0.06, about: 'Gentle vertical bob of the flower; 0 for none.' },
    wakeWidth: { default: 0.32, min: 0.18, max: 0.44, about: 'Width of the glowing wake ribbon behind the flower.' },
  },
  variants: {
    slowWaltz: {
      about: 'A large, slow flower drifts across wide tiles with a long glowing wake.',
      colors: ['#ff9ec4', '#7a3b8f', '#ffe6a8', '#fffaf0'],
      speed: 0.8,
      params: { span: 1.95, size: 0.6, petals: 8, lift: 0.98, tile: 0.8, glide: 1.45, trail: 1.5, shed: 26, bob: 0.055, wakeWidth: 0.42 },
    },
    quickDash: {
      about: 'A small fast blossom whips across small tiles and scatters a few petals.',
      params: { span: 2.2, size: 0.38, petals: 5, lift: 0.74, tile: 0.4, glide: 0.8, trail: 1.5, shed: 10, bob: 0.04, wakeWidth: 0.18 },
      hue: 40, speed: 1.2,
    },
    petalDrift: {
      about: 'A steady flower rains a thick drift of petals over the tiles with a slim wake.',
      params: { span: 1.6, size: 0.52, petals: 7, tile: 0.6, glide: 1.3, trail: 0.7, shed: 32, wakeWidth: 0.18 },
      hue: -35,
    },
    mossGarden: {
      about: 'A low moss-green bloom glides over broad garden flagstones without a ribbon.',
      colors: ['#5cc46b', '#1f6b4f', '#e6f58a', '#fbfff0'],
      parts: { wake: { off: true } },
      params: { span: 1.4, size: 0.42, petals: 9, lift: 0.76, tile: 0.75, glide: 1.35, trail: 0.5, shed: 22, bob: 0.02 },
    },
  },
  build(fx) {
    glide(fx, false);
  },
  reduced(fx) {
    glide(fx, true);
  },
});
