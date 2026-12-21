import { defineEffect } from '../../core/index.ts';
import type { ShapeDef, ShapeSpec } from '../../core/types.ts';
import { ironCatch, ironGrille, ironStar } from '../../shapes/iron-bar-gleams.ts';

// Keep the metal and its reflections in one coordinate system, even on release.
function grille(count: number, span: number, height: number, radius: number, strap: number,
  speed: number, travel: number, flare: number, intensity: number, seed: number, haze: number, calm: boolean) {
  const layers: [ShapeDef, ShapeSpec][] = [];
  const n = Math.round(count);
  const pitch = span * 2 / (n - 1);
  const box = Math.max(height, span + radius * 1.7) * 1.04;
  const close = { size: (u: number) => Math.pow(Math.max(0, 1 - u * 4.5), 2) };
  const retract = (u: number) => {
    const t = Math.min(1, Math.max(0, (u - 0.23) / 0.48));
    return 1 - t * t * (3 - 2 * t);
  };
  layers.push([ironGrille, {
    name: 'bars', size: box, color: 'secondary', color2: 'primary', color3: 'accent', close: { size: retract },
    p: { bars: n, pitch: pitch / box, height: height / box, radius: radius / box, strap },
  }]);

  const tau = 2 * Math.PI;
  const cycles = calm ? 1 : Math.round(speed);
  const strength = Math.sqrt(intensity);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * pitch;
    const phase = seed + i * 2.4 + 0.43 * Math.sin(i * 6.9 + seed);
    const angle = (u: number) => tau * u * cycles + phase;
    const pulse = (u: number) => {
      const light = 0.5 + 0.5 * Math.cos(angle(u));
      if (calm) return 0.46 + 0.16 * light;
      const flutter = 0.76 + 0.24 * Math.cos(tau * u * 7 + phase * 2);
      return light * light * flutter;
    };
    const freeLength = height * strap - 1.22 * radius;
    const center = (u: number) => freeLength * (0.3 * Math.sin(phase * 1.5) +
      travel * (calm ? 0.1 : 1) * Math.sin(tau * u + phase * 0.6));
    layers.push([ironCatch, {
      name: 'reflections', pos: u => [x, center(u)],
      size: [radius, u => height * (0.095 + 0.27 * pulse(u)) * strength],
      color: 'secondary', color2: 'primary', color3: 'core', p: { power: pulse }, glow: 0.36, close,
    }]);
    const peak = (u: number) => flare * strength * (calm ? 0.36 : Math.pow(pulse(u), 1.35));
    layers.push([ironStar, {
      name: 'glints', pos: u => [x - radius * 0.37, center(u)], rot: 0.14 * Math.sin(phase),
      size: [peak, u => 0.69 * peak(u)], color: 'core', color2: 'accent', glow: 0.74,
      p: { haze }, close,
    }]);
  }
  return layers;
}

export default defineEffect({
  id: 'light.iron-bar-gleams',
  title: 'Iron bar gleams',
  category: 'light',
  use: 'Center on a barred window or cell gate for restless pinpoints of light along the iron.',
  find: {
    en: ['flickering gleams on iron bars', 'prison bars', 'metal grille glints', 'jail window reflections', 'torchlight on iron railings'],
    zh: ['铁栏杆上闪烁的微光', '牢房铁窗', '金属栅栏反光', '铁门闪光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 4, attack: 0, release: 0.5,
  extent: 1.66, extentMax: 2.22,
  kind: 'glints', objects: ['bars'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of upright bars catching the light.' },
    span: { default: 1.23, min: 0.95, max: 1.65, about: 'Distance from the middle to each outside rod.' },
    height: { default: 1.51, min: 1.15, max: 1.93, about: 'Half the height of the grille.' },
    radius: { default: 0.097, min: 0.07, max: 0.132, about: 'Thickness of the rods and riveted straps in half widths.' },
    strap: { default: 0.76, min: 0.6, max: 0.83, about: 'Position of the straps as a fraction of the height from the center.' },
    speed: { default: 4, min: 2, max: 6, about: 'Gleam cycles per bar in each four-second loop.' },
    travel: { default: 0.38, min: 0.12, max: 0.53, about: 'How far reflections slide toward the straps.' },
    flare: { default: 0.34, min: 0.18, max: 0.48, about: 'Reach of the brightest rays across a rod.' },
  },
  variants: {
    moonlight: { about: 'Long silver glints move slowly on three widely spaced rods.', colors: ['#79b4e0', '#384565', '#d1ecff'], params: { count: 3, speed: 2, flare: 0.46, travel: 0.22 } },
    furnace: { about: 'Close heavy bars catch the quick orange flicker of a furnace.', colors: ['#ff762e', '#8d3631', '#ffc45d'], params: { count: 7, radius: 0.125, speed: 6, span: 1.44 } },
    hotMetal: { about: 'Thick cherry-red bars twinkle in place with a strong heat glow.', colors: ['#ff3b0c', '#4f1107', '#ffe3a0'], glow: 2.2, params: { count: 5, height: 1.7, radius: 0.13, span: 1.42, strap: 0.82, speed: 5, travel: 0.12, flare: 0.48 } },
    skylight: { about: 'A low brass grate with short glints for a cellar skylight.', colors: ['#c69b51', '#60432c', '#fff0a6'], params: { height: 1.15, span: 1.64, strap: 0.64, flare: 0.21 } },
    sunlitTubes: { about: 'Slender pale-glass tubes catch a warm sun glint sliding lengthwise down each one.', colors: ['#b8f4fa', '#3f97b5', '#ffca5e', '#ffeba8'], glow: 1.8, params: { count: 4, height: 1.78, radius: 0.072, span: 1.32, strap: 0.82, speed: 3, travel: 0.53, flare: 0.48 }, parts: { bars: { opacity: 0.85 }, glints: { size: 1.25, glow: 1.4 }, reflections: { size: 1.15 } } },
  },
  build(fx) {
    const { count, span, height, radius, strap, speed, travel, flare } = fx.p;
    for (const [shape, layer] of grille(count, span, height, radius, strap, speed, travel, flare,
      fx.intensity, fx.rand.angle(), fx.look.edge * 0.7, false)) fx.shape(shape, layer);
    fx.sound('sparkle', { volume: 0.13, pitch: 0.73 });
  },
  reduced(fx) {
    const { count, span, height, radius, strap, speed, travel, flare } = fx.p;
    for (const [shape, layer] of grille(count, span, height, radius, strap, speed, travel, flare,
      fx.intensity, fx.rand.angle(), fx.look.edge * 0.7, true)) fx.shape(shape, layer);
    fx.sound('sparkle', { volume: 0.13, pitch: 0.73 });
  },
});
