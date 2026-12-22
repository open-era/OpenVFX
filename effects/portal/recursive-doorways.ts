import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { recursiveDoor } from '../../shapes/recursive-doorways.ts';

type Control = 'doors' | 'height' | 'span' | 'depth' | 'trim' | 'bevel' | 'sequence' | 'spill';

function smooth(t: number): number {
  return ease.smooth(Math.min(1, Math.max(0, t)));
}

function build(fx: Fx<Control>) {
  const { doors, height, span, depth, trim, bevel, sequence, spill } = fx.p as Record<Control, number>;
  const count = Math.round(doors);
  const radius = height * Math.sqrt(fx.intensity);
  const eyeX = fx.rand.range(-0.085, 0.085);
  const eyeY = fx.rand.range(-0.22, -0.04);
  const stepZ = radius * (0.16 + 0.14 * (1 - depth));
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const size = (u: number) => calm || !flat ? 1 : 1 - smooth((u - 0.9) / 0.07);
  const step = sequence / (count - 1);
  const dur = fx.duration;

  // The vanishing point stays fixed while the successive doorways recede along -z.
  for (let i = 0; i < count; i++) {
    const distance = i / (count - 1);
    const scale = depth ** i;
    const offset = (1 - scale) * radius;
    const zBase = (count - 1) * stepZ * 0.35 - i * stepZ;
    const start = 0.065 + step * i;
    const attack = Math.min(0.115, step * 0.93);
    const heat = (u: number) => calm ? 0.3 : 1 - smooth((u - start - attack * 0.6) / (1.36 * step));
    const close = (u: number) => smooth((0.955 - u - (calm ? 0 : 0.18 * (1 - distance))) / (calm ? 0.2 : 0.12));
    const reveal = (u: number) => (calm ? smooth(u / 0.19) : smooth((u - distance * 0.05) / 0.115)) * close(u);
    const rise = (u: number) => calm ? 1 : smooth((u - start) / attack);
    const show = (u: number) => flat ? (close(u) > 0.01 ? 1 : 0) :
      (calm ? 0.75 * smooth(u / 0.19) : smooth((u - 0.02 * distance) / 0.07)) * close(u);
    const lamp = (u: number) => show(u) * (calm ? 1 : flat ? (u > start ? 1 : 0) : smooth((u - start) / 0.035));
    const pose = (dz: number) => ({
      dur, facing: 'upright' as const, size: (u: number) => radius * scale * size(u),
      pos: (u: number): [number, number, number] => [eyeX * offset * size(u), eyeY * offset * size(u), zBase + dz * radius * scale],
    });
    const p = { span, trim: trim * (1 + 0.38 * distance), bevel, reveal, rise, heat };
    fx.shape(recursiveDoor, {
      ...pose(0), name: 'casings', color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: show, p: { ...p, part: 0 },
    });
    // Only the near steps have enough visible floor to catch a reflection.
    if (i < 3) {
      fx.shape(recursiveDoor, {
        ...pose(0.035), name: 'reflections', color: 'accent', color2: 'primary', color3: 'core',
        alpha: lamp, glow: 0.26,
        p: { ...p, part: 2, spill: u => spill * (0.43 + 0.57 * heat(u)) },
      });
    }
    fx.shape(recursiveDoor, {
      ...pose(0.02), name: 'doorlights', color: 'primary', color2: 'accent', color3: 'core',
      alpha: lamp, glow: 0.52, p: { ...p, part: 1 },
    });
    fx.sound('portal', { at: start * dur, pitch: 0.78 * 1.85 ** distance, volume: 0.21 - 0.08 * distance });
  }
}

export default defineEffect({
  id: 'portal.recursive-doorways', title: 'Doorways lighting in sequence', category: 'portal',
  use: 'Place at the centre of the nearest doorway when a path opens through a succession of smaller illuminated frames.',
  find: {
    en: ['recursive doorways light in sequence', 'nested door frames lighting up one by one', 'endless hallway of light', 'receding portal lights', 'infinite doors'],
    zh: ['递归门框依次亮起', '层层门洞逐个点亮', '无限走廊', '向远处延伸的光门', '嵌套传送门'],
  },
  events: ['teleport.in', 'scene.change'], timing: 'once', duration: 2.4,
  extent: 2.8, extentMax: 3.6, elemental: true, kind: 'glow', objects: ['casings'],
  params: {
    doors: { default: 5, min: 3, max: 6, about: 'Number of doorways illuminated from near to far.' },
    height: { default: 2.8, min: 1.9, max: 3.6, about: 'Half-height of the nearest doorway including the floor glow.' },
    span: { default: 0.46, min: 0.36, max: 0.64, about: 'Half-width of the entry relative to its height scale.' },
    depth: { default: 0.7, min: 0.61, max: 0.76, about: 'Scale of each doorway relative to the one before it.' },
    trim: { default: 0.061, min: 0.042, max: 0.08, about: 'Thickness of the door casings and their light strips.' },
    bevel: { default: 0.09, min: 0.012, max: 0.23, about: 'Length cut from each upper corner of the frame.' },
    sequence: { default: 0.57, min: 0.36, max: 0.68, about: 'Share of the play between the first and last ignition.' },
    spill: { default: 0.18, min: 0.07, max: 0.22, about: 'Reach of reflected light from each sill toward the viewer.' },
  },
  variants: {
    vault: { about: 'Three broad brass vaults open with a slow amber glow.', colors: ['#ffc970', '#914738', '#ff8836', '#fff9d4'], params: { doors: 3, span: 0.63, trim: 0.08, bevel: 0.22, sequence: 0.66 }, speed: 0.8 },
    infinity: { about: 'Six closely spaced violet doors recede in quick succession.', colors: ['#a787ff', '#513ca9', '#54e5ff'], params: { doors: 6, depth: 0.75, trim: 0.045, sequence: 0.43 }, speed: 1.15 },
    keyhole: { about: 'A narrow passage with sharp corners leads down to a tiny exit.', params: { span: 0.36, depth: 0.62, bevel: 0.015, height: 2.2, spill: 0.09 }, parts: { casings: { off: true } } },
  },
  build, reduced: build,
});
