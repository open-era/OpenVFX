import { defineEffect, keys, TAU } from '../../core/index.ts';
import { chimneyPot, curlTuft, sweepFace } from '../../shapes/smoke-chimney-head-curl.ts';

export default defineEffect({
  id: 'smoke.chimney-head-curl',
  title: 'Chimney smoke curling around a head',
  category: 'smoke', kind: 'vapour', objects: ['chimney', 'head'],
  use: 'Anchor at the face when a chimney draft coils behind the ears, across the chin and over the hair.',
  find: {
    en: ['chimney smoke curls around head', 'soot winding around a face', 'smoke behind the ears and across the chin', 'smoky head wrap'],
    zh: ['烟囱冒烟缠绕头部', '烟雾绕过耳后', '脸前飘过炊烟', '头顶烟卷'],
  },
  events: ['fire.burn', 'weather.fog'], timing: 'loop', duration: 4, release: 0.72,
  extent: 1.72, extentMax: 2.15, elemental: true,
  params: {
    radius: { default: 1.12, min: 0.93, max: 1.46, about: 'Distance from the face to the turn at each ear.' },
    thickness: { default: 0.23, min: 0.14, max: 0.33, about: 'Thickness of the smoke crossing the face.' },
    sag: { default: 0.56, min: 0.34, max: 0.79, about: 'How far the near strand dips under the cheeks.' },
    height: { default: 1.11, min: 0.91, max: 1.43, about: 'Height of the last eddy above the crown.' },
    puffs: { default: 3, min: 2, max: 4, about: 'Rolling tufts across the chin, with a lighter far strand and a fuller crest.' },
    draft: { default: 2, min: 1, max: 3, about: 'Whole bends travelled by a tuft per loop.' },
    headSize: { default: 0.9, min: 0.7, max: 1.03, about: 'Face radius relative to the smoke.' },
  },
  variants: {
    coal: { about: 'Heavy charcoal smoke hangs low under the chin.', colors: ['#797889', '#34303e', '#c8b9a9'], params: { thickness: 0.33, sag: 0.76, puffs: 4, draft: 1 } },
    winter: { about: 'A thin silver draft whips high above a cold flue.', colors: ['#91cfde', '#436583', '#e2fbff'], params: { height: 1.39, thickness: 0.15, draft: 3, puffs: 2 } },
    silverBreath: { about: 'Pale silver breath coils close around the head with the chimney in view.', colors: ['#c0c0c0', '#8791a0', '#f8fbff'], params: { radius: 0.97, thickness: 0.25, sag: 0.48, height: 1.02, puffs: 3, draft: 2, headSize: 0.92 } },
    faceOnly: { about: 'A close warm coil for a portrait with the chimney out of view.', parts: { chimney: { off: true } }, params: { radius: 0.94, headSize: 1.02, sag: 0.4 }, colors: ['#e19b70', '#6d4059', '#ffe6ac'] },
  },
  build(fx) {
    const { radius, thickness, sag, height, puffs, draft, headSize } = fx.p as Record<
      'radius' | 'thickness' | 'sag' | 'height' | 'puffs' | 'draft' | 'headSize', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const phase = fx.rand.angle();
    const cycles = fx.reduced ? 1 : Math.round(draft);
    const puffCount = Math.round(puffs);
    const still = { size: keys([0, 1], [0.18, 0.94], [0.78, 0]) };
    fx.shape(chimneyPot, {
      name: 'chimney', pos: [-radius * k, -1.04 * k, 0], size: [0.43 * k, 0.48 * k],
      color: 'primary', color2: 'secondary', color3: 'accent', close: still,
    });

    // At each ear the tangent doubles back; wrapping the three bends in Z coils the plume behind and across the face.
    for (let bend = 0; bend < 3; bend++) {
      if (bend === 1) {
        fx.shape(sweepFace, {
          name: 'head', pos: [0, 0, 0], size: headSize * k, color: 'primary', color2: 'secondary', color3: 'accent',
          p: { squint: u => 0.45 + (fx.reduced ? 0 : 0.5 * Math.pow(Math.cos(TAU * u + phase), 12)) }, close: still,
        });
      }
      const name = bend === 0 ? 'farSmoke' : bend === 1 ? 'nearSmoke' : 'crest';
      const width = thickness * k * (bend === 0 ? 0.86 : 1);
      const close = { size: keys([0, 1], [0.07 + 0.08 * bend, 1], [0.48 + 0.19 * bend, 0]) };
      const path = (s: number, u: number): [number, number, number] => {
        const bow = Math.sin(Math.PI * s);
        const wave = (fx.reduced ? 0.015 : 0.063) * Math.sin(phase + TAU * (2 * s - cycles * u)) * bow;
        if (bend === 0) return [-k * radius * Math.cos(Math.PI * s), k * (-0.72 + 0.6 * s + 0.53 * bow + wave), -0.72 * k * radius * bow];
        if (bend === 1) return [k * radius * Math.cos(Math.PI * s), k * (-0.12 + 0.42 * s - sag * bow + wave), 0.78 * k * radius * bow];
        const a = 1.19 * TAU * s;
        const r = (1 - s) ** 1.3;
        return [
          k * (0.36 * s - radius * r * Math.cos(a) + wave),
          k * (0.3 + (height - 0.3) * (1 - (1 - s) ** 4) + 0.57 * r * Math.sin(a) + wave),
          0.62 * k * radius * r * Math.sin(a),
        ];
      };
      fx.ribbon({
        name, path, segments: 48, head: 1, tail: 0, material: 'smoke',
        width, taper: s => bend === 2 ? (0.64 + 0.16 * Math.cos(21 * s)) * (1 - s * s) : 0.76 + 0.16 * Math.sin(15 * s),
        color: ['secondary', 'primary', 'accent'], alpha: flat ? 1 : bend === 1 ? 0.92 : 0.68, glow: 0,
        close: {
          size: keys([0, 1], [0.08 + 0.05 * bend, 1], [0.3 + 0.08 * bend, 0]),
          alpha: keys([0, 1], [0.23 + 0.08 * bend, 1], [0.3 + 0.08 * bend, 0]),
        },
      });
      const count = bend === 0 ? 2 : puffCount + (bend === 2 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const offset = (i + 0.16 * Math.sin(phase + 5 * i)) / count + 1;
        const seed = fx.rand.angle();
        const progress = (u: number) => (offset + (fx.reduced ? 0.014 * Math.sin(TAU * u) : u * cycles)) % 1;
        const size = (u: number) => {
          const s = progress(u);
          const grow = Math.min(1, 8 * s, 8 * (1 - s));
          const roll = bend === 2 ? 1.55 * (1 - s ** 1.5) : 1;
          return width * grow * (1.06 + 0.27 * Math.sin(4 * Math.PI * s + seed)) * roll;
        };
        fx.shape(curlTuft, {
          name, pos: u => path(progress(u), u), size: [u => size(u) * 1.85, u => size(u) * 1.3],
          rot: u => 0.44 * Math.sin(TAU * u + seed), p: { roll: u => seed + TAU * u },
          material: 'smoke', color: 'accent', color2: 'primary', color3: 'secondary',
          alpha: flat ? 1 : 0.84, glow: 0, close,
        });
      }
    }
    fx.sound('whoosh', { pitch: 0.67, volume: 0.17, loop: true });
  },
});
