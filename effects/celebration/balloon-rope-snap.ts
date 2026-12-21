import { defineEffect, ease } from '../../core/index.ts';
import { clamp01 } from '../../core/curve.ts';
import { tiedBalloon } from '../../shapes/tied-balloon.ts';

function progress(t: number, start: number, end: number) {
  const x = clamp01((t - start) / (end - start));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'celebration.balloon-rope-snap',
  title: 'Balloon rope snap',
  category: 'celebration',
  use: 'Place at the break in a taut rope when a freed balloon should float away trailing the frayed end.',
  find: {
    en: ['snapping rope releasing floating balloon', 'balloon string breaks', 'cut balloon tether', 'helium balloon floats away', 'frayed cord recoil'],
    zh: ['气球绳子断裂', '剪断绳子放飞气球', '氦气球飘走', '绳索断开回弹'],
  },
  events: ['level.complete', 'victory'],
  timing: 'once', duration: 2, center: [0, 1.65], extent: 3.4, extentMax: 4.7,
  kind: 'cord', objects: ['balloon'],
  params: {
    radius: { default: 1.18, min: 0.82, max: 1.48, about: 'Size of the inflated balloon above the knot.' },
    breadth: { default: 1, min: 0.76, max: 1.12, about: 'Roundness of the sides of the balloon.' },
    length: { default: 1.1, min: 0.76, max: 1.52, about: 'Length of rope left on the balloon.' },
    thickness: { default: 0.115, min: 0.075, max: 0.17, about: 'Width of the twisted cord and its loose strands.' },
    tension: { default: 0.42, min: 0.24, max: 0.68, about: 'Seconds of strain before the fibres part.' },
    rise: { default: 2.65, min: 1.45, max: 3.5, about: 'Distance the freed balloon climbs.' },
    sway: { default: 0.61, min: 0.15, max: 1.15, about: 'Sideways drift of the balloon and curl of its tail.' },
    fibres: { default: 11, min: 5, max: 22, about: 'Number of short fibres flung out at the break.' },
  },
  variants: {
    carnival: { about: 'A plump scarlet balloon pulls free with a shower of gold fibres.', colors: ['#ff3459', '#aa164c', '#ffe688'], params: { radius: 1.43, breadth: 1.1, fibres: 19, tension: 0.29 } },
    runaway: { about: 'A small balloon darts sideways on a long curling string.', speed: 1.24, params: { radius: 0.86, sway: 1.13, length: 1.46, rise: 3.32 } },
    keepsake: { about: 'A slender violet balloon slips slowly away on a fine thread.', colors: ['#b079ff', '#5738ae', '#b4faff'], speed: 0.8, params: { breadth: 0.8, thickness: 0.078, fibres: 5, tension: 0.64, sway: 0.2 } },
  },
  build(fx) {
    const { radius, breadth, length, thickness, tension, rise, sway, fibres } = fx.p as Record<
      'radius' | 'breadth' | 'length' | 'thickness' | 'tension' | 'rise' | 'sway' | 'fibres', number>;
    const calm = fx.reduced ? 0.32 : 1;
    const side = fx.rand.range(-1, 1) < 0 ? -1 : 1;
    const phase = fx.rand.range(-0.48, 0.48);
    const gloss = fx.rand.range(0.92, 1.18);
    const cut = tension / fx.duration;
    const flight = (u: number) => clamp01((u - cut) / (1 - cut));
    const release = (u: number) => ease.outCubic(clamp01(flight(u) * 6));
    const scale = (u: number) => 1 - progress(u, 0.69, 0.94);
    const size = (u: number) => radius * scale(u) * (1 + 0.045 * calm * Math.sin(19 * flight(u)) * (1 - flight(u)));
    const knotX = (u: number) => {
      const t = flight(u);
      return calm * (side * sway * (0.84 * Math.sin(4.6 * t) + 0.33 * t) + 0.055 * fx.look.wind * t * t);
    };
    const knotY = (u: number) => {
      const t = flight(u);
      return length + 0.8 * radius * (1 - scale(u))
        + calm * (0.12 * release(u) + rise * fx.look.gravity * (0.34 * t + 0.66 * t * t));
    };

    // Both ropes run from their respective anchors to the break. Only the free ends whip.
    for (const upper of [true, false]) {
      const name = upper ? 'tail' : 'rope';
      const weight = (u: number) => upper ? scale(u) : 1 - progress(flight(u), 0.15, 0.48);
      const point = (s: number, u: number): [number, number] => {
        const t = flight(u);
        const flick = release(u) * calm;
        const wave = Math.sin(6.4 * s - 12 * t + phase);
        const twitch = 0.038 * Math.sin(35 * u + phase) * Math.sin(Math.PI * s) * (1 - release(u)) * calm;
        if (upper) {
          const curl = side * flick * (0.18 * wave - 0.38 * sway * Math.cos(5 * t));
          return [knotX(u) + scale(u) * (twitch + s * curl),
            knotY(u) - length * s * scale(u) * (1 - flick * (0.14 + 0.27 * Math.exp(-8 * t)))];
        }
        return [twitch + side * s * flick * (0.49 + 0.29 * wave),
          -1.32 + 1.32 * s * weight(u) * (1 - 0.51 * flick)];
      };
      for (const strand of [0, 1]) {
        fx.ribbon({ name, segments: 34, taper: () => 1, head: weight,
          path: (s, u) => {
            const [x, y] = point(s, u);
            return [x + strand * thickness * weight(u) * 0.24 * Math.sin(42 * s), y];
          },
          color: strand ? 'accent' : 'secondary', glow: 0,
          width: u => thickness * weight(u) * (strand ? 0.4 : 1.14),
        });
      }
      for (const n of [-1, 0, 1]) {
        fx.ribbon({ name, segments: 6, head: u => weight(u) * release(u), taper: s => 1 - 0.78 * s,
          path: (s, u) => {
            const [x, y] = point(weight(u), u);
            const r = weight(u) * release(u) * s;
            return [x + r * (0.175 * n + 0.045 * Math.sin(5 * s + n)), y + (upper ? -1 : 1) * r * (0.21 - 0.055 * n)];
          },
          width: u => thickness * 0.64 * weight(u) * release(u), color: n ? 'primary' : 'accent', glow: 0,
        });
      }
    }
    fx.shape(tiedBalloon, {
      name: 'balloon', size, pos: u => [knotX(u), knotY(u) + 0.8 * size(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { breadth, gloss, lean: u => side * calm * (0.046 * Math.sin(15 * u + phase) + 0.062 * Math.sin(8 * flight(u))) },
    });
    // A pair of fans leaves the vertical gap between the severed ends open.
    for (const sign of [-1, 1]) {
      for (const ray of [-1, 0, 1]) {
        const angle = ray * 0.69 + phase * 0.25;
        const reach = (ray ? 0.69 : 0.93) * Math.sqrt(calm) * fx.rand.range(0.91, 1.08);
        fx.ribbon({ name: 'snap', at: tension, dur: 0.3, segments: 5,
          path: (s, u) => {
            const d = reach * (0.13 + 0.87 * ease.outCubic(u)) * (0.25 + 0.75 * s);
            return [sign * Math.cos(angle) * d, Math.sin(angle) * d];
          },
          tail: u => u * u, taper: s => 1 - 0.92 * s,
          width: u => (0.11 + 0.48 * thickness) * (1 - u * u),
          color: ['secondary', 'primary', 'accent'], glow: 0.15,
        });
      }
    }
    fx.sprites({
      name: 'fibres', sprite: 'spark', at: tension, count: Math.round(fibres * fx.intensity),
      life: [0.2, 0.39], speed: [1.8 * calm, 4.6 * calm], drag: 3, gravity: 3.6,
      dir: phase, spread: Math.PI * 2, spin: [-9 * calm, 9 * calm],
      size: [0.32 * thickness, 0.58 * thickness], aspect: [1.6, 3.3],
      sizeOver: u => 1 - u * u, color: ['accent', 'primary', 'secondary'], glow: 0.14,
    });
    fx.signal('snap', tension);
    fx.sound('pop', { at: tension, pitch: 1.36, volume: 0.52 });
    fx.sound('rise', { at: tension + 0.08, pitch: 1.12, volume: 0.26 });
  },
});
