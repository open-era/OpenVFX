import { defineEffect, fall, keys } from '../../core/index.ts';
import { caseOrbit, hoveringCase } from '../../shapes/floating-box-ring.ts';

export default defineEffect({
  id: 'pickup.floating-box-ring',
  title: 'Floating box with a blue ring',
  category: 'pickup',
  use: 'Place at the centre of a hovering reward box and stop when the player collects it.',
  find: {
    en: ['floating box blue ring', 'hovering supply crate', 'loot box with orbiting halo', 'levitating chest', 'item pickup ring'],
    zh: ['蓝色光环悬浮箱子', '漂浮补给箱', '环绕光圈', '悬空宝箱', '道具拾取提示'],
  },
  events: ['pickup.item'],
  timing: 'loop',
  duration: 2,
  release: 0.44,
  extent: 1.58,
  extentMax: 2.05,
  kind: 'rings',
  objects: ['box'],
  elemental: true,
  params: {
    boxSize: { default: 1.26, min: 0.92, max: 1.48, about: 'Scale of the floating case.' },
    height: { default: 0.64, min: 0.44, max: 0.82, about: 'Height of the walls relative to the lid.' },
    bob: { default: 0.14, min: 0.04, max: 0.22, about: 'Distance the box travels above and below centre.' },
    radius: { default: 1.22, min: 1.02, max: 1.62, about: 'Horizontal reach of the orbit.' },
    tilt: { default: 0.26, min: 0.16, max: 0.41, about: 'How much of the orbit is seen from above.' },
    band: { default: 0.054, min: 0.032, max: 0.084, about: 'Thickness of the luminous ring relative to its size.' },
    count: { default: 3, min: 1, max: 6, about: 'Number of bright crests chasing around the ring.' },
    dust: { default: 10, min: 4, max: 19, about: 'Tiny flecks shed by the field per second.' },
  },
  variants: {
    blue: { about: 'A cobalt orbit and ice blue clasp mark a rare supply drop.', colors: ['#1c83ff', '#223891', '#6fe5ff', '#ecfcff'], params: { count: 2, band: 0.073, tilt: 0.31 } },
    compact: { about: 'A squat mint box with a tight halo marks a minor reward.', colors: ['#35dfa5', '#126b80', '#beff96'], scale: 0.78, params: { height: 0.46, radius: 1.04, dust: 5, bob: 0.08 } },
    relic: { about: 'A tall violet coffer with a broad gold orbit marks a treasure cache.', colors: ['#9c52de', '#552992', '#ffd256'], parts: { ring: { colors: '#ffb12c' } }, params: { height: 0.79, tilt: 0.37, radius: 1.48, count: 5, dust: 16 } },
  },
  build(fx) {
    const { boxSize, height, bob, radius, tilt, band, count, dust } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const tau = 2 * Math.PI;
    const phase = Math.PI / 6;
    const float = (u: number) => bob * Math.sin(u * tau + phase);
    const close = { size: fall(0.08) };
    const outerClose = { size: fall(0.08), alpha: keys([0, 1], [0.22, 0]) };
    const orbit = (nearArc: number) => {
      fx.shape(caseOrbit, {
        name: 'ring', pos: [0, 0, 0], facing: [0, 0.88, 0.47], dur: 2, size: radius * k / 0.82, close,
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.52,
        p: {
          nearArc, tilt, band, count: Math.round(count),
          phase: (u) => u * tau + phase,
          bob: (u) => float(u) * 0.32 / radius,
        },
      });
    };
    orbit(0);
    for (const dir of [0, Math.PI]) {
      fx.sprites({
        name: 'flecks', sprite: 'mote', rate: dust * fx.intensity * 0.5, life: [0.82, 1],
        depthOffset: (pt) => (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.38 * radius,
        dir, spread: 0.72, speed: [radius * 0.93, radius * 1.28], gravity: -0.54,
        size: [0.05, 0.083], sizeOver: (u) => Math.sin(Math.PI * u * u),
        color: ['secondary', 'accent', 'core'], glow: 0.72, close: { size: (u) => Math.max(0, 1 - u * 3) },
      });
    }
    for (const zf of [-0.12, -0.09, -0.06, -0.03, 0, 0.03, 0.06, 0.09, 0.12] as const) {
      fx.shape(hoveringCase, {
        name: 'box', pos: [0, 0, zf * boxSize * k], facing: 'upright', dur: 2, size: boxSize * k,
        close: zf === 0 ? close : outerClose, glow: 0,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { height, bob: (u) => float(u) / boxSize },
      });
    }
    orbit(1);
    fx.sound('pickup' as Parameters<typeof fx.sound>[0], { when: 'stop' });
  },
});
