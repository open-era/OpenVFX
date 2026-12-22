import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { flagProjection } from '../../shapes/sliding-flag-shadows.ts';

function project(fx: Fx, calm: boolean) {
  const { p, duration: dur } = fx;
  const size = 2.6 * Math.sqrt(fx.intensity) * p.radius!;
  const open = keys([0, 0], [0.05, 0.76], [0.12, 1], [0.81, 1], [0.89, 0.83], [0.97, 0]);
  const drift = p.travel! * (calm ? 0.18 : 1);
  const phase = fx.rand.range(0, Math.PI * 2);
  const lamp = Math.round(p.caster!);
  // Both halves of the projection move in the coordinates of the receiving boards.
  for (const [layer, name] of ['boards', 'poleShadow', 'clothShadow'].entries()) {
    fx.shape(flagProjection, {
      name, space: 'ground', pos: [0, 0, 0.012 + layer * 0.016], dur, size: u => size * open(u), glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        layer, lamp, boards: Math.round(p.boards!), span: p.span!, notch: p.notch!,
        lean: p.lean!, softness: p.softness!, depth: p.depth!,
        shift: u => drift * (1.65 * (u - 0.5) + 0.09 * Math.sin(2 * Math.PI * u)),
        phase: u => phase - u * (calm ? 1.8 : 15) * p.speed!,
        ripple: p.ripple! * (calm ? 0.38 : 1),
      },
    });
  }
  fx.sound('whoosh', { at: dur * 0.18, volume: 0.13, pitch: 0.68 });
}

export default defineEffect({
  id: 'shadow.sliding-flag-shadows',
  title: 'Sliding flag shadows',
  category: 'shadow',
  kind: 'shadow',
  objects: ['boards'],
  use: 'Place at the centre of a sunlit deck to sweep the shadow of a fluttering flag across the boards.',
  find: {
    en: ['sliding flag shadows', 'waving banner cast shadow', 'flagpole shadow drifting across planks', 'moving pennant silhouette'],
    zh: ['滑动的旗影', '飘动的旗帜投影', '木板上的旗杆影子', '掠过的旗影'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: 3.4,
  extent: 2.6,
  extentMax: 3.38,
  params: {
    radius: { default: 1, min: 0.65, max: 1.3, about: 'Size of the patch of wood and its cast shadow.' },
    travel: { default: 0.72, min: 0.25, max: 1.05, about: 'Distance the projection slides to either side of centre.' },
    lean: { default: 0.27, min: -0.32, max: 0.48, about: 'Slant of the projection from the foot of the pole.' },
    span: { default: 0.87, min: 0.56, max: 1.04, about: 'Width of the flying cloth or lamp shade.' },
    ripple: { default: 0.083, min: 0.025, max: 0.14, about: 'Depth of the waves travelling down the cloth.' },
    speed: { default: 1, min: 0.45, max: 1.7, about: 'Rate at which the flag flutters in the wind.' },
    notch: { default: 0.17, min: 0, max: 0.56, about: 'Depth of the cut in the fly end, with 0 for a square flag.' },
    boards: { default: 5, min: 3, max: 8, about: 'Number of boards across the lit surface.' },
    depth: { default: 0.8, min: 0.52, max: 0.94, about: 'Darkness of the projected silhouette.' },
    softness: { default: 0.028, min: 0.008, max: 0.07, about: 'Width of the penumbra around the cast shadow.' },
    caster: { default: 0, min: 0, max: 1, about: 'Choose the caster: 0 for a flag, 1 for a table lamp.' },
  },
  variants: {
    lampOnWood: {
      about: 'A broad table lamp casts a sliding shadow across honey-coloured floorboards.',
      colors: ['#efa854', '#8c4926', '#ffda8b'], params: { caster: 1, lean: -0.18, boards: 6, softness: 0.046, span: 0.8 },
    },
    swallowtail: {
      about: 'A deep forked pennant whips quickly over weathered silver planks.',
      colors: ['#a0c5d4', '#49637d', '#f3e7d2'], speed: 1.28, params: { notch: 0.55, speed: 1.6, ripple: 0.12, boards: 4 },
    },
    sunset: {
      about: 'A long, soft evening shadow crawls over three wide red cedar boards.',
      colors: ['#dc7549', '#7e3242', '#ffca71'], speed: 0.72, params: { lean: 0.46, boards: 3, speed: 0.52, travel: 0.45, notch: 0, softness: 0.064 },
    },
    raceFlag: {
      about: 'A square race flag casts a hard black shadow that sweeps fast across pale boards as it drops to the ground.',
      colors: ['#e8e8e8', '#252525', '#ffffff'], speed: 1.3,
      params: { notch: 0, span: 0.64, ripple: 0.025, speed: 1.7, travel: 1.05, lean: 0.48, softness: 0.008, depth: 0.94, boards: 6 },
    },
  },
  build(fx) { project(fx, false); },
  reduced(fx) { project(fx, true); },
});
