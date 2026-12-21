import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bathTowel, laundryGlass, washBasket, washerDoor } from '../../shapes/towel-tumble.ts';

type Controls = 'radius' | 'loft' | 'breadth' | 'reach' | 'hem' | 'lip' | 'gloss' | 'suds' | 'surge';

function build(fx: Fx<Controls>): void {
  const { radius, loft, breadth, reach, hem, lip, gloss, suds, surge } = fx.p as Record<Controls, number>;
  const size = radius * Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const phase = TAU * fx.rand.next();
  const close = { size: keys([0, 1], [0.16, 1.015], [0.59, 0.19], [0.72, 0]) };
  const angle = (u: number) => phase + (calm ? 0.085 * Math.sin(TAU * u) : TAU * u + surge * Math.sin(TAU * u * 2));
  fx.shape(washBasket, { name: 'drum', size, close, color: 'secondary', color2: 'primary', color3: 'accent',
    p: { angle, holes: 24 } });

  const towels = [
    ['bathSheet', 'accent', 'primary', 'core'],
    ['handTowel', 'primary', 'core', 'secondary'],
    ['faceCloth', 'secondary', 'core', 'primary'],
  ] as const;
  for (let i = 0; i < towels.length; i++) {
    const [name, color, color2, color3] = towels[i]!;
    const offset = i * TAU / 3 + 0.26 * (fx.rand.next() - 0.5);
    const roll = TAU * fx.rand.next();
    fx.shape(bathTowel, { name, size, close, color, color2, color3,
      p: {
        angle: u => angle(u) + offset + loft * 0.81 * Math.sin(2 * angle(u) + roll),
        turn: u => roll + (angle(u) - phase) * (i === 1 ? -2 : 2),
        lane: -0.34 + 0.31 * i, loft, hem,
        reach: reach * (1.16 - i * 0.15), breadth: breadth * (1.12 - i * 0.12),
      },
    });
  }
  if (suds > 0) {
    fx.field({ name: 'suds', sprite: 'ring', rate: suds * fx.intensity, life: 0.5,
      from3d: { shape: 'box', w: 0.72 * size, h: 0.16 * size, d: 0.35 * size, at: [0, -0.41 * size, 0.28 * size] },
      dir: 1.04, spread: 1.35, speed: (calm ? 0.06 : 0.29) * size, gravity: -0.33 * size,
      size: [0.017 * size, 0.044 * size], sizeOver: keys([0, 0], [0.26, 1], [0.72, 0.94], [1, 0]),
      color: ['accent', 'core'], close: { size: keys([0, 1], [0.2, 0]) } });
  }
  fx.shape(washerDoor, { name: 'frame', size, close, color: 'secondary', color2: 'core', color3: 'primary', p: { lip } });
  fx.shape(laundryGlass, { name: 'glass', size, close, color: 'core', color2: 'primary', p: { gloss } });
  fx.sound('rain', { loop: true, volume: 0.13 });
}

export default defineEffect({
  id: 'tech.towel-tumble', category: 'tech', title: 'Towels spinning behind glass',
  use: 'Center on a front-loading washer window while a load of striped towels tumbles inside.',
  find: {
    en: ['towels spinning behind glass', 'washing machine spin cycle', 'tumbling laundry', 'dryer window', 'front loading washer drum'],
    zh: ['毛巾在玻璃门后旋转', '滚筒洗衣机', '衣物翻滚', '烘干机视窗', '洗衣机脱水'],
  },
  kind: 'orbit', objects: ['drum', 'frame', 'glass'], events: ['objective'],
  timing: 'loop', duration: 2, attack: 0, release: 0.48, extent: 1.52, extentMax: 2.1,
  params: {
    radius: { default: 1.46, min: 0.92, max: 2, about: 'Size of the complete door and its load.' },
    loft: { default: 0.62, min: 0.2, max: 0.91, about: 'How far each towel peels off the drum and folds inward.' },
    breadth: { default: 0.222, min: 0.155, max: 0.285, about: 'Width of the tumbling towels relative to the window.' },
    reach: { default: 0.414, min: 0.31, max: 0.49, about: 'Length of the towels between the two short hems.' },
    hem: { default: 0.041, min: 0.018, max: 0.067, about: 'Thickness of the contrasting woven bands at the ends.' },
    lip: { default: 0.156, min: 0.108, max: 0.21, about: 'Thickness of the metal door rim.' },
    gloss: { default: 0.068, min: 0.029, max: 0.107, about: 'Width of reflections on the curved glass.' },
    suds: { default: 28, min: 0, max: 64, about: 'Bubbles per second inside the window, 0 for none.' },
    surge: { default: 0.19, min: 0.04, max: 0.42, about: 'How much the drum speeds up and slows down per half turn.' },
  },
  variants: {
    tumbleDry: { about: 'Loose warm towels tumble slowly in a dry drum.', speed: 0.72, colors: ['#ee8966', '#793c68', '#ffcb73'], params: { suds: 0, loft: 0.88, breadth: 0.27 } },
    rinse: { about: 'Cool short washcloths turn in a foamy rinse.', colors: ['#4ea4e6', '#28456e', '#85eddc'], params: { suds: 62, reach: 0.32, gloss: 0.1 } },
    spinDry: { about: 'The fast spin presses long towels against the wall of the drum.', speed: 1.68, params: { loft: 0.21, breadth: 0.165, reach: 0.48, surge: 0.05, suds: 6 } },
  },
  build, reduced: build,
});
