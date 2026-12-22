import { defineEffect, keys } from '../../core/index.ts';
import { rubyCorona, rubyCut, rubyFlares } from '../../shapes/ruby-halo.ts';

export default defineEffect({
  id: 'light.ruby-halo',
  title: 'Bright light ring on ruby',
  category: 'light',
  use: 'Play at the centre of a treasure slot when a ruby lights up or a gem socket activates.',
  find: {
    en: ['bright light ring on ruby', 'glowing ruby halo', 'light circling a faceted red jewel', 'gemstone socket shine'],
    zh: ['红宝石光环', '红宝石上的明亮光圈', '宝石镶嵌闪光'],
  },
  events: ['pickup.coin'],
  timing: 'once',
  duration: 1.4,
  extent: 1.64,
  extentMax: 2.06,
  kind: 'orbit',
  objects: ['ruby'],
  params: {
    gemSize: { default: 1, min: 0.74, max: 1.16, about: 'Half-height of the stone before its cut corners.' },
    table: { default: 0.55, min: 0.34, max: 0.74, about: 'Share of the stone taken by the polished centre face.' },
    radius: { default: 1.12, min: 0.92, max: 1.44, about: 'Radius of the light ring around the stone.' },
    width: { default: 0.086, min: 0.05, max: 0.15, about: 'Thickness of the bright filament and its rim.' },
    speed: { default: 0.76, min: 0.28, max: 1.28, about: 'Turns the highlights travel during the shine.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of glints carried by the ring.' },
    rays: { default: 0.26, min: 0.14, max: 0.38, about: 'Length of the four points of each glint.' },
  },
  variants: {
    garnet: { about: 'A broad garnet with a close golden rim for a rare treasure.', colors: ['#ffb742', '#db431a', '#ad0032', '#fffad1'], params: { gemSize: 1.14, radius: 1.04, width: 0.13, count: 2 } },
    sapphire: { about: 'A blue stone with a wide, slow silver orbit for a mana socket.', colors: ['#81eaff', '#3846ce', '#1756e9', '#e8fdff'], params: { speed: 0.34, radius: 1.38, table: 0.38 }, speed: 0.8 },
    quick: { about: 'A small, fast twinkle for collecting several gems in a row.', scale: 0.72, speed: 1.65, params: { count: 6, rays: 0.18, gemSize: 0.86, width: 0.06 } },
  },
  build: draw(false),
  reduced: draw(true),
});

function draw(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const p = fx.p;
    const start = fx.rand.range(0, Math.PI * 2);
    const power = Math.sqrt(fx.intensity);
    const box = p.radius! + 0.52;
    const open = keys([0, 0], [0.09, 0.85], [0.19, 1.04], [0.32, 1], [0.73, 1], [0.84, 0.88], [0.96, 0]);
    const shine = keys([0, 0], [0.07, 0.45], [0.22, 1], [0.65, 1], [0.78, 0.86], [0.94, 0]);
    const turns = p.speed! * (calm ? 0.08 : 1);
    const phase = (u: number) => start + turns * Math.PI * 2 * (1.4 * u - 0.4 * u * u);
    const radius = (u: number) => p.radius! / box * (1 - 0.32 * Math.pow(1 - u, 7));
    const size = (u: number) => box * power * open(u);
    const haloFacing = [0.22, 0.14, 0.96] as const;
    // Sculpt the faceted stone into a tapered 3D pavilion behind the front crown face.
    for (let slice = -8; slice <= 0; slice += 1) {
      const t = slice / 8;
      const scale = 1 - 0.56 * t * t;
      fx.shape(rubyCut, {
        name: 'ruby', facing: 'upright', dur: 1.4,
        pos: u => [0, 0, slice * 0.055 * p.gemSize! * power * open(u)],
        size: u => p.gemSize! * power * open(u) * scale,
        color: fx.recoloured('ruby') ? 'accent' : 'bad', color2: 'secondary', color3: 'core', glow: 0,
        p: { table: p.table!, phase },
      });
    }
    fx.shape(rubyCorona, {
      name: 'ring', facing: haloFacing, dur: 1.4,
      pos: u => [0, 0, -0.1 * p.gemSize! * power * open(u)],
      size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.48,
      p: { radius, phase, width: u => p.width! / box * shine(u), bloom: 0.36 / box },
    });
    fx.shape(rubyFlares, {
      name: 'glints', facing: haloFacing, dur: 1.4,
      pos: u => [0, 0, -0.085 * p.gemSize! * power * open(u)],
      size, color: 'accent', color2: 'core', glow: fx.look.solid > 0 ? 0 : 0.8,
      p: { radius, phase, count: Math.round(p.count!), rays: u => p.rays! / box * shine(u) },
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0]);
  };
}
