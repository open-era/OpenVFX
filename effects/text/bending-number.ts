import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { bendingDigit } from '../../shapes/bending-digit.ts';

const masks: Record<string, number> = {
  '0': 63, '1': 6, '2': 91, '3': 79, '4': 102, '5': 109, '6': 125, '7': 7, '8': 127, '9': 111,
  '-': 64, '+': 192, '.': 128,
};

export default defineEffect({
  id: 'text.bending-number', title: 'Number bending into focus', category: 'text',
  use: 'Place at a score readout to straighten a bowed white digit into a crisp value, passing the number as text.',
  find: {
    en: ['white number bending and sharpening', 'blurred digit coming into focus', 'warped number straightens', 'score snapping into focus'],
    zh: ['白色数字弯曲变清晰', '模糊数字对焦', '扭曲数字回正', '分数聚焦'],
  },
  kind: 'hud', objects: [], needs: ['text'], events: ['score.gain', 'combo'],
  timing: 'once', duration: 1.4, extent: 1.85, extentMax: 2.5,
  params: {
    size: { default: 1.38, min: 0.9, max: 1.72, about: 'Scale of the digit and its optical fringes.' },
    bend: { default: 0.36, min: 0.14, max: 0.46, about: 'Sideways bow between the waist and tips of each digit.' },
    focus: { default: 0.48, min: 0.31, max: 0.62, about: 'Fraction of the play before the number becomes sharp.' },
    weight: { default: 0.116, min: 0.082, max: 0.147, about: 'Thickness of the numeral strokes.' },
    split: { default: 0.16, min: 0.06, max: 0.24, about: 'Separation of the two out-of-focus colour impressions.' },
    bevel: { default: 0.067, min: 0.028, max: 0.1, about: 'Depth of the lower facet of each stroke.' },
    glints: { default: 12, min: 4, max: 22, about: 'Number of flecks shed as the outlines meet.' },
  },
  variants: {
    quickScore: { about: 'A small, light score resolves with minimal colour separation.', params: { size: 1, weight: 0.088, split: 0.07, focus: 0.32, glints: 5 }, speed: 1.26 },
    highScore: { about: 'A heavy gold counter slowly comes into focus with a shower of flecks.', colors: ['#ffbf39', '#b74118', '#fff8d7'], params: { size: 1.59, weight: 0.14, focus: 0.6, glints: 21 }, speed: 0.88 },
    prism: { about: 'A deep bend separates the blue and pink edges of a thin bright digit.', colors: ['#57eaff', '#ff468b', '#f9fdff'], params: { bend: 0.45, split: 0.24, weight: 0.092, bevel: 0.038 } },
  },
  build(fx) {
    const { size, bend, focus, weight, split, bevel, glints } = fx.p as Record<
      'size' | 'bend' | 'focus' | 'weight' | 'split' | 'bevel' | 'glints', number>;
    const label = fx.label.trim() || '8';
    const chars = Array.from(label);
    const numeric = chars.length <= 9 && chars.every(c => masks[c] !== undefined);
    const span = chars.reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 1.6 : 1), 0);
    const radius = size * Math.sqrt(fx.intensity);
    const cap = radius * Math.min(1, 1.96 / span);
    const facet = bevel * fx.rand.range(0.91, 1.06);
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const bow = bend * fx.rand.range(0.88, 1.07) * (calm ? 0.22 : 1);
    const tilt = fx.rand.range(-0.12, 0.12);
    const blur = (u: number) => 1 - ease.smooth(clamp01((u / focus - 0.12) / 0.88));
    const open = keys([0, 0.48], [0.12, 0.94], [focus, 1], [0.76, 1], [0.8, 0.88], [0.91, 0], [1, 0]);
    const scale = (u: number) => cap * open(u);
    const opacity = flat ? 1 : keys([0, 0], [0.11, 0.95], [focus, 1], [0.77, 1], [0.93, 0], [1, 0]);

    // Both displaced impressions converge on the same outline. In flat styles
    // shrink their displacement instead of fading a checker across the face.
    for (const side of [-1, 1, 0]) {
      const name = side < 0 ? 'leftFringe' : side > 0 ? 'rightFringe' : 'number';
      const color = side < 0 ? 'secondary' : side > 0 ? 'primary' : fx.recoloured(name, true) ? 'primary' : 'core';
      const offset = (u: number) => side * split * blur(u) * (calm ? 0.22 : 1);
      const angle = (u: number) => (calm ? 0 : tilt + side * 0.055) * blur(u);
      const alpha = side && !flat ? (u: number) => 0.54 * blur(u) * clamp01(u / 0.12) : opacity;
      if (numeric) {
        for (let i = 0; i < chars.length; i++) {
          const x = (i - (chars.length - 1) / 2) * 1.055;
          fx.shape(bendingDigit, {
            name, size: scale, pos: u => [scale(u) * (x * (1 + split * blur(u)) + offset(u)), 0], rot: angle, alpha,
            color, color2: side ? color : 'primary', color3: side ? color : 'secondary', glow: 0,
            p: {
              mask: masks[chars[i]!]!, bend: u => bow * blur(u), weight, depth: facet,
              blur: u => blur(u) * split * (side ? 0.84 : 0.56), sweep: u => (u - focus) * 7,
            },
          });
        }
      } else {
        // The host font keeps arbitrary scripts and longer labels intact.
        fx.text({ name, text: label, size: u => 1.22 * scale(u), color, alpha, rot: angle,
          pos: u => [scale(u) * (offset(u) + bow * blur(u) * 0.45), 0] });
      }
    }

    const at = 1.4 * focus;
    const edge = cap * (numeric ? 0.47 + 0.5275 * (chars.length - 1) : 0.53 * span);
    for (const side of [-1, 1]) {
      fx.sprites({ name: 'flecks', sprite: 'spark', at: at - 0.085, count: Math.round(glints * fx.intensity / 2),
        from: { shape: 'point', at: [side * edge, 0] },
        flight: { from3d: { shape: 'sphere', at: [side * edge, 0, 0], r: 0.075 * radius }, tilt: side * 0.24 },
        dir: side > 0 ? 0 : Math.PI, spread: 1.85, speed: calm ? [0.18, 0.44] : [cap * 0.95, cap * 2.45],
        life: [0.18, 0.35], drag: 3.7, size: [0.036 * radius, 0.064 * radius], aspect: [1.4, 3.4],
        sizeOver: keys([0, 0], [0.22, 1], [0.62, 0.54], [1, 0]), color: ['core', 'primary', 'secondary'], glow: 0.7 });
    }
    fx.signal('focused', at);
    fx.sound('pop', { at, pitch: 1.32, volume: 0.34 });
  },
});
