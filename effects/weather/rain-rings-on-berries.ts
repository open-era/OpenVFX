import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { berryRipple, wetRing } from '../../shapes/berry-ripple.ts';

type Params = 'size' | 'reach' | 'thickness' | 'pace' | 'drops' | 'dropSize' | 'spread' | 'fall' | 'splash';
type Bead = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; size: number; rot: number;
};
type SplashState = { beads: Bead[]; seen: number[] };

const duration = 2;
const phase = (t: number) => t - Math.floor(t);

/** Unit berry: a round solid of revolution, radius 1 about its middle and height 0 to 2 along local z. */
const BERRY = {
  kind: 'lathe', segments: 16,
  profile: [[0, 0], [0.5, 0.12], [0.866, 0.46], [1, 0.92], [0.866, 1.38], [0.5, 1.72], [0, 1.84]],
} as const;
/** Height of a unit berry's middle along its lathe axis. */
const MID = 0.92;

/** Cluster in upright space: right, up, toward the viewer. Each berry also carries its drop's impact point (unit disc) and beat. */
const BUNCH = [
  { x: 0.46, y: 1.14, z: -0.22, r: 0.33, hx: -0.18, hy: 0.3, beat: 0.45, tone: 'secondary' },
  { x: 0.38, y: 0.72, z: -0.04, r: 0.29, hx: 0.18, hy: 0.32, beat: 0.85, tone: 'secondary' },
  { x: -0.5, y: 1.2, z: 0.22, r: 0.35, hx: 0.16, hy: 0.34, beat: 0.05, tone: 'primary' },
  { x: -0.34, y: 0.7, z: 0.32, r: 0.3, hx: -0.14, hy: 0.38, beat: 0.65, tone: 'primary' },
  { x: 0, y: 0.98, z: 0.58, r: 0.41, hx: 0.22, hy: 0.28, beat: 0.25, tone: 'accent' },
] as const;

const wither = keys([0, 1], [0.3, 0.84], [0.72, 0]);

export default defineEffect({
  id: 'weather.rain-rings-on-berries',
  title: 'Rain rings on berries',
  category: 'weather',
  use: 'Place on a berry sprig to loop raindrops landing on the wet fruit and spreading bright rings over each berry.',
  find: {
    en: ['raindrops leaving rings on berries', 'rain ripples on berries', 'raindrops hitting berries', 'wet berries in rain', 'ripples over fruit'],
    zh: ['雨滴落在浆果上留下涟漪', '雨滴在浆果上泛起波纹', '雨打浆果', '浆果上的雨滴圆环'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop',
  duration,
  release: 0.5,
  extent: 1.75,
  extentMax: 1.9,
  center: [0, 0.95],
  elemental: true,
  kind: 'rings',
  objects: ['berries', 'twig'],
  params: {
    size: { default: 1, min: 0.82, max: 1.24, about: 'Scale of each berry and of its ripple.' },
    reach: { default: 1.2, min: 0.8, max: 1.8, about: 'How far each ripple spreads over the berry, in radians of surface.' },
    thickness: { default: 0.32, min: 0.14, max: 0.46, about: 'Width of each ripple band.' },
    pace: { default: 0.42, min: 0.28, max: 0.54, about: 'Share of the period a ripple takes to spread and fade.' },
    drops: { default: 30, min: 14, max: 48, about: 'Number of raindrops falling each period.' },
    dropSize: { default: 0.05, min: 0.034, max: 0.075, about: 'Half-width of a falling raindrop.' },
    spread: { default: 0.72, min: 0.5, max: 1, about: 'Half-width of the rain shower around the bunch.' },
    fall: { default: 0.68, min: 0.35, max: 1.05, about: 'Height above the bunch where raindrops appear.' },
    splash: { default: 5, min: 0, max: 8, about: 'Spray beads flicked off each impact; 0 for none.' },
  },
  variants: {
    blueberry: {
      about: 'Cool indigo berries under a fine, slow drizzle with wide, thin rings.',
      colors: ['#4f63e8', '#1e2462', '#8fe0ff', '#f2fbff'],
      speed: 0.86,
      params: { drops: 22, dropSize: 0.042, thickness: 0.24, reach: 1.4, splash: 3 },
    },
    downpour: {
      about: 'Hard, fast rain drums the bunch with thick rings and flung spray.',
      params: { drops: 46, dropSize: 0.07, thickness: 0.42, pace: 0.3, reach: 1.65, splash: 8, spread: 0.95 },
      speed: 1.25,
    },
    currants: {
      about: 'Small crimson currants clustered tight with quick, fine ripples.',
      colors: ['#e5354f', '#7c1430', '#ffb347', '#fff3e0'],
      scale: 0.9,
      params: { size: 0.84, drops: 26, thickness: 0.2, reach: 1.0, pace: 0.46, splash: 2 },
    },
  },
  build(fx) {
    const { size, reach, thickness, pace, drops, dropSize, spread, fall, splash } = fx.p as Record<Params, number>;
    const power = Math.sqrt(fx.intensity);
    const solid = fx.look.solid;

    // Twig standing on the floor and curving behind the bunch, flexing a little with the rain.
    const calm = fx.reduced ? 0.45 : 1;
    const twig = (s: number, u: number): Vec3 => {
      const flex = 0.022 * calm * Math.sin(TAU * u + 2.2 * s) * Math.sin(Math.PI * s);
      return [-0.04 * s + 0.06 * Math.sin(3 * s) + flex, 1.3 * s, -0.17 * s * s + flex * 0.5];
    };
    fx.ribbon({
      name: 'twig', path: twig, width: 0.13 * (0.85 + 0.15 * size), taper: s => 1.08 - 0.58 * s,
      color: ['secondary', 'primary'], segments: 14, glow: 0.12,
      close: { size: keys([0, 1], [0.35, 0.86], [0.66, 0]), alpha: keys([0, 1], [0.5, 1], [0.66, 0]) },
    });

    for (const b of BUNCH) {
      const r = b.r * size;
      const beat = b.beat;
      // A real solid berry: the lathe's height runs toward the viewer in view space, so its middle sits MID radii ahead.
      fx.mesh({
        name: 'berries', geometry: BERRY, space: 'view',
        pos: [b.x, b.y - MID * r, b.z - MID * r], size: r,
        color: b.tone, color2: 'secondary', color3: 'core',
        variation: 0, rim: 0.46, emissive: 0.06, fallback: 'none',
        close: { size: wither },
      });
      const age = (u: number) => phase(u - beat);
      const live = (u: number) => clamp01(age(u) / pace);
      const spreadOut = (u: number) => 1 - (1 - live(u)) ** 2.2;
      // Once the ring passes the last visible point of the front hemisphere it slips behind the berry.
      const escape = (u: number) => 1.5 * Math.max(0, (live(u) - 0.72) / 0.28) ** 2;
      // The ripple billboard sits at the berry's centre and its disc matches the solid's silhouette; the shader bends
      // the rings over the front hemisphere, so they read as lying on the berry at every camera angle.
      fx.shape(berryRipple, {
        name: 'ripples', pos: [b.x, b.y, b.z + 0.006], size: r * 1.25,
        color: 'accent', color2: 'core',
        p: {
          hx: b.hx, hy: b.hy,
          radius: u => 0.12 + (reach - 0.12) * spreadOut(u) + escape(u),
          width: u => thickness * Math.min(1, live(u) * 8) * (1 - live(u) * live(u)),
          echo: u => 0.85 * (1 - live(u)),
          glint: u => 0.95 * Math.max(0, 1 - live(u) * 5) ** 1.5,
        },
        glow: 0.42,
        close: { size: keys([0, 1], [0.32, 0.86], [0.68, 0]) },
      });
      fx.sound('drip', { at: beat * duration, volume: 0.13, pitch: 1.05 + 0.35 * beat });
    }

    // Falling raindrops: a stream from the top of the frame, each in its own depth slice.
    fx.sprites({
      name: 'drops', sprite: 'spark', rate: (drops * fx.intensity) / duration,
      from: { shape: 'box', w: 2 * spread, h: 0.03, at: [0, 1.36 + fall] },
      dir: -Math.PI / 2, spread: 0.1, speed: [0.4, 1.4], gravity: 12,
      life: [0.3, 0.5], size: [dropSize * 0.78, dropSize * 1.25], aspect: [1.6, 2.5], rot: 'velocity',
      color: ['core', 'primary', 'accent'], alphaOver: keys([0, 0], [0.08, 1], [0.84, 1], [1, 0]),
      glow: 0.4, depthOffset: p => (p.r[3] - 0.5) * 0.72,
    });

    // Spray beads flicked off each impact in turn, thrown along the berry's surface and falling back.
    fx.sim<SplashState>({
      name: 'splashes', facing: 'upright',
      init: () => ({ beads: [], seen: BUNCH.map(() => -1) }),
      step(state, dt, t, rng, io) {
        if (!io.stopped && splash > 0) {
          const n = Math.max(1, Math.round(splash * io.density * io.intensity));
          for (let i = 0; i < BUNCH.length; i += 1) {
            const b = BUNCH[i]!;
            const te = b.beat * duration;
            const k = Math.floor((t + dt - te) / duration);
            if (k >= 0 && k > (state.seen[i] ?? -1)) {
              state.seen[i] = k;
              const r = b.r * size;
              const nz = Math.sqrt(Math.max(0, 1 - b.hx * b.hx - b.hy * b.hy));
              const px = b.x + r * b.hx, py = b.y + r * b.hy, pz = b.z + r * nz;
              for (let j = 0; j < n; j += 1) {
                const ang = rng.angle();
                const side = rng.range(0.22, 0.68);
                const kick = rng.range(0.65, 1.4) * (0.78 + 0.22 * power);
                state.beads.push({
                  x: px + b.hx * 0.02, y: py + b.hy * 0.02, z: pz + nz * 0.02,
                  vx: (b.hx * 0.75 + Math.cos(ang) * side) * kick,
                  vy: (b.hy * 0.75 + Math.sin(ang) * side + 0.5) * kick,
                  vz: (nz * 0.8 + rng.range(-0.28, 0.32)) * kick,
                  age: 0, life: rng.range(0.28, 0.44), size: rng.range(0.046, 0.078) * (0.78 + 0.22 * size),
                  rot: rng.angle(),
                });
              }
            }
          }
        }
        const g = 7.4 * io.gravity;
        const floor = io.floor;
        for (const bead of state.beads) {
          bead.age += dt;
          bead.vy -= g * dt;
          bead.vx += io.wind * dt;
          bead.x += bead.vx * dt;
          bead.y += bead.vy * dt;
          bead.z += bead.vz * dt;
          if (floor && bead.y < floor.y && bead.vy < 0) {
            bead.y = floor.y;
            bead.vy = -bead.vy * floor.bounce;
            bead.vx *= 1 - floor.friction;
            bead.vz *= 1 - floor.friction;
          }
        }
        if (state.beads.length > 0) state.beads = state.beads.filter(d => d.age < d.life);
      },
      draw(state, pen) {
        for (const bead of state.beads) {
          const u = clamp01(bead.age / bead.life);
          // Flat themes cannot dither a half-transparent bead cleanly: shrink it to nothing instead.
          const shrink = solid > 0 ? Math.max(0, 1 - u) ** (0.6 + 0.5 * solid) : 1 - 0.45 * u;
          pen.mark({
            x: bead.x, y: bead.y, z: bead.z, size: bead.size * shrink, sprite: 'mote',
            color: u < 0.42 ? 'core' : 'accent', alpha: solid > 0 ? 1 : 1 - u * u, rot: bead.rot, aspect: 1.1, glow: 0.6,
          });
        }
      },
    });

    // Contact mark on the floor: a drop that misses the bunch spreads a small wet ring at the twig's foot.
    fx.shape(wetRing, {
      name: 'wetRing', space: 'ground', pos: [0, 0], size: 0.52 * (0.85 + 0.15 * size), dur: 1,
      color: 'accent', color2: 'core',
      p: {
        radius: u => 0.16 + 0.72 * ease.out(u),
        width: u => 0.32 * Math.min(1, u * 9) * (1 - u) ** 1.1,
        bloom: 0.45, alive: u => 1 - u,
      },
      glow: 0.28,
      close: { size: keys([0, 1], [0.3, 0.86], [0.68, 0]) },
    });

    fx.sound('rain', { loop: true, volume: 0.3 });
  },
});
