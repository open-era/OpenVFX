import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { wallSpill } from '../../shapes/faint-wall-trail.ts';

type Params = 'radius' | 'wallHeight' | 'walls' | 'trail' | 'circuits' | 'height' | 'wobble' | 'trailWidth' | 'motes' | 'spill';

/** One loop: a whole number of drawings in every stepped theme (6 s is 90 at 15 fps and 72 at 12 fps). */
const PERIOD = 6;
const RELEASE = 0.7;
/** Wall thickness as a share of wall height. */
const WALL_T = 0.14;
/** Share of the chord between neighbours each wall panel fills; the small gaps let the light show through. */
const WALL_FILL = 0.88;
/** Undulations the trail rides around the wall ring. */
const RIDGES = 3;
/** Mote slots spread through one loop; the `motes` parameter chooses how many of them are drawn. */
const MOTE_SLOTS = 240;
/** Motes the `motes` parameter counts by default. */
const MOTE_REF = 60;
/** Radius of the floor spill ring as a share of its quad half-size. */
const SPILL_QUAD = 0.84;

interface MoteSeed {
  birth: number;
  life: number;
  radial: number;
  drift: number;
  rise: number;
  size: number;
  role: Role;
  phase: number;
}

/** Shared builder for the full play and the calm reduced-motion one. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = p.radius * k;
  const H = p.wallHeight * k;
  const turnCount = Math.max(4, Math.round(p.walls));
  const t = WALL_T * H;
  const circuits = Math.max(1, Math.round(p.circuits));
  const arc = clamp01(p.trail) * TAU;
  const phase0 = fx.rand.next() * TAU;
  const wallTurn = fx.rand.next() * (TAU / turnCount);
  const waveA = fx.rand.next() * TAU;
  const waveB = fx.rand.next() * TAU;
  const trailW = 0.26 * p.trailWidth * k;

  const headU = (u: number): number => (calm ? 0.018 * Math.sin(TAU * u) : u);
  const turn = (u: number): number => phase0 + TAU * circuits * headU(u);

  // Outside the wall faces the light runs, riding a fixed wavy ridge around the ring.
  const trailR0 = R + t * 0.5 + 0.12 + 0.04 * H;
  const radiusAt = (a: number): number => trailR0 + 0.05 * H * p.wobble * Math.sin(2 * a + waveB);
  const heightAt = (a: number): number => H * (p.height + 0.36 * p.wobble * Math.sin(RIDGES * a + waveA));

  // ---- 1. The walls: a ring of upright wall panels standing on the ground around the arena.
  // Each panel is a solid slab; the whole ring is one batch, turned to the play's random heading.
  const chord = 2 * R * Math.sin(Math.PI / turnCount);
  const panelLen = chord * WALL_FILL;
  const outline: [number, number][] = [[-t / 2, 0], [t / 2, 0], [t / 2, H], [-t / 2, H]];
  fx.mesh({
    name: 'walls',
    geometry: { kind: 'extrude', outline, depth: panelLen },
    size: 1,
    count: turnCount,
    radius: R,
    rot: wallTurn,
    variation: 0,
    pos: [0, 0, 0],
    color: 'secondary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.3,
    emissive: 0.05,
    alpha: 1,
    close: { size: (e: number) => Math.max(0, 1 - e) ** 2 },
    fallback: 'none',
  });

  // ---- 2. The faint trail: a narrow band of light and a wider soft halo, circling the walls in a ring
  // above the ground, its tail thinning out behind the head.
  const trailPath = (s: number, u: number): [number, number, number] => {
    const a = turn(u) - (1 - s) * arc;
    const r = radiusAt(a);
    return [Math.cos(a) * r, Math.sin(a) * r, heightAt(a)];
  };
  const taperBand = (s: number): number => Math.pow(s, 1.35) * Math.sqrt(Math.max(0, 1 - Math.pow(s, 10)));
  const taperHalo = (s: number): number => Math.pow(s, 1.1) * Math.sqrt(Math.max(0, 1 - Math.pow(s, 9)));

  fx.ribbon({
    name: 'trail',
    space: 'ground',
    path: trailPath,
    segments: 36,
    width: trailW * (soft ? 2.6 : 1.5),
    taper: taperHalo,
    color: ['secondary', 'secondary', 'primary', 'accent'],
    alpha: soft ? 0.36 : 1,
    glow: 0.6,
  });
  fx.ribbon({
    name: 'trail',
    space: 'ground',
    path: trailPath,
    segments: 36,
    width: (u: number) => trailW * (calm ? 0.92 + 0.08 * Math.sin(TAU * u) : 1),
    taper: taperBand,
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: 1,
    glow: 0.9,
  });

  // ---- 3. Light spilled on the floor around the foot of the walls, brightest under the passing head.
  const spillR = trailR0 + 0.09 + 0.02 * H;
  const spillS = spillR / SPILL_QUAD;
  const spillW = (0.09 + 0.05 * p.spill) * H / spillS;
  fx.shape(wallSpill, {
    name: 'spill',
    space: 'ground',
    pos: [0, 0],
    size: spillS,
    dur: PERIOD,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.7 : 0.12,
    alpha: p.spill,
    p: { radius: SPILL_QUAD, width: spillW, head: turn, arc: arc * 0.92, glow: 0.8 + 0.4 * p.spill },
  });

  // ---- 4. Faint motes shed from the head of the trail, drifting off it in the air around the walls.
  const seeds: MoteSeed[] = [];
  for (let i = 0; i < MOTE_SLOTS; i += 1) {
    const role: Role = i % 5 === 0 ? 'core' : i % 5 <= 2 ? 'accent' : 'primary';
    seeds.push({
      birth: (i + fx.rand.range(0.05, 0.95)) / MOTE_SLOTS,
      life: fx.rand.range(0.9, 2.2),
      radial: fx.rand.range(-0.1, 0.16) * H,
      drift: fx.rand.range(-0.13, 0.13),
      rise: fx.rand.range(0.05, 0.22) * H,
      size: fx.rand.range(0.05, 0.095),
      role,
      phase: fx.rand.next() * TAU,
    });
  }
  const moteSoft = soft ? 0.75 : 1;
  fx.sim<null>({
    name: 'motes',
    space: 'ground',
    init: () => null,
    step: () => undefined,
    draw(_s: null, pen: Pen, time: number, io: SimIo) {
      const n = Math.min(MOTE_SLOTS, Math.round(p.motes * (MOTE_SLOTS / MOTE_REF) * io.density * io.intensity));
      if (n <= 0) return;
      const u = ((time / PERIOD) % 1 + 1) % 1;
      if (calm) {
        const head = turn(u);
        for (let i = 0; i < n; i += 1) {
          const m = seeds[i]!;
          const a = head - m.birth * arc * 0.95;
          const r = radiusAt(a) + m.radial + 0.06;
          const z = heightAt(a) + 0.05 * H + Math.sin(m.phase) * 0.04 * H;
          const breathe = 0.55 + 0.45 * Math.sin(TAU * u + m.phase);
          pen.mark({
            x: Math.cos(a) * r, y: Math.sin(a) * r, z,
            size: m.size * k * (0.8 + 0.35 * breathe),
            sprite: 'mote',
            color: m.role,
            alpha: moteSoft * (0.45 + 0.55 * breathe),
            glow: 0.7,
          });
        }
        return;
      }
      for (let i = 0; i < n; i += 1) {
        const m = seeds[i]!;
        let frac = u - m.birth;
        frac -= Math.floor(frac);
        const age = frac * PERIOD;
        if (age < m.life) {
          const ph = age / m.life;
          const a0 = turn(m.birth);
          const a = a0 + m.drift * age;
          const r = radiusAt(a0) + m.radial + 0.07 * age;
          const z = heightAt(a0) + 0.04 * H + 0.5 * m.rise * io.gravity * age * age + 0.02 * H * Math.sin(TAU * ph + m.phase);
          const grow = Math.sin(Math.PI * Math.pow(ph, 0.8));
          const size = m.size * k * (0.55 + 0.45 * grow);
          if (size >= 0.012) {
            pen.mark({
              x: Math.cos(a) * r + 0.5 * io.wind * age * age, y: Math.sin(a) * r, z,
              size,
              sprite: 'mote',
              color: m.role,
              alpha: moteSoft * grow,
              glow: 0.75,
            });
          }
        }
      }
    },
  });

  fx.sound('shimmer', { loop: true, volume: 0.13, pitch: 0.8 });
}

export default defineEffect({
  id: 'ambient.faint-wall-trail',
  title: 'Faint light trail circling walls',
  category: 'ambient',
  use: 'Place at the centre of a walled ring or room to send a faint ribbon of light circling the walls, shedding a few dim motes.',
  find: {
    en: ['faint light trail circling walls', 'dim glow running around walls', 'light circling a walled room',
      'faint wisp circling stone walls', 'ambient light streak around walls'],
    zh: ['微弱光迹绕墙', '淡淡的光带绕着墙壁转', '微光环游走围墙', '光圈沿墙绕行'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.9,
  extentMax: 3.8,
  kind: 'trail',
  objects: ['walls'],
  params: {
    radius: { default: 2.05, min: 1.5, max: 2.7, about: 'Radius of the wall ring in units.' },
    wallHeight: { default: 0.9, min: 0.55, max: 1.35, about: 'Height of the wall panels in units.' },
    walls: { default: 12, min: 6, max: 18, about: 'Wall panels around the ring, rounded to a whole count.' },
    trail: { default: 0.36, min: 0.16, max: 0.62, about: 'Share of the ring the glowing arc covers; smaller is a shorter trail.' },
    circuits: { default: 1, min: 1, max: 2, about: 'Circuits the light makes around the walls in one loop, rounded to a whole count.' },
    height: { default: 1, min: 0.4, max: 1.3, about: 'Height of the trail above the floor as a share of wall height.' },
    wobble: { default: 0.3, min: 0, max: 0.5, about: 'How far the trail rises and dips around the ring; 0 leaves a level loop.' },
    trailWidth: { default: 1, min: 0.55, max: 1.65, about: 'Width of the glowing ribbon.' },
    motes: { default: 26, min: 0, max: 60, about: 'Faint motes shed from the trail; 0 for none.' },
    spill: { default: 0.7, min: 0, max: 1, about: 'Brightness of the light spilled on the floor around the walls; 0 for none.' },
  },
  variants: {
    emberWatch: {
      about: 'A warm ember-orange wisp patrols a low broad wall ring with a short arc and many rising specks.',
      colors: ['#ff9d4d', '#6b2b16', '#ffe2a8', '#fff6e0'],
      speed: 0.9,
      params: { radius: 2.35, wallHeight: 0.72, walls: 8, trail: 0.22, height: 0.78, wobble: 0.22, trailWidth: 1.2, motes: 44, spill: 0.85 },
    },
    blueHour: {
      about: 'A cool pale-blue trail drifts slowly around a tall wide wall ring, leaving a long soft arc above a steady floor glow.',
      colors: ['#7fb6ff', '#1d2f63', '#bfe6ff', '#f2fbff'],
      speed: 0.75,
      params: { radius: 2.55, wallHeight: 1.3, walls: 14, trail: 0.56, height: 0.95, wobble: 0.4, trailWidth: 0.85, motes: 18, spill: 0.9 },
    },
    quickWisps: {
      about: 'A fast narrow green trail whips around a tight ring of many short walls, weaving high and low with almost no motes.',
      colors: ['#9dffb0', '#1d5c3a', '#e2ffe6', '#ffffff'],
      speed: 1.9,
      params: { radius: 1.7, wallHeight: 0.95, walls: 18, trail: 0.3, height: 1.05, wobble: 0.5, trailWidth: 0.7, motes: 8, spill: 0.45 },
    },
    bareArc: {
      about: 'The light circles a bare place with no walls, its ribbon wider and the floor spill brighter around the bare ring.',
      colors: ['#e6dcff', '#4a3f7a', '#fff3d6', '#ffffff'],
      parts: { walls: { off: true } },
      params: { trail: 0.45, trailWidth: 1.5, height: 0.75, wobble: 0.2, motes: 40, spill: 1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
