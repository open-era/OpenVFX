import { defineEffect } from '../../core/index.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'nature.taut-line-grass-wave',
  title: 'Grass wave from a taut line',
  category: 'nature',
  use: 'Place at the centre of a grassy patch when a tripwire pulls tight and sends a ripple through the blades toward the viewer.',
  find: {
    en: ['grass wave from taut line', 'tripwire grass ripple', 'rope snaps tight in tall grass', 'meadow bending in rows'],
    zh: ['绳索绷紧掀起草浪', '绊线带动草丛', '草地波纹', '草叶成排倒伏'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.8,
  extent: 2.12, extentMax: 2.8,
  kind: 'wave', objects: ['stakes'],
  params: {
    span: { default: 3.34, min: 2.45, max: 4.4, about: 'Distance between the two stakes.' },
    depth: { default: 1.98, min: 1.35, max: 2.72, about: 'Distance the wave travels across the grass.' },
    tufts: { default: 8, min: 5, max: 9, about: 'Grass clumps across each rank.' },
    height: { default: 0.62, min: 0.4, max: 0.86, about: 'Length of the tallest blades in a clump.' },
    bend: { default: 0.92, min: 0.42, max: 1.25, about: 'Angle in radians that the pulse folds the grass over.' },
    travel: { default: 0.43, min: 0.26, max: 0.54, about: 'Fraction of the play for the pulse to cross the meadow.' },
    gauge: { default: 0.07, min: 0.04, max: 0.12, about: 'Thickness of the pulled cord.' },
    slack: { default: 0.44, min: 0.18, max: 0.62, about: 'Drop at the middle of the cord before the tug.' },
  },
  variants: {
    pasture: { about: 'A low, dense green pasture with a slow rolling ripple.', colors: ['#70bc43', '#236552', '#d9e966'], params: { height: 0.43, tufts: 9, travel: 0.53 } },
    drySeason: { about: 'A quick pull rattles tall sparse stems of dry gold.', colors: ['#e6a540', '#9b5128', '#fff1a3'], params: { tufts: 5, height: 0.84, travel: 0.28, bend: 1.2 } },
    snare: { about: 'A thick short snare jerks taut across a narrow verge.', params: { span: 2.5, depth: 1.48, gauge: 0.115, slack: 0.6, tufts: 6 }, speed: 1.25 },
    highPitch: { about: 'Tight fast ripples flash bright through tall dense blades as if the meadow answered a high note.', colors: ['#a6ff4d', '#0b7e8c', '#fff27a'], params: { span: 3.0, depth: 1.7, height: 0.86, tufts: 9, bend: 1.25, travel: 0.26, gauge: 0.05, slack: 0.2 }, speed: 1.35, glow: 1.45, intensity: 1.1 },
  },
  build(fx) {
    const { span, depth, tufts, height, bend, travel, gauge, slack } = fx.p as Record<
      'span' | 'depth' | 'tufts' | 'height' | 'bend' | 'travel' | 'gauge' | 'slack', number>;
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration * 0.94;
    const calm = fx.reduced;
    const back = depth * 0.5 - 0.5;
    const wire = back + 0.65;
    const stand = (u: number) => smooth(u / 0.085) * smooth((0.94 - u) / 0.18);
    const taut = (u: number) => {
      const t = Math.max(0, u - 0.16);
      const recoil = calm ? 0 : 0.23 * Math.sin(46 * t) * Math.exp(-14 * t);
      return slack * (recoil - (calm ? 0.4 : 1) * smooth((0.16 - u) / 0.075));
    };
    const full = () => 1;
    const stakeZ = -0.58 * k * depth;
    for (const side of [-1, 1]) {
      const x = side * span / 2;
      fx.ribbon({ dur, name: 'stakes', segments: 3, head: 1, tail: 0, taper: s => 0.77 + s * 0.32,
        path: (s, u) => [k * (x + side * 0.045 * (s - 0.64)), k * (wire + (s - 0.64) * 0.82 * stand(u)), stakeZ],
        width: u => k * (0.09 + gauge * 0.6) * stand(u), color: ['secondary', 'primary', 'accent'], glow: 0 });
      for (const dy of [-1, 1]) {
        fx.ribbon({ dur, name: 'stakes', segments: 2, head: 1, tail: 0, taper: full,
          path: (s, u) => [k * (x + (s - 0.5) * 0.22 * stand(u)), k * (wire + (dy * 0.069 + side * (s - 0.5) * 0.04) * stand(u)), stakeZ + k * 0.05 * (s - 0.5)],
          width: u => k * 0.055 * stand(u), color: 'accent', glow: 0.08 });
      }
    }
    const cable = (s: number, u: number) => [
      k * span * (s - 0.5),
      k * (wire + 4 * s * (1 - s) * taut(u)),
      stakeZ + k * 0.3 * 4 * s * (1 - s) * Math.max(0, taut(u)),
    ] as const;
    const cordWidth = (u: number) => k * gauge * stand(u) * smooth((0.88 - u) / 0.11);
    fx.ribbon({ dur, name: 'cord', path: cable, segments: 12, head: 1, tail: 0, taper: full,
      width: cordWidth, color: ['accent', 'primary', 'accent'], glow: 0.1 });
    fx.ribbon({ dur, name: 'cord', path: cable, segments: 12, head: 1, tail: 0, taper: full,
      width: u => cordWidth(u) * (0.32 + 0.49 * Math.exp(-1000 * (u - 0.16) ** 2)), color: 'core', glow: 0.35 });

    // Place the five grass ranks across depth in 3D so the wave rolls toward the viewer from the snapping line.
    const columns = Math.round(tufts);
    const phase = fx.rand.angle();
    for (let row = 0; row < 5; row++) {
      const z = row / 4;
      const rowZ = k * (z - 0.5) * depth * 0.96;
      const pitch = span * (0.88 + 0.16 * z) / columns;
      for (let i = 0; i < columns; i++) {
        const col = i + 0.5 + (row % 2 ? 0.17 : -0.17) + fx.rand.range(-0.2, 0.2);
        const x = (col - columns / 2) * pitch;
        const y = back - depth * z + fx.rand.range(-0.1, 0.09) + 0.07 * Math.sin(phase + x * 3 + row);
        const arrival = 0.16 + z * travel + 0.055 * (2 * x / span) ** 2 + fx.rand.range(-0.012, 0.012);
        const wind = 0.22 * Math.sin(phase + 2 * x + 3 * z);
        const size = height * (0.78 + z * 0.22) * fx.rand.range(0.8, 1.16);
        const spread = Math.min(0.18, 0.4 * pitch) * fx.rand.range(0.8, 1.16);
        const life = (u: number) => smooth((u - 0.035 * z) / 0.095) * smooth((0.87 + 0.1 * z - u) / 0.17);
        for (const j of [-1, 1, 0]) {
          const angle = wind + j * fx.rand.range(0.36, 0.72);
          const length = size * (j ? fx.rand.range(0.66, 0.92) : 1);
          const pulse = (t: number) => Math.exp(-t * t);
          const rise = (u: number) => (u - arrival - 0.058) / (calm ? 0.11 : 0.058);
          const blade = (s: number, u: number) => {
            const t = rise(u) + 0.45 * (1 - s);
            const tilt = bend * (calm ? 0.28 * pulse(t) : pulse(t) - 0.23 * pulse(t - 1.85));
            const a = angle * (0.3 + 0.7 * s) + tilt * (0.24 + 0.76 * s);
            const l = length * s * life(u);
            return [
              k * (x + j * 0.028 + l * Math.sin(a)),
              k * (y + l * Math.cos(a)),
              rowZ + k * (j * 0.06 * s + l * 0.42 * Math.sin(tilt * (0.24 + 0.76 * s))),
            ] as const;
          };
          fx.ribbon({ dur, name: j ? 'leaves' : 'blades', segments: j ? 2 : 3, path: blade, head: 1, tail: 0,
            width: u => k * spread * life(u) * (j ? 0.8 : 0.95), taper: s => (1 - s) ** 1.35 * (0.72 + 2.7 * s),
            color: j < 0 ? ['secondary', 'secondary', 'primary'] : j > 0 ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', 'accent'], glow: 0 });
          if (!j) {
            fx.ribbon({ dur, name: 'crest', segments: 2, path: (s, u) => blade((1 + 2 * s) / 3, u), head: 1, tail: 0,
              width: u => k * spread * life(u) * pulse(rise(u)) * (calm ? 0.7 : 1.08),
              taper: s => (1 - s) * (0.8 + 1.8 * s), color: ['accent', 'core', 'accent'], glow: 0.34 });
          }
        }
      }
    }
    fx.sound('hit', { at: dur * 0.16, volume: 0.24, pitch: 1.6 });
    fx.sound('sweep', { at: dur * 0.18, volume: 0.37, pitch: 0.86 });
  },
});
