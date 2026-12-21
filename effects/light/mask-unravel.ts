import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { unravelMask } from '../../shapes/unravel-mask.ts';

type Control = 'radius' | 'unwind' | 'reach' | 'curl' | 'width' | 'count' | 'glint' | 'scatter';
const smooth = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'light.mask-unravel', category: 'light', title: 'Mask unravels into silver sparkles',
  use: 'Place over the eyes as a disguise breaks and its silver threads drift away as stars.',
  find: {
    en: ['mask unravels into silver sparkles', 'masquerade mask dissolves into glitter', 'face covering frays into silver threads', 'disguise vanishes in starlight'],
    zh: ['面具散成银色星光', '假面化作银丝和闪粉', '舞会面具消散', '伪装解除'],
  },
  events: ['spell.cast'], timing: 'once', duration: 1.95,
  kind: 'peel', objects: ['mask'], extent: 2.45, extentMax: 3.25,
  params: {
    radius: { default: 1.42, min: 1, max: 1.75, about: 'Half-width of the mask before the threads come loose.' },
    unwind: { default: 0.81, min: 0.56, max: 0.95, about: 'Seconds for the fraying edge to reach the bridge.' },
    reach: { default: 0.79, min: 0.45, max: 1.07, about: 'Distance each loose thread streams beyond the cloth.' },
    curl: { default: 0.24, min: 0.09, max: 0.39, about: 'Depth of the undulations in the loose threads.' },
    width: { default: 0.055, min: 0.03, max: 0.085, about: 'Width of the silk where it leaves the mask.' },
    count: { default: 84, min: 36, max: 144, about: 'Number of sparkling flecks shed by the threads.' },
    glint: { default: 0.125, min: 0.075, max: 0.175, about: 'Radius of the brightest four-point glints.' },
    scatter: { default: 1.1, min: 0.48, max: 1.6, about: 'Speed of the flecks as the silk breaks apart.' },
  },
  variants: {
    moonlight: { about: 'Long fine strands of pale silver unwind slowly for a moonlit reveal.', colors: ['#c9d5e4', '#647494', '#edf6ff'], params: { reach: 1.06, width: 0.035, unwind: 0.94, count: 118 }, speed: 0.86 },
    carnival: { about: 'Thick curling ribbons of gold and plum shower the stage with large stars.', colors: ['#ffae38', '#791568', '#ffe994'], params: { width: 0.082, curl: 0.37, glint: 0.17, count: 60 } },
    quickReveal: { about: 'A compact mask pulls apart quickly with only a few tight wisps.', params: { radius: 1.08, unwind: 0.57, reach: 0.46, curl: 0.12, count: 42 }, speed: 1.35 },
  },
  build(fx) {
    const { radius, unwind, reach, curl, width, count, glint, scatter } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity), motion = fx.reduced ? 0.38 : 1;
    const start = 0.28, release = 0.36, end = start + unwind, r = radius * k;
    const phase = fx.rand.angle();
    const edge = (t: number) => 0.99 - 1.07 * clamp01((t - start) / unwind);
    fx.shape(unravelMask, {
      name: 'mask', dur: end, size: u => r * (0.93 + 0.07 * smooth(u * 5)) * (1 - smooth((u - 0.985) / 0.015)),
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { edge: u => edge(u * end), fray: u => 0.045 * smooth((u * end - start) / 0.16),
        sheen: u => -0.22 + 1.6 * smooth(u * end / 0.53), silver: fx.recoloured('mask') ? 0 : 0.74 },
    });

    // A point farther along a filament remembers where the edge was when it detached.
    for (const side of [-1, 1]) {
      for (const row of [-1, 0, 1]) {
        const angle = phase + row * 2.16 + side * 0.55;
        const length = reach * motion * fx.rand.range(0.84, 1.08);
        const thread = (s: number, t: number): Vec2 => {
          const x = Math.max(0, Math.min(0.91, edge(t - release * s)));
          const top = 0.22 + 0.16 * Math.sin(4.7*x) + 0.42 * x**4;
          const low = -0.365 + 0.115 * Math.sin(6.4*x + 0.55) + 0.83 * x**4;
          const root = row === 0 ? top - 0.155 : low + (top - low) * (row === 1 ? 0.92 : 0.14);
          const wave = Math.sin(6.8*s + angle - t*5*motion) * curl * motion;
          return [side * k * (radius*x + length*s), k * (radius*root + s*(0.32 + 0.43*row + wave))];
        };
        const dur = unwind + release;
        fx.ribbon({ name: 'threads', at: start, dur, segments: 22,
          path: (s, u) => thread(s, start + u * dur),
          head: u => clamp01(u * dur / release), tail: u => clamp01((u * dur - unwind) / release),
          width: u => k * width * (1.45 + fx.look.edge) * smooth(u * 9) * (1 - smooth((u - 0.71) / 0.29)),
          taper: s => 1 - 0.76*s, glow: 0.32,
          color: row === 0 ? ['secondary', 'primary', 'core'] : ['accent', 'core', 'primary'],
        });
        for (let i = 0; i < 4; i++) {
          const s = row === 0 ? fx.rand.range(0.09, 0.37) : fx.rand.range(0.41, 0.93);
          const at = start + unwind * (i + fx.rand.range(0.08, 0.82)) / 4 + s * release;
          const pos = thread(s, at), size = glint * k * fx.rand.range(0.68, 1.04);
          const remaining = fx.duration - at - 0.095;
          fx.sprites({ name: 'sparkles', sprite: 'star', at, count: fx.intensity, life: [0.27, Math.min(0.46, remaining)],
            from: { shape: 'point', at: pos }, dir: side > 0 ? 0 : Math.PI, spread: 2.4,
            speed: [0.13, 0.53 * scatter * motion + 0.15], gravity: -1.8 * motion, drag: 2,
            size: size * (1.2 + fx.look.edge), sizeOver: u => smooth(u / 0.23) * (1 - smooth((u - 0.32) / 0.68)),
            rot: [-0.25, 0.25], spin: [-1, 1], color: ['primary', 'core', 'core', 'accent'], glow: 0.76,
          });
          fx.sprites({ name: 'dust', sprite: 'mote', at: at - 0.045, emit: 0.085, count: count * fx.intensity / 24,
            from: { shape: 'disc', at: pos, r: 0.065*k }, life: [0.21, Math.min(0.51, remaining - 0.04)],
            dir: side > 0 ? 0 : Math.PI, spread: 3.8, speed: [0.25*scatter*motion, scatter*motion],
            gravity: -2.2*motion, drag: 2.8, size: [size*0.25, size*0.56], sizeOver: u => (1 - u*u),
            color: ['core', 'accent', 'secondary'], glow: 0.56,
          });
        }
      }
    }
    fx.sound('rise', { volume: 0.28 });
    fx.sound('sparkle', { at: start + 0.16, volume: 0.54 });
    fx.sound('sparkle', { at: end, volume: 0.32, pitch: 1.3 });
  },
});
