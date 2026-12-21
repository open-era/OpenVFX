import { defineEffect, ease, fade, keys, type Fx } from '../../core/index.ts';
import { torchlitShield } from '../../shapes/torchlit-shield.ts';

type Control = 'radius' | 'bow' | 'rim' | 'breadth' | 'crossing' | 'flicker' | 'embers';

function build(fx: Fx<Control>) {
  const { radius, bow, rim, breadth, crossing, flicker, embers } = fx.p as Record<Control, number>;
  const calm = fx.reduced;
  const r = radius * Math.sqrt(fx.intensity);
  const start = fx.rand.range(0, Math.PI * 2);
  const tilt = fx.rand.range(-0.12, -0.025);
  const flat = fx.look.solid > 0;
  const envelope = keys([0, 0], [0.1, 1], [0.76, 1], [0.93, 0]);
  const size = (u: number) => r * (flat ? ease.smooth(envelope(u)) : 1);
  const surface = { dur: fx.duration, size, alpha: flat ? 1 : envelope, rot: tilt };
  const span = 2 * Math.atan(1.74 * bow) + 0.28;
  const source = (u: number) => {
    const t = Math.max(0, Math.min(1, (u - 0.46) / crossing + 0.5));
    return calm ? 0.42 * (ease.smooth(u) - 0.6) : span * (2 * (0.72 * t + 0.28 * ease.smooth(t)) - 1);
  };
  const phase = (u: number) => start + (calm ? 2 : 23) * u;
  const heat = (u: number) => envelope(u) * (0.94 + (calm ? 0 : flicker * 0.38 * Math.sin(phase(u) * 1.37)));
  const reflection = { bow, rim, breadth, source, phase, heat, tremor: calm ? 0.01 : flicker };

  fx.shape(torchlitShield, { ...surface, name: 'shield', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { pass: 0, bow, rim, phase: start } });
  // The brushed face scatters a wider, cooler reflection behind the direct return.
  fx.shape(torchlitShield, { ...surface, name: 'afterglow', color: 'secondary', color2: 'primary', color3: 'accent',
    glow: flat ? 0 : 0.16, p: { ...reflection, pass: 3 } });
  fx.shape(torchlitShield, { ...surface, name: 'torchlight', color: fx.recoloured('torchlight') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
    glow: flat ? 0 : 0.38, p: { ...reflection, pass: 1 } });
  fx.shape(torchlitShield, { ...surface, name: 'glint', color: fx.recoloured('glint') ? 'primary' : 'gold', color2: 'core', color3: 'secondary',
    glow: flat ? 0 : 0.82, p: { ...reflection, pass: 2 } });

  // Stray cinders drift in front of the shield, not on the moving reflection.
  fx.sprites({ name: 'embers', sprite: 'spark', at: 0.12, count: Math.round(embers * fx.intensity), emit: 0.85,
    from: { shape: 'box', at: [0, -0.12*r], w: 1.48*r, h: 0.94*r },
    flight: { from3d: { shape: 'sphere', at: [0, -0.12*r, 0.83*r], r: 0.68*r }, dragZ: 1 },
    life: [0.28, 0.53], size: [0.033*r, 0.048*r], sizeOver: fade(0.16, 0.54),
    speed: calm ? 0.06 : [0.1, 0.36], drag: 1.6, gravity: calm ? -0.3 : -1.34,
    color: ['core', fx.recoloured('embers') ? 'primary' : 'gold', 'secondary'], glow: 0.8 });
  fx.sound('sweep', { at: 0.12, volume: 0.23, pitch: 0.72 });
  fx.sound('shimmer', { at: 0.7, volume: 0.13, pitch: 0.83 });
}

export default defineEffect({
  id: 'light.torchlit-shield', category: 'light', title: 'Torchlight across a curved shield',
  use: 'Play at the centre of a raised shield as a passing torch throws a rippling reflection across the steel.',
  find: {
    en: ['torchlight sweeps across curved shield', 'firelight on convex steel shield', 'torch reflection sliding across armour', 'flickering light on a heater shield'],
    zh: ['火把光扫过弧形盾牌', '火光掠过凸面钢盾', '盾牌上的火光倒影', '盔甲上的火把反光'],
  },
  events: ['shield.hit', 'hit.blocked'], timing: 'once', duration: 1.8, extent: 1.65, extentMax: 2.15,
  kind: 'sweep', objects: ['shield'],
  params: {
    radius: { default: 1.55, min: 1.08, max: 2.05, about: 'Half-height of the shield and its reflection in scene units.' },
    bow: { default: 0.52, min: 0.26, max: 0.81, about: 'Depth of the convex steel that turns the reflected light.' },
    rim: { default: 0.12, min: 0.075, max: 0.2, about: 'Width of the raised border and its inset trim.' },
    breadth: { default: 0.59, min: 0.32, max: 0.92, about: 'Angular spread of the torch reflected by the plate.' },
    crossing: { default: 0.78, min: 0.48, max: 0.9, about: 'Fraction of the play the torch takes to cross the face.' },
    flicker: { default: 0.18, min: 0.025, max: 0.27, about: 'How strongly the reflected tongue bends and flickers.' },
    embers: { default: 13, min: 3, max: 28, about: 'Number of cinders floating past the shield.' },
  },
  variants: {
    brazier: { about: 'A broad, restless furnace reflection with a shower of embers.', colors: ['#ff8532', '#402437', '#d76835', '#fff7ad'], params: { breadth: 0.87, flicker: 0.25, embers: 28 } },
    moonlit: { about: 'A narrow silver reflection sliding slowly over a deeply bowed guard.', colors: ['#a1deff', '#253a6d', '#728ed4', '#f2ffff'], params: { breadth: 0.33, bow: 0.76, crossing: 0.88, flicker: 0.03, embers: 3 }, speed: 0.78 },
    parry: { about: 'A fast return sweep over a small shield with a heavy rim.', reverse: true, speed: 1.45, params: { radius: 1.14, rim: 0.19, crossing: 0.52, bow: 0.34 } },
  },
  build, reduced: build,
});
