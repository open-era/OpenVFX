import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { glitterNodes } from '../../shapes/glitter-nodes.ts';

export default defineEffect({
  id: 'ambient.glitter-nodes',
  title: 'Vibrations gather glitter into lines',
  category: 'ambient',
  use: 'Centre this on a resonating surface when a tone shakes loose glitter into parallel stationary bands.',
  find: {
    en: ['vibrations gather glitter into lines', 'cymatics', 'standing wave nodal lines', 'glitter on a vibrating plate', 'resonant powder stripes'],
    zh: ['振动使亮粉排成线', '声波驻波', '振动板上的闪粉', '克拉尼图形', '共振条纹'],
  },
  events: ['hit.heavy'],
  kind: 'grains', objects: [], elemental: true,
  timing: 'once', duration: 2.4, extent: 2.2, extentMax: 2.9,
  params: {
    radius: { default: 2.1, min: 1.45, max: 2.8, about: 'Half-width of the resonating patch.' },
    lines: { default: 5, min: 3, max: 7, about: 'Number of quiet lines left by the vibration.' },
    count: { default: 32, min: 18, max: 44, about: 'Number of glitter flakes along each line.' },
    grain: { default: 0.031, min: 0.021, max: 0.044, about: 'Facet radius as a fraction of the patch radius.' },
    drive: { default: 0.72, min: 0.18, max: 1, about: 'Strength of each tremor before the flakes settle.' },
    settle: { default: 0.53, min: 0.32, max: 0.66, about: 'Fraction of the play before the central grains come to rest.' },
    spread: { default: 0.74, min: 0.5, max: 0.88, about: 'Depth of the glitter bed relative to its width.' },
  },
  variants: {
    bass: { about: 'A low note makes three heavy, widely separated rows.', params: { lines: 3, grain: 0.043, drive: 1, count: 22 }, speed: 0.8 },
    overtone: { about: 'A high note sorts fine powder into seven narrow lines.', params: { lines: 7, count: 43, grain: 0.023, settle: 0.38 }, speed: 1.2 },
    quickTap: { about: 'A short tap forms a compact strip of coarse glitter.', params: { radius: 1.5, spread: 0.52, count: 19, settle: 0.34 }, speed: 1.5 },
  },
  build(fx) {
    const { radius, lines, count, grain, drive, settle, spread } = fx.p as Record<'radius' | 'lines' | 'count' | 'grain' | 'drive' | 'settle' | 'spread', number>;
    const calm = fx.reduced ? 1 : 0;
    const rows = Math.round(lines);
    const gap = 2 * spread / rows;
    const phase = fx.rand.range(0, 6.28);
    const power = Math.sqrt(fx.intensity);
    // Release the ground layers after the last grains shrink away; leave
    // the final beat clear of geometry even on a stepped animation clock.
    const duration = fx.duration * 0.94;
    const weight = (u: number) => ease.out(clamp01(u / 0.1)) * ease.smooth(clamp01((0.96 - u) / 0.2));

    // Each string oscillates in opposition to its neighbours, damping away
    // as the glitter locks. The string lies beneath the grains on the floor.
    for (let i = 0; i < rows; i++) {
      const mid = i - 0.5 * (rows - 1);
      const span = 0.89 - 0.16 * (2 * mid / rows) ** 2;
      fx.ribbon({
        name: 'vibration', space: 'ground', dur: duration, segments: 42,
        path: (s, u) => {
          const x = (2 * s - 1) * span;
          const loose = 1 - ease.smooth(clamp01((u - 0.07 - Math.abs(x) * 0.1) / (settle - 0.07)));
          const wave = Math.sin(u * duration * 33 + phase + x * 5 + i * Math.PI);
          return [x * radius, (mid + (1 - calm) * wave * 0.35 * loose * drive) * gap * radius];
        },
        taper: s => Math.sin(s * Math.PI) ** 0.45,
        width: u => grain * radius * power * weight(u) * (0.9 - 0.46 * ease.smooth(clamp01(u / settle))),
        color: ['secondary', 'primary', 'secondary'], glow: 0.55,
      });
    }
    const facet = grain * Math.sqrt(power) * (1 + 0.39 * fx.look.solid) * Math.min(1, 28 / count);
    fx.shape(glitterNodes, {
      name: 'flakes', space: 'ground', dur: duration, size: radius,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.39,
      p: { rows, columns: Math.round(count), gap, grain: facet, phase, drive, settle, calm, weight },
    });
    // Unbound flecks skim the surface in a shallow volume on the first beat.
    for (let i = 0; i < rows; i++) {
      const x = radius * (i % 2 ? -1 : 1) * fx.rand.range(0.21, 0.6);
      const y = radius * gap * (i - (rows - 1) / 2);
      const r = radius * Math.min(0.16, gap * 0.54);
      fx.sprites({
        name: 'glints', space: 'ground', sprite: 'flare', count: Math.round(count * 0.25 * fx.intensity),
        from: { shape: 'disc', at: [x, y], r },
        flight: { from3d: { shape: 'sphere', at: [x, y, r], r }, dragZ: 5 },
        at: fx.rand.range(0, 0.16), emit: 0.25, life: [0.4, duration * settle * 0.87],
        speed: [0.04, 0.38 * drive], drag: 4,
        size: [radius * grain * 0.72, radius * grain * 2.1], sizeOver: u => Math.sin(Math.PI * u) ** 2,
        rot: [-0.5, 0.5], spin: [-1.2, 1.2], color: ['accent', 'core', 'primary'], glow: 0.75,
      });
    }
    fx.sound('hit', { at: 0.035, pitch: 0.7, volume: 0.17 });
  },
});
