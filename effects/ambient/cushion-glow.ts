import { defineEffect, keys } from '../../core/index.ts';
import { cushion } from '../../shapes/cushion-glow-panels.ts';

export default defineEffect({
  id: 'ambient.cushion-glow',
  title: 'Cushions brightening in gentle rhythm',
  category: 'ambient',
  use: 'Centre on a row of cushions to mark a quiet place where a character can rest.',
  find: {
    en: ['cushions brightening in gentle rhythm', 'breathing pillow lights', 'softly glowing seat cushions', 'tufted pillows pulsing in sequence'],
    zh: ['靠垫有节奏地柔和亮起', '坐垫呼吸灯', '依次发光的抱枕', '柔光枕头'],
  },
  events: ['debuff.sleep'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2.9, extentMax: 4.9,
  kind: 'lamprow', objects: ['fabric', 'trim'], elemental: true,
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of cushions in the row.' },
    radius: { default: 1, min: 0.7, max: 1.2, about: 'Size of a cushion and its pool of light.' },
    height: { default: 0.84, min: 0.6, max: 1.1, about: 'Height relative to the cushion width.' },
    spacing: { default: 1.65, min: 1.45, max: 1.95, about: 'Distance between centres in cushion radii.' },
    pinch: { default: 0.12, min: 0.05, max: 0.18, about: 'Depth of the hollows beside the stuffed corners.' },
    cord: { default: 0.04, min: 0.02, max: 0.08, about: 'Thickness of the cord and inner stitching.' },
    tuft: { default: 0.12, min: 0.07, max: 0.2, about: 'Radius of each sunken button.' },
    delay: { default: 0.19, min: 0, max: 0.39, about: 'Fraction of a breath between neighbours, 0 for a simultaneous pulse.' },
    depth: { default: 0.9, min: 0.28, max: 1, about: 'Contrast between the sleeping fabric and its bright crest.' },
  },
  variants: {
    nightLight: { about: 'One plump pillow breathes slowly beside a bed.', params: { count: 1, radius: 1.2, height: 1.04, tuft: 0.16 }, speed: 0.74, colors: ['#7969ed', '#36225d', '#fb9abb'] },
    bench: { about: 'A row of four low pads lights up together on a long bench.', params: { count: 4, height: 0.62, delay: 0, pinch: 0.055 }, colors: ['#ee9560', '#9d2849', '#ffce76'] },
    readingNook: { about: 'Two tall cushions with thick piping take turns catching the light.', params: { count: 2, height: 1.1, delay: 0.39, cord: 0.072 }, colors: ['#3fc8a8', '#205378', '#fff0a9'] },
  },
  build(fx) {
    const { count, radius, height, spacing, pinch, cord, tuft, delay, depth } = fx.p as Record<
      'count' | 'radius' | 'height' | 'spacing' | 'pinch' | 'cord' | 'tuft' | 'delay' | 'depth', number>;
    const n = Math.round(count);
    const phase = fx.rand.next();
    const contrast = depth * (fx.reduced ? 0.31 : 1);
    const close = { size: keys([0, 1], [0.24, 0.9], [0.72, 0.12], [0.88, 0]) };
    for (let i = 0; i < n; i++) {
      const side = i - (n - 1) / 2;
      const x = side * radius * spacing;
      const y = radius * (0.14 * Math.abs(side) + 0.08 * (fx.rand.next() - 0.5) - 0.09);
      const z = radius * 0.16 * side * side;
      const yaw = -side * 0.2;
      const lean = 0.16;
      const cl = Math.cos(lean);
      const normal: [number, number, number] = [Math.sin(yaw) * cl, Math.sin(lean), Math.cos(yaw) * cl];
      const layerPos = (d: number): [number, number, number] => [x + normal[0] * d, y + normal[1] * d, z + normal[2] * d];
      const rot = side * 0.105 + 0.09 * (fx.rand.next() - 0.5);
      const beat = (u: number) => 0.5 - 0.5 * contrast * Math.cos(2 * Math.PI * (u + phase - i * delay));
      const size = [radius, radius * height] as const;
      const common = { size, rot, close, facing: normal };
      const p = { beat, pinch, cord, tuft };
      fx.shape(cushion, { ...common, name: 'radiance', pos: layerPos(-0.14 * radius), color: 'accent', color2: 'primary', glow: 0.8,
        p: { ...p, layer: 0 } });
      // Give each swatch a full panel so the palette survives even at small pixel sizes.
      const face = i % 3 === 0 ? 'primary' : i % 3 === 1 ? 'secondary' : 'accent';
      const face2 = face === 'secondary' ? 'primary' : 'secondary';
      fx.shape(cushion, { ...common, name: 'fabric', pos: layerPos(-0.06 * radius), color: face,
        color2: face2, color3: 'core', p: { ...p, layer: 1 } });
      fx.shape(cushion, { ...common, name: 'fabric', pos: layerPos(0.06 * radius), color: face,
        color2: face2, color3: 'core', p: { ...p, layer: 1 } });
      fx.shape(cushion, { ...common, name: 'trim', pos: layerPos(0.105 * radius), color: 'accent', color2: 'core', color3: 'secondary',
        p: { ...p, layer: 2, beat: u => beat(u - 0.045) } });
    }
    fx.sound('hum', { loop: true, volume: 0.09, pitch: 0.8 });
  },
});
