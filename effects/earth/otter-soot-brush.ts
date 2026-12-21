import { defineEffect } from '../../core/index.ts';
import { otterCoat, otterFace, otterPaw, otterSmudge } from '../../shapes/otter-soot-brush.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'earth.otter-soot-brush',
  title: 'Otter brushes soot from fur',
  category: 'earth',
  use: 'Place at an otter’s chest when it grooms the black soot out of its fur after a fire.',
  find: {
    en: ['otter brushes soot from fur', 'otter dusts off its coat', 'otter grooming with paws', 'brush ash off belly fur', 'animal wiping away charcoal dust'],
    zh: ['水獭用爪子掸去毛上的烟灰', '水獭梳理皮毛', '水獭拍掉身上的炭灰', '小动物清理腹部的黑灰'],
  },
  events: ['respawn'],
  timing: 'once', duration: 2.1,
  extent: 1.78, extentMax: 2.45,
  kind: 'sweep', objects: ['coat', 'face', 'paws'],
  params: {
    radius: { default: 1.37, min: 1.05, max: 1.54, about: 'Size of the seated otter and both paw strokes.' },
    bib: { default: 0.27, min: 0.21, max: 0.33, about: 'Width of the clean patch of fur under the soot.' },
    paw: { default: 0.11, min: 0.085, max: 0.137, about: 'Width of each forepaw against the chest.' },
    stroke: { default: 0.51, min: 0.38, max: 0.61, about: 'Seconds each paw takes to sweep down and out.' },
    grain: { default: 23, min: 11, max: 41, about: 'Fineness of the charcoal clumps in the fur.' },
    count: { default: 21, min: 9, max: 38, about: 'Loose black flecks dislodged by each paw.' },
    speed: { default: 1.85, min: 1.1, max: 2.45, about: 'Speed at which the dust flies away from the coat.' },
    puff: { default: 0.108, min: 0.068, max: 0.155, about: 'Size of the smoky tufts pushed off the fur.' },
  },
  variants: {
    riverbank: { about: 'A chestnut river otter gives its cream bib a slow, careful grooming.', colors: ['#bc7340', '#5b3325', '#ffe0a0', '#fff2cf'], params: { bib: 0.32, stroke: 0.61, speed: 1.2, grain: 34 } },
    chimney: { about: 'A slate otter knocks off thick chimney soot in two brisk strokes.', colors: ['#8795af', '#32324d', '#c3d9da'], params: { count: 36, puff: 0.15, stroke: 0.4, grain: 13, speed: 2.32 } },
    pup: { about: 'A little otter with oversized paws flicks away just a few flakes.', scale: 0.82, params: { radius: 1.11, paw: 0.136, count: 10, puff: 0.071 }, parts: { clouds: { off: true } } },
  },
  build(fx) {
    const { radius, bib, paw, stroke, grain, count, speed, puff } = fx.p as Record<'radius' | 'bib' | 'paw' | 'stroke' | 'grain' | 'count' | 'speed' | 'puff', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const beat = calm ? 0.61 : stroke;
    const start = 0.265;
    const second = start + beat * 0.92;
    const tilt = fx.rand.range(-0.11, 0.11);
    const curl = fx.rand.range(-0.09, 0.08);
    const seedOffset = fx.rand.range(1, 21);
    const size = (u: number) => r * smooth(u / 0.111) * smooth((0.975 - u) / 0.197);
    const phase = (u: number, at: number) => (u * fx.duration - at) / beat;
    const press = (t: number) => smooth(t) - smooth((t - 1.05) / 0.6);
    const nod = (u: number) => press(phase(u, start)) - press(phase(u, second));
    const contactX = (t: number) => 0.117 + (calm ? 0.24 : 0.336) * press(t) ** 2 + 0.075 * smooth((t - 1) / 0.53);
    const contactY = (t: number) => -0.071 - (calm ? 0.31 : 0.41) * press(t) - 0.139 * smooth((t - 1) / 0.53);
    fx.shape(otterCoat, {
      name: 'coat', size, dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { bib, curl: u => curl + (calm ? 0 : 0.085 * nod(u)) },
    });
    fx.shape(otterSmudge, {
      name: 'soot', size, dur: fx.duration, color: fx.recoloured('soot') ? 'secondary' : 'dark', color2: 'secondary', glow: 0,
      p: { grain, seedOffset, left: u => smooth(phase(u, start)), right: u => smooth(phase(u, second)) },
    });
    fx.shape(otterFace, {
      name: 'face', size: u => 0.683 * size(u), dur: fx.duration,
      pos: u => [size(u) * (calm ? 0 : -0.047 * nod(u)), size(u) * (0.458 - (calm ? 0 : 0.041 * Math.abs(nod(u))))],
      rot: u => tilt + (calm ? 0 : 0.139 * nod(u)),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { glance: u => -0.03 * nod(u), blink: u => calm ? 0 : smooth(1 - Math.abs(phase(u, second) - 0.67) / 0.215) },
    });
    for (const side of [-1, 1]) {
      const at = side < 0 ? start : second;
      fx.shape(otterPaw, {
        name: 'paws', size, dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { side, paw, x: u => contactX(phase(u, at)), y: u => contactY(phase(u, at)) },
      });
      // Release three packets along the paw's arc, not from a stationary emitter.
      const kick = speed * r * (calm ? 0.34 : 1);
      const tuft = r * puff / Math.sqrt(fx.look.chunk);
      for (const pass of [0.34, 0.53, 0.7]) {
        const time = at + beat * pass;
        const x = side * r * (contactX(pass) + 0.031);
        const y = r * (contactY(pass) - 0.6 * paw);
        const angle = side < 0 ? Math.PI - 0.19 : 0.19;
        fx.sprites({
          name: 'clouds', at: time, emit: 0.06, sprite: 'puff', count: 3 * fx.intensity,
          from: { shape: 'disc', at: [x, y], r: 0.042*r }, dir: angle, spread: 0.95,
          speed: [0.66*kick, 1.12*kick], drag: 2.1, gravity: -1.25*r, life: [0.31, 0.54],
          size: [0.72*tuft, 1.32*tuft], sizeOver: u => (0.41 + 0.75*smooth(u/0.4)) * smooth((1-u)/0.63),
          color: fx.recoloured('clouds') ? ['secondary', 'primary'] : ['dark', 'dark', 'secondary', 'accent'],
          alphaOver: u => 1 - u*u, glow: 0,
        });
        fx.sprites({
          name: 'flakes', at: time, emit: 0.055, sprite: 'shard', count: count * fx.intensity / 3,
          from: { shape: 'disc', at: [x, y], r: 0.058*r }, dir: angle, spread: 1.82,
          speed: [0.87*kick, 1.45*kick], gravity: 3.82*r, drag: 1.81, life: [0.23, 0.49], spin: [-9, 9],
          size: [0.023*r, 0.049*r], sizeOver: u => smooth((1-u)/0.54),
          color: fx.recoloured('flakes') ? ['primary', 'secondary'] : ['dark', 'secondary', 'primary'], glow: 0,
        });
      }
      fx.ribbon({
        name: 'sweep', at: at + beat * 0.45, dur: beat * 0.79,
        path: s => [side * r * (0.15 + (calm ? 0.39 : 0.62) * s), r * (-0.32 - 0.25 * Math.sin(2.67 * s) - paw)],
        head: u => smooth(u / 0.69), tail: u => smooth((u - 0.24) / 0.76),
        width: u => r * (calm ? 0.022 : 0.038) * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s),
        color: ['accent', 'core', 'primary'], glow: 0,
      });
      fx.sound('sweep', { at: at + beat*0.24, pitch: side < 0 ? 1.22 : 1.39, volume: 0.25 });
    }
  },
});
