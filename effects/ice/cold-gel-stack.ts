import { defineEffect, type Fx } from '../../core/index.ts';
import { coldPouch, coldStamp } from '../../shapes/ice-cold-gel-stack.ts';

type Controls = 'packs' | 'width' | 'thickness' | 'travel' | 'cadence' | 'squish' | 'frost' | 'seal';

function smooth(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function arrange(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { packs, width, thickness, travel, cadence, squish, frost, seal } = fx.p as Record<Controls, number>;
    const count = Math.round(packs);
    const k = Math.sqrt(fx.intensity);
    const h = k * thickness;
    const w = k * width;
    const beat = cadence / (count - 1);
    const place = 0.32;
    const stackHeight = (count - 1) * 1.49 * h;
    const motion = calm ? 0.12 : 1;
    const slices = count <= 3 ? [-0.85, -0.42, 0] : [-0.65, 0];
    for (let i = 0; i < count; i++) {
      const direction = i % 2 ? -1 : 1;
      const at = i * beat;
      const dur = fx.duration - at;
      const x = w * (direction * 0.045 + fx.rand.range(-0.037, 0.037));
      const y = h * 0.91 + i * h * 1.49;
      const zSeat = (i - (count - 1) * 0.5) * 0.18 * h + fx.rand.range(-0.06, 0.06) * h;
      const tilt = fx.rand.range(-0.026, 0.026);
      const phase = fx.rand.range(0, 6.28);
      const drift = direction * fx.rand.range(0.19, 0.34) * motion;
      const time = (u: number) => u * dur;
      const approach = (u: number) => 1 - smooth(time(u) / place);
      const exit = (u: number) => 1 - smooth((time(u) + at - 1.72) / 0.50);
      const size = (u: number) => exit(u) * (0.18 + 0.82 * smooth(time(u) / (calm ? 0.28 : 0.14)));
      // Compress on contact and once more, more gently, when the next pack is set down.
      const press = (t: number) => smooth((t + 0.065) / 0.095) * (1 - smooth((t - 0.03) / 0.17));
      const squeeze = (u: number) => {
        const t = time(u) - place;
        return motion * squish * (press(t) + (i + 1 < count ? 0.52 * press(t - beat) : 0));
      };
      // Follow the sag in the pack underneath instead of leaving air between the two seals.
      const supportSag = (u: number) => i === 0 ? 0 : 0.76 * motion * squish * press(time(u) - place);
      const packDepth = (u: number) => 0.58 * h * size(u) * (1 + 0.22 * squeeze(u));
      const basePos = (zFactor: number) => (u: number): [number, number, number] => [
        (x + w * drift * approach(u)) * exit(u),
        (y + motion * travel * k * approach(u) - h * (squeeze(u) * 0.82 + supportSag(u))) * exit(u) +
          (h + 0.5 * stackHeight) * (1 - exit(u)),
        (zSeat + direction * 0.22 * w * approach(u)) * exit(u) + zFactor * packDepth(u),
      ];
      const rot = (u: number) => tilt + direction * 0.15 * motion * approach(u);
      // Stacked upright slices give each gel pack plump 3D thickness while keeping the 2D view unchanged.
      for (const zFactor of slices) {
        fx.shape(coldPouch, {
          name: 'pouches', at, dur, pos: basePos(zFactor), rot, facing: 'upright',
          size: [u => w * size(u) * (1 + 0.31 * squeeze(u)), u => h * size(u) * (1 - squeeze(u))],
          color: 'primary', color2: 'secondary', color3: 'accent',
          p: { phase, seal, slosh: u => 0.042 * motion * Math.sin(19 * time(u) + phase) + 0.47 * squeeze(u) },
        });
      }
      fx.shape(coldStamp, {
        name: 'snowflakes', at, dur, pos: basePos(0.06), rot, facing: 'upright',
        size: u => h * size(u) * 0.91 * (1 - squeeze(u)), color: 'core', color2: 'secondary',
      });
      for (const side of [-1, 1]) {
        fx.sprites({
          name: 'frost', at: at + place - 0.035, sprite: 'spark', count: Math.ceil(frost * fx.intensity / 2),
          from: { shape: 'point', at: [x + side * w * 0.91, y - 0.31 * h] },
          depthOffset: p => zSeat + (p.r[3] - 0.5) * h * 2.2,
          dir: side > 0 ? 0.64 : Math.PI - 0.64, spread: 0.88, speed: [1.12 * motion * k, 2.62 * motion * k],
          life: [0.21, 0.43], gravity: 3.4 * motion * k, drag: 2.6,
          size: [0.052 * k, 0.095 * k], sizeOver: u => 1 - u * u, aspect: [1, 1.55],
          color: ['core', 'accent', 'primary'], glow: 0.48,
        });
      }
      fx.sound('hit', { at: at + place, pitch: 0.83 + 0.09 * i, volume: 0.26 });
    }
  };
}

export default defineEffect({
  id: 'ice.cold-gel-stack',
  title: 'Stacking cold gel packs',
  category: 'ice',
  use: 'Place at the base of a cooler or supply pile to stack flexible freezer packs one by one.',
  find: {
    en: ['stacking cold gel packs', 'pile of ice packs', 'stack freezer pouches', 'layering reusable cold packs', 'stacking gel ice bags'],
    zh: ['堆叠冷敷凝胶袋', '叠放冰袋', '堆放保冷袋', '冷藏凝胶包层层叠放'],
  },
  events: ['pickup.item', 'item.drop'],
  timing: 'once', duration: 2.35, center: [0, 0.95], extent: 2.05, extentMax: 3.05,
  kind: 'deform', objects: ['pouches', 'snowflakes'], elemental: true,
  params: {
    packs: { default: 3, min: 2, max: 4, about: 'Number of cold packs in the finished stack.' },
    width: { default: 1.55, min: 1.15, max: 1.93, about: 'Half-width of the pack including its crimped ends.' },
    thickness: { default: 0.435, min: 0.28, max: 0.5, about: 'How full each pouch is and how high the stack sits.' },
    travel: { default: 0.86, min: 0.35, max: 1.36, about: 'Height of the placement arc above each seat.' },
    cadence: { default: 0.91, min: 0.66, max: 1.22, about: 'Seconds between starting the first and last packs.' },
    squish: { default: 0.29, min: 0.10, max: 0.46, about: 'How far the gel compresses on contact.' },
    frost: { default: 10, min: 4, max: 20, about: 'Ice flecks shaken from both ends on each landing.' },
    seal: { default: 0.12, min: 0.065, max: 0.24, about: 'Thickness of the heat seal around the gel.' },
  },
  variants: {
    lunchBox: { about: 'Two compact, thick packs slide together for a small lunch cooler.', params: { packs: 2, width: 1.18, thickness: 0.42, cadence: 0.67 }, speed: 1.25 },
    freezerShelf: { about: 'Four thin blue sheets stack neatly on a freezer shelf.', params: { packs: 4, thickness: 0.28, width: 1.88, travel: 0.5, squish: 0.14 }, colors: ['#48cded', '#2255a5', '#abfafe'] },
    softCompress: { about: 'Plump lavender cold compresses settle slowly with a deep wobble and little frost.', params: { thickness: 0.45, squish: 0.45, cadence: 1.18, frost: 4 }, colors: ['#ac92ee', '#534498', '#e6d5ff'], speed: 0.84 },
  },
  build: arrange(false),
  reduced: arrange(true),
});
