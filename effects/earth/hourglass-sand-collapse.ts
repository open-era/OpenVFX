import { defineEffect, ease } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { disc } from '../../shapes/basic.ts';

type Puff = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; size: number; rot: number; spin: number; tone: number;
};

type PuffsState = { puffs: Puff[]; next: number; credit: number };

type Names =
  | 'height' | 'bulb' | 'fill' | 'collapse' | 'pulses' | 'grains' | 'grainSize'
  | 'puffs' | 'puffSize' | 'puffSpread';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export default defineEffect({
  id: 'earth.hourglass-sand-collapse',
  title: 'Hourglass sand collapsing in puffs',
  category: 'earth',
  use: 'Play on a standing hourglass when its upper sand drops in pulsing bursts that puff dust out around the glass.',
  find: {
    en: ['hourglass sand collapsing in puffs', 'sand collapsing in hourglass puffs', 'hourglass sandburst collapse', 'sand draining in puffs', 'hourglass puff dust'],
    zh: ['沙漏沙子塌成团', '沙漏沙团崩落', '沙漏塌沙冒灰', '沙漏沙崩成团'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: 2.5,
  center: [0, 1.2],
  extent: 1.95,
  extentMax: 2.9,
  kind: 'grains',
  objects: ['hourglass'],
  params: {
    height: { default: 2.1, min: 1.7, max: 2.6, about: 'Height of the glass hourglass between its two frame plates.' },
    bulb: { default: 0.68, min: 0.5, max: 0.84, about: 'Radius of the widest part of each glass bulb.' },
    fill: { default: 0.95, min: 0.6, max: 1, about: 'How full the upper bulb starts before the sand collapses.' },
    collapse: { default: 1.5, min: 0.85, max: 1.8, about: 'Seconds the upper sand takes to collapse.' },
    pulses: { default: 4, min: 2, max: 6, about: 'Number of collapse pulses and puff bursts.' },
    grains: { default: 230, min: 80, max: 400, about: 'Falling sand grains released through the neck per second.' },
    grainSize: { default: 0.04, min: 0.026, max: 0.055, about: 'Half-size of each falling sand grain.' },
    puffs: { default: 32, min: 12, max: 56, about: 'Dust puffs bursting out as the pulses drop the sand.' },
    puffSize: { default: 0.17, min: 0.1, max: 0.26, about: 'Half-size of each dust puff.' },
    puffSpread: { default: 0.9, min: 0.5, max: 1.5, about: 'Distance each dust puff bursts outward from the glass.' },
  },
  variants: {
    puffburst: {
      about: 'Two heavy collapses throw out a few huge puffs while the grain stream thins.',
      colors: ['#f1d28c', '#b47a3a', '#fff2c6'],
      params: { pulses: 2, puffs: 52, puffSize: 0.24, puffSpread: 1.3, grains: 120, grainSize: 0.026 },
    },
    slowTrickle: {
      about: 'A long patient drain of fine pale grains with tiny wisps of dust.',
      colors: ['#d9e2ec', '#7d8fa8', '#ffffff'],
      params: { collapse: 1.8, pulses: 6, puffs: 18, puffSize: 0.11, puffSpread: 0.6, grains: 380, grainSize: 0.026, fill: 0.85 },
    },
    quickFizz: {
      about: 'A fast snap of the sand with a dense short spray and small bright puffs.',
      speed: 1.15,
      params: { collapse: 0.85, pulses: 3, grains: 360, grainSize: 0.028, puffs: 24, puffSize: 0.13, puffSpread: 0.75 },
    },
    amberTower: {
      about: 'A tall slender amber hourglass whose great puffs spread wide.',
      colors: ['#f0c46a', '#9c5a28', '#ffe6a8'],
      params: { height: 2.5, bulb: 0.58, puffSpread: 1.4, puffSize: 0.22, pulses: 3, grainSize: 0.045 },
    },
  },
  build(fx) {
    const { height, bulb, fill, collapse, pulses, grains, grainSize, puffs: puffCount, puffSize, puffSpread } =
      fx.p as Record<Names, number>;
    const D = fx.duration;
    const k = Math.pow(fx.intensity, 0.22);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const H = height;
    const R = bulb;
    const pt = 0.06 * H;
    const PR = 1.22 * R;
    const glassBase = pt;
    const waistY = glassBase + H / 2;
    const postR = 1.1 * R;
    const postW = 0.085 * R;

    // Collapse schedule: P quick drops separated by pauses, so the sand falls in visible pulses.
    const P = Math.max(1, Math.round(pulses));
    const tC0 = 0.18;
    const span = collapse;
    const pulseAt = (i: number) => tC0 + span * i / P;
    const pulseLen = Math.max(0.06, 0.42 * span / P);
    const progress = (t: number): number => {
      let sum = 0;
      for (let i = 0; i < P; i++) sum += ease.smooth(clamp01((t - pulseAt(i)) / pulseLen));
      return sum / P;
    };
    // Whole-prop envelope: a quick swell at the start, and a smooth shrink shut at the end.
    const gU = (u: number) => ease.smooth(clamp01(u / 0.045)) * ease.smooth(clamp01((1 - u) / 0.14));
    const progU = (u: number) => progress(u * D);
    const topScale = (u: number) => gU(u) * fill * (1 - progU(u));
    const pileScale = (u: number) => gU(u) * fill * (0.045 + 0.955 * progU(u));
    const dust = (part: string): Role => (fx.recoloured(part) ? 'primary' : 'gold');

    const plateProfile: readonly (readonly [number, number])[] = [
      [0, 0],
      [0.8 * PR, 0],
      [0.94 * PR, 0.16 * pt],
      [PR, 0.42 * pt],
      [0.94 * PR, 0.82 * pt],
      [0.8 * PR, pt],
      [0, pt],
    ];
    const postProfile: readonly (readonly [number, number])[] = [
      [0, 0],
      [postW, 0],
      [postW * 0.78, 0.07 * H],
      [postW * 0.78, 0.93 * H],
      [postW, H],
      [0, H],
    ];
    const glassProfile: readonly (readonly [number, number])[] = [
      [0, 0],
      [0.66 * R, 0],
      [0.92 * R, 0.055 * H],
      [R, 0.2 * H],
      [0.9 * R, 0.36 * H],
      [0.5 * R, 0.455 * H],
      [0.17 * R, 0.485 * H],
      [0.17 * R, 0.515 * H],
      [0.5 * R, 0.545 * H],
      [0.9 * R, 0.64 * H],
      [R, 0.8 * H],
      [0.92 * R, 0.945 * H],
      [0.66 * R, H],
      [0, H],
    ];
    const topProfile: readonly (readonly [number, number])[] = [
      [0.145 * R, 0],
      [0.48 * R, 0.06 * H],
      [0.69 * R, 0.12 * H],
      [0.8 * R, 0.2 * H],
      [0.855 * R, 0.3 * H],
      [0.8 * R, 0.4 * H],
    ];
    const pileProfile: readonly (readonly [number, number])[] = [
      [0, 0],
      [0.55 * R, 0],
      [0.8 * R, 0.035 * H],
      [0.86 * R, 0.12 * H],
      [0.84 * R, 0.24 * H],
      [0.74 * R, 0.36 * H],
      [0.5 * R, 0.44 * H],
      [0.2 * R, 0.475 * H],
      [0, 0.49 * H],
    ];

    // 1. Dust settling on the floor under the hourglass: soft contact mark, drawn first so it lies beneath.
    fx.shape(disc, {
      name: 'groundDust', space: 'ground', pos: [0, 0.01],
      size: (u) => gU(u) * PR * (0.84 + 0.5 * ease.outCubic(progU(u))),
      color: 'secondary', color2: dust('groundDust'), color3: 'accent',
      alpha: flat ? 0.55 : (u) => (0.26 + 0.2 * progU(u)) * ease.smooth(clamp01((1 - u) / 0.14)),
      glow: 0,
      p: { radius: 0.8, hole: -0.1, bloom: soft ? 0.25 : 0 },
    });

    // 2. The hourglass prop: two frame plates, four turned corner posts and the glass vessel.
    fx.mesh({
      name: 'hourglass', pos: [0, 0, 0], size: gU, variation: 0,
      geometry: { kind: 'lathe', profile: plateProfile, segments: 14 },
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.3, emissive: 0.06, fallback: 'none',
    });
    fx.mesh({
      name: 'hourglass', pos: (u) => [0, 0, (glassBase + H) * gU(u)], size: gU, variation: 0,
      geometry: { kind: 'lathe', profile: plateProfile, segments: 14 },
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.3, emissive: 0.06, fallback: 'none',
    });
    fx.mesh({
      name: 'hourglass', pos: (u) => [0, 0, glassBase * gU(u)], size: gU, count: 4, radius: (u) => postR * gU(u),
      rot: 0, variation: 0,
      geometry: { kind: 'lathe', profile: postProfile, segments: 8 },
      color: 'secondary', color2: 'accent', color3: 'core', rim: 0.35, emissive: 0.08, fallback: 'none',
    });
    fx.mesh({
      name: 'hourglass', pos: (u) => [0, 0, glassBase * gU(u)], size: gU, variation: 0,
      geometry: { kind: 'lathe', profile: glassProfile, segments: 18 },
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.9, emissive: 0.34,
      alpha: flat ? 1 : 0.32, fallback: 'none',
    });

    // 3. Sand inside the glass: the full upper bulb collapses in steps toward the waist while the lower pile grows.
    fx.mesh({
      name: 'topSand', pos: (u) => [0, 0, waistY * gU(u)], size: topScale, variation: 0,
      geometry: { kind: 'lathe', profile: topProfile, segments: 14 },
      color: dust('topSand'), color2: 'secondary', color3: 'core', rim: 0.36, emissive: 0.14, fallback: 'none',
    });
    fx.mesh({
      name: 'pile', pos: (u) => [0, 0, glassBase * gU(u)], size: pileScale, variation: 0,
      geometry: { kind: 'lathe', profile: pileProfile, segments: 14 },
      color: dust('pile'), color2: 'secondary', color3: 'core', rim: 0.36, emissive: 0.14, fallback: 'none',
    });

    // 4. Falling grains through the waist: a spatial field with real gravity, launched from the neck.
    fx.field({
      name: 'flow', sprite: 'mote',
      at: tC0, dur: span,
      rate: grains * fx.intensity,
      life: [0.34, 0.56],
      from3d: { shape: 'sphere', r: 0.075 * R, at: [0, waistY, 0] },
      dir: -Math.PI / 2, spread: 0.32,
      speed: [0.25, 1.0], gravity: 7.2, drag: 0.35,
      size: [grainSize * 0.68 * k, grainSize * 1.22 * k],
      sizeOver: (u) => 1 - u * u * u,
      alphaOver: (u) => (flat ? 1 : 1 - u * u),
      color: [dust('flow'), 'core', 'secondary'],
      glow: soft ? 0.35 : 0,
    });

    // 5. Dust puffs bursting out around the upper bulb at each pulse, spread through depth as a stepped sim.
    const perPulse = Math.max(0.2, (puffCount * fx.intensity) / P);
    fx.sim<PuffsState>({
      name: 'puffs',
      init: () => ({ puffs: [], next: 0, credit: 0 }),
      step(state, dt, t, rng, io) {
        while (state.next < P && t >= pulseAt(state.next)) {
          state.credit += perPulse * io.density;
          state.next++;
        }
        const drag = 1.5;
        while (state.credit >= 1) {
          state.credit -= 1;
          const theta = rng.angle();
          const rr = R * (0.5 + 0.46 * rng.next());
          const hfrac = 0.57 + 0.39 * rng.next();
          const out = 1.5 * puffSpread * (0.72 + 0.56 * rng.next());
          state.puffs.push({
            x: Math.cos(theta) * rr, y: glassBase + H * hfrac, z: Math.sin(theta) * rr,
            vx: Math.cos(theta) * out, vy: (0.35 + 0.85 * rng.next()) * (0.75 + 0.35 * k), vz: Math.sin(theta) * out,
            age: 0, life: 0.38 + 0.28 * rng.next(), size: puffSize * (0.8 + 0.55 * rng.next()) * k,
            rot: rng.angle(), spin: rng.range(-1.1, 1.1), tone: rng.next(),
          });
        }
        const puffs = state.puffs;
        let keep = 0;
        for (const a of puffs) {
          a.age += dt;
          a.vx += (io.wind - a.vx * drag) * dt;
          a.vy += (-2.2 * io.gravity - a.vy * drag) * dt;
          a.vz -= a.vz * drag * dt;
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          a.z += a.vz * dt;
          if (io.floor && a.y < io.floor.y + 0.02 && a.vy < 0) {
            a.y = io.floor.y + 0.02;
            a.vy = 0;
            a.vx *= 0.9;
            a.vz *= 0.9;
          }
          a.rot += a.spin * dt;
          if (a.age < a.life) puffs[keep++] = a;
        }
        puffs.length = keep;
      },
      draw(state, pen) {
        for (const a of state.puffs) {
          const u = a.age / a.life;
          const env = ease.smooth(clamp01(u / 0.22)) * ease.smooth(clamp01((1 - u) / 0.5));
          const size = a.size * (soft ? 2.15 : 1.9) * env;
          if (size > 0) {
            const role: Role = a.tone < 0.26 ? 'secondary' : a.tone < 0.58 ? dust('puffs') : a.tone < 0.86 ? 'primary' : 'core';
            pen.mark({
              x: a.x, y: a.y, z: a.z, size, sprite: 'puff', rot: a.rot, color: role,
              alpha: soft ? Math.pow(env, 0.65) * 0.96 : 1, glow: soft ? 0.3 : 0,
            });
          }
        }
      },
    });

    // 6. Dust cloud around the collapsing bulb: an upright procedural volume that swells at each pulse.
    const cloudY = glassBase + 0.78 * H;
    const cloudDur = span + 0.42;
    const cloudEnv = (u: number): number => {
      let best = 0;
      for (let i = 0; i < P; i++) {
        const d = u * cloudDur - (pulseAt(i) - tC0);
        if (d >= 0) best = Math.max(best, Math.exp(-d / 0.3));
      }
      return best;
    };
    fx.volume({
      name: 'puffs', material: 'earth', fallback: billow,
      at: tC0, dur: cloudDur,
      pos: [0, cloudY],
      size: [
        (u) => R * (0.5 + 0.45 * ease.outCubic(clamp01(u / 0.5))) * (0.45 + 0.55 * cloudEnv(u)) * ease.smooth(clamp01((1 - u) / 0.42)),
        (u) => R * (0.45 + 0.4 * ease.outCubic(clamp01(u / 0.5))) * (0.45 + 0.55 * cloudEnv(u)) * ease.smooth(clamp01((1 - u) / 0.42)),
      ],
      thickness: 0.7,
      density: (u) => (0.32 + 0.62 * cloudEnv(u)) * (0.85 + 0.3 * (puffSpread - 0.5)),
      turbulence: 0.78,
      flow: 0.55,
      color: 'core', color2: 'primary', color3: 'secondary',
      glow: soft ? 0.1 : 0,
      alpha: flat ? 0.75 : (u) => (1 - u * u),
      p: { age: (u) => 0.06 + 0.84 * ease.smooth(u), light: 2.2, relief: 0.85 },
    });

    fx.sound('rain', { at: tC0, volume: 0.26, pitch: 1.36 });
    for (let i = 0; i < P; i++) {
      fx.sound('tick', { at: pulseAt(i), volume: 0.16, pitch: 1.1 + 0.06 * i });
    }
  },
});
