import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { vellum, moltenLip, waxThreads, buildScrollRollSolid, buildScrollSheetSolid, buildWaxLipSolid } from '../../shapes/scroll-wax.ts';

const fract = (v: number): number => v - Math.floor(v);
const hash21 = (x: number, y: number): number => {
  let px = fract(x * 123.34);
  let py = fract(y * 456.21);
  const d = px * (px + 45.32) + py * (py + 45.32);
  px += d;
  py += d;
  return fract(px * py);
};

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.scroll-wax',
  category: 'ambient',
  title: 'Dark wax trickling down a scroll',
  use: 'Centre on a decree as hot wax spills over the top roll and slowly obscures the writing.',
  find: {
    en: ['dark wax trickles down scroll', 'black sealing wax running down parchment', 'molten wax drips on a letter', 'cursed scroll', 'wax rivulets over writing'],
    zh: ['黑蜡沿卷轴流下', '熔化的封蜡滴在羊皮纸上', '蜡液覆盖字迹', '诅咒卷轴'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 3.8, extent: 2.4, extentMax: 3.2, center: [0, 2.16],
  kind: 'drops', objects: ['scroll'],
  params: {
    radius: { default: 2.4, min: 1.5, max: 3.2, about: 'Half-size of the scroll and wax together.' },
    lines: { default: 9, min: 5, max: 13, about: 'Number of lines of script underneath the wax.' },
    count: { default: 5, min: 2, max: 7, about: 'Number of hanging wax beads.' },
    spread: { default: 0.41, min: 0.26, max: 0.48, about: 'Distance from the middle to the outermost drip in scroll radii.' },
    thickness: { default: 1, min: 0.62, max: 1.38, about: 'Thickness of the molten lip, trails and rounded tips.' },
    reach: { default: 1.18, min: 0.62, max: 1.29, about: 'Length of the longest run in scroll radii.' },
    flow: { default: 1, min: 0.74, max: 1.55, about: 'Rate at which the hot wax creeps across the writing.' },
    gloss: { default: 0.76, min: 0.18, max: 1, about: 'Reflection strength along the wet edges and beads.' },
  },
  variants: {
    tar: { about: 'Two thick, slow drops of pitch crawl down a sparsely written page.', params: { lines: 5, count: 2, spread: 0.26, thickness: 1.38, flow: 0.76, gloss: 0.26 }, speed: 0.82 },
    scarlet: { about: 'Red wax spills in a broad fringe over a royal decree.', params: { count: 7, spread: 0.48, thickness: 0.81, flow: 1.32 }, parts: { lip: { colors: ['#ce262e', '#580e24', '#ffad75'] }, drips: { colors: ['#ce262e', '#580e24', '#ffad75'] } } },
    frost: { about: 'Silvery wax sets in short glossy drops on a midnight scroll.', colors: ['#96eaff', '#355389', '#f3fffe'], parts: { scroll: { colors: ['#273861', '#161733', '#6476af'] } }, params: { count: 4, reach: 0.66, gloss: 1, lines: 12, flow: 1.5 } },
  },
  build(fx) {
    const { radius, lines, count, spread, thickness, reach, flow, gloss } = fx.p as Record<
      'radius' | 'lines' | 'count' | 'spread' | 'thickness' | 'reach' | 'flow' | 'gloss', number>;
    const seed = fx.rand.range(1, 57);
    const calm = fx.reduced;
    const D = 3.8;
    const f0 = calm ? 1 : 0.55;
    const fEnd = calm ? 0.8 : 0.11;
    const fold = keys([0, f0], [0.09, 1], [0.8, 1], [0.93, fEnd]);
    const end = keys([0, 1], [0.87, 1], [0.92, 0.73], [0.97, 0]);
    const S0 = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => S0 * end(u);
    const sign = fx.look.gravity < 0 ? -1 : 1;
    const pull = Math.min(1, Math.abs(fx.look.gravity));
    const drift = 0.072 * Math.tanh(fx.look.wind / 21);
    const progress = (u: number) => calm ? 0.51 + u * 0.06 : u;
    const wax = { seed, fold, sign, thickness, spread, gloss, progress };
    const nDrips = Math.round(count);
    const scrollRecol = fx.recoloured('scroll');
    const lipRecol = fx.recoloured('lip');
    const scrollColors = {
      color: scrollRecol ? 'primary' as const : 'gold' as const,
      color2: 'secondary' as const,
      color3: scrollRecol ? 'accent' as const : 'core' as const,
    };
    const lipColors = {
      color: lipRecol ? 'primary' as const : 'secondary' as const,
      color2: 'secondary' as const,
      color3: 'accent' as const,
    };

    // Lift the scroll so its bottom roll rests cleanly above y = 0 in 3D space.
    const cy = 0.9 * S0;
    const back = cy * (2 - Math.sqrt(3));
    const midZ = -back;
    const frontFaceZ = midZ + 0.032;
    const H = 0.756;
    const rollSolid = buildScrollRollSolid(0.094, 0.66, 0.088, 10);
    const sheetUnfold = buildScrollSheetSolid(0.54, H * f0 * 0.88, 0.028);
    const sheetFull = buildScrollSheetSolid(0.54, H * 0.9, 0.028);
    const sheetRefoldMid = buildScrollSheetSolid(0.54, H * (calm ? 0.82 : 0.56), 0.028);
    const sheetRefoldLate = buildScrollSheetSolid(0.54, H * (calm ? 0.72 : 0.24), 0.028);
    const lipSolid = buildWaxLipSolid(spread * 0.92, thickness, seed, 12, 8);
    const rollY = (f: number, side: number): number => cy + side * H * f * S0;
    const lipY = (f: number): number => cy + sign * 0.742 * f * S0;
    const phaseEnd = (t0: number, t1: number) => (pu: number) => size((t0 + pu * (t1 - t0)) / D);
    const meshBase = { variation: 0, spin: 0, speed: 0, drag: 0, gravity: 0, fallback: 'none' as const };
    const scrollMesh = { name: 'scroll', ...meshBase, ...scrollColors, rim: 0.28, emissive: 0.02 };
    const lipMesh = { name: 'lip', ...meshBase, ...lipColors, rim: 0.14, emissive: 0 };

    // Phase 1: unfold (0 .. 0.09 D)
    const t1 = 0.09 * D;
    const vUnfold = H * (1 - f0) * S0 / t1;
    fx.mesh({ ...scrollMesh, loop: false, at: 0, dur: t1, pos: [0, back, rollY(f0, 1)], lift: vUnfold, geometry: rollSolid, size: S0 });
    fx.mesh({ ...scrollMesh, loop: false, at: 0, dur: t1, pos: [0, back, rollY(f0, -1)], lift: -vUnfold, geometry: rollSolid, size: S0 });
    fx.mesh({ ...scrollMesh, loop: false, at: 0, dur: t1, pos: [0, back, cy], geometry: sheetUnfold, size: S0 });

    // Phase 2: steady open scroll (0.09 .. 0.80 D)
    const t2 = 0.8 * D;
    fx.mesh({ ...scrollMesh, loop: false, at: t1, dur: t2 - t1, pos: [0, back, rollY(1, 1)], geometry: rollSolid, size: S0 });
    fx.mesh({ ...scrollMesh, loop: false, at: t1, dur: t2 - t1, pos: [0, back, rollY(1, -1)], geometry: rollSolid, size: S0 });
    fx.mesh({ ...scrollMesh, loop: false, at: t1, dur: t2 - t1, pos: [0, back, cy], geometry: sheetFull, size: S0 });

    // Phase 3: roll back up (0.80 .. 0.93 D) and shrink out (0.93 .. 0.97 D), tracking end(u) shrink after 0.87 D.
    const t3 = 0.93 * D;
    const t4 = 0.97 * D;
    const tMid = 0.87 * D;
    const fMid = fold(0.87);
    const e3 = end(0.93);
    const vRefoldA = H * (fMid - 1) * S0 / (tMid - t2);
    const vRefoldB = H * (fEnd * e3 - fMid) * S0 / (t3 - tMid);
    fx.mesh({ ...scrollMesh, loop: false, at: t2, dur: tMid - t2, pos: [0, back, rollY(1, 1)], lift: vRefoldA, geometry: rollSolid, size: S0 });
    fx.mesh({ ...scrollMesh, loop: false, at: t2, dur: tMid - t2, pos: [0, back, rollY(1, -1)], lift: -vRefoldA, geometry: rollSolid, size: S0 });
    fx.mesh({ ...scrollMesh, loop: false, at: t2, dur: tMid - t2, pos: [0, back, cy], geometry: sheetRefoldMid, size: S0 });
    fx.mesh({ ...scrollMesh, loop: false, at: tMid, dur: t3 - tMid, pos: [0, back, rollY(fMid, 1)], lift: vRefoldB, geometry: rollSolid, size: phaseEnd(tMid, t3) });
    fx.mesh({ ...scrollMesh, loop: false, at: tMid, dur: t3 - tMid, pos: [0, back, rollY(fMid, -1)], lift: -vRefoldB, geometry: rollSolid, size: phaseEnd(tMid, t3) });
    fx.mesh({ ...scrollMesh, loop: false, at: tMid, dur: t3 - tMid, pos: [0, back, cy], geometry: sheetRefoldLate, size: phaseEnd(tMid, t3) });
    fx.mesh({ ...scrollMesh, loop: false, at: t3, dur: t4 - t3, pos: [0, back, rollY(fEnd * e3, 1)], geometry: rollSolid, size: phaseEnd(t3, t4) });
    fx.mesh({ ...scrollMesh, loop: false, at: t3, dur: t4 - t3, pos: [0, back, rollY(fEnd * e3, -1)], geometry: rollSolid, size: phaseEnd(t3, t4) });

    // Upright manuscript artwork on the front face of the slab, aligned with the 3D rolls behind it.
    fx.shape(vellum, {
      name: 'scroll', facing: 'upright', pos: [0, cy, frontFaceZ], size, ...scrollColors, glow: 0,
      p: { fold, seed, lines: Math.round(lines), natural: scrollRecol ? 0 : 1 },
    });

    // 3D molten wax lip riding the top roll crest in all phases, paired with its detailed shader face.
    const lipHoldScale = (u: number) => S0 * (0.7 + 0.3 * smoothstep(0, 0.115, progress(u)));
    const lipEndScale = (t0: number, t1p: number) => (pu: number) => S0 * (0.7 + 0.3 * smoothstep(0, 0.115, progress((t0 + pu * (t1p - t0)) / D))) * end((t0 + pu * (t1p - t0)) / D);
    fx.mesh({ ...lipMesh, loop: false, at: 0, dur: t1, pos: [0, back, lipY(f0)], lift: sign * (0.742 / H) * vUnfold, geometry: lipSolid, size: (pu) => lipHoldScale(pu * 0.09) });
    fx.mesh({ ...lipMesh, loop: false, at: t1, dur: t2 - t1, pos: [0, back, lipY(1)], geometry: lipSolid, size: (pu) => lipHoldScale(0.09 + pu * 0.71) });
    fx.mesh({ ...lipMesh, loop: false, at: t2, dur: tMid - t2, pos: [0, back, lipY(1)], lift: sign * (0.742 / H) * vRefoldA, geometry: lipSolid, size: lipEndScale(t2, tMid) });
    fx.mesh({ ...lipMesh, loop: false, at: tMid, dur: t3 - tMid, pos: [0, back, lipY(fMid)], lift: sign * (0.742 / H) * vRefoldB, geometry: lipSolid, size: lipEndScale(tMid, t3) });
    fx.mesh({ ...lipMesh, loop: false, at: t3, dur: t4 - t3, pos: [0, back, lipY(fEnd * e3)], geometry: lipSolid, size: lipEndScale(t3, t4) });

    // Staggered 3D wax rivulets arching forward off the front parchment face along each drip lane.
    for (let i = 0; i < nDrips; i++) {
      const h = hash21(i + 0.6, seed);
      const a = hash21(seed + 2.4, i);
      const slot = nDrips > 1 ? (2 * i) / (nDrips - 1) - 1 : 0;
      const first = i === Math.floor(0.48 * nDrips) ? 1 : 0;
      const lag = (0.056 + 0.203 * a) * (1 - first);
      const r = Math.min(0.074 * thickness, (0.76 * spread) / Math.max(1, nDrips - 1)) * (0.76 + 0.29 * a);
      const dInfo = { x: slot * spread + 0.033 * (a - 0.5), lag, h, a, r, first };
      fx.ribbon({
        name: 'drips', loop: false, at: 0, dur: D, segments: 14,
        path: (s, u): Vec3 => {
          const f = fold(u);
          const sc = size(u);
          const t = progress(u);
          const du = clamp01(((t - dInfo.lag) * flow) / (0.64 + 0.08 * dInfo.h));
          const run = smoothstep(0, 1, du) + 0.018 * Math.sin(15 * du) * Math.sin(Math.PI * du);
          const rawLen = 0.018 + pull * reach * (dInfo.first ? 0.98 : 0.29 + 0.55 * dInfo.h) * run;
          const len = Math.max(0.008, rawLen - 0.035);
          const dist = s * len;
          const bend = Math.sin(8.7 * dist + 5 * dInfo.a) + 0.33 * Math.sin(17 * dist + 9 * dInfo.h);
          const lx = dInfo.x + dist * drift + 0.019 * bend;
          const ly = 0.037 * lx + sign * f * (0.706 - dist);
          const bulge = 0.018 + 0.022 * Math.pow(s, 3) + 0.014 * Math.sin(Math.PI * s);
          return [lx * sc, cy + ly * sc, frontFaceZ + bulge * sc * thickness * (1 - 0.35 * (1 - f))];
        },
        head: () => 1, tail: () => 0,
        width: (u) => dInfo.r * 0.88 * size(u),
        taper: (s) => 0.32 + 0.38 * Math.exp(-10 * s) + 0.26 * Math.pow(Math.max(0, s - 0.74) / 0.26, 2),
        color: lipRecol ? ['primary', 'accent'] : ['secondary', 'secondary'],
        alpha: (u) => clamp01(end(u) * 1.15) * (lipRecol ? 0.78 : 0.52) * (0.75 + 0.25 * gloss),
        glow: 0,
      });
    }

    // Detailed glossy wax drips and molten lip shader faces standing just proud of the 3D relief.
    fx.shape(waxThreads, {
      name: 'drips', facing: 'upright', pos: [0, cy, frontFaceZ + 0.058], size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...wax, count: nDrips, reach, flow, natural: fx.recoloured('drips') ? 0 : 1,
        pull, drift },
    });
    fx.shape(moltenLip, {
      name: 'lip', facing: 'upright', pos: [0, cy, frontFaceZ + 0.072], size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...wax, natural: lipRecol ? 0 : 1 },
    });

    // Occasional tiny glossy wax beads dripping free in 3D space under gravity and wind.
    if (!calm) {
      fx.sprites({
        name: 'drips', sprite: 'drop', at: 0.7, dur: 2.35, loop: false, rate: 3.0 * fx.intensity, life: [0.55, 0.95],
        from: { shape: 'line', from: [-spread * S0 * 0.85, cy + sign * 0.38 * S0], to: [spread * S0 * 0.85, cy + sign * 0.38 * S0] },
        depthOffset: (p) => frontFaceZ + 0.08 + (p.r[3] - 0.15) * 0.32 * p.u,
        flight: {
          from3d: { shape: 'sphere', r: 0.16 * S0, at: [0, cy + sign * 0.32 * S0, frontFaceZ + 0.085] },
          tilt: 0.08, flowZ: 0.15 * (0.5 + 0.5 * gloss),
        },
        dir: -sign * Math.PI / 2, spread: 0.22, speed: [0.1, 0.28],
        gravity: 2.1 * pull, drag: 0.38,
        size: [0.09 * thickness, 0.15 * thickness], sizeOver: keys([0, 0.45], [0.2, 1], [0.82, 0.78], [1, 0]),
        color: lipRecol ? ['primary', 'accent'] : ['secondary', 'accent'],
        alphaOver: keys([0, 0], [0.14, 0.82], [0.78, 0.68], [1, 0]),
        glow: 0.14 * gloss,
      });
    }
    fx.sound('hit', { at: 0.09, volume: 0.09 });
  },
});
