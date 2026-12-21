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
    const cy = 0.16 * R;
    const curve = 0.05;
    const cxOf = (i: number): number => (i - (C - 1) / 2) * spacing;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);

    const scorePoint = (i: number, s: number): readonly [number, number] => {
      const ux = -0.88 + 1.76 * s;
      const nx = ux / 0.88;
      const y0 = curve * (nx * nx - 0.38);
      const lx = ux * qw;
      const ly = y0 * qh;
      return [cxOf(i) + lx * ct - ly * st, cy + lx * st + ly * ct];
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

    // Loaf body: a whole boule that stays whole as its crust is scored.
    const grain = fx.rand.range(0.5, 8.5);
    const bodyEnv = keys([0, 0], [0.055, 1], [0.86, 1], [0.985, 0], [1, 0]);
    fx.shape(loafDome, {
      name: 'loaf',
      dur: D,
      size: R,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: bodyEnv,
      glow: 0,
      p: { flour: p.flour, grain },
    });

    // Shallow scores: each one opens behind the passing blade tip and stays a shallow split.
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
      fx.shape(scoreSlit, {
        name: 'scores',
        dur: D,
        pos: [cxOf(i), cy],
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

    // Steam: a few curling wisps rise from each opened score.
    const wisps = Math.max(1, Math.round(p.steam * 1.2));
    for (let i = 0; i < C; i += 1) {
      for (let j = 0; j < wisps; j += 1) {
        const js = 0.22 + 0.56 * ((j + 0.5) / wisps) + fx.rand.range(-0.06, 0.06);
        const base = scorePoint(i, Math.min(0.85, Math.max(0.15, js)));
        const phase = fx.rand.range(0, 6.283);
        const sway = fx.rand.range(0.12, 0.20) * R * (0.7 + 0.3 * p.steam);
        const rise = R * (0.40 + 0.36 * p.steam) * fx.rand.range(0.85, 1.15);
        const drift = R * fx.rand.range(0.05, 0.25);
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
            const wave = sway * vary * Math.pow(s, 1.15);
            return [base[0] + drift * u * s + wave, base[1] + riseNow * s] as const;
          },
        });
      }
    }

    // Blade: a sliding lame whose tip rides each score from end to end, then lifts away.
    const bladeAt = (u: number): readonly [number, number, number] => {
      let px = 0;
      let py = 0;
      let rot = theta;
      if (u < start) {
        const f = smooth(u / start);
        const begin = scorePoint(0, 0);
        px = begin[0];
        py = begin[1] + 0.34 * R * (1 - f);
        rot = theta + 0.30 * (1 - f);
      } else if (u > lastEnd) {
        const f = smooth((u - lastEnd) / 0.14);
        const end = scorePoint(C - 1, 1);
        px = end[0] + 0.16 * R * f;
        py = end[1] + 0.46 * R * f;
        rot = theta - 0.32 * f;
      } else {
        let hit = false;
        for (let i = 0; i < C; i += 1) {
          if (u >= t0(i) && u <= t1(i)) {
            const pt = scorePoint(i, tipOf(i, u));
            px = pt[0];
            py = pt[1];
            rot = theta;
            hit = true;
          }
          if (i < C - 1 && u > t1(i) && u < t0(i + 1)) {
            const f = (u - t1(i)) / Math.max(1e-4, t0(i + 1) - t1(i));
            const a = scorePoint(i, 1);
            const b = scorePoint(i + 1, 0);
            px = a[0] + (b[0] - a[0]) * f;
            py = a[1] + (b[1] - a[1]) * f + 0.09 * R * Math.sin(Math.PI * f);
            rot = theta + 0.22 * Math.sin(Math.PI * f);
            hit = true;
          }
        }
        if (!hit) {
          const pt = scorePoint(0, 0);
          px = pt[0];
          py = pt[1];
        }
      }
      const tipX = 0.88 * bs;
      const tipY = 0.117 * bs;
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      return [px - (tipX * cr - tipY * sr), py - (tipX * sr + tipY * cr), rot] as const;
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
        return [at[0], at[1]] as const;
      },
      rot: (u) => bladeAt(u)[2],
      size: bladeSize,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      alpha: bladeAlpha,
      glow: 0.1,
      p: { sweep: (u) => clamp01((u - start) / Math.max(1e-3, lastEnd - start)) },
    });

    // Crumbs: each score flicks a few crust flakes up off the cut.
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
        color: 'accent',
        glow: 0.3,
      });
    }

    fx.sound('slash', { at: t0(0) * D, volume: 0.4, pitch: 1.12 });
  },
});
