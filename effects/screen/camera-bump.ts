import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bumpLens, bumpRails, bumpRim } from '../../shapes/screen-camera-bump.ts';

type Param = 'kick' | 'direction' | 'rebound' | 'attack' | 'rimDepth' | 'weight' | 'span';

function play(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const strength = Math.min(1.4, Math.sqrt(fx.intensity));
  const travel = calm ? 0 : p.kick * strength;
  const dx = travel * Math.cos(p.direction);
  const dy = travel * Math.sin(p.direction);
  // One shove, one smaller counterstroke, then a long brake with zero final velocity.
  const swing = (u: number): number => {
    if (u < p.attack) return ease.outCubic(u / p.attack);
    const t = (u - p.attack) / (1 - p.attack);
    if (t < 0.34) return 1 - (1 + p.rebound) * ease.smooth(t / 0.34);
    return -p.rebound * (1 - ease.smooth(clamp01((t - 0.34) / 0.61)));
  };
  const x = (u: number): number => dx * swing(u);
  const y = (u: number): number => dy * swing(u);
  const envelope = (u: number): number => {
    const peak = calm ? 0.26 : p.attack;
    return u < peak ? ease.out(u / peak) : 1 - ease.smooth(clamp01((u - peak) / (0.92 - peak)));
  };
  const width = p.weight * Math.sqrt(fx.look.chunk) * strength;
  const outer = Math.max(0.068, travel * 0.42 + width * 0.78 + 0.012);
  const inner = outer + 0.58 * travel + 1.78 * width + 0.025;
  const span = (u: number): number => p.span * (calm ? 1 : 0.22 + 0.78 * envelope(u));
  const echo = (u: number): number => Math.max(0, u - (calm ? 0 : 0.05));
  if (!calm) {
    fx.post(bumpLens, {
      name: 'frame', fallback: 'none',
      p: { x, y, push: (u) => travel * 0.32 * envelope(u) },
    });
    fx.feel({ shake: 1.8 * p.kick, zoom: 0.24 * p.kick });
  }
  fx.post(bumpRim, {
    name: 'pressure', color: 'secondary', color2: 'primary',
    alpha: (u) => (calm ? 0.38 : 0.62) * envelope(u),
    p: { x, y, depth: (u) => p.rimDepth * (0.5 + 0.5 * envelope(u)) },
  });
  fx.post(bumpRails, {
    name: 'frame', color: 'primary', color2: 'core', alpha: envelope,
    p: { x, y, inset: inner, span, width, ticks: 0 },
  });
  // The outer marks lag behind the lens and meet it again as it comes to rest.
  const lag = (u: number): number => swing(Math.max(0, u - 0.055)) * 0.42;
  fx.post(bumpRails, {
    name: 'echo', color: 'accent', color2: 'primary',
    alpha: (u) => envelope(echo(u)),
    p: {
      x: (u) => dx * lag(u), y: (u) => dy * lag(u), inset: outer,
      span: (u) => span(echo(u)) * 1.45, width: width * 0.78, ticks: 1,
    },
  });
  fx.sound('hit', { volume: 0.55, pitch: 0.88 });
}

export default defineEffect({
  id: 'screen.camera-bump',
  title: 'Camera bump',
  category: 'screen', kind: 'jolt', objects: [],
  use: 'Play at screen centre for a quick camera jolt on impact that bumps the scene off axis, rebounds once and settles back into place.',
  find: {
    en: ['quick camera jolt bump settle', 'camera bump', 'frame jolt', 'single screen shake', 'camera kick', 'impact recoil', 'camera nudge', 'screen knock'],
    zh: ['镜头顿挫', '画面冲击', '镜头回弹', '屏幕震动', '镜头短促抖动', '镜头复位'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 0.4, extent: 4, needs: ['scene-image'],
  params: {
    kick: { default: 0.085, min: 0.024, max: 0.125, about: 'Peak frame displacement in half-screen heights.' },
    direction: { default: -0.88, min: -3.14, max: 3.14, about: 'Direction of the first shove in radians from the right, positive upwards.' },
    rebound: { default: 0.34, min: 0.08, max: 0.62, about: 'Fraction of the shove travelled in the opposite direction before settling.' },
    attack: { default: 0.14, min: 0.08, max: 0.29, about: 'Fraction of the play spent reaching the first displacement.' },
    rimDepth: { default: 0.21, min: 0.09, max: 0.36, about: 'Depth of edge shading in half-screen heights.' },
    weight: { default: 0.028, min: 0.016, max: 0.044, about: 'Half thickness of the moving frame corners and echo marks.' },
    span: { default: 0.49, min: 0.29, max: 0.67, about: 'Length of the frame corners and spacing of the trailing marks.' },
  },
  variants: {
    frameJolt: {
      about: 'A brisk sideways frame jolt with long warm corners and a tight return for a shoulder bump.',
      params: { direction: 0.05, span: 0.65, kick: 0.11, rebound: 0.19, attack: 0.1 },
      colors: ['#ffba54', '#7c3918', '#ff7347'], speed: 1.22,
    },
    hardLanding: {
      about: 'A heavy downward drop with a broad pressure rim and a pronounced bounce on landing.',
      params: { direction: -1.57, kick: 0.124, rebound: 0.57, weight: 0.041, rimDepth: 0.32 },
      colors: ['#bb9bff', '#493482', '#75e6ff'], speed: 0.8,
    },
    lightTap: {
      about: 'A small upward nudge with fine short corners and no trailing marks for a light tap.',
      params: { direction: 1.42, kick: 0.037, span: 0.32, weight: 0.018, rimDepth: 0.12 },
      parts: { echo: { off: true } }, speed: 1.35, volume: 0.4,
    },
    lowTremor: {
      about: 'A low, slow tremor that tapers to stillness with fine thin corners and faint cooling edge pressure.',
      params: { direction: -0.35, kick: 0.032, rebound: 0.5, attack: 0.09, span: 0.36, weight: 0.017, rimDepth: 0.13 },
      colors: ['#a9c7de', '#3d566b', '#e6f2fb'], speed: 0.5, intensity: 0.74,
    },
  },
  build(fx) { play(fx, false); },
  reduced(fx) { play(fx, true); },
});
