import { defineEffect, keys } from '../../core/index.ts';
import { rockingRoom } from '../../shapes/swaying-doorway.ts';

export default defineEffect({
  id: 'ambient.swaying-doorway', category: 'ambient',
  title: 'Swaying walls and tilting doorway',
  use: 'Place at the threshold during a dizzy spell to rock the doorway from side to side while the walls bend behind it.',
  find: {
    en: ['swaying walls and tilting doorway', 'room rocking side to side', 'dizzy hallway', 'leaning door frame', 'walls bending back and forth'],
    zh: ['左右摇晃的墙壁和倾斜的门框', '眩晕走廊', '房间摇摆', '弯曲的墙面'],
  },
  events: ['ambient.dust'], kind: 'deform', objects: ['walls', 'casing', 'door'],
  timing: 'loop', duration: 4, release: .72, center: [0, 1.25], extent: 2.5,
  params: {
    tilt: { default: .23, min: .08, max: .32, about: 'Peak angle of the doorway in radians from upright.' },
    sway: { default: .12, min: .04, max: .17, about: 'Bow of the side walls as a share of the room radius.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Number of complete rocking cycles in four seconds.' },
    span: { default: .22, min: .17, max: .29, about: 'Half width of the doorway relative to the room radius.' },
    depth: { default: .31, min: .12, max: .47, about: 'Perspective expansion of the near ends of the walls.' },
    bays: { default: 3, min: 2, max: 5, about: 'Number of inset panels along each wall.' },
    hinge: { default: .73, min: .4, max: 1.1, about: 'Angle in radians at which the door stands ajar.' },
    dust: { default: 16, min: 4, max: 34, about: 'Dust motes caught in the doorway light per second.' },
  },
  variants: {
    seasick: { about: 'A broad slow roll through a narrow cabin with a nearly shut door.', params: { cycles: 1, tilt: .32, span: .17, hinge: .4, bays: 2 } },
    tremor: { about: 'A rapid shudder loosens dust from the tightly spaced wall panels.', params: { cycles: 3, tilt: .12, sway: .17, bays: 5, dust: 34 } },
    invitation: { about: 'A wide entrance stands open with light flooding the deep passage.', params: { hinge: 1.1, span: .29, depth: .47, sway: .06 }, parts: { spill: { size: 1.18 } } },
  },
  build(fx) {
    const { tilt, sway, cycles, span, depth, bays, hinge, dust } = fx.p as Record<
      'tilt' | 'sway' | 'cycles' | 'span' | 'depth' | 'bays' | 'hinge' | 'dust', number>;
    const phase = fx.rand.angle();
    const strength = fx.reduced ? .14 : Math.min(1, Math.sqrt(fx.intensity));
    const period = Math.PI * 2 * (fx.reduced ? 1 : Math.round(cycles));
    const roll = (u: number) => tilt * strength * Math.sin(phase + period * u);
    const bow = (u: number) => sway * strength * Math.sin(phase + period * u - .94);
    const close = { size: keys([0, 1], [.2, 1], [.4, .79], [.78, 0], [1, 0]) };
    fx.shape(rockingRoom, {
      name: 'spill', space: 'ground', size: [span * 4, .86],
      color: 'core', color2: 'primary', color3: 'accent', p: { pass: 3, roll },
      close: { size: keys([0, 1], [.24, 0], [1, 0]) },
    });
    const panel = { size: 2.5, pos: [0, 1.25] as const, close };
    const room = { roll, bow, span, depth, bays: Math.round(bays), hinge };
    fx.shape(rockingRoom, { ...panel, name: 'walls', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...room, pass: 0 } });
    fx.shape(rockingRoom, { ...panel, name: 'casing', color: 'accent', color2: 'secondary', color3: 'core', p: { ...room, pass: 1 } });
    fx.shape(rockingRoom, { ...panel, name: 'door', color: 'primary', color2: 'secondary', color3: 'core', p: { ...room, pass: 2 } });
    fx.field({
      name: 'dust', sprite: 'mote', rate: dust * fx.intensity, life: [.65, 1],
      from3d: { shape: 'box', at: [0, 1.15, .12], w: 1.3, h: 1.86, d: 1.1 },
      speed: [.03, .18], drag: .6, gravity: .33, size: [.018, .047],
      color: ['accent', 'core', 'primary'], sizeOver: u => Math.sin(Math.PI * u),
      close: { size: keys([0, 1], [.32, 0], [1, 0]) },
    });
    fx.sound('sweep', { pitch: .62, volume: .12 });
  },
});
