import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { puddleRipple, umbrellaDrop, wetPuddle } from '../../shapes/umbrella-drip-ripples.ts';

type Params = 'drips' | 'rim' | 'head' | 'dome' | 'bead' | 'pull' | 'reach' | 'width' | 'gather' | 'stagger' | 'splash';

interface Site {
  sx: number; sd: number; sz: number; r: number;
  release: number; yStart: number; fall: number; hit: number;
}

interface Droplet {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; size: number; rot: number;
}

interface SplashState { drops: Droplet[]; done: number[]; }

const DURATION = 3;
const RIPPLE_LIFE = 0.9;
const RIBS = 8;
/** Rib vertices (multiples of 45 degrees in the floor plane) that drip, in the order extra drips are added. */
const SITE_RIBS = [6, 0, 5, 1, 3] as const;
/** Canopy cross-section from bottom apex to finial: radius and height normalized with the rim at height 0. */
const CANOPY_PROFILE: readonly (readonly [number, number])[] = [
  [0, -0.13], [0.44, -0.125], [0.8, -0.065], [1, 0], [1, 0.045], [0.86, 0.105],
  [0.66, 0.245], [0.44, 0.425], [0.26, 0.605], [0.13, 0.745], [0.06, 0.8], [0.06, 0.86], [0, 0.9],
];

/** A slim turned shaft: radius 0.022 of its length, height 0 to 1. */
const SHAFT_SOLID = { kind: 'lathe' as const, segments: 10, profile: [[0.022, 0], [0.022, 1]] as const };

/** Crook handle outline in the vertical plane (right, up): a short stub and a rounded hook curling up to the right. */
function hookOutline(): [number, number][] {
  const pts: [number, number][] = [[-0.07, 0.95], [0.07, 0.95]];
  const cx = 0.19, cy = 0.32, outer = 0.26, inner = 0.12;
  const a0 = Math.PI, a1 = 2 * Math.PI - 0.75, steps = 10;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (a1 - a0) * i / steps;
    pts.push([cx + inner * Math.cos(a), cy + inner * Math.sin(a)]);
  }
  for (let i = steps; i >= 0; i--) {
    const a = a0 + (a1 - a0) * i / steps;
    pts.push([cx + outer * Math.cos(a), cy + outer * Math.sin(a)]);
  }
  return pts;
}

const HOOK_SOLID = { kind: 'extrude' as const, outline: hookOutline(), depth: 0.14, bevel: 0.025 };

/** One dark umbrella dripping into a puddle; `calm` is the reduced-motion version with gentler stretch and glints. */
function shed(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const solid = fx.look.solid;
  const flat = solid > 0;
  const R = p.rim * k;
  const head = p.head * k;
  const dome = p.dome * k;
  const reach = p.reach * k;
  const bead = p.bead * k;
  const phase = fx.rand.next();
  const spin = fx.rand.range(-0.13, 0.13);
  const n = Math.max(1, Math.min(SITE_RIBS.length, Math.round(p.drips)));

  // ---- 1. Wet puddle on the floor under the umbrella.
  const puddleSize = (R + 0.95 * reach) / 0.9;
  fx.shape(wetPuddle, {
    name: 'puddle', space: 'ground', dur: DURATION, pos: [0, 0], size: puddleSize,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: keys([0, 0], [0.1, 0.64], [0.85, 0.64], [1, 0]),
    glow: 0.08,
    p: { radius: 0.9, wobble: 0.11, sheen: calm ? 0.36 : 0.52, phase },
  });

  // ---- 2. Drip sites at the canopy's rib tips, each a 3D point on the rim circle.
  const sites: Site[] = [];
  for (let j = 0; j < n; j++) {
    const rib = SITE_RIBS[j]!;
    const t = rib * TAU / RIBS + spin;
    const sx = R * Math.cos(t);
    const sd = R * Math.sin(t);
    const r = bead * fx.rand.range(0.9, 1.1) * (calm ? 0.95 : 1);
    const release = p.gather + j * p.stagger + fx.rand.range(0, 0.025);
    const yStart = head - 0.85 * r;
    const gap = Math.max(0.08, yStart - 0.4 * r);
    const fall = Math.sqrt(2 * gap / p.pull);
    sites.push({ sx, sd, sz: -sd, r, release, yStart, fall, hit: release + fall });
  }

  // ---- 3. Ripples spreading on the puddle where each drop lands.
  for (const site of sites) {
    const wr = fx.rand.range(0.9, 1.1);
    fx.shape(puddleRipple, {
      name: 'ripples', space: 'ground', at: site.hit, dur: RIPPLE_LIFE, pos: [site.sx, site.sd], size: reach,
      color: 'accent', color2: 'core', color3: 'secondary',
      alpha: keys([0, 0.95], [0.62, 0.9], [1, 0]),
      glow: 0.28,
      p: {
        radius: ramp(0.09, 0.93, ease.outCubic),
        width: (u: number) => p.width * wr * (0.42 + 0.58 * Math.min(1, u * 4)) * (1 - 0.76 * u * u),
        echo: (u: number) => 0.55 * Math.min(1, u * 3.5) * (1 - u),
        glint: (u: number) => (calm ? 0.48 : 0.85) * Math.max(0, 1 - 3.2 * u),
      },
    });
  }

  // ---- 4. The dark umbrella: a faceted canopy, a slim shaft and a crook handle, standing upright on the floor.
  const canopyProfile: [number, number][] = CANOPY_PROFILE.map(([r, z]) => [r, z * dome / R] as [number, number]);
  fx.mesh({
    name: 'umbrella', geometry: { kind: 'lathe', segments: 8, profile: canopyProfile }, pos: [0, 0, head], size: R,
    rot: spin, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: flat ? 0.04 : 0.06,
    variation: 0, fallback: 'none',
  });
  const hookSize = 0.6 * k;
  const shaftBottom = 0.48 * k;
  const shaftLen = Math.max(0.3 * k, head - shaftBottom);
  fx.mesh({
    name: 'umbrella', geometry: SHAFT_SOLID, pos: [0, 0, shaftBottom], size: shaftLen,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.35, emissive: flat ? 0.04 : 0.05,
    variation: 0, fallback: 'none',
  });
  fx.mesh({
    name: 'umbrella', geometry: HOOK_SOLID, pos: [0, 0, 0], size: hookSize,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.35, emissive: flat ? 0.04 : 0.05,
    variation: 0, fallback: 'none',
  });

  // ---- 5. Beads gathering on the rim and drops falling to their landing spots.
  for (let i = 0; i < sites.length; i++) {
    const site = sites[i]!;
    const { sx, sz, r, release, yStart, fall, hit } = site;
    const dropDur = p.gather + fall;
    const hangFrac = p.gather / dropDur;
    const swell = (u: number): number => {
      const t = u * dropDur;
      return t >= p.gather ? 1 : 0.32 + 0.68 * ease.out(clamp01(t / p.gather));
    };
    const body = keys([0, 1], [0.93, 1], [1, 0]);
    const stretch = keys([0, 1], [Math.min(0.9, hangFrac), 1], [Math.min(0.96, hangFrac + 0.09), calm ? 1.22 : 1.46], [1, 1.12]);
    const fallPos = (u: number): Vec3 => {
      const t = u * dropDur;
      if (t <= p.gather) return [sx, head - 0.85 * r * swell(u), sz];
      const t2 = t - p.gather;
      const travel = 0.5 * t2 * t2;
      let y = yStart + (fx.look.lift - p.pull * fx.look.gravity) * travel;
      const floor = fx.look.floor;
      if (floor && y < floor.y) y = floor.y;
      return [sx + fx.look.wind * travel, y, sz];
    };
    fx.shape(umbrellaDrop, {
      name: 'drops', at: release - p.gather, dur: dropDur, pos: fallPos,
      size: [u => 1.32 * r * swell(u) * body(u), u => 1.52 * r * swell(u) * body(u) * stretch(u)],
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.16,
      p: { pinch: keys([0, 0.1], [hangFrac, 0.46], [Math.min(0.98, hangFrac + 0.08), calm ? 0.66 : 0.86], [1, 0.3]) },
    });
    fx.sound('drip', { at: hit, pitch: 1.02 + 0.14 * (i % 3), volume: 0.18 });
  }

  // ---- 6. Splash droplets flicked up from each landing spot, falling under the game's gravity and wind.
  const splashN = Math.max(0, Math.round(p.splash * Math.min(1.6, k)));
  const splashG = p.pull * 0.9;
  fx.sim<SplashState>({
    name: 'splash', facing: 'upright',
    init: () => ({ drops: [], done: sites.map(() => 0) }),
    step(state, dt, t, rng, io) {
      if (!io.stopped && splashN > 0) {
        const count = Math.max(0, Math.round(splashN * io.density));
        for (let i = 0; i < sites.length; i++) {
          const site = sites[i]!;
          if ((state.done[i] ?? 0) === 0 && t + dt >= site.hit) {
            state.done[i] = 1;
            for (let j = 0; j < count; j++) {
              const ang = (j / Math.max(1, count)) * TAU + rng.range(-0.5, 0.5);
              const seat = rng.range(0.06, 0.22) * k;
              const out = rng.range(0.4, 1.2) * (calm ? 0.7 : 1);
              const up = rng.range(0.85, 1.7) * (calm ? 0.75 : 1);
              state.drops.push({
                x: site.sx + Math.cos(ang) * seat, y: 0.05, z: site.sz + Math.sin(ang) * seat,
                vx: Math.cos(ang) * out, vy: up, vz: Math.sin(ang) * out,
                age: 0, life: 2 * up / splashG + rng.range(0, 0.05),
                size: rng.range(0.04, 0.075) * k, rot: rng.angle(),
              });
            }
          }
        }
      }
      const g = splashG * io.gravity;
      const floor = io.floor;
      for (const d of state.drops) {
        d.age += dt;
        d.vy -= g * dt;
        d.vx += io.wind * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        if (floor && d.y < floor.y && d.vy < 0) {
          d.y = floor.y;
          d.vy = -d.vy * floor.bounce;
          d.vx *= 1 - floor.friction;
          d.vz *= 1 - floor.friction;
        } else if (d.y < 0.02 && d.vy < 0) {
          d.age = d.life;
        }
      }
      if (state.drops.length > 0) state.drops = state.drops.filter(d => d.age < d.life);
    },
    draw(state, pen) {
      for (const d of state.drops) {
        const u = clamp01(d.age / d.life);
        const shrink = solid > 0 ? Math.max(0, 1 - u) ** (0.6 + 0.5 * solid) : 1 - 0.35 * u;
        const role: Role = u < 0.45 ? 'core' : 'accent';
        pen.mark({
          x: d.x, y: d.y, z: d.z, size: d.size * shrink, sprite: 'mote', color: role,
          alpha: solid > 0 ? 1 : 1 - u * u, rot: d.rot, aspect: 1.05, glow: 0.5,
        });
      }
    },
  });
}

export default defineEffect({
  id: 'water.umbrella-drip-ripples',
  title: 'Umbrella drips leave ripples',
  category: 'water',
  use: 'Place under an open dark umbrella in the rain to show raindrops gather on its rim and fall into a puddle, each landing spreading ripples.',
  find: {
    en: ['dark umbrella drops leaving ripples', 'umbrella drip ripples', 'raindrops falling off an umbrella into a puddle', 'umbrella edge dripping rings', 'wet umbrella puddle'],
    zh: ['黑伞滴水泛起涟漪', '雨伞滴落水洼涟漪', '伞檐滴水波纹', '雨伞下积水涟漪'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.2,
  center: [0, 0.05],
  kind: 'drops',
  objects: ['umbrella'],
  elemental: true,
  params: {
    drips: { default: 5, min: 1, max: 5, about: 'How many rib tips of the rim shed drops.' },
    rim: { default: 1.4, min: 1, max: 1.5, about: 'Radius of the umbrella canopy.' },
    head: { default: 1.75, min: 1.5, max: 2.5, about: 'Height of the umbrella rim above the puddle.' },
    dome: { default: 0.62, min: 0.35, max: 0.75, about: 'Height of the canopy dome above its rim.' },
    bead: { default: 0.16, min: 0.11, max: 0.21, about: 'Radius of a drop as it leaves the rim.' },
    pull: { default: 11, min: 9.5, max: 16, about: 'Downward pull on a falling drop, in units per second squared.' },
    reach: { default: 0.85, min: 0.55, max: 1.25, about: 'Reach of the ripple each drop leaves.' },
    width: { default: 0.14, min: 0.08, max: 0.2, about: 'Thickness of a ripple crest.' },
    gather: { default: 0.34, min: 0.22, max: 0.42, about: 'Seconds a bead gathers on the rim before it lets go.' },
    stagger: { default: 0.16, min: 0.08, max: 0.22, about: 'Seconds between successive drops letting go.' },
    splash: { default: 7, min: 0, max: 14, about: 'Droplets flicked up by each landing; 0 for none.' },
  },
  variants: {
    night: {
      about: 'A black umbrella shelters a small still puddle with only a few slow dark ripples.',
      colors: ['#8fa7c9', '#1c2436', '#5c7fa8', '#e8f4ff'],
      params: { drips: 3, rim: 1.08, head: 1.9, dome: 0.5, reach: 0.75, width: 0.11 },
      speed: 0.94,
    },
    downpour: {
      about: 'A broad umbrella sheds many fast drops in a quick run, churning the puddle with wide rings and spray.',
      params: { drips: 5, rim: 1.36, head: 2.3, dome: 0.64, bead: 0.16, pull: 14, reach: 1.15, width: 0.16, gather: 0.24, stagger: 0.09, splash: 13 },
      speed: 1.12,
    },
    lastDrop: {
      about: 'One heavy bead gathers slowly at the rim of a low dark umbrella and leaves a broad slow ripple.',
      scale: 0.96,
      params: { drips: 1, gather: 0.42, bead: 0.175, reach: 1.08, width: 0.145, splash: 3, stagger: 0.12 },
      speed: 0.88,
      colors: ['#b9c8e6', '#232c42', '#6f8fb8', '#f1f7ff'],
    },
    warmParasol: {
      about: 'A warm striped parasol drips steadily into a bright sunlit puddle.',
      colors: ['#f6c56b', '#e0563f', '#ff9d6c', '#fff1d6'],
      params: { drips: 4, rim: 1.4, dome: 0.66, head: 2.1, reach: 1, width: 0.14, stagger: 0.2, splash: 9 },
    },
  },
  build(fx) {
    shed(fx, false);
  },
  reduced(fx) {
    shed(fx, true);
  },
});
