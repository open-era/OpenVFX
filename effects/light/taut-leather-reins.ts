import { defineEffect, ease, keys } from '../../core/index.ts';
import { reinRing, reinRingHalo, reinTwinkle } from '../../shapes/rein-hardware.ts';

type V3 = readonly [number, number, number];
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const sstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'light.taut-leather-reins',
  title: 'Glowing taut leather reins',
  category: 'light',
  use: 'Place midway between the rider’s grip and the bit as a mount surges forward and both reins pull tight.',
  find: {
    en: ['glowing taut leather reins', 'horse reins pulled tight', 'light running along bridle straps', 'enchanted riding tack'],
    zh: ['发光的绷紧皮缰绳', '拉紧马缰', '缰绳流光', '发光马具'],
  },
  events: ['dash', 'charge.release'],
  kind: 'cord', objects: ['leather', 'bitRings'], elemental: true,
  timing: 'once', duration: 1.6, extent: 2.2, extentMax: 2.7,
  params: {
    reach: { default: 2.2, min: 1.5, max: 2.7, about: 'Half-size of the rein assembly in game units.' },
    gap: { default: 0.35, min: 0.24, max: 0.47, about: 'Separation of the bit rings relative to the full span.' },
    width: { default: 0.045, min: 0.034, max: 0.057, about: 'Width of each strap relative to the full span.' },
    rings: { default: 0.102, min: 0.078, max: 0.122, about: 'Radius of the polished bit rings relative to reach.' },
    stitches: { default: 17, min: 9, max: 26, about: 'Number of saddle stitches per strap length.' },
    slack: { default: 0.19, min: 0.07, max: 0.27, about: 'Sag of the leather before the pull.' },
    pull: { default: 0.31, min: 0.2, max: 0.46, about: 'Fraction of the play spent drawing the reins taut.' },
    halo: { default: 0.13, min: 0.065, max: 0.2, about: 'Reach of the light spilling off the edges.' },
  },
  variants: {
    chestnut: { about: 'Warm chestnut leather and brass rings for a heavy harness.', colors: ['#bc612d', '#53261e', '#ffc455', '#fff6cd'], params: { width: 0.057, rings: 0.12, stitches: 11 } },
    racing: { about: 'Narrow, close-set reins tighten quickly for a sprint.', speed: 1.35, params: { gap: 0.24, pull: 0.2, width: 0.035, slack: 0.1 } },
    moonlit: { about: 'A slow silver-blue gleam spreads across widely spaced reins.', colors: ['#508be8', '#28225b', '#80faff', '#ecffff'], speed: 0.8, params: { gap: 0.46, halo: 0.2, pull: 0.43 } },
  },
  build(fx) {
    const { reach, gap, width: halfBand, rings: eye, stitches, slack, pull, halo } = fx.p as Record<
      'reach' | 'gap' | 'width' | 'rings' | 'stitches' | 'slack' | 'pull' | 'halo', number>;
    const phase = fx.rand.range(0.05, 0.95);
    const pitch = fx.rand.range(0.42, 0.56);
    const calm = fx.reduced;
    const strength = calm ? 0.25 : 1;
    const stitchN = Math.round(stitches);
    const w = halfBand;
    const grip = halfBand * 2.8;
    const endX = 0.65 - 1.5 * (eye - 0.10);
    const tension = (u: number) => ease.outCubic(Math.min(1, (u / pull) ** 3));
    const sizeScale = keys([0, 0], [0.08, 0.88], [0.16, 1], [0.77, 1], [0.85, 0.82], [0.94, 0]);
    const energyKeys = keys([0, 0.32], [pull * 0.8, 0.66], [pull, 1], [0.7, 0.78], [0.94, 0.25]);
    const draw = (u: number) => strength * 0.28 * (1 - tension(u));
    const bend = (u: number) => strength * slack * (1 - tension(u)) + 0.012 +
      (calm ? 0 : 0.022 * Math.sin((u - pull) * 38) * Math.exp(-10 * Math.abs(u - pull)));
    const energy = (u: number) => (calm ? 0.64 : energyKeys(u)) * Math.sqrt(fx.intensity);
    const front = (u: number) => calm ? 0.56 : (u - pull * 0.35) / 0.54;
    // The size curve scales the whole assembly about the origin, in units.
    const S = (u: number) => reach * sizeScale(u);
    const fade = (u: number) => clamp01(sizeScale(u));

    // The pair stands in space: the grip fold leans back around the hand, the two straps fan apart in depth toward
    // the two bit rings, and the slack leather bows away before the pull draws it straight and flat.
    const Z0 = -0.10;
    const DZ = 0.26;
    const BOW = 1.5;
    const LOOPZ = -0.20;
    const LS = LOOPZ * grip;
    const startX = (u: number) => -0.69 + draw(u);
    const runAt = (u: number) => endX - startX(u);
    const crossY = (s: number, u: number) => (0.5 - s) * pitch - 4 * s * (1 - s) * bend(u);
    const rail = (s: number) => grip + (gap - grip) * s;
    const zUpper = (s: number, u: number) => Z0 + LS + (DZ - LS) * s - BOW * bend(u) * Math.sin(Math.PI * s);
    const zLower = (s: number, u: number) => Z0 - LS - (DZ - LS) * s - BOW * bend(u) * Math.sin(Math.PI * s);
    const tab = (s: number) => sstep(0.76, 0.79, s) - sstep(0.97, 1.0, s);

    // One continuous band: upper ring end -> upper strap -> folded grip loop -> lower strap -> lower ring end.
    const TA = 0.44;
    const TB = 0.56;
    const bandPoint = (t: number, u: number): V3 => {
      const sx = startX(u), rx = runAt(u);
      if (t < TA) {
        const s = 1 - t / TA;
        return [sx + s * rx, crossY(s, u) + rail(s), zUpper(s, u)];
      }
      if (t < TB) {
        const th = Math.PI * 0.5 + Math.PI * (t - TA) / (TB - TA);
        return [sx + grip * Math.cos(th), 0.5 * pitch + grip * Math.sin(th), Z0 + LS * Math.sin(th)];
      }
      const s = (t - TB) / (1 - TB);
      return [sx + s * rx, crossY(s, u) - rail(s), zLower(s, u)];
    };
    const bandWide = (t: number): number => {
      if (t < TA) return 1 + 0.28 * tab(1 - t / TA);
      if (t < TB) return 1;
      return 1 + 0.28 * tab((t - TB) / (1 - TB));
    };
    const crestAt = (s: number, u: number) => Math.exp(-(((s - front(u)) * 5) ** 2));
    const point = (t: number, u: number, zBias: number): V3 => {
      const [x, y, z] = bandPoint(t, u);
      const k = S(u);
      return [x * k, y * k, (z + zBias) * k];
    };
    const sOf = (t: number): number => t < TA ? 1 - t / TA : t < TB ? 0 : (t - TB) / (1 - TB);

    const cx = endX + eye;
    const cyU = -0.5 * pitch + gap;
    const cyL = -0.5 * pitch - gap;
    const ringHu = 1.22 * eye + halo + 0.14;
    // Ring facing: both rings stand almost face-on at the front camera and splinter apart in yaw like a bit flanked by
    // the mouth, so the pair reads differently from the side.
    const faceU: V3 = [-0.30, 0.42, 0.85];
    const faceL: V3 = [0.30, 0.42, 0.85];
    const ringZ = (side: number, u: number): number => (Z0 + side * DZ + 0.02) * S(u);
    const crestRing = (u: number) => crestAt(1, u);

    // ---- 1. Aura: the soft light around the leather band, then the two bit rings' halos. Behind the subject.
    fx.ribbon({
      name: 'aura', dur: fx.duration, segments: 40, glow: 0.85,
      path: (t, u) => point(t, u, -0.02), width: (u) => 2 * (w + 0.32 * halo) * S(u), taper: bandWide,
      color: ['primary', 'accent', 'primary'], alpha: fade,
    });
    const haloAt = (cy: number, side: number, face: V3) => fx.shape(reinRingHalo, {
      name: 'aura', dur: fx.duration, color: 'primary', color2: 'accent', glow: 0.85,
      pos: (u: number): V3 => [cx * S(u), cy * S(u), ringZ(side, u) - 0.03 * S(u)],
      facing: face, size: (u: number) => ringHu * S(u),
      p: { eye, half: ringHu, spread: halo, hot: (u: number) => energy(u) * (0.34 + 0.66 * crestRing(u)), crest: crestRing },
    });
    haloAt(cyU, 1, faceU);
    haloAt(cyL, -1, faceL);

    // ---- 2. Bit rings: polished alloy bands on tilted quads at the two strap ends.
    const ringAt = (cy: number, side: number, face: V3) => fx.shape(reinRing, {
      name: 'bitRings', dur: fx.duration, color: 'secondary', color2: 'accent', color3: 'core',
      pos: (u: number): V3 => [cx * S(u), cy * S(u), ringZ(side, u)],
      facing: face, size: (u: number) => 1.97 * eye * S(u), p: { phase },
    });
    ringAt(cyU, 1, faceU);
    ringAt(cyL, -1, faceL);

    // ---- 3. Leather: the stitched pair, folded loop and keeper studs as one 3D band through space.
    fx.ribbon({
      name: 'leather', dur: fx.duration, segments: 64,
      path: (t, u) => point(t, u, 0), width: (u) => 2 * w * S(u), taper: bandWide,
      color: ['secondary', 'primary', 'secondary'], alpha: fade,
    });
    const seamAt = (side: number, s: number, u: number): V3 => {
      const sx = startX(u), rx = runAt(u);
      const x = sx + s * rx;
      const yc = crossY(s, u) + side * rail(s);
      const dy = -pitch - 4 * bend(u) * (1 - 2 * s) + side * (gap - grip);
      const len = Math.hypot(rx, dy) || 1;
      const nx = -dy / len, ny = rx / len;
      const band = w * (1 + 0.28 * tab(s));
      const seam = 0.31 * band * (1 - sstep(0.76, 0.80, s));
      const k = S(u);
      return [(x + nx * seam * side) * k, (yc + ny * seam * side) * k,
        ((side > 0 ? zUpper(s, u) : zLower(s, u)) + 0.012) * k];
    };
    // Dashes of saddle stitch, a keeper bar and a round stud, all pinched out of one thin strip along the seam.
    const detailTaper = (s: number): number => {
      if (s >= 0.97) return 0;
      const f = ((s * stitchN + phase) % 1 + 1) % 1;
      const stitch = s < 0.76 ? clamp01((0.30 - Math.abs(f - 0.5)) / 0.30) * 0.17 : 0;
      const keeper = clamp01(1 - Math.max(Math.abs(s - 0.82) - 0.018, 0) / 0.015) * 0.66;
      const stud = clamp01(1 - Math.max(Math.abs(s - 0.92) - 0.010, 0) / 0.018) * 0.62;
      return Math.max(stitch, keeper, stud);
    };
    for (const side of [1, -1]) {
      fx.ribbon({
        name: 'leather', dur: fx.duration, segments: Math.max(8, stitchN * 3), glow: 0.5,
        path: (t, u) => seamAt(side, t, u), width: (u) => 2 * w * S(u), taper: detailTaper,
        color: 'accent', alpha: fade,
      });
    }

    // ---- 4. Edge light: bright rims inside both edges of the band, and the sparkle running at the front.
    const rimAt = (u: number) => w * (0.13 + 0.21 * 0.67 * energy(u));
    const edgePath = (sign: number) => (t: number, u: number): V3 => {
      const eps = 1e-3;
      const a = bandPoint(Math.max(0, t - eps), u), b = bandPoint(Math.min(1, t + eps), u);
      const tx = b[0] - a[0], ty = b[1] - a[1];
      const len = Math.hypot(tx, ty) || 1;
      const nx = -ty / len, ny = tx / len; // points to the inside of the band
      const band = w * bandWide(t);
      const off = (band - 0.5 * rimAt(u)) * sign;
      const p = bandPoint(t, u);
      const k = S(u);
      return [(p[0] + nx * off) * k, (p[1] + ny * off) * k, (p[2] + 0.012) * k];
    };
    for (const sign of [1, -1]) {
      fx.ribbon({
        name: 'edgeLight', dur: fx.duration, segments: 64, glow: 0.72,
        path: edgePath(sign), width: (u) => rimAt(u) * S(u), taper: () => 1,
        color: ['accent', 'core', 'accent'], alpha: fade,
      });
    }
    const ePeak = (calm ? 0.64 : 1) * Math.sqrt(fx.intensity);
    const reachUv = (0.30 * ePeak) ** (1 / 0.55) + 0.10;
    const twinkleAt = (side: number) => fx.shape(reinTwinkle, {
      name: 'edgeLight', dur: fx.duration, color: 'accent', color2: 'core', color3: 'primary', glow: 0.72,
      pos: (u: number): V3 => {
        const s = clamp01(front(u));
        const k = S(u);
        return [(startX(u) + s * runAt(u)) * k, (crossY(s, u) + side * rail(s)) * k,
          ((side > 0 ? zUpper(s, u) : zLower(s, u)) + 0.03) * k];
      },
      size: (u: number) => reachUv * S(u),
      alpha: (u: number) => {
        const tr = front(u);
        return sstep(0, 0.12, tr) * (1 - sstep(0.9, 1, tr));
      },
      p: { energy, reach: reachUv, bloom: 0.30, soft: 0.04, crest: 1 },
    });
    twinkleAt(1);
    twinkleAt(-1);

    fx.sound('hit', { at: pull * fx.duration, volume: 0.34, pitch: 1.25 });
  },
});
