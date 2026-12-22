import { defineEffect, ease } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { swingHammer } from '../../shapes/swing-hammer.ts';

const unit = (t: number) => Math.max(0, Math.min(1, t));
const polar = (a: number, r: number): [number, number] => [r * Math.cos(a), r * Math.sin(a)];
type Controls = 'copies' | 'reach' | 'head' | 'shaft' | 'arc' | 'swing' | 'linger' | 'wake';

function pushBox(
  positions: number[], indices: number[],
  x0: number, x1: number, y0: number, y1: number, z0: number, z1: number,
): void {
  const b = positions.length / 3;
  // Mesh coordinates are [right, away, up]: map (x, y_away, z_up).
  positions.push(
    x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1,
    x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1,
  );
  const quads: readonly (readonly [number, number, number, number])[] = [
    [0, 3, 2, 1], // -y (front)
    [4, 5, 6, 7], // +y (back)
    [3, 7, 6, 2], // +z (leading face)
    [0, 1, 5, 4], // -z (trailing peen)
    [1, 2, 6, 5], // +x (tip)
    [0, 4, 7, 3], // -x (butt)
  ];
  for (const [p, q, r, s] of quads) {
    indices.push(b + p, b + q, b + r, b + p, b + r, b + s);
  }
}

/**
 * Builds the hammer shaft + wrapped grip in mesh local `[right, away, up]` units pivoted at the grip (`x = 0`).
 * Splitting handle and head keeps the GL2 convex-hull silhouette crisp instead of bridging shaft to head.
 */
function buildHammerHandle(shaft: number): { readonly kind: 'custom'; readonly positions: number[]; readonly indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const grip = 0.7;
  const yScale = 0.42 / 0.394;
  const rS = 0.052 * shaft * yScale;
  const sD = 0.068 * shaft;
  // Long shaft from butt through grip to head eye.
  pushBox(positions, indices, grip - 0.79, grip + 0.7, -sD, sD, -rS, rS);
  // Wrapped thicker grip around the hand pivot.
  pushBox(positions, indices, grip - 0.885, grip - 0.515, -sD * 1.25, sD * 1.25, -0.074 * shaft * yScale, 0.074 * shaft * yScale);
  return { kind: 'custom', positions, indices };
}

/**
 * Builds the heavy block head, flat striking face and short peen pivoted at the grip (`x = 0`).
 */
function buildHammerHead(head: number): { readonly kind: 'custom'; readonly positions: number[]; readonly indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const hx = 1.4;
  const yScale = 0.42 / 0.394;
  const hD = 0.165 * head;
  pushBox(positions, indices, hx - 0.145, hx + 0.145, -hD, hD, -0.215 * head * yScale, 0.215 * head * yScale);
  pushBox(positions, indices, hx - 0.125, hx + 0.125, -hD * 0.92, hD * 0.92, 0.185 * head * yScale, 0.27 * head * yScale);
  pushBox(positions, indices, hx - 0.073, hx + 0.097, -hD * 0.76, hD * 0.76, -0.258 * head * yScale, -0.175 * head * yScale);
  return { kind: 'custom', positions, indices };
}

export default defineEffect({
  id: 'trail.hammer-swing-afterimages', category: 'trail', title: 'Fading hammer swing afterimages',
  use: 'Play at the hands as a heavy hammer swings forward, leaving fading copies of the whole hammer, its block head and long handle readable in every pose.',
  find: {
    en: ['fading hammer swing afterimages', 'hammer ghost trail', 'mallet swing echoes', 'sledgehammer motion silhouettes', 'hammer follow through'],
    zh: ['铁锤挥击残影', '锤子挥舞拖影', '大锤残像渐隐', '锤击轨迹'],
  },
  timing: 'once', duration: 0.98, extent: 2.5, extentMax: 3.25, center: [0, 0.62],
  kind: 'echo', objects: ['hammer'], events: ['hit.heavy'], elemental: true,
  params: {
    copies: { default: 5, min: 3, max: 7, about: 'Number of whole hammer impressions along the stroke.' },
    reach: { default: 2.2, min: 1.6, max: 2.85, about: 'Distance from the grip to the far edge of the head.' },
    head: { default: 1, min: 0.75, max: 1.35, about: 'Bulk of the hammer head.' },
    shaft: { default: 1, min: 0.82, max: 1.4, about: 'Thickness of the handle and its wrapped grip.' },
    arc: { default: 2.85, min: 1.9, max: 3.2, about: 'Angle swept clockwise in radians.' },
    swing: { default: 0.47, min: 0.32, max: 0.58, about: 'Seconds to complete the forward stroke.' },
    linger: { default: 0.44, min: 0.28, max: 0.52, about: 'Seconds an exposed impression takes to disappear.' },
    wake: { default: 0.09, min: 0.025, max: 0.14, about: 'Width of the slipstream just outside the head.' },
  },
  variants: {
    mallet: {
      about: 'A broad wooden mallet sweeps a slow wide arc in warm browns.',
      colors: ['#d98b3a', '#7c4320', '#ffd27a'], speed: 0.86,
      params: { head: 1.3, shaft: 1.26, reach: 2.05, arc: 2.72, linger: 0.48 },
    },
    sledge: {
      about: 'A massive dark steel sledge leaves long red-hot afterimages on a heavy wide swing.',
      colors: ['#e0483a', '#5c1e2c', '#ffd166'],
      params: { head: 1.35, reach: 2.8, arc: 3.16, swing: 0.56, wake: 0.12 },
    },
    quickTap: {
      about: 'A compact claw hammer flicks through a short bright blue arc with few quick echoes.',
      colors: ['#2f9bff', '#294b9e', '#9ff0ff'], speed: 1.28,
      params: { copies: 3, reach: 1.72, head: 0.82, arc: 2.0, swing: 0.34, linger: 0.3 },
    },
  },
  build(fx) {
    const { copies, reach, head, shaft, arc, swing, linger, wake } = fx.p as Record<Controls, number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const grip = 0.70;
    const length = reach * k / (grip + 0.845);
    const finish = fx.rand.range(-0.23, -0.075);
    const turn = (s: number) => finish + arc * (1 - s) * (calm ? 0.56 : 1);
    const count = calm ? 3 : Math.round(copies);
    const dur = 0.92;
    const progress = (t: number) => calm ? 1 : ease.smooth(unit(t / swing));
    // Swing forward in depth from back behind the shoulder (-z) into the impact plane (z = 0) matching the 3D hammer mesh.
    const depthZ = (s: number) => (s - 1) * 0.68 * k;
    // Lift pivot slightly above the lit floor so the full downward strike clears y = 0 in 3D.
    const yLift = 0.45 * k;
    // Expose the impressions at equal angles, inverting the smooth acceleration of the swing.
    const exposure = (s: number) => 0.5 - Math.sin(Math.asin(1 - 2 * s) / 3);
    const fade = (u: number) => ease.smooth(unit((dur - u * dur) / (dur - swing)));

    for (const lane of [1.06, 0.91]) {
      fx.ribbon({ name: 'wake', dur, segments: 36, head: 1, tail: 0,
        path: (s, u): Vec3 => {
          const t = u * dur;
          const start = calm ? 0.18 : progress(t - 0.56 * linger);
          const p = start + (progress(t) - start) * s;
          const [px, py] = polar(turn(p), lane * k * reach);
          return [px, py + yLift, depthZ(p)];
        },
        width: u => k * wake * (lane > 1 ? 1 : 0.48) * ease.smooth(unit(u * 7))
          * ease.smooth(unit((swing + 0.08 - u * dur) / (0.5 * linger))),
        taper: s => Math.sin(s * Math.PI) ** 0.65, color: ['secondary', 'primary', 'accent'], glow: 0.44,
      });
    }
    for (let i = 0; i < count; i++) {
      const s = i / count;
      const rot = turn(s);
      const at = calm ? 0 : swing * exposure(s);
      const life = Math.min(linger, dur - at);
      const size = (u: number) => length * (flat ? Math.max(0, 1 - (u / 0.86) ** 1.5) : 1 - 0.07 * u);
      const z = depthZ(s);
      fx.shape(swingHammer, { name: 'echoes', at, dur: life, rot, facing: 'upright',
        pos: u => {
          const [px, py] = polar(rot, grip * size(u));
          return [px, py + yLift, z];
        },
        size: [size, u => size(u) * 0.394],
        color: i < count / 2 ? 'secondary' : 'primary', color2: 'secondary', color3: 'accent',
        alpha: flat ? 1 : u => 0.85 * ease.smooth(unit(11 * u)) * (1 - u) ** 1.16,
        p: { head, shaft, sheen: 0.55 }, glow: 0.19,
      });
    }
    const size = (u: number) => length * ease.outCubic(unit(u * 11)) * (flat ? fade(u) : 0.84 + 0.16 * fade(u));
    const angle = (u: number) => turn(progress(u * dur));
    fx.mesh({
      name: 'hammer', dur,
      pos: [0, 0, yLift],
      geometry: buildHammerHandle(shaft),
      size,
      tilt: u => -angle(u),
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: flat ? 1 : u => fade(u) ** 1.4,
      emissive: flat ? 0.08 : 0.2,
      rim: flat ? 0.45 : 0.78,
      fallback: {
        shape: swingHammer,
        spec: { name: 'hammer', dur, rot: angle,
          pos: u => {
            const [px, py] = polar(angle(u), grip * size(u));
            return [px, py + yLift];
          },
          size: [size, u => size(u) * 0.394],
          color: 'primary', color2: 'secondary', color3: 'accent', p: { head, shaft, sheen: 1 },
          alpha: flat ? 1 : u => fade(u) ** 1.4, glow: 0.16,
        },
      },
    });
    fx.mesh({
      name: 'hammer', dur,
      pos: [0, 0, yLift],
      geometry: buildHammerHead(head),
      size,
      tilt: u => -angle(u),
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: flat ? 1 : u => fade(u) ** 1.4,
      emissive: flat ? 0.12 : 0.28,
      rim: flat ? 0.5 : 0.88,
      fallback: 'none',
    });
    fx.sound('hit', { at: swing * 0.8, volume: 0.38, pitch: 0.84 });
  },
});
