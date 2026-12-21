import { defineEffect, ease } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { birdEyeSqueeze } from '../../shapes/bird-eye-squeeze.ts';

const duration = 3.4;
const smooth = (v: number) => ease.smooth(Math.max(0, Math.min(1, v)));

export default defineEffect({
  id: 'nature.bird-eye-squeeze',
  title: 'Bird eyes slowly squeezing shut',
  category: 'nature',
  use: 'Centre on a sleepy or bracing bird’s face to close both eyes together and hold the squeeze.',
  find: {
    en: ['bird eyes slowly squeezing shut', 'owl closing both eyes', 'sleepy bird face', 'bird squinting hard', 'avian eyelids pressing together'],
    zh: ['鸟儿慢慢闭紧双眼', '猫头鹰闭眼', '困倦的小鸟', '小鸟眯起眼睛'],
  },
  events: ['death.enemy'],
  timing: 'once', duration, extent: 1.65, extentMax: 2.2,
  kind: 'figure', objects: ['plumage', 'cheeks', 'beak'],
  params: {
    radius: { default: 1.65, min: 1.1, max: 2.2, about: 'Half span of the portrait including the feather tips.' },
    eye: { default: 0.245, min: 0.19, max: 0.278, about: 'Radius of each open eye relative to the portrait.' },
    pupil: { default: 0.68, min: 0.44, max: 0.82, about: 'Fraction of the iris covered by the pupil.' },
    shut: { default: 0.66, min: 0.46, max: 0.76, about: 'Fraction of the play when both lids meet.' },
    pinch: { default: 0.33, min: 0.15, max: 0.56, about: 'Arch of the tightly shut lid in eye radii.' },
    bill: { default: 1, min: 0.72, max: 1.24, about: 'Length and breadth of the hooked beak.' },
    tuft: { default: 0.19, min: 0.06, max: 0.32, about: 'Height of the paired crown tufts above the brow.' },
  },
  variants: {
    nestling: { about: 'A little downy chick nods off with large round eyes and a short bill.',
      colors: ['#edb465', '#773c25', '#fa872c', '#fff4c9'], params: { radius: 1.25, pupil: 0.82, eye: 0.275, tuft: 0.06, bill: 0.76, shut: 0.73 } },
    flinch: { about: 'A sharp-browed raptor clamps its eyes shut before an impact.', speed: 1.45,
      colors: ['#95b5cd', '#273453', '#ffb539', '#f7fbfc'], params: { pinch: 0.55, pupil: 0.47, shut: 0.47, tuft: 0.3, bill: 1.22 } },
    midnight: { about: 'A violet night owl settles into a long, gentle squint.', speed: 0.78,
      colors: ['#9284d6', '#332952', '#88efd9', '#e7dffa'], params: { eye: 0.205, pinch: 0.16, tuft: 0.26, shut: 0.75 } },
  },
  build(fx) {
    const { radius, eye, pupil, shut, pinch, bill, tuft } = fx.p as Record<
      'radius' | 'eye' | 'pupil' | 'shut' | 'pinch' | 'bill' | 'tuft', number>;
    const glance = (fx.rand.next() - 0.5) * 0.29;
    const crest = tuft * (0.91 + 0.15 * fx.rand.next());
    const calm = fx.reduced ? 0 : 1;
    const close = (u: number) => smooth((u - 0.07) / (shut - 0.07));
    // The cheek feathers push up just before contact, then relax without reopening the eyes.
    const press = (u: number) => smooth((u - shut * 0.58) / (shut * 0.45)) * (1 - 0.32 * calm * smooth((u - shut - 0.03) / 0.13));
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * (1 - smooth((u - 0.83) / 0.15));
    const common = { dur: duration, size, glow: 0 };
    const p = { eye, pupil, pinch, bill, crest, close, press,
      gaze: (u: number) => glance * (1 - calm * smooth(u / shut)),
      nod: (u: number) => calm * (0.058 * close(u) + 0.033 * press(u)) };
    // The owl face is an organic subject: it keeps its drawing, stood upright in space as depth-stepped
    // planes. The plumage sits furthest back, the cheeks and eyes forward of it, the lids just in front
    // of the irises, and the hooked beak proudest. Depth is applied in z only, so the 2D view is unchanged.
    const at = (z: number) => (u: number): Vec3 => [0, 0, z * size(u)];
    const upright = 'upright' as const;
    fx.shape(birdEyeSqueeze, { ...common, name: 'plumage', facing: upright, pos: at(-0.072), color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(birdEyeSqueeze, { ...common, name: 'cheeks', facing: upright, pos: at(-0.016), color: 'primary', color2: 'core', color3: 'secondary', p: { ...p, layer: 1 } });
    fx.shape(birdEyeSqueeze, { ...common, name: 'eyes', facing: upright, pos: at(0.032), color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, layer: 2 } });
    fx.shape(birdEyeSqueeze, { ...common, name: 'lids', facing: upright, pos: at(0.058), color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, layer: 3 } });
    fx.shape(birdEyeSqueeze, { ...common, name: 'beak', facing: upright, pos: at(0.16), color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, layer: 4 } });
    fx.signal('closed', duration * shut);
    fx.sound('hit', { at: duration * shut, pitch: 0.66, volume: 0.07 });
  },
});
