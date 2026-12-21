import { defineEffect } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'beam.starlight-needles',
  title: 'Starlight beams narrowing to needles',
  category: 'beam',
  use: 'Aim along the firing direction from the central star when a constellation focuses its light into a volley of needles.',
  find: {
    en: ['starlight beams narrowing to needles', 'star rays sharpening into points', 'focusing stellar shafts', 'constellation needle volley'],
    zh: ['星光束收窄成针', '星芒聚焦', '星光针齐射', '星辰光束变细'],
  },
  events: ['attack.shoot'],
  timing: 'once', duration: 1.36, elemental: true,
  extent: 2.85, center: [2.1, 0], extentMax: 4,
  kind: 'lightcast', objects: [],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of stars casting distinct beams.' },
    reach: { default: 4.55, min: 3.3, max: 5.8, about: 'Distance to the longest needle tip.' },
    spread: { default: 1.85, min: 1.25, max: 2.4, about: 'Half the height of the arc of stars.' },
    width: { default: 0.49, min: 0.27, max: 0.7, about: 'Full width of each unfocused shaft.' },
    focus: { default: 0.57, min: 0.4, max: 0.71, about: 'Fraction of a beam’s life before it reaches its finest point.' },
    starSize: { default: 0.38, min: 0.22, max: 0.57, about: 'Length of the diffraction spikes on each star.' },
    gauge: { default: 0.093, min: 0.065, max: 0.135, about: 'Thickness of the final needles.' },
    dust: { default: 14, min: 4, max: 28, about: 'Stardust flecks shed by each beam.' },
  },
  variants: {
    trident: { about: 'Three large stars snap into heavy points for a quick shot.', speed: 1.3, params: { count: 3, focus: 0.4, width: 0.67, gauge: 0.1, starSize: 0.53 } },
    meteorShower: { about: 'A wide crown of seven fine rays sheds a dense shower of glints.', params: { count: 7, spread: 2.36, width: 0.34, starSize: 0.26, dust: 26 } },
    longExposure: { about: 'Long shafts linger in a slow focus without stray flecks.', speed: 0.72, params: { reach: 5.65, focus: 0.7, spread: 1.4 }, parts: { stardust: { off: true } } },
  },
  build(fx) {
    const { count, reach, spread, width, focus, starSize, gauge, dust } = fx.p as Record<
      'count' | 'reach' | 'spread' | 'width' | 'focus' | 'starSize' | 'gauge' | 'dust', number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const power = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const dur = 1.16;
    const phase = fx.rand.angle();
    fx.field({ name: 'stardust', at: 0.12, count: Math.round(n * dust * fx.intensity), sprite: 'mote',
      from3d: { shape: 'box', at: [reach * 0.38, 0, 0], w: reach * 0.52, h: spread * 1.65, d: spread * 0.82 },
      dir: 0, tilt: 0.12 * Math.sin(phase), spread: 0.22, emit: 0.62, life: [0.21, 0.42],
      speed: calm ? 0 : [reach * 0.28, reach * 0.76], drag: 1, size: [0.047, 0.096],
      sizeOver: u => Math.sin(Math.PI * u), color: ['secondary', 'accent', 'core'], glow: 0.85 });
    const stars = Array.from({ length: n }, (_, i) => {
      // Stars sit on a shallow, rippled arc in depth. The light travels towards a narrower arc at z = 0.
      const lane = 2 * i / (n - 1) - 1;
      const z = 0.36 * spread * Math.sin(phase + i * 2.4);
      const x = lane * lane * 0.68 + 0.09 * z;
      const y = lane * spread;
      const dx = reach * (1 - 0.16 * lane * lane - 0.045 * fx.rand.next()) - x;
      const dy = -0.56 * y;
      const at = (calm ? 0 : 0.08 * Math.abs(lane)) + 0.025 * fx.rand.next();
      const weight = (1 - 0.19 * Math.abs(lane)) * (0.94 + fx.rand.next() * 0.12) * power;
      const star = starSize * weight / (1 + (starSize * (n - 1) / spread) ** 4) ** 0.25;
      const waist = Math.min(width * weight, 1.6 * spread / (n - 1));
      const thread = gauge * weight * (fx.look.theme.pixel > 0 ? 1.66 : flat ? 1.31 : 1.1);
      const tighten = (u: number) => smooth((u - 0.21) / (focus - 0.21));
      const life = (u: number) => smooth(u / 0.14) * smooth((1 - u) / 0.22);
      const flash = (u: number) => smooth(1 - Math.abs(u - focus) / 0.135);
      const head = (u: number) => (calm ? 1 : 0.76 * (1 - (1 - Math.min(1, u / 0.27)) ** 3) + 0.24 * tighten(u));
      const tail = (u: number) => calm ? 0 : smooth((u - 0.75) / 0.25);
      const ray = { at, dur, segments: 10, head, tail,
        path: (s: number): [number, number] => [x + s * dx, y + s * dy],
        taper: (s: number) => smooth(s / 0.13) * (1 - s ** 3),
      };
      const breadth = (u: number) => life(u) * (thread + (waist - thread) * (1 - tighten(u)) * (calm ? 0.55 : 1));
      const gleam = (u: number) => smooth(u / 0.09) * (1 - smooth((u - 0.64) / 0.23)) * (1 + (calm ? 0 : 0.42 * flash(u)));
      if (!flat) fx.shape(glow, { name: 'stars', pos: [x, y], at, dur, size: u => star * 1.8 * gleam(u),
        color: 'secondary', p: { radius: 0.64, power: 3 }, alpha: 0.72, glow: 0.9 });
      return { x, y, z, at, star, gleam, ray, breadth, thread, life, flash };
    });
    for (const { x, y, z, at, star, gleam, ray, breadth, thread, life, flash } of stars) {
      fx.ribbon({ ...ray, name: 'shafts', width: breadth, color: ['primary', 'secondary', 'secondary', 'primary'],
        alpha: flat ? 1 : 0.62, glow: 0.48 });
      fx.ribbon({ ...ray, name: 'needles', width: u => 0.34 * breadth(u) + 0.65 * thread * life(u),
        taper: s => 1 - s ** 6, color: ['core', 'accent', 'primary', 'accent'], glow: 0.84 });
      fx.ribbon({ ...ray, name: 'needles', width: u => life(u) * thread * (0.48 + 0.26 * flash(u)),
        taper: s => 1 - s ** 7, color: ['core', 'core', 'accent'], glow: 0.95 });

      for (let j = 0; j < 4; j++) {
        const angle = j * Math.PI / 4 + 0.1 * z;
        const r = star * (j % 2 === 0 ? 1 : 0.48);
        fx.ribbon({ name: 'stars', at, dur, segments: 6,
          path: (s, u) => [x + Math.cos(angle) * (2 * s - 1) * r * gleam(u), y + Math.sin(angle) * (2 * s - 1) * r * gleam(u)],
          width: u => r * 0.46 * gleam(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 2,
          color: ['accent', 'core', 'accent'], glow: 0.88 });
      }
    }
    fx.sound('sparkle', { pitch: 1.2, volume: 0.56 });
    fx.sound('zap', { at: dur * focus, pitch: 1.6, volume: 0.31 });
  },
});
