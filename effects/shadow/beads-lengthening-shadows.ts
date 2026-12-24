import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { beadFloor, beadShadows } from '../../shapes/beads-lengthening-shadows.ts';

type Knob =
  | 'spools' | 'beads' | 'beadSize' | 'height' | 'drop' | 'reach' | 'slant'
  | 'lowSun' | 'softness' | 'weight' | 'depth' | 'motes';

/** Arm height and reach as fractions of the stand height; foot radius as a fraction of it. */
const ARM_Y = 0.955;
const ARM_X = 0.3;
const FOOT_F = 0.17;
/** A thread spool is 0.78 units tall at intensity 1; its flange radius is 0.175. */
const SPOOL_H = 0.78;
const SPOOL_R = 0.175;

/** Relative radius of bead i along the strand. */
const beadFac = (i: number): number => 0.86 + 0.14 * Math.sin(i * 2.4 + 0.9);

function lengthen(calm: boolean) {
  return function draw(fx: Fx<Knob>) {
    const p = fx.p;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const H = p.height * k;
    const dropLen = p.drop * k;
    const dropFrac = dropLen / H;
    const beadR = p.beadSize * k;
    const weight = p.weight * k;
    const spoolH = SPOOL_H * k;
    const spoolR = SPOOL_R * k;
    const spoolN = Math.round(p.spools);
    const beadN = Math.round(p.beads);
    const armX = ARM_X * H;
    const armY = ARM_Y * H;
    const hTop = armY - 0.14 * H;
    const hBot = armY - dropLen;
    const beadAt = (i: number): number => hTop + (hBot - hTop) * (i / Math.max(1, beadN - 1));
    const slant = p.slant + fx.rand.range(-0.025, 0.025);
    const seedA = fx.rand.range(0.5, 9.5);
    const seedB = fx.rand.range(0.5, 9.5);
    const dx = Math.cos(slant);
    const dy = -Math.sin(slant);

    // The bead strand casts shadows unless its parts are hidden for the spool look; a game playing with objects off
    // still gets the cast shadows alone.
    const strandOn = (!fx.partOff('beads') && !fx.partOff('stand')) || spoolN === 0;

    // Whole-scene entry and exit: stand, beads, spools, floor and shadows scale together around the stand base.
    const env = (u: number): number => ease.out(clamp01(u / 0.1)) * ease.smooth(clamp01((1 - u) / 0.1));
    const dusk = (u: number): number => ease.smooth(clamp01((u - 0.06) / p.lowSun));
    const grow = (u: number): number => (calm ? 0.62 + 0.2 * dusk(u) : 0.32 + 0.68 * dusk(u));
    const stretch = (u: number): number => p.reach * grow(u);

    // Bounds of everything the shadows can cover at full stretch, so the shadow and floor quads fit their content.
    const S = p.reach;
    const major = Math.sqrt(1 + S * S);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const box = (x0: number, y0: number, x1: number, y1: number): void => {
      minX = Math.min(minX, x0); maxX = Math.max(maxX, x1);
      minY = Math.min(minY, y0); maxY = Math.max(maxY, y1);
    };
    const ellipse = (cx: number, cy: number, a: number, b: number): void => {
      const hx = Math.hypot(a * dx, b * -dy);
      const hy = Math.hypot(a * dy, b * dx);
      box(cx - hx, cy - hy, cx + hx, cy + hy);
    };
    const seg = (ax: number, ay: number, bx: number, by: number, w: number): void => {
      box(Math.min(ax, bx) - w, Math.min(ay, by) - w, Math.max(ax, bx) + w, Math.max(ay, by) + w);
    };
    if (strandOn) {
      const footR = FOOT_F * H;
      const poleW = 0.62 * weight;
      ellipse(dx * 0.02 * H * S, dy * 0.02 * H * S, footR * (1 + 0.18 * S), footR);
      const ptx = armY * S * dx;
      const pty = armY * S * dy;
      seg(0, 0, ptx, pty, poleW);
      seg(ptx, pty, ptx + armX, pty, poleW * 0.85);
      seg(armX + ptx, pty, armX + hBot * S * dx, hBot * S * dy, 0.17 * weight);
      for (let i = 0; i < beadN; i++) {
        const hi = beadAt(i);
        const r = beadR * beadFac(i);
        ellipse(armX + hi * S * dx, hi * S * dy, r * major, r);
      }
    }
    const spoolY = strandOn ? 0.58 : 0;
    const spoolX0 = strandOn ? -1.22 : -0.82;
    for (let j = 0; j < spoolN; j++) {
      const bx = (spoolX0 + 1.26 * j) * spoolH;
      const by = spoolY * spoolH;
      const cBx = bx + dx * 0.06 * spoolH * S;
      const cBy = by + dy * 0.06 * spoolH * S;
      const cTx = bx + dx * 0.94 * spoolH * S;
      const cTy = by + dy * 0.94 * spoolH * S;
      ellipse(cBx, cBy, spoolR * major, spoolR);
      ellipse(cTx, cTy, spoolR * major, spoolR);
      seg(cBx, cBy, cTx, cTy, 0.62 * spoolR);
    }
    const hasCast = Number.isFinite(minX);
    const margin = 1.6 * p.softness * k + 0.04 * k;
    if (hasCast) {
      minX -= margin; maxX += margin; minY -= margin; maxY += margin;
    } else {
      minX = 0.4 * k; maxX = 0.44 * k; minY = 0; maxY = 0.04 * k;
    }
    const shCx = (minX + maxX) * 0.5;
    const shCy = (minY + maxY) * 0.5;
    const shHx = Math.max(0.02 * k, (maxX - minX) * 0.5);
    const shHy = Math.max(0.02 * k, (maxY - minY) * 0.5);

    // The sunlit floor patch that receives the shadows; it reaches past the longest shadow and behind the casters.
    let fx0: number;
    let fx1: number;
    let fy0: number;
    let fy1: number;
    if (hasCast) {
      fx0 = minX - 0.2 * k;
      fx1 = maxX + 0.26 * k;
      fy0 = minY - 0.22 * k;
      fy1 = maxY + 0.36 * k;
    } else {
      fx0 = -0.5 * k; fx1 = 1.1 * k; fy0 = -0.45 * k; fy1 = 0.55 * k;
    }
    const fcx = (fx0 + fx1) * 0.5;
    const fcy = (fy0 + fy1) * 0.5;
    const fhx = (fx1 - fx0) * 0.5;
    const fhy = (fy1 - fy0) * 0.5;

    fx.shape(beadFloor, {
      name: 'floor', space: 'ground', dur: D, glow: 0,
      pos: (u: number): [number, number] => [fcx * env(u), fcy * env(u)],
      size: [u => fhx * env(u), u => fhy * env(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { seed: seedA, cx: u => fcx * env(u), cy: u => fcy * env(u) },
    });

    const shadowOwn = fx.recoloured('shadows', true);
    fx.shape(beadShadows, {
      name: 'shadows', space: 'ground', dur: D, glow: 0,
      pos: (u: number): [number, number] => [shCx * env(u), shCy * env(u)],
      size: [u => shHx * env(u), u => shHy * env(u)],
      color: shadowOwn ? 'primary' : 'dark', color2: shadowOwn ? 'secondary' : 'dark',
      p: {
        cx: u => shCx * env(u), cy: u => shCy * env(u), env: u => env(u), stretch: u => stretch(u),
        slant, hookH: H, dropFrac, beadN: strandOn ? beadN : 0, beadR, weight,
        spoolN, spoolH, spoolR, soft: p.softness * k, depth: p.depth, seed: seedB,
      },
    });

    // The stand the strand hangs from: a turned post with a round foot and a slim horizontal arm.
    const poleFrac = p.weight / p.height;
    const standGeo = {
      kind: 'lathe' as const, segments: 12,
      profile: [
        [0, 0], [FOOT_F, 0], [FOOT_F * 1.03, 0.014], [0.1, 0.035], [0.05, 0.05],
        [poleFrac * 1.3, 0.065], [poleFrac, 0.095], [poleFrac, 0.9],
        [poleFrac * 1.2, 0.945], [poleFrac * 1.55, 0.965], [poleFrac * 1.1, 0.985], [0, 0.995],
      ] as const,
    };
    fx.mesh({
      name: 'stand', dur: D, geometry: standGeo, size: u => H * env(u), pos: [0, 0, 0], variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.6, emissive: 0.12, fallback: 'none',
    });
    const armHalf = 0.8 * poleFrac;
    const armGeo = {
      kind: 'extrude' as const, depth: 1.7 * poleFrac, bevel: 0.3 * poleFrac,
      outline: [
        [-poleFrac * 1.6, -armHalf], [0.26, -armHalf * 0.85], [ARM_X, -armHalf * 0.5],
        [ARM_X, armHalf * 0.5], [0.26, armHalf * 0.85], [-poleFrac * 1.6, armHalf],
      ] as const,
    };
    fx.mesh({
      name: 'stand', dur: D, geometry: armGeo, size: u => H * env(u),
      pos: (u: number): [number, number, number] => [0, 0, ARM_Y * H * env(u)], variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.6, emissive: 0.12, fallback: 'none',
    });

    // The strand: round beads of varying size strung on a thin cord hanging from the arm tip.
    const beadGeo = {
      kind: 'lathe' as const, segments: 8,
      profile: [[0, -1], [0.5, -0.866], [0.866, -0.5], [1, 0], [0.866, 0.5], [0.5, 0.866], [0, 1]] as const,
    };
    for (let i = 0; i < beadN; i++) {
      const r = beadR * beadFac(i);
      const hi = beadAt(i);
      fx.mesh({
        name: 'beads', dur: D, geometry: beadGeo, size: u => r * env(u),
        pos: (u: number): [number, number, number] => [armX * env(u), 0, hi * env(u)], variation: 0,
        color: 'core', color2: 'secondary', color3: 'accent', rim: 0.75, emissive: 0.25, fallback: 'none',
      });
    }
    const tail = 0.09 * k;
    fx.ribbon({
      name: 'beads', dur: D,
      path: (s, u): [number, number, number] => [armX * env(u), (hBot - tail + (armY - hBot + tail) * s) * env(u), 0],
      width: u => 0.55 * weight * env(u), alpha: u => env(u), taper: () => 1,
      color: ['secondary', 'accent'], glow: 0.15,
    });

    // Thread spools standing on the floor, shown when the spools parameter is above 0.
    if (spoolN > 0) {
      const spoolGeo = {
        kind: 'lathe' as const, segments: 10,
        profile: [
          [0, 0], [SPOOL_R / SPOOL_H, 0], [SPOOL_R / SPOOL_H, 0.105], [0.15, 0.14], [0.14, 0.17],
          [0.14, 0.75], [0.15, 0.78], [SPOOL_R / SPOOL_H, 0.815], [SPOOL_R / SPOOL_H, 0.92],
          [0.15, 0.95], [0.06, 0.985], [0, 1],
        ] as const,
      };
      for (let j = 0; j < spoolN; j++) {
        const bx = (spoolX0 + 1.26 * j) * spoolH;
        const by = spoolY * spoolH;
        fx.mesh({
          name: 'spools', dur: D, geometry: spoolGeo, size: u => spoolH * env(u),
          pos: (u: number): [number, number, number] => [bx * env(u), by * env(u), 0], variation: 0,
          color: 'core', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.18, fallback: 'none',
        });
      }
    }

    // Dust motes drifting low over the sunlit floor as the light lowers.
    const drift = calm ? 0.3 : 1;
    fx.field({
      name: 'glints', sprite: 'mote', at: 0.12, emit: D - 1.82,
      count: Math.max(2, Math.round(p.motes * fx.intensity)),
      life: [0.8, 1.4],
      size: [0.032 * k, 0.07 * k],
      sizeOver: keys([0, 0.55], [0.14, 1], [0.78, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 1], [0.7, 0.85], [1, 0]),
      from3d: { shape: 'box', at: [fcx, 0.7 * k, -fcy], w: fhx * 1.6, h: 0.9 * k, d: fhy * 1.6 },
      dir: 0.05, spread: 0.75, speed: [0.07 * drift, 0.34 * drift],
      gravity: -0.26, drag: 0.35,
      flow: { strength: 0.1 * drift, scale: 0.8, scroll: 0.5, z: 0.04 },
      spin: [-1.5 * drift, 1.5 * drift],
      color: ['core', 'accent', 'primary'], glow: 0.8,
    });

    fx.sound('whoosh', { at: D * p.lowSun * 0.45, pitch: 0.56, volume: 0.1 });
  };
}

export default defineEffect({
  id: 'shadow.beads-lengthening-shadows',
  title: 'Beads casting lengthening shadows',
  category: 'shadow',
  use: 'Place on a sunlit floor with a hanging strand of beads: as the low sun sinks, the bead shadows stretch long and slender across the ground.',
  find: {
    en: ['beads casting lengthening shadows', 'bead strand shadow stretching', 'hanging beads long shadow', 'bead garland shadow at sunset', 'glass beads shadow on floor'],
    zh: ['串珠投下变长的影子', '珠串影子拉长', '夕阳下的珠串长影', '悬挂珠串投影', '珠链长影'],
  },
  events: ['checkpoint'],
  kind: 'shadow',
  objects: ['floor', 'stand', 'beads'],
  timing: 'once',
  duration: 4,
  center: [1.08, 0.08],
  extent: 1.86,
  extentMax: 3.1,
  params: {
    spools: { default: 0, min: 0, max: 3, about: 'Thread spools standing on the floor beside the strand; 0 shows only the bead strand.' },
    beads: { default: 4, min: 3, max: 6, about: 'Number of round beads strung on the hanging cord.' },
    beadSize: { default: 0.105, min: 0.075, max: 0.14, about: 'Radius of the largest bead on the strand.' },
    height: { default: 1.42, min: 1.1, max: 1.65, about: 'Height of the stand the bead strand hangs from.' },
    drop: { default: 1.08, min: 0.55, max: 1.2, about: 'Length of the strand hanging below the arm tip.' },
    reach: { default: 1.55, min: 0.8, max: 1.95, about: 'Length of the longest shadow relative to caster height when the sun is lowest.' },
    slant: { default: 0.42, min: 0.14, max: 0.6, about: 'Angle of the shadows across the floor, from right toward the front.' },
    lowSun: { default: 0.64, min: 0.3, max: 0.85, about: 'Fraction of the play spent lowering the sun.' },
    softness: { default: 0.045, min: 0.015, max: 0.08, about: 'Blur of the shadow penumbra.' },
    weight: { default: 0.05, min: 0.038, max: 0.075, about: 'Thickness of the stand post and the cord.' },
    depth: { default: 0.78, min: 0.45, max: 0.92, about: 'How much light the cast shadows cut off.' },
    motes: { default: 20, min: 4, max: 42, about: 'Dust motes drifting in the low sunlight.' },
  },
  variants: {
    threadSpools: {
      about: 'Three thread spools stand on the floor and their straight parallel shadows grow longer as the light lowers.',
      colors: ['#e6a94e', '#7c3a52', '#fff0c4'],
      params: { spools: 3, reach: 1.85, slant: 0.55, lowSun: 0.6, softness: 0.04, depth: 0.8 },
      parts: { beads: { off: true }, stand: { off: true } },
    },
    longDusk: {
      about: 'A low amber sunset drags the bead shadows far across the floor in deep, soft-edged lengths.',
      colors: ['#d9a441', '#4c3464', '#ffe9a8'],
      params: { reach: 1.9, slant: 0.3, lowSun: 0.82, softness: 0.068, depth: 0.86, height: 1.5 },
      speed: 0.86,
    },
    shortNoon: {
      about: 'A high bright noon sun keeps the bead shadows short, sharp and crisp beneath the strand.',
      colors: ['#9fc0d8', '#3f5470', '#eaf7ff'],
      params: { reach: 0.95, slant: 0.24, lowSun: 0.42, softness: 0.02, beadSize: 0.13, height: 1.3 },
      speed: 1.12,
    },
    glassGarland: {
      about: 'A dense garland of six sea-glass beads hangs lower and throws six overlapping teal shadows.',
      colors: ['#22c7a9', '#1b4a6b', '#d8fff4'],
      params: { beads: 6, beadSize: 0.1, drop: 1.15, height: 1.6, reach: 1.7, slant: 0.36, lowSun: 0.72 },
    },
  },
  build: lengthen(false),
  reduced: lengthen(true),
});
