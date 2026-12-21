import { clamp01, defineEffect, ease, keys, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Params = 'count' | 'cloudSize' | 'spread' | 'startle' | 'dart' | 'regroup' | 'flySize' | 'shadow';

/** Length of the play in seconds. */
const D = 3.0;
/** Height of the hovering swarm above the spot the effect is played on. */
const HOVER_Y = 0.86;
/** Air drag on a fly coasting in free flight, per second. */
const AIR_DRAG = 1.5;
/** Outward burst speed of a startled fly at spread 1, before drag. */
const BURST_SPEED = 1.85;
/** Share of the game's gravity a fly carries (a hovering fly sags a little). */
const WEIGHT = 1.6;
/** Spring stiffness and damping that hold a fly to its seat in the swirling swarm. */
const STIFF = 10.5;
const DAMP = 4.0;

function smooth(a: number, b: number, t: number): number {
  return ease.smooth(clamp01((t - a) / (b - a)));
}

interface Fly {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** Seat in the hovering swarm, relative to the swarm centre. */
  hx: number; hy: number; hz: number;
  size: number;
  phase: number;
  r: number;
  role: Role;
  burst: boolean;
  delay: number;
  swift: number;
  spin: number;
  turn: number;
  rng: Rng;
  pause: number;
  flutter: number;
  flutterRate: number;
}

interface State {
  flies?: Fly[];
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, cloudSize, spread, startle, dart, regroup, flySize, shadow } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const light = fx.look.backdrop === 'light';
  const bodyGlow = soft ? (light ? 0.08 : 0.85) : 0;
  const wingGlow = soft ? (light ? 0.1 : 0.62) : 0;
  const speckGlow = soft ? (light ? 0.12 : 0.92) : 0.5;
  const pixel = fx.look.theme.pixel > 0;
  const spreadK = spread * (calm ? 0.55 : 1);
  const dartK = dart * (calm ? 0.45 : 1);
  const sizeK = k * (calm ? 1.5 : 1);
  const baseCount = Math.max(8, Math.round(count * n));
  const simSeed = fx.rand.int(0x7fffffff);

  // Timeline: hover, startle burst, free scatter, pull back together, settled swarm, fade out.
  const t0 = startle;
  const r0 = Math.min(t0 + 0.95, D - 1.35);
  const r1 = Math.min(r0 + 0.7, D - 0.56);
  const fade0 = D * 0.86;
  const fade1 = D * 0.975;
  /** 1 while a fly is held in the swarm (hover or gathering), 0 while it coasts free after the startle. */
  const holdAt = (t: number): number => (t < t0 ? 1 : Math.max(1 - smooth(t0, t0 + 0.1, t), smooth(r0, r1, t)));
  const fadeAt = (t: number): number => 1 - smooth(fade0, fade1, t);
  /** Share of the cloud that is scattered at time t: swells after the startle, closes as they gather. */
  const spreadAmt = (u: number): number => {
    const t = u * D;
    return smooth(t0, t0 + 0.75, t) * (1 - smooth(r0, r1, t));
  };

  const visible = (io: SimIo): number => (io.density > 0 ? Math.max(1, Math.round(baseCount * io.density)) : 0);

  const create = (io: SimIo): Fly[] => {
    const rng = new Rng(simSeed);
    const flies: Fly[] = [];
    const total = visible(io);
    for (let i = 0; i < total; i += 1) {
      // Seat inside the hovering cloud: a ball of cloudSize around the swarm centre, kept off the very core.
      const uy = rng.range(-1, 1);
      const ur = Math.sqrt(Math.max(0, 1 - uy * uy));
      const ua = rng.angle();
      const rad = cloudSize * (0.16 + 0.84 * Math.cbrt(rng.next()));
      const hx = Math.cos(ua) * ur * rad;
      const hy = uy * rad;
      const hz = Math.sin(ua) * ur * rad;
      const swirl = rng.next() < 0.25 ? -1 : 1;
      flies.push({
        x: hx, y: HOVER_Y + hy, z: hz,
        vx: rng.range(-0.35, 0.35), vy: rng.range(-0.35, 0.35), vz: rng.range(-0.35, 0.35),
        hx, hy, hz,
        size: rng.range(0.074, 0.118) * flySize * sizeK,
        phase: rng.angle(),
        r: rng.next(),
        role: i % 5 < 2 ? 'primary' : 'secondary',
        burst: false,
        delay: rng.range(0, 0.055),
        swift: rng.range(0.55, 1.45),
        spin: rng.range(0.7, 1.7) * swirl * (calm ? 0.28 : 1) * (0.55 + 0.45 * dart),
        turn: rng.next() < 0.5 ? -1 : 1,
        rng: new Rng(rng.int(0x7fffffff)),
        pause: 0,
        flutter: rng.angle(),
        flutterRate: rng.range(27, 44),
      });
    }
    return flies;
  };

  const step = (s: State, dt: number, t: number, _rng: Rng, io: SimIo): void => {
    if (!s.flies) s.flies = create(io);
    const groundY = (io.floor ? io.floor.y : 0) + 0.1;
    const reg = Math.pow(regroup, 1.4);
    const regD = Math.pow(regroup, 0.7);
    // A gathered swarm holds against most of the game's wind and lift; free flies feel all of it.
    const windHold = io.wind / (1 + Math.abs(io.wind) / (6 * cloudSize));
    const liftHold = fx.look.lift / (1 + Math.abs(fx.look.lift) / (6 * cloudSize));

    for (const f of s.flies) {
      const dxc = f.x;
      const dyc = f.y - HOVER_Y;
      const dzc = f.z;
      const distC = Math.hypot(dxc, dyc, dzc);

      // The startle: once per fly, a sharp burst outward from the swarm centre, with a spray of jitter.
      const burstAt = t0 + f.delay;
      if (!f.burst && t >= burstAt) {
        f.burst = true;
        const ux = distC > 1e-3 ? dxc / distC : Math.cos(f.phase);
        const uy = distC > 1e-3 ? dyc / distC : Math.sin(f.phase);
        const uz = distC > 1e-3 ? dzc / distC : Math.sin(f.phase * 1.7);
        const jy = f.rng.range(-1, 1);
        const jr = Math.sqrt(Math.max(0, 1 - jy * jy));
        const ja = f.rng.angle();
        const bx = ux * 0.38 + Math.cos(ja) * jr;
        const by = uy * 0.38 + jy;
        const bz = uz * 0.38 + Math.sin(ja) * jr;
        const bl = Math.hypot(bx, by, bz) || 1;
        const v = BURST_SPEED * spreadK * f.swift;
        f.vx = (bx / bl) * v;
        f.vy = (by / bl) * v;
        f.vz = (bz / bl) * v;
      }

      // This fly's seat in the swirling, bobbing swarm at the present moment.
      const spin = t * f.spin;
      const cs = Math.cos(spin);
      const sn = Math.sin(spin);
      const homeX = f.hx * cs - f.hz * sn + cloudSize * 0.07 * Math.sin(t * 1.9 + f.phase);
      const homeY = HOVER_Y + f.hy + cloudSize * 0.15 * Math.sin(t * (2.4 + 0.9 * f.r) + f.phase);
      const homeZ = f.hx * sn + f.hz * cs + cloudSize * 0.07 * Math.cos(t * 1.7 + f.phase);

      const hold = f.burst ? holdAt(t) : 1;
      const free = 1 - hold;

      // Spring toward the seat keeps the hovering swarm and pulls the scattered flies back together.
      const stiff = STIFF * reg * hold;
      const damp = DAMP * regD * hold;
      let ax = (homeX - f.x) * stiff - f.vx * damp;
      let ay = (homeY - f.y) * stiff - f.vy * damp;
      let az = (homeZ - f.z) * stiff - f.vz * damp;

      // Extra outward drive for the first third of a second of the startle so the burst carries.
      if (f.burst && t < burstAt + 0.32 && distC > 0.02) {
        const push = 3.4 * spreadK * f.swift * 0.55;
        ax += (dxc / distC) * push;
        ay += (dyc / distC) * push;
        az += (dzc / distC) * push;
      }

      // Light crisscross flutter and a curling turn while the flies are out in the open, so they
      // cross and curl through the space they scattered into instead of riding an even ring.
      const fl = 0.9 * dartK * free;
      if (fl > 0.01) {
        ax += Math.sin(t * 6.1 + f.phase) * fl;
        ay += Math.cos(t * 5.2 + f.phase * 1.3) * fl;
        az += Math.sin(t * 4.6 + f.phase * 0.7) * fl * 0.7;
        if (distC > 0.06) {
          const curl = 1.25 * dartK * free * f.turn;
          ax += (-dyc / distC) * curl;
          ay += (dxc / distC) * curl * 0.8;
        }
      }

      // Darting snaps: quick changes of direction that make a fruit fly dart.
      f.pause -= dt;
      if (f.pause <= 0) {
        f.pause = f.rng.range(0.055, 0.145) / Math.max(0.5, 0.35 + 0.65 * dart);
        const jy = f.rng.range(-1, 1);
        const jr = Math.sqrt(Math.max(0, 1 - jy * jy));
        const ja = f.rng.angle();
        let ux = Math.cos(ja) * jr;
        let uy = jy;
        let uz = Math.sin(ja) * jr;
        if (hold > 0.45) {
          // Steer back toward the seat when far from it, so the cloud stays full rather than hollowing out.
          const ox = homeX - f.x;
          const oy = homeY - f.y;
          const oz = homeZ - f.z;
          const ol = Math.hypot(ox, oy, oz);
          if (ol > cloudSize * 0.5) {
            const m = Math.min(0.75, (ol - cloudSize * 0.5) / Math.max(0.05, cloudSize));
            ux = ux * (1 - m) + (ox / ol) * m;
            uy = uy * (1 - m) + (oy / ol) * m;
            uz = uz * (1 - m) + (oz / ol) * m;
          }
          const snap = (0.75 + 1.0 * f.rng.next()) * dartK * (calm ? 0.6 : 1);
          f.vx = f.vx * 0.22 + ux * snap;
          f.vy = f.vy * 0.22 + uy * snap;
          f.vz = f.vz * 0.22 + uz * snap;
        } else {
          const imp = 0.62 * dartK * (0.4 + 0.8 * f.rng.next());
          f.vx += ux * imp;
          f.vy += uy * imp;
          f.vz += uz * imp;
        }
      }

      // The game's wind and lift reach the flies; a gathered swarm holds against most of it.
      ax += free * io.wind + hold * windHold;
      ay -= WEIGHT * io.gravity * (0.8 * hold + 0.35 * free);
      ay += (free + 0.55 * hold) * liftHold;
      az += free * io.wind * 0.25;

      f.vx += ax * dt;
      f.vy += ay * dt;
      f.vz += az * dt;
      if (free > 0) {
        const dragF = Math.exp(-AIR_DRAG * dt * free);
        f.vx *= dragF;
        f.vy *= dragF;
        f.vz *= dragF;
        // A small insect reaches a top speed quickly: cap the coasting speed so no fly is flung to the edge.
        const vmax = 2.5 * spreadK;
        const sp = Math.hypot(f.vx, f.vy, f.vz);
        if (sp > vmax) {
          const cap = vmax / sp;
          f.vx *= cap;
          f.vy *= cap;
          f.vz *= cap;
        }
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;

      // Keep the flies above the ground under the swarm; a floor the game gave bounces them softly.
      if (f.y < groundY) {
        f.y = groundY;
        if (f.vy < 0) f.vy = -f.vy * (io.floor ? Math.max(0.2, io.floor.bounce) : 0.32);
        if (io.floor) {
          f.vx *= 1 - io.floor.friction;
          f.vz *= 1 - io.floor.friction;
        }
      }
    }
  };

  /** Perspective on the cloud: a fly nearer the viewer (positive z) draws a little larger. */
  const nearOf = (z: number): number => Math.min(1.35, Math.max(0.7, 1 + 0.085 * z));

  // ---- Part 2: the flies themselves, painted near-last so the front of the cloud overlaps the back.
  const drawFlies = (s: State, pen: Pen, t: number, io: SimIo): void => {
    const fade = fadeAt(t);
    if (fade <= 0) return;
    const flies = s.flies ?? create(io);
    const order = [...flies].sort((a, b) => a.z - b.z);
    for (const f of order) {
      const near = nearOf(f.z);
      const spd = Math.hypot(f.vx, f.vy, f.vz);
      const rot = spd > 0.1 ? Math.atan2(f.vy, f.vx) : f.phase;
      const size = f.size * near * fade * (1 + 0.35 * Math.min(1, spd / 3));
      if (size >= 0.004) {
        pen.mark({
          x: f.x, y: f.y, z: f.z, size, aspect: 1.12 + 0.5 * Math.min(1, spd / 3.2), rot,
          sprite: 'mote', color: f.role,
          alpha: flat ? 1 : Math.min(1, 0.72 + 0.28 * clamp01((f.z + 1.4) / 2.8)),
          glow: bodyGlow, rand: f.r,
        });
      }
    }
  };

  // ---- Part 3: the fluttering wing glints beside each fly.
  const drawWings = (s: State, pen: Pen, t: number, io: SimIo): void => {
    const fade = fadeAt(t);
    if (fade <= 0) return;
    const flies = s.flies ?? create(io);
    const order = [...flies].sort((a, b) => a.z - b.z);
    for (const f of order) {
      const near = nearOf(f.z);
      const spd = Math.hypot(f.vx, f.vy);
      const head = spd > 0.1 ? Math.atan2(f.vy, f.vx) : f.phase;
      const px = -Math.sin(head);
      const py = Math.cos(head);
      const beat = 0.5 + 0.5 * Math.sin(t * f.flutterRate + f.flutter);
      const reach = f.size * (0.78 + 0.5 * beat) * near;
      const wSize = f.size * (0.38 + 0.18 * beat) * near * fade * (pixel ? 0.85 : 1);
      if (wSize >= 0.004) {
        const sides: readonly number[] = pixel ? [beat >= 0.5 ? 1 : -1] : [-1, 1];
        for (const side of sides) {
          pen.mark({
            x: f.x + px * reach * side * 0.85 + Math.cos(head) * f.size * 0.22,
            y: f.y + py * reach * side * 0.85 + Math.sin(head) * f.size * 0.22,
            z: f.z,
            size: wSize,
            aspect: pixel ? 1 : 1.5,
            rot: head + side * (0.85 + 0.35 * beat),
            sprite: 'spark', color: 'accent',
            alpha: flat ? 1 : 0.9 * fade,
            glow: wingGlow, rand: f.r,
          });
        }
      }
    }
  };

  // ---- Part 1: the soft ground shadow beneath the swarm, on the floor through the play point.
  if (shadow > 0) {
    const dark = !fx.recoloured('shadow');
    const shrink = flat ? 0.55 : 1;
    const hoverR = cloudSize * 0.85 * shrink;
    const scatterR = (cloudSize + 0.72 * spreadK) * shrink;
    fx.shape(disc, {
      name: 'shadow', space: 'ground', dur: D,
      size: (u) => {
        const t = u * D;
        const r = hoverR + (scatterR - hoverR) * spreadAmt(u);
        return (r / 0.82) * (0.6 + 0.4 * shadow) * sizeK * fadeAt(t);
      },
      color: dark ? 'dark' : 'secondary',
      color2: dark ? 'dark' : 'primary',
      glow: 0,
      alpha: flat ? 1 : (u) => {
        const t = u * D;
        return (0.42 - 0.27 * spreadAmt(u)) * Math.min(1, shadow) * fadeAt(t);
      },
      p: { radius: 0.82, hole: -0.1, bloom: 1 },
    });
  }

  // ---- Part 4: fine 3D specks of the cloud, emitted from a sphere volume so the swarm has real depth.
  // They are pulled back toward the swarm centre on the same timeline as the flies, so they scatter and regroup too.
  const fieldHold = (t: number): number => {
    if (t < t0) return 1;
    return Math.max(1 - ease.smooth(clamp01((t - t0) / 0.45)), smooth(r0, r1, t));
  };
  fx.field({
    name: 'midges',
    sprite: 'spark',
    count: Math.max(6, Math.round(count * 0.5 * n)),
    life: D,
    from3d: { shape: 'sphere', at: [0, HOVER_Y, 0], r: cloudSize * 0.85 },
    speed: [0.8 * spreadK, 2.3 * spreadK],
    drag: 2.1,
    flow: { strength: 0.32 * dartK, scale: 0.8, scroll: 1.6, z: 0.22 * dartK },
    pull: { to: [0, HOVER_Y], over: (u) => (0.72 + 0.08 * smooth(r0, r1, u * D)) * fieldHold(u * D) },
    size: [0.032 * flySize * sizeK, 0.068 * flySize * sizeK],
    aspect: [1.0, 1.7],
    rot: 'velocity',
    sizeOver: keys([0, 0.8], [0.06, 1], [0.82, 1], [0.95, 0.35]),
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0.65], [0.05, 1], [0.78, 1], [0.93, 0]),
    glow: speckGlow,
  });

  fx.sim<State>({ name: 'flies', init: () => ({}), step, draw: drawFlies });
  fx.sim<State>({ name: 'wings', init: () => ({}), step, draw: drawWings });

  // ---- Sound: a thin rising buzz, the burst of wings at the startle, and a soft shimmer as they settle.
  fx.sound('charge', { at: 0.03, volume: 0.18, pitch: 1.65 });
  fx.sound('whoosh', { at: t0, volume: 0.34, pitch: 1.6 });
  fx.sound('shimmer', { at: r0 + 0.45, volume: 0.18, pitch: 1.35 });
}

export default defineEffect({
  id: 'nature.fruit-fly-regroup',
  title: 'Fruit flies scatter and regroup',
  category: 'nature',
  use: 'Play over fruit, a bin or a lamp when a hovering swarm of fruit flies is startled and bursts apart, then drifts back into a buzzing cloud.',
  find: {
    en: [
      'fruit flies scatter and regroup', 'fruit fly swarm', 'flies scatter and regroup',
      'gnat cloud bursts then gathers', 'insects scatter and return', 'fruit flies hovering cloud',
    ],
    zh: ['果蝇散开再聚拢', '果蝇群飞散又聚拢', '飞虫受惊四散后回聚', '果蝇云', '小飞虫群散开聚拢'],
  },
  events: ['enemy.alert', 'pickup.item'],
  timing: 'once', duration: D,
  extent: 2.3, extentMax: 4.1, center: [0, 1.15],
  kind: 'flock', objects: [], elemental: true,
  params: {
    count: { default: 160, min: 45, max: 250, about: 'Number of flies in the swarm before intensity and density scaling.' },
    cloudSize: { default: 0.4, min: 0.2, max: 0.62, about: 'Radius of the hovering swarm cloud, in units.' },
    spread: { default: 1, min: 0.55, max: 1.6, about: 'How far and fast the startled flies burst outward before turning back.' },
    startle: { default: 0.42, min: 0.22, max: 0.78, about: 'Seconds the swarm hovers before the flies are startled and scatter.' },
    dart: { default: 1, min: 0.4, max: 1.8, about: 'How briskly each fly darts and steers while it hovers.' },
    regroup: { default: 1, min: 0.5, max: 1.6, about: 'How fast and tightly the flies pull back into the swarm.' },
    flySize: { default: 1, min: 0.7, max: 1.6, about: 'Size of each fly speck and its fluttering wing glints.' },
    shadow: { default: 1, min: 0, max: 1.6, about: 'Size and darkness of the ground shadow under the swarm; 0 for no shadow.' },
  },
  variants: {
    fruitBowl: {
      about: 'A small slow swarm of warm amber flies that barely strays from their fruit before drifting back.',
      colors: ['#ffb347', '#7a3b12', '#ffe9b0'],
      speed: 0.9,
      params: { count: 80, cloudSize: 0.26, spread: 0.68, dart: 0.75, flySize: 0.85, regroup: 1.2 },
    },
    plague: {
      about: 'A dense, frantic cloud of dark flies that bursts wide across the screen and snaps back hard.',
      colors: ['#6f8b9c', '#27354a', '#b9e2ff'],
      params: { count: 230, cloudSize: 0.46, spread: 1.5, dart: 1.5, flySize: 1.05, regroup: 1.25 },
    },
    gnats: {
      about: 'Hundreds of tiny pale gnats zipping in a loose cloud with a long, lazy scatter and gather.',
      colors: ['#c9d6a0', '#4f5f2a', '#f2ffd0'],
      speed: 0.95,
      params: { count: 230, cloudSize: 0.54, spread: 1.15, dart: 1.35, flySize: 0.72, regroup: 0.85 },
    },
    lazyDusk: {
      about: 'A quiet dusk swarm that hovers a long while, scatters slowly and settles back without a shadow.',
      colors: ['#ffd08a', '#5b3a6e', '#ffe9c7'],
      speed: 0.8,
      params: { startle: 0.72, spread: 1.1, dart: 0.6, shadow: 0, regroup: 0.65 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
