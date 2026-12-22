import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';

type Tone = readonly [Role, Role];

/** Lit-from-above body tones cycled over the row so primary, secondary and accent all carry a case. */
const BODY_TONES: readonly Tone[] = [
  ['secondary', 'primary'],
  ['secondary', 'accent'],
  ['primary', 'accent'],
  ['secondary', 'primary'],
];

export default defineEffect({
  id: 'ambient.suitcase-gap-dust',
  title: 'Suitcase gap dust',
  category: 'ambient',
  use: 'Place on the floor line through a row of luggage for gusty dust streaks threading the gaps and spilling out between the cases.',
  find: {
    en: ['dust streaks blowing between suitcases', 'gust threading luggage gaps', 'windblown dust around travel cases', 'draft through a row of bags'],
    zh: ['行李箱之间穿过的尘流', '缝隙间吹过的风沙', '行李堆之间的扬尘', '穿过箱包缝隙的阵风'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65, attack: 0.18,
  extent: 3.3, extentMax: 4.2, center: [0, 0.74],
  kind: 'motes', objects: ['suitcases', 'handles'], elemental: true,
  params: {
    cases: { default: 4, min: 3, max: 6, about: 'Number of suitcases lined up in the row.' },
    span: { default: 4.8, min: 3.8, max: 6.2, about: 'Width of the whole row of luggage in units.' },
    gap: { default: 0.42, min: 0.22, max: 0.62, about: 'Clear space between neighbouring suitcases in units.' },
    height: { default: 1, min: 0.7, max: 1.35, about: 'Scale of the suitcase heights.' },
    streaks: { default: 14, min: 7, max: 20, about: 'Number of gusting dust streamers threading the gaps.' },
    length: { default: 2.1, min: 1.25, max: 2.8, about: 'Length of a fully stretched streamer in units.' },
    thickness: { default: 0.145, min: 0.085, max: 0.22, about: 'Width of a dust streamer at its belly.' },
    gust: { default: 1, min: 0.65, max: 1.45, about: 'Speed of the gust and the surge of each breath.' },
    grains: { default: 56, min: 20, max: 96, about: 'Fine grains swept through the gaps per second.' },
  },
  variants: {
    atticDrift: {
      about: 'Sparse straw-coloured dust drifts slowly through four widely spaced cases.',
      colors: ['#e7b669', '#67412c', '#b57b45', '#fff2c9'],
      speed: 0.82,
      params: { gap: 0.56, streaks: 7, length: 2.3, gust: 0.72, grains: 26, thickness: 0.085 },
    },
    railwaySquall: {
      about: 'A hard rust-red gust whips thick streaks and heavy grit past six tightly packed trunks.',
      colors: ['#ec7945', '#713629', '#d65024', '#ffcf88'],
      speed: 1.15,
      params: { cases: 6, span: 5.4, gap: 0.26, streaks: 18, thickness: 0.155, gust: 1.4, grains: 88, height: 1.16 },
    },
    miniTrip: {
      about: 'Three low carry-ons under long lazy blue-grey streamers that curl clean over them.',
      colors: ['#8de6e3', '#09576a', '#38b7c9', '#f2fffd'],
      speed: 0.86,
      params: { cases: 3, span: 4, gap: 0.58, height: 0.74, streaks: 10, length: 2.5, thickness: 0.09, gust: 0.8, grains: 34 },
    },
    emptyDraft: {
      about: 'The bare gust with the luggage hidden, for games that draw their own cases.',
      params: { cases: 5, streaks: 16, thickness: 0.125, gust: 1.22, grains: 66 },
      parts: { suitcases: { off: true }, handles: { off: true } },
    },
  },
  build(fx) {
    const { cases, span, gap, height, streaks, length, thickness, gust, grains } = fx.p as Record<
      'cases' | 'span' | 'gap' | 'height' | 'streaks' | 'length' | 'thickness' | 'gust' | 'grains', number>;
    const calm = fx.reduced === true;
    const solid = fx.look.solid > 0;
    const n = Math.round(cases);
    const gapW = Math.min(gap, (span * 0.56) / Math.max(1, n - 1));
    const totalW = span - gapW * (n - 1);
    const edge = span / 2;
    const speed = gust * (calm ? 0.28 : 1);
    const tau = 2 * Math.PI;
    const minX = -edge - 0.75;
    const maxX = edge + 0.75;
    const close = { size: keys([0, 1], [0.6, 0]), alpha: keys([0, 1], [0.24, 0.85], [0.6, 0]) };
    const dustClose = { size: keys([0, 1], [0.32, 0]) };
    const glowSoft = solid || fx.look.backdrop === 'light' ? 0 : 0.3;
    const wide = solid ? 1.4 : fx.look.backdrop === 'light' ? 1.75 : 1.65;

    // Lay out a seeded row of differently sized cases, leaving true gaps between them.
    const rawW: number[] = [];
    let sumW = 0;
    for (let i = 0; i < n; i += 1) {
      const w = 0.82 + 0.42 * fx.rand.next();
      rawW.push(w);
      sumW += w;
    }
    const bag: { x0: number; x1: number; cx: number; w: number; h: number; lean: number; phase: number }[] = [];
    let cur = -edge;
    let lowH = height;
    for (let i = 0; i < n; i += 1) {
      const w = (rawW[i] ?? 1) * (totalW / sumW);
      const h = height * (0.76 + 0.48 * fx.rand.next());
      const lean = (fx.rand.next() - 0.5) * 0.11 * height;
      const phase = fx.rand.next();
      bag.push({ x0: cur, x1: cur + w, cx: cur + w * 0.5, w, h, lean, phase });
      lowH = Math.min(lowH, h);
      cur += w + gapW;
    }
    const gaps: { gx: number; slot: number }[] = [];
    for (let i = 0; i < n - 1; i += 1) {
      const a = bag[i]!;
      const b = bag[i + 1]!;
      gaps.push({ gx: (a.x1 + b.x0) * 0.5, slot: Math.max(0.28, Math.min(a.h, b.h) * 0.84) });
    }

    // Dust sheets blowing behind the row: the cases hide them except where they pass the gaps.
    const hazeLanes = Math.max(3, Math.round(streaks * 0.35));
    for (let i = 0; i < hazeLanes; i += 1) {
      const phase = (i + fx.rand.next() * 0.54) / hazeLanes;
      const level = 0.08 + ((i * 0.618 + fx.rand.next() * 0.16) % 1) * 0.86;
      const len = length * (0.62 + 0.46 * fx.rand.next());
      const width = thickness * (0.6 + 0.6 * fx.rand.next());
      const laps = calm ? 1 : i % 3 === 0 ? 3 : 2;
      const age = (u: number) => (u * laps + phase) % 1;
      const env = fade(0.24, 0.27);
      fx.ribbon({
        name: 'haze', segments: 9, close,
        path: (s, u): [number, number, number] => {
          const t = age(u);
          const travel = t - (gust - 0.55) * Math.sin(tau * t) / tau;
          const x = (travel - 0.5) * (span + 0.3) + (s - 0.5) * len * (0.3 + 0.7 * env(t)) * 0.38;
          const y = 0.06 + level * lowH * 0.82 + 0.03 * Math.sin(tau * (s + phase * 2 - t));
          const z = -(0.34 + (i % 3) * 0.14) * height + 0.08 * height * Math.sin(tau * (s * 0.8 + phase));
          return [x, y, z];
        },
        width: u => width * env(age(u)) * wide,
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.55),
        color: i % 4 === 0 ? ['secondary', 'primary', 'core'] : i % 4 === 1 ? ['primary', 'core', 'primary'] : i % 4 === 2 ? ['primary', 'core', 'secondary'] : ['accent', 'core', 'primary'],
        alpha: solid ? 1 : 0.78, glow: glowSoft,
      });
    }

    // Dust funnelled up each gap slot: narrow rising wisps kept inside the gap, so the cases frame them.
    for (let gi = 0; gi < gaps.length; gi += 1) {
      const g = gaps[gi]!;
      for (let j = 0; j < 2; j += 1) {
        const w = gapW * (0.26 + 0.12 * fx.rand.next());
        const amp = Math.max(0.01, gapW * 0.5 - w * 0.55 - 0.03);
        const phase = fx.rand.next();
        const topY = Math.max(0.24, g.slot * (0.9 + 0.14 * fx.rand.next()));
        const sway = amp * (0.6 + 0.4 * fx.rand.next());
        fx.ribbon({
          name: 'haze', segments: 7, close,
          head: ramp(0, 1, ease.outCubic),
          tail: keys([0, 0], [0.24, 0], [0.9, 1], [1, 1]),
          path: (s, u): [number, number, number] => {
            const x = g.gx + sway * Math.sin(tau * (s * 0.9 + phase + u));
            const z = (j === 0 ? -0.14 : 0.14) * height + 0.16 * height * Math.sin(tau * (s + phase + u));
            return [x, 0.02 + topY * s, z];
          },
          width: u => w * fade(0.1, 0.18)(u) * (solid ? 1.3 : 1.5),
          taper: s => Math.pow(Math.sin(Math.PI * s), 0.5),
          color: j === 0 ? ['primary', 'core', 'secondary'] : ['secondary', 'primary', 'core'],
          alpha: solid ? 1 : 0.82, glow: glowSoft,
        });
      }
    }

    // The luggage: slab bodies, dark rims, straps and buckles, then grips and a dangling tag on top.
    for (let i = 0; i < n; i += 1) {
      const b = bag[i]!;
      const tone = BODY_TONES[i % BODY_TONES.length] ?? BODY_TONES[0]!;
      const top = b.h;
      const cxT = b.cx + b.lean * 0.5;
      const rimH = 0.07 * height + 0.022;
      // The draft rocks each case a little about its base, so the row lives with the gust.
      const rockAt = (y: number, u: number) => 0.03 * height * (y / Math.max(0.1, top)) * Math.sin(tau * (u + b.phase));
      const halfD = 0.24 * height;
      const bodyZ = halfD;
      const trimZ = halfD + 0.014;
      for (const faceZ of [-bodyZ, bodyZ] as const) {
        fx.ribbon({
          name: 'suitcases', segments: 2, close,
          path: (s, u): [number, number, number] => {
            const y = 0.015 + (top - 0.015) * s;
            return [b.cx + b.lean * (s - 0.5) + rockAt(y, u), y, faceZ];
          },
          width: b.w, taper: () => 1, color: faceZ < 0 ? 'secondary' : tone, glow: 0,
        });
      }
      for (const ry of [top - rimH * 0.42, rimH * 0.48]) {
        fx.ribbon({
          name: 'suitcases', segments: 2, close,
          path: (s, u): [number, number, number] => [b.x0 + b.w * s + b.lean * (ry / top - 0.5) + rockAt(ry, u), ry, trimZ],
          width: rimH, taper: () => 1, color: 'secondary', glow: 0,
        });
      }
      const strapW = Math.max(0.038, b.w * 0.085);
      const strapTop = top - 0.04 - rimH * 0.4;
      for (const side of [-1, 1]) {
        const sx = b.cx + side * b.w * 0.26;
        fx.ribbon({
          name: 'suitcases', segments: 2, close,
          path: (s, u): [number, number, number] => {
            const y = 0.04 + strapTop * s;
            return [sx + b.lean * (y / top - 0.5) + rockAt(y, u), y, trimZ];
          },
          width: strapW, taper: () => 1,
          color: i % 2 === 0 ? ['accent', 'core'] : ['primary', 'accent'], glow: 0,
        });
        fx.ribbon({
          name: 'suitcases', segments: 2, close,
          path: (s, u): [number, number, number] => [sx + (s - 0.5) * strapW * 1.9 + b.lean * 0.04 + rockAt(top * 0.54, u), top * 0.54, trimZ + 0.008],
          width: strapW * 1.15, taper: () => 1, color: 'core', glow: 0,
        });
      }
      const capW = Math.max(0.055, b.w * 0.14);
      const capH = Math.min(0.2 * height, top * 0.28);
      for (const side of [-1, 1]) {
        const capX = b.cx + side * (b.w * 0.5 - capW * 0.5);
        fx.ribbon({
          name: 'suitcases', segments: 2, close,
          path: (s, u): [number, number, number] => {
            const y = 0.02 + capH * 0.9 * s;
            return [capX + b.lean * (y / top - 0.5) + rockAt(y, u), y, trimZ];
          },
          width: capW, taper: () => 1, color: 'secondary', glow: 0,
        });
      }
      // Arched grip and a swinging tag.
      const hw = Math.min(b.w * 0.3, 0.24 * Math.sqrt(height));
      const hh = 0.15 * height + 0.035;
      const gripW = 0.05 * Math.sqrt(height) + 0.012;
      fx.ribbon({
        name: 'handles', segments: 7, close,
        path: (s, u): [number, number, number] => {
          const a = Math.PI * (1 - s);
          const swayGrip = 0.018 * height * Math.sin(tau * (u + b.phase + 0.25)) * Math.sin(a);
          return [cxT + hw * Math.cos(a) + rockAt(top, u) + swayGrip, top - 0.01 + hh * Math.sin(a), 0];
        },
        width: gripW, taper: () => 1, color: ['accent', 'core', 'accent'], glow: 0,
      });
      if (i === 0) {
        const tagX = cxT + hw * 0.72;
        const tagLen = 0.17 * height + hh * 0.55;
        fx.ribbon({
          name: 'handles', segments: 3, close,
          path: (s, u): [number, number, number] => [
            tagX + 0.035 * Math.sin(s * Math.PI) + rockAt(top, u) + (0.04 + 0.035 * s) * height * Math.sin(tau * (u + b.phase + 0.4)) * s,
            top + hh * 0.35 - tagLen * s,
            trimZ + 0.02 * s,
          ],
          width: 0.075 * Math.sqrt(height) + 0.012, taper: s => (s < 0.62 ? 1 : 0.72),
          color: ['accent', 'primary'], glow: 0,
        });
      }
    }

    // Gust streamers squeezing out of each gap and spilling downwind to the right.
    const lanes = Math.max(4, Math.round(streaks * 0.62 * Math.sqrt(fx.intensity)));
    for (let i = 0; i < lanes; i += 1) {
      const g = gaps[Math.min(gaps.length - 1, Math.floor((i * gaps.length) / lanes))]!;
      const len = length * (0.62 + 0.45 * fx.rand.next());
      const width = thickness * (0.72 + 0.62 * fx.rand.next());
      const level = 0.05 + fx.rand.next() * 0.7;
      const baseY = 0.09 + level * Math.max(0.14, g.slot * 0.85 - 0.1);
      const apexY = (1.02 + 0.42 * fx.rand.next()) * height;
      const laps = calm ? 1 : i % 3 === 0 ? 3 : 2;
      const phase = (i / lanes + (fx.rand.next() * 0.6) / lanes) % 1;
      const age = (u: number) => (u * laps + phase) % 1;
      const env = fade(0.24, 0.28);
      const reach = Math.max(0.24, Math.min(len * 1.05, maxX - g.gx - len * 0.5));
      const sway = (0.035 + 0.04 * fx.rand.next()) * height;
      fx.ribbon({
        name: 'streaks', segments: 12, close,
        path: (s, u): [number, number, number] => {
          const t = age(u);
          const travel = t - (gust - 0.55) * Math.sin(tau * t) / tau;
          const spread = 0.38 + 0.62 * env(t);
          const x = g.gx + travel * reach + (s - 0.45) * len * spread * 0.72;
          const rise = (apexY - baseY) * Math.pow(Math.max(0, t), 1.15);
          const y = baseY + rise + sway * Math.sin(tau * (s * 0.85 + phase - t * 0.7)) + 0.03 * Math.sin(tau * (t * 2 + phase));
          const zDir = i % 2 === 0 ? 1 : -1;
          const z = (-0.28 + s * 0.85 * zDir) * height * (0.35 + 0.65 * Math.pow(Math.max(0, t), 0.75)) + 0.12 * height * Math.sin(tau * (s + phase));
          return [Math.max(minX, Math.min(maxX, x)), y, z];
        },
        width: u => width * env(age(u)) * wide,
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.58),
        color: i % 4 === 0 ? ['primary', 'core', 'primary'] : i % 4 === 1 ? ['secondary', 'primary', 'core'] : i % 4 === 2 ? ['primary', 'core', 'secondary'] : ['accent', 'core', 'primary'],
        alpha: solid ? 1 : 0.78, glow: glowSoft * 0.8,
      });
    }

    // Soft powder puffs pushed out of every gap, sagging and thinning as they travel.
    for (const g of gaps) {
      fx.sprites({
        name: 'puffs', sprite: 'puff', rate: (6 * streaks * fx.intensity) / gaps.length,
        life: [0.5, 1],
        from: { shape: 'box', w: gapW * 0.75, h: g.slot * 0.55, at: [g.gx, 0.16 + g.slot * 0.28] },
        dir: 0, spread: 0.34, speed: [0.5 * speed, 1.1 * speed], drag: 2.4,
        gravity: [0.55, -0.8 * height],
        size: [thickness * 0.6, thickness * (solid ? 1.2 : 1.5)], aspect: [1.4, 2.6], rot: 0,
        alpha: solid ? 0.6 : 0.72, alphaOver: fade(0.25, 0.55), sizeOver: keys([0, 0.32], [0.5, 1], [1, 0.35]),
        material: 'earth', color: ['core', 'primary', 'secondary'], glow: 0, close: dustClose,
        depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * height,
      });
    }

    // Loose grit skimming the floor and threading the gaps on the gust.
    fx.sprites({
      name: 'grit', sprite: 'mote', rate: grains * fx.intensity, life: [0.4, 0.5],
      from: { shape: 'line', from: [-edge * 0.92, 0.1 * height], to: [edge * 0.72, 0.5 * height] },
      dir: 0, spread: 0.2, speed: [1 * speed, 1.7 * speed], drag: 2.2,
      gravity: [0.7, -1.25 * (0.5 + 0.5 * height)],
      size: [0.032, 0.07], aspect: [1.2, 2.5], rot: 0,
      alphaOver: fade(0.14, 0.45), color: ['primary', 'core', 'secondary'], glow: 0, close: dustClose,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.25 * height,
    });

    fx.sound('wind', { loop: true, volume: 0.22 });
    fx.sound('whoosh', { loop: true, volume: 0.12 });
  },
});
