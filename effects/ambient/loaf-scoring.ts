import { defineEffect, ease, keys } from '../../core/index.ts';
import { loafDome, scoreSlit, scoringBlade } from '../../shapes/loaf-scoring.ts';

const smooth = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

export default defineEffect({
  id: 'ambient.loaf-scoring',
  title: 'Scoring a baked loaf',
  category: 'ambient',
  use: 'Play at a bakery counter, hearth or table when a baker draws a lame across a whole baked loaf to score its crust, leaving the loaf intact.',
  find: {
    en: ['slicing baked loaf fanning', 'scoring a baked loaf', 'blade scores the crust', 'shallow cuts on bread', 'lame scoring a boule'],
    zh: ['给烤好的面包划刀', '面包割包', '刀划面包皮', '面包开花刀', '烘烤面包划痕'],
  },
  events: ['ui.confirm', 'attack.slash'],
  timing: 'once',
  duration: 1.7,
  extent: 1.5,
  extentMax: 2.9,
  center: [0, 0.55],
  kind: 'trace',
  objects: ['loaf', 'blade'],
  params: {
    radius: { default: 1.05, min: 0.85, max: 1.35, about: 'Half-width of the loaf and the scale of the scoring.' },
    cuts: { default: 3, min: 2, max: 5, about: 'How many shallow score lines cross the crust.' },
    length: { default: 1, min: 0.65, max: 1.1, about: 'Length of each score as a share of the loaf width.' },
    slant: { default: 0.84, min: 0.68, max: 1.05, about: 'Angle of each diagonal score in radians.' },
    depth: { default: 1, min: 0.55, max: 1.2, about: 'How far each score opens behind the blade.' },
    blade: { default: 1, min: 0.75, max: 1.25, about: 'Size of the scoring blade and its handle.' },
    sweep: { default: 1, min: 0.75, max: 1.3, about: 'How long the blade takes to draw across the loaf.' },
    steam: { default: 1, min: 0.5, max: 1.7, about: 'Number and reach of the steam wisps rising from the cuts.' },
    crumbs: { default: 8, min: 2, max: 16, about: 'How many crumbs each score flicks off.' },
    flour: { default: 0.7, min: 0.15, max: 1.15, about: 'How much flour dusts the crown of the loaf.' },
  },
  variants: {
    rye: {
      about: 'A dark rye loaf with two deep slanting scores and a slow, heavy blade.',
      colors: ['#93562f', '#4a2718', '#c78a4f', '#f0d6a8'],
      params: { cuts: 2, depth: 1.18, length: 1.08, slant: 0.92, sweep: 1.2, blade: 1.1 },
    },
    steamy: {
      about: 'A loaf straight from a hot oven with tall wisps of steam and heavy flour on its crust.',
      params: { steam: 1.7, flour: 1.15, depth: 1.1, crumbs: 5, sweep: 1.1 },
    },
    quickSlash: {
      about: 'A quick light scoring pass over a small bloomer with four slim cuts.',
      params: { radius: 0.9, cuts: 4, length: 0.9, depth: 0.7, slant: 0.7, sweep: 0.78, blade: 0.85, crumbs: 12, steam: 0.6 },
    },
  },
  build(fx) {
    const p = fx.p as Record<
      'radius' | 'cuts' | 'length' | 'slant' | 'depth' | 'blade' | 'sweep' | 'steam' | 'crumbs' | 'flour', number>;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const R = p.radius * k;
    const C = Math.max(2, Math.round(p.cuts));
    const theta = p.slant;
    const depth = p.depth;
    const bs = 0.63 * R * p.blade;

    const spacing = 0.30 * R;
    const hl = 0.30 * R * p.length;
    const qw = hl / 0.88;
    const qh = 0.125 * R;
    const yLift = 0.55 * R;
    const cy = 0.19 * R + yLift;
    const centerH = 0.08 * R + yLift;
    const curve = 0.05;
    const cxOf = (i: number): number => (i - (C - 1) / 2) * spacing;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);

    const bouleRAt = (h: number): number => {
      const qy = (h - centerH) / (0.70 * R);
      if (Math.abs(qy) >= 1) return 0;
      return 0.88 * R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(qy), 2.3)), 1 / 2.3);
    };
    const bouleFrontZ = (x: number, h: number, pad = 0): number => {
      const r = bouleRAt(h);
      const z2 = r * r - x * x;
      return (z2 > 0 ? Math.sqrt(z2) : 0) + pad;
    };
    const bouleNormal = (x: number, h: number): readonly [number, number, number] => {
      const z = bouleFrontZ(x, h, 0);
      const qy = Math.max(-0.96, Math.min(0.96, (h - centerH) / (0.70 * R)));
      const r = Math.max(0.02 * R, bouleRAt(h));
      const aqu = Math.abs(qy);
      const drdh = -0.88 * Math.sign(qy) * Math.pow(Math.max(1e-4, aqu), 1.3)
        * Math.pow(Math.max(1e-3, 1 - Math.pow(aqu, 2.3)), 1 / 2.3 - 1) / 0.70;
      const nx = x;
      const ny = -r * drdh;
      const nz = Math.max(0.12 * R, z);
      const len = Math.hypot(nx, ny, nz) || 1;
      return [nx / len, ny / len, nz / len] as const;
    };

    const scorePoint = (i: number, s: number): readonly [number, number] => {
      const ux = -0.88 + 1.76 * s;
      const nx = ux / 0.88;
      const y0 = curve * (nx * nx - 0.38);
      const lx = ux * qw;
      const ly = y0 * qh;
      return [cxOf(i) + lx * ct - ly * st, cy + lx * st + ly * ct];
    };
    const scorePoint3d = (i: number, s: number, pad = 0): readonly [number, number, number] => {
      const pt = scorePoint(i, s);
      const n = bouleNormal(pt[0], pt[1]);
      const z = bouleFrontZ(pt[0], pt[1], 0);
      return [pt[0] + n[0] * pad, pt[1] + n[1] * pad, z + n[2] * pad] as const;
    };

    const start = 0.08;
    const span = 0.46 * p.sweep;
    const gapRatio = 0.25;
    const stroke = span / (C + (C - 1) * gapRatio);
    const gap = stroke * gapRatio;
    const t0 = (i: number): number => start + i * (stroke + gap);
    const t1 = (i: number): number => t0(i) + stroke;
    const lastEnd = t1(C - 1);
    const tipOf = (i: number, u: number): number =>
      ease.inOut(clamp01((u - t0(i)) / Math.max(1e-4, stroke)));

    // Loaf body: a solid lathe boule resting on the floor, with the detailed dome fallback for Canvas 2D.
    const grain = fx.rand.range(0.5, 8.5);
    const flatStyle = fx.look.solid > 0;
    const bodyEnv = keys([0, 0], [0.055, 1], [0.86, 1], [0.985, 0], [1, 0]);
    const bodySize = (u: number): number => R * (flatStyle ? (bodyEnv(u) > 0.01 ? ease.out(bodyEnv(u)) : 0) : 1);
    const bodyAlpha = (u: number): number => (flatStyle ? (bodyEnv(u) > 0.01 ? 1 : 0) : bodyEnv(u));
    const loafProfile = [
      [0.52, 0], [0.66, 0.09], [0.78, 0.23], [0.856, 0.41], [0.88, 0.63],
      [0.858, 0.83], [0.779, 1.01], [0.635, 1.16], [0.424, 1.27], [0.199, 1.32], [0, 1.33],
    ] as const;
    fx.mesh({
      name: 'loaf',
      dur: D,
      geometry: { kind: 'lathe', profile: loafProfile, segments: 28 },
      pos: [0, 0, 0],
      rot: fx.rand.range(0, 6.283),
      size: bodySize,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: bodyAlpha,
      rim: 0.28,
      emissive: 0,
      fallback: {
        shape: loafDome,
        spec: {
          dur: D,
          pos: [0, yLift],
          size: bodySize,
          color: 'primary',
          color2: 'secondary',
          color3: 'core',
          alpha: bodyAlpha,
          glow: 0,
          p: { flour: p.flour, grain },
        },
      },
    });
    // Toasted baked base shading conforming to the lower boule curve so secondary carries real weight in every theme.
    fx.sprites({
      name: 'loaf',
      at: 0,
      emit: 0,
      count: Math.max(12, Math.round(32 * fx.intensity)),
      life: D,
      from: { shape: 'box', w: 1.06 * R, h: 0.24 * R, at: [0, 0.24 * R] },
      sprite: 'glow',
      speed: 0,
      gravity: 0,
      drag: 0,
      size: [0.19 * R, 0.29 * R],
      rot: [0, 6.283],
      sizeOver: (u) => (flatStyle ? (bodyEnv(u) > 0.25 ? bodyEnv(u) : 0) : 1),
      alphaOver: (u) => (flatStyle ? (bodyEnv(u) > 0.25 ? 1 : 0) : bodyEnv(u) * 0.85),
      depthOffset: (pt) => {
        const front = bouleFrontZ(pt.x, pt.y, 0.022 * R);
        return pt.r[3]! < 0.30 ? -front : front;
      },
      color: 'secondary',
      glow: 0,
    });
    // Flour dusting across the upper boule crown, conforming to the 3D surface.
    const flourScale = 0.72 + 0.35 * p.flour;
    fx.sprites({
      name: 'loaf',
      at: 0,
      emit: 0,
      count: Math.max(6, Math.round(16 + 46 * p.flour * fx.intensity)),
      life: D,
      from: { shape: 'box', w: 0.84 * R, h: 0.20 * R, at: [0, 0.90 * R] },
      sprite: 'glow',
      speed: 0,
      gravity: 0,
      drag: 0,
      size: [0.09 * R * flourScale, 0.17 * R * flourScale],
      rot: [0, 6.283],
      sizeOver: (u) => (flatStyle ? (bodyEnv(u) > 0.25 ? bodyEnv(u) : 0) : 1),
      alphaOver: (u) => (flatStyle ? (bodyEnv(u) > 0.25 ? 1 : 0) : bodyEnv(u) * clamp01(0.10 + 0.34 * p.flour)),
      depthOffset: (pt) => {
        const front = bouleFrontZ(pt.x, pt.y, 0.03 * R);
        return pt.r[3]! < 0.25 ? -front : front;
      },
      color: 'core',
      glow: 0,
    });

    // Shallow scores: each one hugs the curved boule face and opens behind the passing blade tip.
    const scoreEnv = keys([0, 0], [0.045, 1], [0.86, 1], [0.985, 0], [1, 0]);
    for (let i = 0; i < C; i += 1) {
      const open = keys(
        [0, 0],
        [t0(i), 0],
        [t0(i) + stroke * 0.6, 0.55],
        [t1(i), 0.92],
        [Math.min(0.94, t1(i) + 0.14), 1],
        [1, 1],
      );
      const sx = cxOf(i);
      const n = bouleNormal(sx, cy);
      const sz = bouleFrontZ(sx, cy, 0);
      const pad = 0.042 * R;
      fx.shape(scoreSlit, {
        name: 'scores',
        dur: D,
        pos: [sx + n[0] * pad, cy + n[1] * pad, sz + n[2] * pad],
        facing: n,
        rot: theta,
        size: [qw, qh],
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        alpha: scoreEnv,
        glow: 0.05,
        p: { tip: (u) => tipOf(i, u), depth: (u) => 0.44 * depth * open(u), curve },
      });
    }

    // Steam: a few curling wisps rise in 3D space from each opened score.
    const wisps = Math.max(1, Math.round(p.steam * 1.2));
    for (let i = 0; i < C; i += 1) {
      for (let j = 0; j < wisps; j += 1) {
        const js = 0.22 + 0.56 * ((j + 0.5) / wisps) + fx.rand.range(-0.06, 0.06);
        const base = scorePoint3d(i, Math.min(0.85, Math.max(0.15, js)), 0.045 * R);
        const phase = fx.rand.range(0, 6.283);
        const phaseZ = fx.rand.range(0, 6.283);
        const sway = fx.rand.range(0.12, 0.20) * R * (0.7 + 0.3 * p.steam);
        const swayZ = fx.rand.range(0.08, 0.16) * R * (0.7 + 0.3 * p.steam);
        const rise = R * (0.40 + 0.36 * p.steam) * fx.rand.range(0.85, 1.15);
        const drift = R * fx.rand.range(0.05, 0.25);
        const depthDrift = R * fx.rand.range(-0.14, 0.22);
        const curl = fx.rand.range(0.85, 1.25);
        const w0 = 0.24 * R * (0.8 + 0.2 * p.steam) * fx.rand.range(0.85, 1.15);
        const atS = (t0(i) + stroke * 0.45) * D;
        const dur = Math.max(0.35, D * 0.95 - atS);
        fx.ribbon({
          name: 'steam',
          at: atS,
          dur,
          color: ['accent', 'accent', 'primary'],
          glow: 0.45,
          width: (u) => w0 * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.6),
          taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.5),
          path: (s, u) => {
            const riseNow = rise * (0.30 + 0.70 * ease.outCubic(Math.min(1, u * 1.15)));
            const vary =
              Math.sin(2.6 * s * curl + phase + 2.8 * u) +
              0.38 * Math.sin(4.6 * s * curl + phase * 1.9 - 2.1 * u);
            const varyZ =
              Math.cos(2.3 * s * curl + phaseZ + 2.4 * u) +
              0.34 * Math.sin(4.1 * s * curl + phaseZ * 1.7 - 1.9 * u);
            const wave = sway * vary * Math.pow(s, 1.15);
            const waveZ = swayZ * varyZ * Math.pow(s, 1.15);
            return [base[0] + drift * u * s + wave, base[1] + riseNow * s, base[2] + depthDrift * u * s + waveZ] as const;
          },
        });
      }
    }

    // Blade: a sliding lame whose tip rides each 3D score from end to end, then lifts away toward the viewer.
    const bladeLen = Math.hypot(0.14, 0.99);
    const bladeN = [0, 0.14 / bladeLen, 0.99 / bladeLen] as const;
    const bladeAt = (u: number): readonly [number, number, number, number] => {
      let px = 0;
      let py = yLift;
      let pz = 0;
      let rot = theta;
      if (u < start) {
        const f = smooth(u / start);
        const begin = scorePoint3d(0, 0, 0.065 * R);
        px = begin[0];
        py = begin[1] + 0.34 * R * (1 - f);
        pz = begin[2] + 0.24 * R * (1 - f);
        rot = theta + 0.30 * (1 - f);
      } else if (u > lastEnd) {
        const f = smooth((u - lastEnd) / 0.14);
        const end = scorePoint3d(C - 1, 1, 0.065 * R);
        px = end[0] + 0.16 * R * f;
        py = end[1] + 0.46 * R * f;
        pz = end[2] + 0.30 * R * f;
        rot = theta - 0.32 * f;
      } else {
        let hit = false;
        for (let i = 0; i < C; i += 1) {
          if (u >= t0(i) && u <= t1(i)) {
            const pt = scorePoint3d(i, tipOf(i, u), 0.065 * R);
            px = pt[0];
            py = pt[1];
            pz = pt[2];
            rot = theta;
            hit = true;
          }
          if (i < C - 1 && u > t1(i) && u < t0(i + 1)) {
            const f = (u - t1(i)) / Math.max(1e-4, t0(i + 1) - t1(i));
            const a = scorePoint3d(i, 1, 0.065 * R);
            const b = scorePoint3d(i + 1, 0, 0.065 * R);
            const hop = Math.sin(Math.PI * f);
            px = a[0] + (b[0] - a[0]) * f;
            py = a[1] + (b[1] - a[1]) * f + 0.09 * R * hop;
            pz = a[2] + (b[2] - a[2]) * f + 0.12 * R * hop;
            rot = theta + 0.22 * hop;
            hit = true;
          }
        }
        if (!hit) {
          const pt = scorePoint3d(0, 0, 0.065 * R);
          px = pt[0];
          py = pt[1];
          pz = pt[2];
        }
      }
      const fyY = bladeN[2];
      const fyZ = -bladeN[1];
      const tipX = 0.88 * bs;
      const tipY = 0.117 * bs;
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      const lx = tipX * cr - tipY * sr;
      const ly = tipX * sr + tipY * cr;
      return [px - lx, py - ly * fyY, pz - ly * fyZ, rot] as const;
    };
    const liftAt = lastEnd + 0.02;
    const bladeSize = (u: number): number => {
      const enter = smooth((u - 0.022) / 0.05);
      const exit = 1 - smooth((u - liftAt) / 0.11);
      return bs * enter * exit;
    };
    const bladeAlpha = keys([0, 0], [0.022, 1], [liftAt, 1], [liftAt + 0.115, 0], [1, 0]);
    fx.shape(scoringBlade, {
      name: 'blade',
      dur: D,
      pos: (u) => {
        const at = bladeAt(u);
        return [at[0], at[1], at[2]] as const;
      },
      facing: bladeN,
      rot: (u) => bladeAt(u)[3],
      size: bladeSize,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      alpha: bladeAlpha,
      glow: 0.1,
      p: { sweep: (u) => clamp01((u - start) / Math.max(1e-3, lastEnd - start)) },
    });

    // Crumbs: each score flicks crust flakes off the curved face in 3D space.
    const crumbs = Math.max(1, Math.round(p.crumbs * fx.intensity));
    for (let i = 0; i < C; i += 1) {
      const a = scorePoint(i, 0.12);
      const b = scorePoint(i, 0.88);
      fx.sprites({
        name: 'crumbs',
        at: t0(i) * D,
        emit: (t1(i) - t0(i)) * D * 0.9,
        count: crumbs,
        life: [0.28, 0.48],
        from: { shape: 'line', from: [a[0], a[1]], to: [b[0], b[1]] },
        sprite: 'shard',
        dir: Math.PI * 0.5 + 0.3,
        spread: 1.7,
        speed: [0.42 * R, 1.2 * R],
        gravity: 7.5,
        drag: 0.8,
        size: [0.034 * R, 0.065 * R],
        aspect: [1.1, 2.2],
        rot: [0, 6.283],
        spin: [-7, 7],
        sizeOver: (u) => (u <= 0.35 ? 1 : 1 - ease.out((u - 0.35) / 0.65)),
        depthOffset: (pt) => bouleFrontZ(pt.x, pt.y, 0.055 * R) + (0.18 + pt.r[3]! * 0.95) * R * pt.u,
        color: 'accent',
        glow: 0.3,
      });
    }

    fx.sound('slash', { at: t0(0) * D, volume: 0.4, pitch: 1.12 });
  },
});
