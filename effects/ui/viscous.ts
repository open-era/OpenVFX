import { bump, defineEffect, ease } from '../../core/index.ts';
import type { Role, Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { bowlSolid, coilSolid, handleSolid } from '../../shapes/viscous-solid.ts';

/**
 * One round is three seconds: a whole number of drawings in both stepped styles (45 in toon, 36 in pixel), so the loop
 * closes exactly. The stack takes a coil every ROUND / coils seconds.
 */
const ROUND = 3;
const RELEASE = 0.8;
/** The first part of each coil's step in which the stack settles one coil lower. */
const SETTLE = 0.45;
/** From here to the end of its last step the lowest coil melts into the pool. */
const MELT = 0.55;
/** Flat hosts squash a solid's upright axis to cos(30 deg) (0.866). */
const ZK = Math.sqrt(0.75);
/** How far the 3D stack is lifted off the floor, in units, with its 2D picture kept in place by depth. */
const RISE = 0.08;
/** Depth per unit of height: the 3D scene leans back along the view ray, so the 2D picture stays put. */
const LEAN = 2 * (1 - ZK);

/** The stack sinking one coil lower: 1 when a new coil has just landed, 0 once the stack has settled. */
const sinkStep = (f: number): number => 1 - ease.outCubic(Math.min(1, f / SETTLE));
/** A fresh coil laying itself down round the plate. */
const lay = (f: number): number => ease.outCubic(Math.min(1, f / 0.5));
const melt = (f: number): number => (f > MELT ? 1 - ease.in((f - MELT) / (1 - MELT)) : 1);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export default defineEffect({
  id: 'ui.viscous',
  title: 'Honey rope',
  category: 'ui',
  kind: 'liquid',
  objects: ['plate', 'spoon'],
  use: 'A thick liquid, such as honey, syrup or jam, pours from a spoon and coils itself into a growing stack. Place it at the middle of the plate; stop it when the pouring ends.',
  find: {
    en: ['honey', 'honey pour', 'syrup', 'spoon rope', 'viscous fluid', 'coiling honey', 'jam', 'molasses', 'thick liquid', 'drizzle'],
    zh: ['蜂蜜', '糖浆', '倒蜂蜜', '黏稠液体', '果酱', '蜂蜜盘绕'],
  },
  events: ['objective', 'ui.target'],
  timing: 'sustained',
  duration: ROUND,
  release: RELEASE,
  attack: 0,
  extent: 2.8,
  // The spoon hangs above the plate and its handle reaches up and right.
  center: [0.4, 1.9],
  extentMax: 4.7,
  params: {
    thickness: { default: 0.16, min: 0.09, max: 0.26, about: 'Half the thickness of the honey rope and of each coil, in units.' },
    drop: { default: 1.6, min: 0.8, max: 2.6, about: 'How far the spoon hangs above the top of the stack, in units: the length of the falling rope.' },
    coils: { default: 5, min: 3, max: 7, about: 'Coils in the stack at once, and so how fast they pile up. Rounded to a whole number.' },
    radius: { default: 0.65, min: 0.4, max: 1, about: 'Half the width of each coil, in units.' },
    sway: { default: 0.5, min: 0, max: 1, about: 'How much the falling rope swings; 0 holds it still.' },
    sink: { default: 0.6, min: 0, max: 1, about: 'How far each coil is pressed flatter and wider as the coils above it settle on it.' },
    swing: { default: 0.5, min: 0, max: 1, about: 'How far the coils wander off the middle of the stack; 0 piles them straight up.' },
    shine: { default: 1, min: 0, max: 1.5, about: 'Strength of the bright streak along each coil and the rope; 0 for none.' },
    glints: { default: 6, min: 0, max: 14, about: 'Sparkles on the stack each second; 0 for none.' },
    plate: { default: 1.4, min: 0.9, max: 2, about: 'Half the width of the plate under the stack, in units.' },
  },
  variants: {
    maple: {
      about: 'Dark maple syrup: a thicker, deeper brown rope in a shorter stack that presses flat.',
      colors: ['#b5651d', '#5e2c0a', '#e8a85a', '#ffe2b8'], params: { thickness: 0.22, coils: 4, sink: 1, glints: 2 },
    },
    lime: {
      about: 'Sour lime syrup: a thin green rope piling up in many small coils.',
      colors: ['#a6e22e', '#2f8f2a', '#e3ff7a', '#f6ffd0'], params: { thickness: 0.1, coils: 7, radius: 0.5, drop: 2.2 },
    },
    jam: {
      about: 'Berry jam: a slow, heavy pink rope in wide coils on a big plate, with no sway.',
      colors: ['#d81b60', '#6a0f3b', '#ff8fb8', '#ffd6e6'], params: { sway: 0, radius: 0.9, plate: 1.9, thickness: 0.2, glints: 0 },
    },
    tall: {
      about: 'A long thin pour from high above that wanders as it lands.',
      params: { drop: 2.6, thickness: 0.1, sway: 1, swing: 1, coils: 6 },
    },
    inkRibbon: {
      about: 'A thick ribbon of dark ink pours down and folds over itself in broad glossy layers.',
      colors: ['#393348', '#100d19', '#625578', '#aea2c1'], glow: 0,
      params: { thickness: 0.26, drop: 1.65, coils: 4, radius: 0.74, sway: 1, sink: 0, swing: 1, shine: 0.85, glints: 0 },
      parts: { spoon: { off: true }, plate: { off: true }, pool: { off: true }, rope: { size: 2.6 } },
    },
  },
  build(fx) {
    const N = Math.round(fx.p.coils);
    const T = fx.p.thickness;
    const R = fx.p.radius;
    const dt = ROUND / N;
    // Each coil sits a little less than its own thickness above the one beneath, so they overlap and sink into one another.
    const dy = 1.5 * T;
    // The centre of the lowest coil, resting on the plate.
    const y0 = T * 0.9;
    const swing = fx.p.swing;
    const sway = fx.p.sway;
    const sinkAmt = fx.p.sink;
    const shine = fx.p.shine;
    const pr = fx.p.plate;
    // The spoon is fixed; its tip stays above where the stack tops out.
    const yTip = y0 + N * dy + fx.p.drop;
    const tipX = -0.05;
    // Unrecoloured, the shadow side of the honey is the honey darkened, not the theme's secondary colour (violet in neon).
    const tone = fx.recoloured() || fx.recoloured('coils') ? 1 : 0;
    const metal: Role = fx.recoloured() || fx.recoloured('spoon') || fx.recoloured('plate') ? 'accent' : 'core';
    const flat = fx.look.solid > 0;

    /** Where the coil laid at landing number `id` sits across, in units. */
    const across = (id: number): number => swing * 0.5 * R * Math.sin(2.4 * id + 0.7);
    /** Where it sits in depth: the coil rings wander off the middle in the scene, which the 2D view does not show. */
    const acrossD = (id: number): number => swing * 0.5 * R * Math.cos(2.4 * id + 0.7);
    /** The settled stack's average fall rate, in 3D units per second. */
    const fall = -dy / (dt * ZK);
    /** A small shift so the straight fall sits across the stepped settling, not above it. */
    const bias = -0.3 * dy;
    /** The standing round starts a hair after the build ends so no coil is drawn twice at the hand-over. */
    const STAND0 = ROUND + 1e-6;
    /** Where a solid's origin sits so its 2D picture is at [x, y] while its 3D body stands in space. */
    const solidPos = (x: number, y: number, depth = 0): Vec3 =>
      [x, LEAN * y - 2 * ZK * RISE + depth, y + RISE - 0.5 * depth / ZK];

    interface Coil { pos: Vec2; length: number; thick: number }
    /**
     * One coil at age index `n` (0 the one just landed) and share `f` through that step. `rest` is where it sits in the
     * stack, the number of coils beneath it; `sinks` says whether the stack is settling a coil lower as it goes.
     */
    const coil = (id: number, n: number, f: number, rest: number, sinks: boolean): Coil => {
      const age = (n + f) / N;
      const press = sinkAmt * age;
      const grow = n === 0 ? lay(f) : 1;
      const end = n === N - 1 ? melt(f) : 1;
      const m = grow * end;
      const thick = T * (1 - 0.42 * press) * m;
      const length = (R + T) * (1 + 0.3 * press) * m;
      const y = y0 + dy * rest + (sinks || n === 0 ? dy * sinkStep(f) : 0) - (T - thick) * 0.6;
      return { pos: [across(id), y], length, thick };
    };

    /** The standing stack's coil for slot `i` at round time u: its age index and step share. */
    const standing = (i: number, u: number): Coil => {
      const x = u * N;
      const s = Math.min(Math.floor(x), N - 1);
      const f = x - s;
      const n = (((s - i) % N) + N) % N;
      return coil(i, n, f, N - 1 - n, true);
    };

    /** The coil laid by landing number `k` while the stack is still building from the plate, at seconds `t`; none before it lands. */
    const building = (k: number, t: number): Coil => {
      const span = N - k;
      const x = (t - k * dt) / dt;
      if (x < 0) return { pos: [across(k), y0], length: 0, thick: 0 };
      const n = Math.min(Math.floor(x), span - 1);
      return coil(k, n, x - n, k, false);
    };

    const fadeOut = (e: number): number => (e < 0.55 ? 1 : 1 - ease.in((e - 0.55) / 0.45));
    const leave = { size: fadeOut, alpha: fadeOut };
    const body: Role = 'gold';
    // The streak of light on the honey: the hot core, except over a light background where the core is a deep ink colour and
    // would stain the honey.
    const hot: Role = fx.look.backdrop === 'light' && !fx.recoloured() ? 'gold' : 'core';
    // The shadow side in the solid's shading.
    const shadeRole: Role = tone ? 'secondary' : 'gold';

    // The plate, an ellipse lying on the floor. It stays put.
    fx.shape(disc, {
      name: 'plate', space: 'ground', pos: [0, -0.05], size: [pr * 1.2, 0.26], color: metal, color2: metal, glow: 0,
      p: { radius: 0.82, hole: -1, bloom: 0.4 }, close: leave,
    });

    // A pool of honey on the plate under the stack, that the lowest coils melt into.
    const poolLen = R * 1.45 + 0.25;
    fx.shape(disc, {
      name: 'pool', space: 'ground', pos: [0, 0.06, 0.03], size: [poolLen * 1.2, 0.2], color: shadeRole, color2: body, glow: 0.3,
      p: { radius: 0.8, hole: -1, bloom: 0.3 }, close: leave,
    });

    // The coils: solid rings of honey in the scene, up to one draw each. Each coil is a layer per phase so the ring keeps
    // its own place across and deep while it lays down, sits in the stack and melts away. The coil's average press
    // sets the ring's tube share of its width, so its front silhouette matches the drawn coil's thickness.
    const pressAvg = 0.5 * sinkAmt;
    const rho = Math.min(0.42, Math.max(0.07, (T * (1 - 0.42 * pressAvg)) / ((R + T) * (1 + 0.3 * pressAvg))));
    const torus = coilSolid(rho);
    const coilBase = {
      name: 'coils', geometry: torus, fallback: 'none' as const, gravity: 0, drag: 0, speed: 0,
      color: body, color2: shadeRole, color3: hot, rim: 0.85 * shine, emissive: 0.35,
      close: { size: fadeOut },
    };

    for (let id = 0; id < N; id++) {
      const side = across(id);
      const deep = acrossD(id);
      // 1. Landing: it lays itself down one slot high and presses into the stack.
      fx.mesh({
        ...coilBase, at: id * dt, dur: dt, loop: false, lift: fall,
        pos: solidPos(side, y0 + id * dy + dy + bias, deep),
        size: (u: number) => {
          const press = sinkAmt * (u / N);
          return (R + T) * (1 + 0.3 * press) * lay(u);
        },
      });
      // 2. Its rest in the stack while the stack is still building from the plate.
      if (id < N - 1) {
        const start = (id + 1) * dt;
        const span = ROUND - start;
        fx.mesh({
          ...coilBase, at: start, dur: span, loop: false,
          pos: solidPos(side, y0 + id * dy + bias, deep),
          size: (u: number) => building(id, start + u * span).length,
        });
      }
      // 3. The first standing round's remainder: it steps down to the bottom and melts before its own cycle starts.
      if (id > 0) {
        const span = id * dt;
        fx.mesh({
          ...coilBase, at: STAND0, dur: span, loop: false, lift: fall,
          pos: solidPos(side, y0 + id * dy + bias, deep),
          size: (u: number) => {
            const x = (u * span) / dt;
            const s = Math.min(Math.floor(x), id - 1);
            const f = x - s;
            const n = N - id + s;
            const age = (n + f) / N;
            const press = sinkAmt * age;
            const end = n === N - 1 ? melt(f) : 1;
            return (R + T) * (1 + 0.3 * press) * end;
          },
        });
      }
      // 4. Its own standing cycle: it lands on the top, steps down a slot every landing, then melts into the pool.
      fx.mesh({
        ...coilBase, at: STAND0 + id * dt, dur: ROUND, loop: true, lift: fall,
        pos: solidPos(side, y0 + N * dy + bias, deep),
        size: (u: number) => {
          const x = u * N;
          const n = Math.min(Math.floor(x), N - 1);
          const f = x - n;
          const age = (n + f) / N;
          const press = sinkAmt * age;
          const grow = n === 0 ? lay(f) : 1;
          const end = n === N - 1 ? melt(f) : 1;
          return (R + T) * (1 + 0.3 * press) * grow * end;
        },
      });
    }

    // The rope from the spoon to where the next coil lands. It lands on the top of the stack and swings round to the
    // next coil each step.
    const rope = (opening: boolean) => {
      const where = (u: number): { x: number; y: number } => {
        const x = u * N;
        const s = Math.min(Math.floor(x), N - 1);
        const f = x - s;
        const prev = s === 0 ? (opening ? 0 : across(N - 1)) : across(s - 1);
        const lx = mix(prev, across(s), ease.outCubic(Math.min(1, f / 0.5)));
        const rest = opening ? s : N - 1;
        return { x: lx, y: y0 + dy * rest + dy * sinkStep(f) + T * 0.55 };
      };
      return {
        name: 'rope',
        ...(opening ? { loop: false, dur: ROUND } : { at: STAND0, dur: ROUND }),
        path: (s: number, u: number): Vec3 => {
          const end = where(u);
          const bend = ease.inOut(Math.max(0, (s - 0.3) / 0.7));
          const wob = sway * 0.12 * Math.sin(2 * Math.PI * u * N * 2 + 5 * s) * Math.sin(Math.PI * s);
          const x = mix(tipX, end.x, bend) + wob;
          const y = mix(yTip - 0.12, end.y, s);
          // Depth in the scene: from the spoon's plane back to the coil it lands on, swinging as it falls.
          const land = Math.min(Math.floor(u * N), N - 1);
          const wave = sway * 0.12 * Math.sin(2 * Math.PI * u * N * 2 + 5 * s + 1.3) * Math.sin(Math.PI * s);
          const z = -LEAN * y + 2 * ZK * RISE - mix(0, acrossD(land), s) + wave;
          return [x, y, z];
        },
        width: 1.15 * T,
        taper: (s: number) => 1.1 - 0.5 * Math.sin(Math.PI * Math.min(1, s * 0.95)),
        color: shine > 0.2 ? ['gold', hot, 'gold', shadeRole] as const : ['gold', shadeRole] as const,
        glow: 0.7,
        segments: 24,
        close: { size: (e: number) => (e < 0.15 ? 1 : Math.max(0, 1 - (e - 0.15) / 0.3)), alpha: (e: number) => (e < 0.15 ? 1 : Math.max(0, 1 - (e - 0.15) / 0.3)) },
      };
    };
    fx.ribbon(rope(true));
    fx.ribbon(rope(false));

    // The spoon: a solid bowl tipped to pour, and a solid handle reaching up and to the right.
    const tilt = 0.5;
    const bowl: Vec2 = [tipX + 0.4 * Math.cos(tilt), yTip + 0.4 * Math.sin(tilt) + 0.02];
    const handle: Vec2 = [bowl[0] + 1.05 * Math.cos(tilt), bowl[1] + 1.05 * Math.sin(tilt)];
    const spoonFade = { size: fadeOut };
    const spoonMetal = { color: metal, color2: metal, color3: 'core' as const, rim: 0.5, emissive: 0.4, gravity: 0, drag: 0, speed: 0, close: spoonFade, fallback: 'none' as const };
    fx.mesh({
      ...spoonMetal, name: 'spoon', pos: solidPos(handle[0], handle[1]), size: 1,
      geometry: handleSolid(0.6, 0.05, tilt, 0.11, 0.018),
    });
    fx.mesh({
      ...spoonMetal, name: 'spoon', pos: solidPos(bowl[0], bowl[1]), size: 1,
      geometry: bowlSolid(0.45, 0.17, 0.32, tilt),
    });

    // Sparkles catching the light on the stack, spread through the depth of the stack.
    const pix = fx.look.theme.pixel > 0;
    fx.sprites({
      name: 'glints', sprite: 'mote', rate: fx.p.glints * fx.intensity, life: [0.45, 0.6],
      from: { shape: 'box', w: 2 * R, h: N * dy, at: [0, y0 + N * dy * 0.5] }, speed: [0.05, 0.2], gravity: -0.15,
      depthOffset: (p) => 0.4 + (p.r[3] - 0.5) * 2 * R,
      size: [0.04, 0.08], sizeOver: bump(0.5), alphaOver: pix || flat ? undefined : bump(0.5), color: 'core', glow: 1,
    });

    fx.sound('pop', { volume: 0.3, pitch: 0.6 });
  },
});
