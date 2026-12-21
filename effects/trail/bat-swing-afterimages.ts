import { defineEffect, ease } from '../../core/index.ts';
import { swingBat } from '../../shapes/swing-bat.ts';

const unit = (t: number) => Math.max(0, Math.min(1, t));
const polar = (a: number, r: number): [number, number] => [r * Math.cos(a), r * Math.sin(a)];
type Controls = 'copies' | 'reach' | 'barrel' | 'arc' | 'swing' | 'linger' | 'wake' | 'shoulder';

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
        path: (s, u) => {
          const t = u * dur;
          const start = calm ? 0.18 : progress(t - 0.56 * linger);
          return polar(turn(start + (progress(t) - start) * s), lane * k * reach);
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
      const size = (u: number) => length * (flat ? 1 - u ** 1.6 : 1 - 0.07 * u);
      fx.shape(swingBat, { name: 'echoes', at, dur: life, rot,
        pos: u => polar(rot, grip * size(u)), size: [size, u => size(u) * barrel * 0.216],
        color: i < count / 2 ? 'secondary' : 'primary', color2: 'secondary', color3: 'accent',
        alpha: flat ? 1 : u => 0.85 * ease.smooth(unit(11 * u)) * (1 - u) ** 1.16,
        p: { shoulder, sheen: 0.55 }, glow: 0.19,
      });
    }
    const size = (u: number) => length * ease.outCubic(unit(u * 11)) * (flat ? fade(u) : 0.84 + 0.16 * fade(u));
    const angle = (u: number) => turn(progress(u * dur));
    fx.shape(swingBat, { name: 'bat', dur, rot: angle,
      pos: u => polar(angle(u), grip * size(u)), size: [size, u => size(u) * 0.23 * barrel],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { shoulder, sheen: 1 },
      alpha: flat ? 1 : u => fade(u) ** 1.4, glow: 0.16,
    });
    fx.sound('hit', { at: swing * 0.61, volume: 0.36, pitch: 1.12 });
  },
});
