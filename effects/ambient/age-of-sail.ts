import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Pen, Role, SimIo } from '../../core/index.ts';
import { gunwale, muzzleFlashes } from '../../shapes/ambient-broadside.ts';

/** Seconds the play takes: a whole number of frames at 12 and 15 drawings a second. */
const DURATION = 4;
/** Seconds before the first gun fires. */
const START = 0.15;
/** Every puff is gone by here, so nothing is left at the end. */
const SMOKE_END = 3.8;
/** Seconds a muzzle flash lasts. */
const FLASH_LIFE = 0.22;
/** Half the height of the muzzle-flash quad, in units. */
const FLASH_ROOM = 1.15;
/** Height of the top of a gun above the rail, in units. */
const GUN = 0.1;
const zFrac = (v: number): number => v - Math.floor(v);

interface Puff { rank: number; born: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; grow: number; r: number; kind: number }
interface Spark { rank: number; born: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number }
interface Cloud { puffs: Puff[]; t: number }
interface Shower { sparks: Spark[]; t: number }

export default defineEffect({
  id: 'ambient.age-of-sail',
  title: 'Broadside',
  category: 'ambient',
  use: 'A ship fires a broadside: a row of cannon along the rail go off in quick order and their smoke rolls together into one long bank. Play it at the middle of the gunwale.',
  find: {
    en: ['broadside', 'cannon', 'cannons', 'gun line', 'gunsmoke', 'powder smoke', 'ship guns', 'naval battle', 'pirate ship', 'volley'],
    zh: ['舷炮齐射', '大炮', '火炮', '炮火', '海战', '海盗船', '火药烟'],
  },
  events: ['attack.shoot', 'explode.small'],
  timing: 'once',
  duration: DURATION,
  extent: 3.7,
  center: [0.6, 1.1],
  extentMax: 6.5,
  params: {
    guns: { default: 8, min: 3, max: 12, about: 'Cannon in the row. Rounded to a whole number.' },
    delay: { default: 0.08, min: 0.03, max: 0.16, about: 'Seconds between one gun and the next: short is a crashing volley, long a ripple.' },
    density: { default: 5, min: 2, max: 9, about: 'Puffs of smoke each gun throws: few leave gaps in the bank, many close it into one wall. Rounded to a whole number.' },
    linger: { default: 1.7, min: 1, max: 2.3, about: 'Seconds a puff of smoke hangs before it thins away.' },
    span: { default: 2.4, min: 1.5, max: 3.2, about: 'Half the length of the row of guns, in units.' },
    billow: { default: 1, min: 0.6, max: 1.4, about: 'How large each puff swells, in units.' },
    drift: { default: 0.6, min: 0, max: 1.4, about: 'How fast the smoke rolls along the deck in the direction the guns fire in order; 0 lets it hang.' },
    flash: { default: 0.28, min: 0.14, max: 0.5, about: 'Size of each muzzle flash, in units.' },
    sparks: { default: 5, min: 0, max: 12, about: 'Glowing sparks each gun throws; 0 for none. Rounded to a whole number.' },
  },
  variants: {
    ripple: {
      about: 'A slow ripple of fire down the row, with fewer, larger puffs that stay a while.',
      params: { delay: 0.16, density: 3, billow: 1.1, linger: 2.2 },
    },
    volley: {
      about: 'A crashing volley: every gun almost at once, a thick bank and a shower of sparks.',
      colors: ['#ffb12b', '#7a6a58', '#ffd98a', '#fff4d6'],
      params: { delay: 0.03, density: 8, sparks: 12, flash: 0.4 },
    },
    night: {
      about: 'A night action: dark powder smoke with a hard orange flash and hot sparks.',
      colors: ['#ff6a00', '#2d2a44', '#ff2d6a', '#ffd9a0'],
      params: { flash: 0.4, sparks: 10, linger: 1.3 },
      parts: { smoke: { brightness: -0.1 } },
    },
    skiff: {
      about: 'A small boat with four little guns and a thin, quick wisp of smoke.',
      params: { guns: 4, span: 1.5, density: 3, billow: 0.7, flash: 0.16, sparks: 2, linger: 1.1 },
    },
  },
  build(fx) {
    const n = Math.round(fx.p.guns);
    const per = Math.round(fx.p.density);
    const sparks = Math.round(fx.p.sparks);
    const gap = fx.p.delay;
    const span = fx.p.span;
    const cell = (2 * span) / n;
    const gunX = (k: number): number => -span + (k + 0.5) * cell;
    const fireAt = (k: number): number => START + k * gap;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const windowEnd = fireAt(n - 1) + FLASH_LIFE;

    // ---- the rail and its guns: stand through the play, then draw themselves in at the very end.
    const standing = (u: number): number => 1 - clamp01((u - 0.9) / 0.08);
    fx.shape(gunwale, {
      name: 'gunwale', pos: [0, 0, 0], facing: 'upright', size: [span + 0.25, 0.4], color: 'secondary', color2: 'accent',
      alpha: keys([0, 1], [0.985, 1], [1, 0]), glow: 0,
      p: { n, half: span, base: 0, thick: (u) => (flat ? 0.17 : 0.1) * standing(u), gun: (u) => GUN * standing(u) },
    });

    // ---- the muzzle flashes, one gun after the next. Each flash grows and shrinks away on its own in the shader.
    const flashFor = Math.min(DURATION, windowEnd + 0.05);
    fx.shape(muzzleFlashes, {
      name: 'flashes', pos: [0, FLASH_ROOM - 0.15, 0.02], facing: 'upright', size: [span + 0.6, FLASH_ROOM], dur: flashFor, color: 'primary', color2: 'core', color3: 'secondary',
      alpha: keys([0, 1], [0.97, 1], [1, 0]), glow: 0.8,
      p: { n, half: span, base: GUN - (FLASH_ROOM - 0.15), size: fx.p.flash, start: START, gap, life: FLASH_LIFE },
    });

    // ---- smoke: puffs thrown up from each gun as it fires, swelling and rolling along the deck until they join.
    const cloud = (rng: { range(a: number, b: number): number; next(): number }): Cloud => {
      const puffs: Puff[] = [];
      for (let k = 0; k < n; k += 1) {
        for (let j = 0; j < per; j += 1) {
          const born = fireAt(k) + rng.range(0, 0.06);
          const life = Math.min(fx.p.linger * rng.range(0.8, 1.2), SMOKE_END - born);
          const x = gunX(k) + rng.range(-0.3, 0.3) * cell;
          const vx = rng.range(-0.3, 0.7);
          const vy = rng.range(0.9, 2);
          const grow = fx.p.billow * rng.range(0.6, 1);
          const r = rng.next();
          const zr = zFrac(Math.sin(r * 127.1 + 311.7) * 43758.5453);
          puffs.push({
            rank: (j + 0.5) / per, born, life,
            x, y: GUN + 0.05, z: 0.04, vx, vy, vz: (zr * 1.4 - 0.35) * 1.35,
            grow, r, kind: j % 4,
          });
        }
      }
      return { puffs, t: 0 };
    };
    const stepCloud = (s: Cloud, dt: number, t: number, io: SimIo): void => {
      s.t = t;
      for (const p of s.puffs) {
        if (t >= p.born && t <= p.born + p.life) {
          // Drag takes the first throw away, a small buoyancy (the game's gravity scales it) lifts the bank, and the roll
          // pulls it along the deck, with the game's wind on top.
          const damp = Math.exp(-1.7 * dt);
          p.vx = p.vx * damp + (fx.p.drift * 0.9 - p.vx * damp) * 0.9 * dt + io.wind * dt;
          p.vy = p.vy * damp - -0.5 * io.gravity * dt;
          p.vz *= damp;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (io.floor && p.y < io.floor.y) {
            p.y = io.floor.y;
            p.vy = Math.abs(p.vy) * io.floor.bounce;
          }
        }
      }
    };
    const drawCloud = (s: Cloud, pen: Pen, io: SimIo): void => {
      for (const p of s.puffs) {
        const age = s.t - p.born;
        const f = age / p.life;
        const swell = 0.12 + (p.grow - 0.12) * ease.out(clamp01(age / (0.6 * p.life)));
        const out = flat ? 1 - ease.in(clamp01((f - 0.7) / 0.3)) : 1 - 0.25 * ease.in(clamp01((f - 0.55) / 0.45));
        const alpha = flat ? 1 : 0.8 * clamp01(age / 0.1) * (1 - ease.in(clamp01((f - 0.5) / 0.5)));
        const r = swell * out * (soft ? 1.3 : 1);
        if (age >= 0 && age <= p.life && p.rank <= io.density * (flat ? 0.75 : 1) && r >= 0.03 && alpha >= 0.02) {
          // Soft themes shade each puff: a darker one a little low and aside, the pale body over it (an accent puff now
          // and then catches the flash). Flat themes would ink every edge of that, so a puff there is one colour.
          const body: Role = p.kind === 2 ? 'accent' : p.kind === 1 && flat ? 'secondary' : 'core';
          if (!flat) pen.mark({ x: p.x + 0.06 * r, y: p.y - 0.12 * r, z: p.z - 0.05 * r, size: r, sprite: 'puff', color: 'secondary', alpha: alpha * 0.8, glow: 0, rand: p.r });
          pen.mark({ x: p.x, y: p.y, z: p.z, size: r * (flat ? 1 : 0.92), sprite: 'puff', color: body, alpha, glow: 0, rand: p.r });
          if (!flat && p.kind !== 2) pen.mark({ x: p.x - 0.2 * r, y: p.y + 0.22 * r, z: p.z + 0.06 * r, size: r * 0.42, sprite: 'puff', color: 'accent', alpha: alpha * 0.55, glow: 0, rand: p.r });
        }
      }
    };
    fx.sim<Cloud>({ name: 'smoke', facing: 'upright', init: cloud, step: (s, dt, t, _rng, io) => stepCloud(s, dt, t, io), draw: (s, pen, _t, io) => drawCloud(s, pen, io) });

    // ---- sparks flung from the muzzles with each shot.
    if (sparks > 0) {
      fx.sim<Shower>({
        name: 'sparks',
        facing: 'upright',
        init: (rng) => {
          const list: Spark[] = [];
          for (let k = 0; k < n; k += 1) {
            for (let j = 0; j < sparks; j += 1) {
              const ang = Math.PI / 2 + rng.range(-0.7, 0.7);
              const sp = rng.range(2, 5);
              const born = fireAt(k) + rng.range(0, 0.04);
              const life = rng.range(0.3, 0.6);
              const r = rng.next();
              const zr = zFrac(Math.sin(r * 269.5 + 183.3) * 43758.5453) * 2 - 1;
              list.push({
                rank: (j + 0.5) / sparks, born, life, x: gunX(k), y: GUN + 0.1, z: 0.06,
                vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, vz: zr * sp * 0.55, r,
              });
            }
          }
          return { sparks: list, t: 0 };
        },
        step: (s, dt, t, _rng, io) => {
          s.t = t;
          for (const p of s.sparks) {
            if (t >= p.born && t <= p.born + p.life) {
              const damp = Math.exp(-1.2 * dt);
              p.vx = p.vx * damp + io.wind * dt;
              p.vy = p.vy * damp - 5 * io.gravity * dt;
              p.vz *= damp;
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              p.z += p.vz * dt;
              if (io.floor && p.y < io.floor.y) {
                p.y = io.floor.y;
                p.vy = Math.abs(p.vy) * io.floor.bounce;
              }
            }
          }
        },
        draw: (s, pen, _t, io) => {
          for (const p of s.sparks) {
            const f = (s.t - p.born) / p.life;
            const size = (0.045 + 0.03 * p.r) * (1 - ease.in(clamp01((f - 0.4) / 0.6)));
            if (f >= 0 && f <= 1 && size >= 0.012 && p.rank <= io.density) {
              pen.mark({
                x: p.x, y: p.y, z: p.z, size, aspect: flat ? 1 : 2.5, rot: Math.atan2(p.vy, p.vx), sprite: 'spark',
                color: p.r > 0.5 ? 'primary' : 'core', alpha: 1, glow: soft ? 1 : 0, rand: p.r,
              });
            }
          }
        },
      });
    }

    // ---- the glare of the guns on the sea and the rigging: a pulse of light for each shot.
    fx.light({
      name: 'glare', pos: [0, 0.8, 0.25], color: 'primary', radius: span * 2 + 2,
      intensity: (u) => {
        const t = u * DURATION;
        let sum = 0;
        for (let k = 0; k < n; k += 1) {
          const a = (t - fireAt(k)) / (FLASH_LIFE * 1.5);
          if (a > 0 && a < 1) sum += 1 - a;
        }
        return Math.min(2, sum * 0.8);
      },
    });

    for (let k = 0; k < n; k += 1) fx.sound(k % 2 === 0 ? 'heavy' : 'hit', { at: fireAt(k), volume: 0.7 });
    fx.feel({ shake: 0.2 });
  },
});
