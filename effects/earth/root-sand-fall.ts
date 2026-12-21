import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'earth.root-sand-fall',
  title: 'Sparkling sand falling from roots',
  category: 'earth',
  use: 'Place at the crown of an uprooted plant as loose sand sifts from the exposed root tips.',
  find: {
    en: ['sparkling sand falling from roots', 'glittering grains sifting from exposed roots', 'uprooted plant shedding sand', 'shimmering root dust'],
    zh: ['树根落下闪光的沙子', '裸露根须漏沙', '拔起植物时洒落的金沙', '根部抖落闪亮沙粒'],
  },
  events: ['land.heavy', 'spawn'],
  timing: 'once', duration: 1.88, extent: 2.4, extentMax: 3.25, center: [0, -1.74],
  kind: 'grains', objects: ['roots'], elemental: true,
  params: {
    span: { default: 1.29, min: 0.78, max: 1.62, about: 'Half the span of the exposed root fan.' },
    length: { default: 0.93, min: 0.6, max: 1.16, about: 'Hanging length of the central root.' },
    thickness: { default: 0.17, min: 0.11, max: 0.24, about: 'Thickness of the woody forks at the crown.' },
    count: { default: 58, min: 24, max: 88, about: 'Number of fine sand grains shed by each tip.' },
    grain: { default: 0.043, min: 0.03, max: 0.061, about: 'Typical radius of the loose grains.' },
    scatter: { default: 0.48, min: 0.2, max: 0.82, about: 'Speed at which grains part as they slip free.' },
    gravity: { default: 8, min: 5.5, max: 10, about: 'Downward acceleration of sand in units per second squared.' },
    glitter: { default: 7, min: 3, max: 13, about: 'Number of facets that catch light below each root.' },
  },
  variants: {
    desertGold: { about: 'A wide dry root fan sheds a heavy shower of golden sand.', colors: ['#f5b752', '#783f2a', '#ffec95', '#fff9e1'], params: { span: 1.58, count: 83, gravity: 9.7, scatter: 0.71 } },
    moonDust: { about: 'Blue and silver grains hang longer in the air under a slender root ball.', colors: ['#428de2', '#393374', '#89c9eb', '#e0f6ff'], params: { thickness: 0.15, gravity: 5.6, glitter: 12, grain: 0.052, scatter: 0.66 }, speed: 0.82 },
    lastGrains: { about: 'A few coarse grains drop in close threads from a small tuft.', params: { span: 0.8, length: 0.68, scatter: 0.21, count: 26, grain: 0.059, glitter: 3 } },
    crackSeep: {
      about: 'Fine golden sand trickles in a tight stream from a narrow cracked brass lock seam.',
      colors: ['#d29a45', '#6b4a22', '#ffe8b4', '#fffbe8'],
      params: { span: 0.8, length: 1.12, thickness: 0.17, count: 46, grain: 0.048, scatter: 0.21, gravity: 7.8, glitter: 6 },
      scale: 1.55,
      stretch: [0.44, 1.14],
      glow: 1.35,
      parts: { grit: { off: true }, glints: { size: 0.72 } },
    },
  },
  build(fx) {
    const { span, length, thickness, count, grain, scatter, gravity, glitter } = fx.p as Record<
      'span' | 'length' | 'thickness' | 'count' | 'grain' | 'scatter' | 'gravity' | 'glitter', number>;
    const calm = fx.reduced;
    const weight = Math.sqrt(fx.intensity);
    const show = keys([0, 0], [0.08, 1], [0.73, 1], [0.9, 0.6], [1, 0]);
    const release = keys([0, 0], [0.08, 1], [0.58, 0.94], [0.82, 0.67], [1, 0]);
    const pull = gravity * (calm ? 0.55 : 1);
    const drift = scatter * (calm ? 0.48 : 1);
    const radius = grain * Math.sqrt(weight) * (1 + 0.25 * fx.look.edge) / Math.sqrt(fx.look.chunk);
    const facet = radius * Math.sqrt(0.043 / grain) * (1 - 0.1 * fx.look.solid);
    const crown = fx.rand.range(-0.08, 0.08);
    fx.ribbon({ name: 'roots', dur: 1.49, segments: 14,
      path: s => [crown * (1 - s) + 0.038 * Math.sin(s * 4), length * (0.38 - 0.46 * s)],
      width: u => thickness * 2.05 * Math.sqrt(weight) * show(u),
      taper: s => 0.6 + 0.45 * s + 0.07 * Math.cos(7 * s), color: ['primary', 'secondary', 'secondary'], glow: 0 });

    const tips: { x: number; y: number; z: number; phase: number; lane: number }[] = [];
    for (let i = 0; i < 5; i++) {
      const lane = (i - 2) / 2;
      const side = i < 2 ? -1 : 1;
      const x = span * (lane + fx.rand.range(-0.065, 0.065));
      const y = -length * (1 - 0.48 * lane * lane) * fx.rand.range(0.88, 1.07);
      const z = fx.rand.range(-0.13, 0.13);
      const bend = fx.rand.range(-0.12, 0.12);
      const phase = fx.rand.range(0, 6.28);
      const width = thickness * (1 - 0.26 * Math.abs(lane)) * Math.sqrt(weight);
      // The last point of the wood is also the centre of the emitting pocket.
      const stem = (s: number): [number, number] => {
        const arc = Math.sin(Math.PI * s);
        return [x * (0.11 + 0.89 * s) + arc * (bend + 0.069 * Math.sin(7 * s + phase)),
          y * s + arc * (0.08 * Math.abs(lane) + 0.053 * Math.cos(8 * s + phase))];
      };
      const taper = (s: number) => (1 - 0.91 * s) * (1 + 0.13 * Math.sin(15 * s + phase));
      fx.ribbon({ name: 'roots', dur: 1.49, path: stem, segments: 22, taper,
        width: u => width * show(u), color: ['secondary', 'secondary', 'primary', 'accent'], glow: 0 });
      fx.ribbon({ name: 'roots', dur: 1.49, segments: 18, taper,
        path: s => { const [a, b] = stem(s); return [a + 0.15 * width * taper(s), b + 0.13 * width * taper(s)]; },
        width: u => width * 0.25 * show(u), color: ['primary', 'accent', 'primary'], glow: 0.1 });
      for (let j = 0; j < 2; j++) {
        const joint = 0.34 + 0.32 * j + fx.rand.range(-0.055, 0.055);
        const [a, b] = stem(joint);
        const dx = side * (j === 0 ? -0.12 : 0.22) * span;
        const dy = length * fx.rand.range(0.22, 0.44);
        fx.ribbon({ name: 'roots', dur: 1.49, segments: 12,
          path: s => [a + dx * s + 0.057 * Math.sin(s * 5.7) * side, b - dy * s + 0.04 * Math.sin(7 * s)],
          width: u => width * (0.43 - 0.13 * j) * show(u), taper: s => 1 - s,
          color: ['secondary', 'primary', 'accent'], glow: 0 });
      }

      tips.push({ x, y, z, phase, lane });
    }

    // Draw the full root system behind the cascade, with coarse grit in the deep forks.
    for (const { x, y, z, phase, lane } of tips) {
      const at = 0.09 + fx.rand.range(0, 0.145);
      const source = { shape: 'sphere', at: [x, y, z], r: 0.072 } as const;
      const emit = 0.93 - at - Math.abs(lane) * 0.17 + 0.095 * Math.sin(phase);
      const grains = count * fx.intensity * (1 - 0.38 * Math.abs(lane) + 0.15 * Math.cos(phase));
      fx.field({ name: 'sand', sprite: 'mote', at, from3d: source, count: grains, emit,
        life: [0.56, 0.82], speed: [0.03, drift], gravity: pull, drag: 0.55, dragZ: 0.36,
        size: [radius * 0.57, radius * 1.34], sizeOver: release, alphaOver: release,
        color: ['accent', 'primary', 'primary', 'secondary'], glow: 0.26 });
      if (Math.abs(lane) < 1) fx.field({ name: 'grit', sprite: 'diamond', at: at + 0.055, from3d: source, count: grains * 0.32,
        emit: emit * 0.78, life: [0.58, 0.79], gravity: pull, speed: [0.08, drift * 1.3], drag: 0.4,
        spin: [-4, 4], size: [radius, radius * 1.68], sizeOver: release, alphaOver: release,
        color: ['primary', 'accent', 'secondary'], glow: 0.14 });
      const peak = fx.rand.range(0.24, 0.67);
      const glint = keys([0, 0], [peak - 0.14, 0.16], [peak, 1], [peak + 0.16, 0.18], [1, 0]);
      fx.field({ name: 'glints', sprite: 'star', at: at + 0.035, from3d: source,
        count: glitter * fx.intensity, emit, life: [0.58, 0.8], gravity: pull, speed: [0.04, drift], drag: 0.45,
        rot: [-0.28, 0.28], size: [facet * 3.8, facet * 6.4], sizeOver: calm ? u => 0.55 * release(u) : glint,
        alphaOver: release, color: ['accent', 'core', 'core', 'accent'], glow: 0.9 });
    }
    fx.sound('hit', { at: 0.08, pitch: 0.72, volume: 0.12 });
    fx.sound('sweep', { at: 0.21, pitch: 1.32, volume: 0.18 });
  },
});
