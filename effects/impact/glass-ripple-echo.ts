import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { glassPane, glassWaves } from '../../shapes/glass-ripple-echo.ts';

export default defineEffect({
  id: 'impact.glass-ripple-echo',
  title: 'Glass ripple echo',
  category: 'impact',
  use: 'Play at the point of a tap on glass to send ripples across the pane and back from its edges.',
  find: {
    en: ['ripples bouncing across tapped glass', 'glass tap', 'reflected waves', 'window pane echo', 'touchscreen ripple rebound'],
    zh: ['轻敲玻璃', '玻璃边缘反弹波纹', '触屏涟漪', '玻璃回波'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.5, extent: 2, extentMax: 2.7,
  elemental: true, kind: 'rings', objects: ['pane'],
  params: {
    radius: { default: 1.62, min: 1, max: 2.18, about: 'Half the width of the glass in units.' },
    aspect: { default: 0.72, min: 0.52, max: 1, about: 'Height of the pane relative to its width.' },
    offset: { default: 0.12, min: -0.14, max: 0.14, about: 'Horizontal displacement of the pane from the tap in half widths.' },
    count: { default: 2, min: 1, max: 3, about: 'Number of crests in the initial pulse.' },
    spacing: { default: 0.2, min: 0.15, max: 0.35, about: 'Separation of successive ripples in half widths.' },
    width: { default: 0.047, min: 0.03, max: 0.074, about: 'Thickness of the leading crest relative to the drawing radius.' },
    travel: { default: 3.1, min: 2.45, max: 3.85, about: 'Distance in half widths a wave travels before settling.' },
    reflection: { default: 0.83, min: 0.45, max: 1.2, about: 'Strength retained by the returning crests.' },
    glint: { default: 0.28, min: 0.16, max: 0.48, about: 'Size of the tap glint relative to the pane half width.' },
  },
  variants: {
    fingertip: { about: 'A single quick tap for a small touch panel.', scale: 0.75, speed: 1.3,
      params: { count: 1, offset: -0.12, aspect: 0.94, width: 0.04, glint: 0.19 } },
    crystal: { about: 'Three spaced ripples ring slowly through a tall slab of ice blue glass.', speed: 0.84,
      colors: ['#60e2ff', '#3662cb', '#9bafff', '#f3ffff'], params: { count: 3, spacing: 0.31, aspect: 1, travel: 3.8 } },
    hardKnock: { about: 'A broad, forceful knock lights up the edges of a low window.',
      params: { width: 0.074, aspect: 0.53, reflection: 1.2, glint: 0.47, offset: -0.09, travel: 3.55 }, shake: 1.5 },
  },
  build(fx) {
    const { radius, aspect, offset, count, spacing, width, travel, reflection, glint } = fx.p as
      Record<'radius' | 'aspect' | 'offset' | 'count' | 'spacing' | 'width' | 'travel' | 'reflection' | 'glint', number>;
    const calm = fx.reduced === true;
    const size = radius * Math.sqrt(fx.intensity) / 0.81;
    const phase = fx.rand.angle();
    const pane = { cx: 0.81 * offset, cy: 0.06 + fx.rand.next() * 0.055, height: 0.81 * aspect };
    const flat = fx.look.solid > 0;
    const life = fx.duration * 0.94;
    const thickness = width * (flat ? 1.32 : 1.16);
    const paneFade = fade(0.05, 0.34);
    const rippleFade = fade(0.015, 0.42);
    // Rear glass slab perimeter gives crisp physical thickness behind the bevelled pane in 3D.
    const rx0 = (pane.cx - 0.81) * size, rx1 = (pane.cx + 0.81) * size;
    const ry0 = (pane.cy - pane.height) * size, ry1 = (pane.cy + pane.height) * size;
    const corners: readonly (readonly [number, number])[] = [[rx0, ry0], [rx1, ry0], [rx1, ry1], [rx0, ry1]];
    fx.ribbon({
      name: 'pane', dur: life, segments: 24, taper: () => 1,
      color: ['secondary', 'primary'], glow: flat ? 0 : 0.16,
      width: Math.max(0.015, thickness * 0.48 * size),
      alpha: u => (flat ? 1 : 0.52) * paneFade(u) * keys([0, 1], [0.64, 1], [0.86, 0], [1, 0])(u),
      path: (s) => {
        const idx = Math.min(3, Math.floor(s * 4));
        const f = s * 4 - idx;
        const [ax, ay] = corners[idx]!, [bx, by] = corners[(idx + 1) % 4]!;
        return [ax + (bx - ax) * f, ay + (by - ay) * f, -0.14 * size];
      },
    });
    fx.shape(glassPane, {
      name: 'pane', facing: 'upright', pos: [0, 0, -0.04 * size], size, dur: life, color: 'secondary', color2: 'primary', color3: 'core',
      p: { ...pane, width: thickness * 0.44, sheen: 0.035 + fx.rand.next() * 0.033,
        hold: keys([0, 1], [0.64, 1], [0.79, flat ? 0.17 : 0.53], [0.92, 0]) },
      alpha: u => (flat ? 1 : 0.64) * paneFade(u), glow: 0.22,
    });

    // All crests share the same travel clock, including the mirrored fronts.
    const n = calm ? 1 : Math.round(count);
    const distance = travel * 0.81;
    for (let i = 0; i < n; i++) {
      const lag = i * spacing * 0.81;
      const at = life * lag / distance;
      const weight = 1 / (1 + 0.52 * i);
      const front = (u: number) => calm ? 0.52 + 0.12 * u : 0.04 + (distance - lag) * u;
      fx.shape(glassWaves, {
        name: 'ripples', facing: 'upright', pos: [0, 0, (0.015 + i * 0.025) * size], at, dur: life - at, size, color: i ? 'secondary' : 'primary', color2: 'secondary', color3: 'core',
        p: { ...pane, radius: front, width: thickness * weight, phase },
        alpha: u => (flat ? 1 : weight) * rippleFade(u), glow: 0.48,
      });
      const echoFade = fade(calm ? 0.3 : 0.06, i ? 0.51 : 0.37);
      const sustain = i ? 0.71 : 1;
      fx.shape(glassWaves, {
        name: 'echoes', facing: 'upright', pos: [0, 0, (-0.02 - i * 0.025) * size], at, dur: life - at, size, color: 'accent', color2: 'primary', color3: 'core',
        p: { ...pane, radius: calm ? ramp(1.04, 1.15) : front, echo: 1, width: thickness * weight * reflection, phase },
        alpha: u => (flat ? 1 : weight * Math.min(1, reflection)) * echoFade(u / sustain), glow: 0.4,
      });
    }
    fx.shape(burst, {
      name: 'tap', facing: 'upright', pos: [0, 0, 0.065 * size], dur: life * 0.21, size: u => size * glint * (calm ? 0.54 : 0.55 + 0.45 * ease.outCubic(u)) * (1 - u * u),
      color: 'accent', color2: 'core', rot: phase * 0.18, glow: 0.8,
      p: { spikes: 4, sharp: 2.6, jitter: 0.1, inner: ramp(0.34, 0.06) },
    });
    fx.feel({ shake: 0.035 });
    fx.sound('hit', { pitch: 1.85, volume: 0.36 });
    fx.sound('hit', { at: life * (pane.height - pane.cy - 0.04) / distance, pitch: 1.6, volume: reflection * 0.12 });
  },
});
