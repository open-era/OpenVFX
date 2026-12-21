import { defineEffect, ease } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { swingBat } from '../../shapes/swing-bat.ts';

const unit = (t: number) => Math.max(0, Math.min(1, t));
const polar = (a: number, r: number): [number, number] => [r * Math.cos(a), r * Math.sin(a)];
type Controls = 'copies' | 'reach' | 'barrel' | 'arc' | 'swing' | 'linger' | 'wake' | 'shoulder';

// Build in space: each bat is a lathe solid turned around its own long axis, sitting on its handle pivot at the
// origin and tilted through the swing plane; the wake is a ribbon whose tail trails back in depth. The drawn
// swingBat art stays the Canvas 2D fallback of every bat.
const GRIP = 0.838;
// Shader y to thickness in the drawn art box: echoes use half-height 0.216, the main bat 0.23 (over shader 0.23).
const ECHO_THICK = 0.93913;
const MAIN_THICK = 1;
/** Lathe profile [radius, height] following the bat's silhouette: knob, grip, smoothstep taper, barrel and rounded cap. */
function batProfile(barrel: number, shoulder: number, thick: number): Vec2[] {
  const r = (v: number): number => v * barrel * thick;
  const full = Math.min(0.842, shoulder + 0.29);
  const span = full + 0.34;
  // Smoothstep samples at a quarter and three quarters of the taper, matching the drawn shoulder curve.
  const taper = (t: number, s: number): Vec2 => [r(0.055 + 0.088 * s), GRIP - 0.34 + t * span];
  return [
    [r(0.057), GRIP - 0.91], [r(0.086), GRIP - 0.875], [r(0.055), GRIP - 0.34],
    taper(0.25, 0.15625), taper(0.75, 0.84375), [r(0.143), GRIP + full],
    [r(0.143), GRIP + 0.842], [r(0.1129), GRIP + 0.905], [r(0.062), GRIP + 0.923],
  ];
}
/** A short proud collar on the barrel or knob, for the painted lacquer bands, as a lathe ring. */
function batBand(barrel: number, thick: number, x0: number, x1: number, rad: number): Vec2[] {
  const r = rad * barrel * thick + 0.004;
  return [[r, GRIP + x0], [r, GRIP + x1]];
}
/** A lathe solid descriptor that stringifies its cut, so frame digests see its profile and not "[object Object]". */
function solidBat(profile: Vec2[], segments: number) {
  return {
    kind: 'lathe' as const, profile, segments,
    toString: () => `lathe:${segments}:${profile.map(([r, h]) => `${r.toFixed(4)}/${h.toFixed(4)}`).join(',')}`,
  };
}

export default defineEffect({
  id: 'trail.bat-swing-afterimages', category: 'trail', title: 'Fading bat swing afterimages',
  use: 'Play at the batter’s hands as a baseball bat swings forward, leaving fading copies of the whole bat behind it.',
  find: {
    en: ['fading bat swing afterimages', 'baseball bat ghost trail', 'batting swing echoes', 'softball bat motion silhouettes', 'bat follow through'],
    zh: ['球棒挥击残影', '棒球棒挥棒拖影', '球棒残像渐隐', '垒球挥棒轨迹'],
  },
  timing: 'once', duration: 0.99, extent: 2.62, extentMax: 3.27, center: [0, 0.62],
  kind: 'echo', objects: ['bat'], events: ['hit.heavy'], elemental: true,
  params: {
    copies: { default: 5, min: 3, max: 7, about: 'Number of whole bat impressions along the stroke.' },
    reach: { default: 2.36, min: 1.65, max: 2.94, about: 'Distance from the grip to the end of the barrel.' },
    barrel: { default: 1, min: 0.74, max: 1.35, about: 'Thickness of the bat and its echoes.' },
    arc: { default: 2.78, min: 1.85, max: 3.15, about: 'Angle swept clockwise in radians.' },
    swing: { default: 0.49, min: 0.33, max: 0.57, about: 'Seconds to complete the forward stroke.' },
    linger: { default: 0.44, min: 0.28, max: 0.51, about: 'Seconds an exposed silhouette takes to disappear.' },
    wake: { default: 0.082, min: 0.022, max: 0.138, about: 'Width of the slipstream just outside the barrel.' },
    shoulder: { default: 0.12, min: -0.21, max: 0.44, about: 'Where the grip finishes widening into the barrel.' },
  },
  variants: {
    bunt: { about: 'A quick check swing leaves three compact blue impressions.', speed: 1.22, colors: ['#267be3', '#6838ac', '#34cbb7'], params: { copies: 3, reach: 2.15, arc: 1.86, barrel: 1.14, linger: 0.39 } },
    slugger: { about: 'A heavy gold barrel sweeps a wide arc with a deep amber wake.', colors: ['#ffb221', '#ac471c', '#fff1a4'], params: { reach: 2.88, barrel: 1.31, shoulder: -0.18, arc: 3.12, swing: 0.57, wake: 0.096 } },
    slowMotion: { about: 'Seven cool blue exposures hang in the air during a slow replay.', colors: ['#3d9eff', '#5841c9', '#9effed'], speed: 0.64, params: { copies: 7, linger: 0.51, barrel: 0.82, wake: 0.024 } },
  },
  build(fx) {
    const { copies, reach, barrel, arc, swing, linger, wake, shoulder } = fx.p as Record<Controls, number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const grip = 0.838;
    const length = reach * k / (grip + 0.923);
    const finish = fx.rand.range(-0.23, -0.075);
    const turn = (s: number) => finish + arc * (1 - s) * (calm ? 0.56 : 1);
    const count = calm ? 3 : Math.round(copies);
    const dur = 0.91;
    const progress = (t: number) => calm ? 1 : ease.smooth(unit(t / swing));
    // Expose at equal angles, inverting the smooth acceleration of the bat.
    const exposure = (s: number) => 0.5 - Math.sin(Math.asin(1 - 2 * s) / 3);
    const fade = (u: number) => ease.smooth(unit((dur - u * dur) / (dur - swing)));

    for (const lane of [1.055, 0.91]) {
      fx.ribbon({ name: 'wake', dur, segments: 36, head: 1, tail: 0,
        path: (s, u): Vec3 => {
          const t = u * dur;
          const start = calm ? 0.18 : progress(t - 0.56 * linger);
          const [x, y] = polar(turn(start + (progress(t) - start) * s), lane * k * reach);
          // The slipstream trails behind the bat plane, its tail deeper in space.
          return [x, y, -(lane > 1 ? 0.44 : 0.26) * (0.35 + 0.65 * (1 - s))];
        },
        width: u => k * wake * (lane > 1 ? 1 : 0.48) * ease.smooth(unit(u * 7))
          * ease.smooth(unit((swing + 0.08 - u * dur) / (0.5 * linger))),
        taper: s => Math.sin(s * Math.PI) ** 0.65, color: ['secondary', 'primary', 'accent'], glow: 0.44,
      });
    }
    const echoGeo = solidBat(batProfile(barrel, shoulder, ECHO_THICK), 10);
    for (let i = 0; i < count; i++) {
      const s = i / count;
      const rot = turn(s);
      const at = calm ? 0 : swing * exposure(s);
      const life = Math.min(linger, dur - at);
      const size = (u: number) => length * (flat ? 1 - u ** 1.6 : 1 - 0.07 * u);
      const alpha = flat ? 1 : (u: number) => 0.85 * ease.smooth(unit(11 * u)) * (1 - u) ** 1.16;
      const tint = i < count / 2 ? 'secondary' : 'primary';
      fx.mesh({
        name: 'echoes', at, dur: life, geometry: echoGeo, variation: 0,
        size, tilt: Math.PI / 2 - rot,
        color: tint, color2: 'secondary', color3: 'accent',
        alpha, rim: 0.48, emissive: 0.19,
        fallback: { shape: swingBat, spec: {
          name: 'echoes', at, dur: life, rot,
          pos: u => polar(rot, GRIP * size(u)), size: [size, u => size(u) * barrel * 0.216],
          color: tint, color2: 'secondary', color3: 'accent',
          alpha, p: { shoulder, sheen: 0.55 }, glow: 0.19,
        } },
      });
    }
    const size = (u: number) => length * ease.outCubic(unit(u * 11)) * (flat ? fade(u) : 0.84 + 0.16 * fade(u));
    const angle = (u: number) => turn(progress(u * dur));
    const alpha = flat ? 1 : (u: number) => fade(u) ** 1.4;
    const tilt = (u: number): number => Math.PI / 2 - angle(u);
    fx.mesh({
      name: 'bat', dur, variation: 0,
      geometry: solidBat(batProfile(barrel, shoulder, MAIN_THICK), 10),
      size, tilt, color: 'primary', color2: 'secondary', color3: 'accent',
      alpha, rim: 0.45, emissive: 0.16,
      fallback: { shape: swingBat, spec: {
        name: 'bat', dur, rot: angle,
        pos: u => polar(angle(u), GRIP * size(u)), size: [size, u => size(u) * 0.23 * barrel],
        color: 'primary', color2: 'secondary', color3: 'accent', p: { shoulder, sheen: 1 },
        alpha, glow: 0.16,
      } },
    });
    // The main bat's painted lacquer bands, grip wrap, knob and grip-end ring dress as proud collars.
    const collars: readonly [number, number, number, number][] = [
      [0.452, 0.528, 0.143, 0.5], [0.563, 0.593, 0.143, 0.5],
      [-0.905, -0.82, 0.086, 0.45], [-0.8, -0.5, 0.055, 0.4], [-0.461, -0.411, 0.055, 0.45],
    ];
    for (const [x0, x1, rad, rim] of collars) {
      fx.mesh({
        name: 'bat', dur, variation: 0, fallback: 'none',
        geometry: solidBat(batBand(barrel, MAIN_THICK, x0, x1, rad), 10),
        size, tilt, color: 'accent', color2: 'accent', color3: 'core',
        alpha, rim, emissive: 0.16,
      });
    }
    fx.sound('hit', { at: swing * 0.61, volume: 0.36, pitch: 1.12 });
  },
});
