import { defineEffect, ease } from '../../core/index.ts';
import { sampleTube, serialSticker } from '../../shapes/numbered-tube-sticker.ts';

const progress = (t: number) => Math.min(1, Math.max(0, t));

export default defineEffect({
  id: 'ui.numbered-tube-sticker',
  title: 'Numbered tube sticker',
  category: 'ui',
  use: 'Play at the centre of a specimen tube when a numbered adhesive label snaps onto its curved wall.',
  find: {
    en: ['numbered sticker snaps onto tube', 'label a sample vial', 'serial number decal', 'stick a tag on a cylinder'],
    zh: ['编号贴纸啪地贴上试管', '样本管贴标签', '圆筒编号', '试管贴纸'],
  },
  events: ['ui.confirm'],
  kind: 'peel',
  objects: ['tube'],
  timing: 'once', duration: 1.5, extent: 2.35, extentMax: 3.1,
  params: {
    serial: { default: 27, min: 0, max: 99, about: 'Printed number rounded to two digits, with 0 printing 00.' },
    radius: { default: 0.73, min: 0.55, max: 0.91, about: 'Radius of the tube and its fitted label in units.' },
    height: { default: 1.87, min: 1.48, max: 2.38, about: 'Half height of the specimen tube in units.' },
    paper: { default: 0.52, min: 0.37, max: 0.68, about: 'Half height of the paper label in units before wrapping.' },
    travel: { default: 1.58, min: 0.94, max: 2.05, about: 'Horizontal distance the loose sticker travels to the tube.' },
    snap: { default: 0.52, min: 0.34, max: 0.74, about: 'Seconds until the leading edge makes contact.' },
    curl: { default: 0.48, min: 0.17, max: 0.67, about: 'Size of the lifted corner before it presses flat.' },
    rays: { default: 3, min: 2, max: 5, about: 'Number of short pressure marks fanning out on each side.' },
  },
  variants: {
    urgent: { about: 'A wide orange priority sticker slaps down quickly with a double fan of ticks.',
      colors: ['#ff694b', '#613961', '#ffdf89'], params: { serial: 99, snap: 0.34, paper: 0.65, rays: 5 } },
    micro: { about: 'A small squat vial with a narrow label for a tiny sample.',
      scale: 0.8, params: { serial: 4, radius: 0.61, height: 1.49, paper: 0.39, rays: 2, travel: 1.26 } },
    slowPress: { about: 'A deeply curled label rolls slowly onto a tall tube without contact marks.',
      params: { serial: 53, height: 2.31, snap: 0.72, curl: 0.66, travel: 1.94 }, parts: { snapLines: { off: true } } },
  },
  build(fx) {
    const { serial, radius, height, paper, travel, snap, curl, rays } = fx.p as Record<
      'serial' | 'radius' | 'height' | 'paper' | 'travel' | 'snap' | 'curl' | 'rays', number>;
    const calm = fx.reduced;
    const slant = fx.rand.range(0.16, 0.36) * (calm ? 0.15 : 1);
    const startY = fx.rand.range(0.24, 0.52) * (calm ? 0.2 : 1);
    const time = (u: number) => u * fx.duration;
    const scale = (u: number) => ease.outCubic(progress(time(u) / 0.15)) * (1 - ease.smooth(progress((time(u) - 1.15) / 0.31)));
    const free = (u: number) => 1 - ease.inCubic(progress(time(u) / snap));
    const wrap = (u: number) => ease.outCubic(progress((time(u) - snap) / 0.2));
    const press = (u: number) => (calm ? 0 : 0.15) * Math.sin(Math.PI * progress((time(u) - snap) / 0.14));
    const shine = fx.rand.range(-0.64, -0.34);
    // Extrude the cylindrical tube backward in z (5 slices + 1 label + max 10 snap lines = 16); 2D ignores z.
    for (const [zf, xScale, shade, shell] of [
      [-0.58, 0.76, 0.58, 1],
      [-0.44, 0.87, 0.71, 1],
      [-0.29, 0.94, 0.83, 1],
      [-0.14, 0.98, 0.92, 1],
      [0, 1, 1, 0],
    ] as const) {
      fx.shape(sampleTube, {
        name: 'tube', facing: 'upright', pos: u => [0, 0, zf * radius * scale(u)],
        size: [u => radius * 1.25 * xScale * scale(u), u => height * scale(u)],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { shine, shell, shade },
      });
    }
    fx.shape(serialSticker, {
      name: 'label', facing: 'upright', color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
      pos: u => [-travel * (calm ? 0.23 : 1) * free(u), startY * free(u), (0.045 + 0.65 * free(u)) * radius * scale(u)],
      rot: u => slant * free(u),
      size: [u => radius * (1.19 - 0.04 * wrap(u) + press(u)) * scale(u),
        u => paper * (1.2 - 0.2 * wrap(u) - press(u)) * scale(u)],
      p: { serial: Math.round(serial), wrap, curl: u => 0.54 * curl * (1 - wrap(u)),
        sweep: u => calm ? -2 : 3 * progress((time(u) - snap - 0.08) / 0.38) - 1.5 },
    });
    const count = Math.round(rays);
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const fanZ = (i / (count - 1) - 0.5) * 0.28 * radius;
        const angle = (i / (count - 1) - 0.5) * 1.6 + fx.rand.range(-0.08, 0.08);
        const length = fx.rand.range(0.42, 0.72) * (calm ? 0.35 : 1);
        fx.ribbon({
          name: 'snapLines', at: snap + fx.rand.range(0, 0.042), dur: 0.29, segments: 4,
          path: (s, u) => {
            const r = length * (0.52 * ease.outCubic(u) + s * (1 - u));
            return [side * (radius * 1.1 + r * Math.cos(angle)), (paper + r) * Math.sin(angle), 0.06 * radius + fanZ * s];
          },
          width: u => 0.15 * Math.sqrt(fx.intensity) * (1 - u * u), taper: s => 0.33 + 0.67 * s,
          color: ['secondary', 'accent'], glow: 0.12,
        });
      }
    }
    fx.signal('stuck', snap);
    fx.sound('hit', { at: snap, pitch: 1.65, volume: 0.36 });
  },
});
