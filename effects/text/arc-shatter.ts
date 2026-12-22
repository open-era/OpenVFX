import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'height' | 'bend' | 'hold' | 'stagger' | 'count' | 'speed' | 'chipSize' | 'weight';

function play(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const glyphs = Array.from(fx.label.trim() || 'BREAK');
  const advances = glyphs.map(c => /[!iIjlt.,: ]/.test(c) ? 0.62 : /[MW@]|[^ -~]/.test(c) ? 1.46 : 1.09);
  const units = advances.reduce((a, b) => a + b, 0);
  const h = p.height * Math.min(1.28, 4.85 / units);
  const half = h * units * 0.44;
  const angle = p.bend * Math.min(1, units / 3.7);
  const radius = half / angle;
  const base = radius * (1 + Math.cos(angle)) / 2;
  const motion = calm ? 0.23 : 1;
  const snap = 0.24 + p.hold;
  const sweep = glyphs.length > 1 ? p.stagger : 0;
  const arc = (a: number, offset: number): [number, number] => [
    (radius + offset) * Math.sin(a), (radius + offset) * Math.cos(a) - base,
  ];

  // A fine double edge traces the lower curve, then peels away behind the fracture.
  for (const edge of [0, 1]) {
    const dur = snap + sweep + 0.06;
    fx.ribbon({
      name: 'underline', dur, segments: 32,
      path: s => arc((2 * s - 1) * angle, -h * (0.87 + edge * 0.12)),
      head: u => ease.outCubic(clamp01(u * dur / 0.32)),
      tail: u => clamp01((u * dur - snap + 0.045) / (sweep + 0.105)),
      width: h * (edge ? 0.042 : 0.092), taper: s => Math.sin(s * Math.PI) ** 0.52,
      color: edge ? 'secondary' : ['accent', 'core', 'primary'], glow: 0.42,
    });
  }

  let cursor = -half;
  glyphs.forEach((text, i) => {
    const step = advances[i]! * h * 0.88;
    const a = (cursor + step / 2) / radius;
    cursor += step;
    if (!text.trim()) return;
    const f = i / Math.max(1, glyphs.length - 1);
    const at = 0.12 * f;
    const split = snap + sweep * f;
    const dur = split - at + 0.052;
    const centre = arc(a, 0);
    const face = i % 2 ? 'accent' : 'primary';
    const rise = (u: number) => ease.outCubic(clamp01(u * dur / 0.22));
    const scale = (u: number) => h * (0.46 + 0.54 * rise(u))
      * (1 - ease.inCubic(clamp01((dur * (u - 1) + 0.09) / 0.09)));
    const pos = (u: number, depth: number) => arc(a, -h * (depth + motion * 0.96 * (1 - rise(u))));
    // A cut-glass backing gives the word its colour even when the font has a heavy ink outline.
    // The two bevels fold into the centre as their letter breaks, leaving the neighbours intact.
    const pane = Math.min(step * 1.01, h * 1.28);
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'bevel', at, dur, segments: 8,
        path: (s, u) => {
          const origin = pos(u, 0.035);
          const x = (s - 0.5) * pane * scale(u) / h;
          const y = (side * 0.32 + 0.24 * (s - 0.5)) * scale(u);
          return [origin[0] + x * Math.cos(a) + y * Math.sin(a), origin[1] - x * Math.sin(a) + y * Math.cos(a)];
        },
        width: u => scale(u) * 0.72, taper: s => 0.62 + 0.38 * Math.min(1, 4 * s, 4 * (1 - s)),
        color: side < 0 ? 'secondary' : ['primary', 'accent'],
      });
    }
    fx.text({ name: 'letters', at, dur, text, rot: -a, pos: u => pos(u, 0), size: scale, color: 'core' });

    // Project the travelling fault into the tangent frame of the current letter.
    const lean = fx.rand.range(-0.2, 0.2);
    fx.ribbon({
      name: 'cracks', at: split - 0.116, dur: 0.168, segments: 6,
      path: s => {
        const x = h * (lean + (s - 0.5) * 0.44 + (Math.round(6 * s) % 2 ? 0.11 : -0.08));
        const y = h * (0.59 - 1.2 * s);
        return [centre[0] + x * Math.cos(a) + y * Math.sin(a), centre[1] - x * Math.sin(a) + y * Math.cos(a)];
      },
      head: u => clamp01(u * 1.7), width: keys([0, 0], [0.54, h * 0.075], [0.75, h * 0.12], [1, 0]),
      taper: s => 1 - 0.5 * s, color: 'core', glow: 0.7,
    });

    const pixel = fx.look.theme.pixel > 0;
    const count = p.count * fx.intensity * (pixel ? 0.72 : 1) / Math.max(3, glyphs.length);
    const speed = p.speed * motion;
    const chip = p.chipSize * Math.min(1, h / 0.56) * (fx.look.edge > 0.2 ? 1.48 : 1) / Math.sqrt(fx.look.chunk);
    const origin = { shape: 'box' as const, at: centre, w: h * 0.53, h: h * 0.78 };
    fx.sprites({
      name: 'shards', at: split - 0.024, from: origin, count: Math.ceil(count), sprite: 'shard',
      dir: Math.PI / 2 - a, spread: 5.7, speed: [speed * 0.45, speed], drag: 2.6,
      gravity: p.weight * motion, life: [0.4, 0.78], rot: [-3, 3], spin: [-9 * motion, 9 * motion],
      size: [chip * 0.62, chip * 1.28], aspect: [1.42, 2.65],
      sizeOver: pixel ? keys([0, 0.43], [0.23, 0.91], [0.5, 0.82], [1, 0]) : fall(0.35, ease.inCubic),
      color: ['core', face, 'secondary'], glow: 0.36,
    });
    fx.sprites({
      name: 'splinters', at: split, from: origin, count: Math.ceil(count * 0.76), sprite: 'spark',
      dir: Math.PI / 2 - a, spread: 5, speed: [speed * 0.8, speed * 1.55], drag: 4.2,
      life: [0.18, 0.46], gravity: p.weight * motion * 0.6, size: [chip * 0.28, chip * 0.61],
      aspect: [1.6, 3.8], sizeOver: fall(0.1), color: ['core', face, 'primary'], glow: 0.9,
    });
  });
  fx.sound('rise', { volume: 0.36, pitch: 1.3 });
  fx.sound('hit', { at: snap, volume: 0.52, pitch: 1.5 });
  fx.sound('sparkle', { at: snap + sweep * 0.42, volume: 0.65, pitch: 1.35 });
  if (!calm) fx.feel({ at: snap, shake: 0.1 });
}

export default defineEffect({
  id: 'text.arc-shatter', title: 'Arcing text shattering into shards', category: 'text',
  kind: 'glyph', objects: [], needs: ['text'], elemental: true,
  use: 'Place a short callout above the action to arch its letters into a crest and shatter them from left to right.',
  find: {
    en: ['arcing text shattering into shards', 'curved lettering breaks apart', 'shatter word', 'glass text burst', 'fractured title'],
    zh: ['弧形文字碎裂', '文字爆成碎片', '玻璃字破碎', '弯曲标题炸开'],
  },
  events: ['level.complete', 'victory'], timing: 'once', duration: 1.98, extent: 3.55, extentMax: 4.2,
  params: {
    height: { default: 0.85, min: 0.6, max: 1.04, about: 'Cap height before fitting a long label to the arc.' },
    bend: { default: 0.78, min: 0.24, max: 1.12, about: 'Turn in radians from the crown to each end of the word.' },
    hold: { default: 0.32, min: 0.17, max: 0.49, about: 'Seconds to read the crest before the first letter breaks.' },
    stagger: { default: 0.32, min: 0.12, max: 0.46, about: 'Seconds for the fracture to cross the word.' },
    count: { default: 42, min: 18, max: 72, about: 'Number of large fragments across the lettering.' },
    speed: { default: 4.5, min: 2.5, max: 6, about: 'Launch speed of the tumbling glass.' },
    chipSize: { default: 0.116, min: 0.075, max: 0.16, about: 'Width of the shards and their bright slivers.' },
    weight: { default: 7, min: 2, max: 11, about: 'Gravity pulling loose pieces below the arc.' },
  },
  variants: {
    glacier: { about: 'A deep frost arch breaks slowly into heavy panes of blue glass.',
      colors: ['#67dafa', '#2359c9', '#abfaff'], params: { bend: 1, chipSize: 0.155, count: 25, stagger: 0.45, weight: 10 } },
    jackpot: { about: 'A shower of fine gold chips flies from a shallow prize banner.',
      colors: ['#ffc331', '#bf5126', '#ffef83'], params: { bend: 0.38, count: 68, speed: 5.8, chipSize: 0.084, weight: 4 } },
    snap: { about: 'A compact, unlined callout snaps apart almost all at once.',
      parts: { underline: { off: true } }, params: { height: 0.64, hold: 0.18, stagger: 0.13, speed: 3, bend: 0.6 } },
    ink: { about: 'A black arched callout breaks apart in sequence into dark shards with pale cut edges.',
      colors: ['#000000', '#d8d8d8', '#6e6e6e', '#000000'], params: { count: 36, speed: 4.2, chipSize: 0.13, weight: 9 } },
  },
  build(fx) { play(fx, false); },
  reduced(fx) { play(fx, true); },
});
