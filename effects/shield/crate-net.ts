import { defineEffect, ease, fall } from '../../core/index.ts';
import { cargoBoards, bindingNet } from '../../shapes/crate-net.ts';

export default defineEffect({
  id: 'shield.crate-net',
  title: 'Glowing silver net around a crate',
  category: 'shield',
  use: 'Play at the centre of a cargo crate as a luminous mesh cinches around it to secure the load.',
  find: {
    en: ['glowing silver net around crate', 'luminous cargo net', 'wrap a wooden box in glowing mesh', 'silver web securing a supply crate', 'magic freight restraint'],
    zh: ['发光银网包裹木箱', '银色光网罩住货箱', '货物捆绑网', '封印补给箱', '魔法网收紧'],
  },
  events: ['shield.hit'],
  timing: 'once',
  duration: 1.8,
  extent: 1.68,
  extentMax: 2.3,
  kind: 'glow',
  objects: ['crate'],
  params: {
    radius: { default: 1.65, min: 1.1, max: 2.2, about: 'Half-size of the box and its fitted net in effect units.' },
    cells: { default: 3, min: 2, max: 5, about: 'Diamond repeats across the broad face, rounded to a whole weave.' },
    cord: { default: 0.015, min: 0.009, max: 0.023, about: 'Thickness of the shining wire relative to the box.' },
    rail: { default: 0.105, min: 0.065, max: 0.155, about: 'Width of the wooden battens framing each face.' },
    wrap: { default: 0.58, min: 0.32, max: 0.86, about: 'Seconds for the net to reach the lower lip and draw tight.' },
    slack: { default: 0.16, min: 0.045, max: 0.29, about: 'Extra clearance of the loose net as it drops over the lid.' },
    shine: { default: 0.46, min: 0.12, max: 0.8, about: 'Light spilling from the wire into each open diamond.' },
  },
  variants: {
    chainMail: { about: 'Many narrow blue links lock a high-value shipment in place.', colors: ['#84caff', '#253e73', '#63ffe1', '#eaffff'], params: { cells: 5, cord: 0.01, slack: 0.07 }, speed: 1.2 },
    towRope: { about: 'Heavy amber cables close slowly on bulky salvage.', colors: ['#ffb650', '#763a23', '#ff7b33', '#fff2a6'], params: { cells: 2, cord: 0.023, wrap: 0.84, rail: 0.15 }, speed: 0.84 },
    snare: { about: 'A violet net snaps shut over an existing game object without drawing the crate.', parts: { crate: { off: true } }, colors: ['#ac71fb', '#491485', '#ff73f7', '#feeaff'], params: { wrap: 0.34, slack: 0.27, cells: 4 }, speed: 1.35 },
  },
  build(fx) {
    const { radius, cells, cord, rail, wrap, slack, shine } = fx.p as Record<'radius' | 'cells' | 'cord' | 'rail' | 'wrap' | 'slack' | 'shine', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const sweep = 0.07;
    const box = (u: number) => r * ease.outCubic(Math.min(1, u / 0.11)) * ease.outCubic(Math.min(1, Math.max(0, (0.94 - u) / 0.26)));
    const progress = (u: number) => Math.max(0, Math.min(1, (u * 1.8 - 0.12) / wrap));
    const net = (u: number) => box(u) * (1.025 + slack * (1 - ease.out(progress(u))));
    fx.shape(cargoBoards, {
      name: 'crate', pos: [0, 0, 0], facing: 'upright', size: box, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { rail },
    });
    // The net and knots hover forward while loose, then cinch tightly onto the upright crate plane in 3D.
    for (const [name, zBase, zSlack] of [['mesh', 0.045, 0.65], ['knots', 0.075, 0.72]] as const) {
      fx.shape(bindingNet, {
        name, facing: 'upright', size: net,
        pos: (u: number): [number, number, number] => [0, 0, box(u) * (zBase + slack * zSlack * (1 - ease.out(progress(u))))],
        color: fx.recoloured(name, true) ? 'primary' : 'core', color2: name === 'mesh' ? 'secondary' : 'primary', color3: 'accent',
        glow: name === 'mesh' ? 0.54 : 0.85,
        p: {
          cells: Math.round(cells), cord, knots: name === 'knots' ? 1 : 0,
          silver: fx.recoloured(name) ? 0 : 0.85, shine,
          front: u => 1.78 * progress(u) - 0.15,
          gleam: u => 1.22 - 2.45 * ((u * 1.8 - wrap * 0.68 - sweep) / 0.87),
        },
      });
    }
    for (const [x, y, zCorner] of [[-0.75, -0.49, 0.04], [0.3, -0.7, 0.24], [0.75, -0.46, -0.1]] as const) {
      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI * 0.5 + 0.22 + fx.rand.range(-0.08, 0.08);
        const zDir = (i % 2 ? 0.14 : -0.11);
        fx.ribbon({
          name: 'sparks', at: wrap + 0.07, dur: 0.29, color: ['core', 'accent'], glow: 0.82,
          path: (s, u) => {
            const grow = s * ease.outCubic(Math.min(1, u * 4));
            const length = (i % 2 ? 0.18 : 0.13) * grow;
            return [r * (1.025*x + length*Math.cos(angle)), r * (1.025*y + length*Math.sin(angle)), r * (zCorner + zDir * grow)];
          },
          width: u => 0.046*r*fall(0.13)(u), taper: s => 1-s,
        });
      }
    }
    fx.sound('hit', { at: wrap + 0.07 });
  },
});
