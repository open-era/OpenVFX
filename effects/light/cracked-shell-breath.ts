import { defineEffect, ease, keys } from '../../core/index.ts';
import { breathShell } from '../../shapes/breath-shell.ts';

type Controls = 'radius' | 'opening' | 'teeth' | 'inhale' | 'reach' | 'width' | 'arc';

export default defineEffect({
  id: 'light.cracked-shell-breath', title: 'Cracked shell breathing wave', category: 'light',
  use: 'Centre on a hatching egg or dormant pod to show a living pulse escaping through its cracks.',
  find: {
    en: ['cracked shell breathing wave', 'pulsing eggshell', 'hatching egg aura', 'breathing pod', 'light leaking through cracks'],
    zh: ['裂壳呼吸波', '蛋壳裂缝透光', '孵化脉动', '呼吸光波'],
  },
  events: ['charge.gather'], timing: 'loop', duration: 3, release: 0.65,
  kind: 'rings', objects: ['shell'], elemental: true, extent: 1.95, extentMax: 3,
  params: {
    radius: { default: 1.18, min: 0.88, max: 1.5, about: 'Scale of the shell and its surrounding wave in units.' },
    opening: { default: 0.1, min: 0.04, max: 0.145, about: 'Maximum separation of each lip in shell radii.' },
    teeth: { default: 3.6, min: 2.2, max: 5.5, about: 'Number of pointed teeth per radius on the break.' },
    inhale: { default: 0.46, min: 0.27, max: 0.65, about: 'Fraction of a breath spent swelling before the wave escapes.' },
    reach: { default: 0.8, min: 0.38, max: 1.12, about: 'Distance the wave travels beyond the shell in radii.' },
    width: { default: 0.122, min: 0.068, max: 0.195, about: 'Thickness of the exhaled bands in radii.' },
    arc: { default: 1.21, min: 0.63, max: 1.54, about: 'Half angle of each wave front in radians.' },
  },
  variants: {
    hatchling: { about: 'A small warm egg with a few wide teeth and a quick breath.', speed: 1.45, colors: ['#ffc965', '#cd5548', '#fff59a'], params: { radius: 0.9, teeth: 2.6, opening: 0.14, reach: 0.42 } },
    dormant: { about: 'A nearly closed frost pod takes a long, shallow breath.', speed: 0.68, colors: ['#77e8ec', '#375ba6', '#d3ffff'], params: { inhale: 0.62, opening: 0.045, arc: 0.8, width: 0.072 } },
    alarm: { about: 'A sharp split throws broad rings from an agitated shell.', colors: ['#ff6964', '#72265f', '#ffb637'], params: { inhale: 0.29, width: 0.15, teeth: 5.5, reach: 1.1, arc: 1.5 } },
    lampshade: {
      about: 'Golden lamplight spills in wide warm bands through a broadly split shade.',
      colors: ['#ffd700', '#a85c12', '#ffe57a', '#fff6cc'],
      glow: 1.35, speed: 0.8,
      params: { radius: 1.38, opening: 0.145, teeth: 2.6, inhale: 0.34, reach: 1.1, width: 0.195, arc: 1.42 },
      parts: {
        shell: { colors: ['#9c580f', '#381804', '#e8a72c'] },
        wave: { size: 1.34, glow: 1.35 },
        fissures: { glow: 1.5 },
      },
    },
  },
  build(fx) {
    const { radius, opening, teeth, inhale, reach, width, arc } = fx.p as Record<Controls, number>;
    const r = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.28 : 1;
    const phase = fx.rand.next() * 3;
    const tilt = (fx.rand.next() - 0.5) * 0.32;
    const beat = (u: number) => ease.smooth(u < inhale ? u / inhale : (1 - u) / (1 - inhale));
    const close = { size: keys([0, 1], [0.17, 0.96], [0.68, 0.15], [0.85, 0]) };

    // Paired wave fronts follow the two ends of the seam. A finer echo leaves each lip a beat later.
    for (const side of [-1, 1]) {
      for (const echo of [0, 1]) {
        const start = inhale * 0.8 + echo * 0.12;
        const sweep = (u: number) => Math.max(0, (u - start) / (1 - start));
        fx.ribbon({
          name: 'wave', segments: 36,
          close: { size: keys([0, 1], [0.38, 0.22], [0.55, 0]), alpha: keys([0, 1], [0.22, 0.9], [0.55, 0]) },
          path(s, u): [number, number, number] {
            const t = sweep(u);
            const angle = (2 * s - 1) * arc * (0.65 + 0.35 * ease.out(t)) + tilt * side;
            const distance = r * (0.75 + reach * calm * ease.out(t) * (1 - 0.23 * echo));
            return [side * distance * Math.cos(angle), distance * Math.sin(angle), (echo ? -0.44 : 0.44) * distance * Math.sin(angle)];
          },
          taper: s => Math.sin(Math.PI * s) ** 0.55,
          width: u => r * width * (echo ? 0.57 : 1) * Math.sin(Math.PI * sweep(u)) * (1.42 - 0.56 * sweep(u)),
          color: echo ? ['secondary', 'primary', 'secondary'] : ['primary', 'accent', 'core', 'accent', 'primary'],
          glow: 0.55,
        });
      }
    }
    const size = (u: number) => r * (0.96 + 0.09 * calm * beat(u));
    const gap = (u: number) => 0.018 + (opening - 0.018) * (0.35 + 0.65 * calm) * beat(u);
    const p = { gap, beat, phase, tilt, teeth };
    const planes = [
      { facing: [1, 0, 0] as const, seamPos: [0.014, 0, 0] as const },
      { facing: 'upright' as const, seamPos: [0, 0, 0.016] as const },
    ];
    for (const plane of planes) {
      fx.shape(breathShell, { name: 'shell', facing: plane.facing, size, close, color: 'primary', color2: 'secondary', color3: 'core', p, glow: 0 });
    }
    for (const plane of planes) {
      fx.shape(breathShell, { name: 'fissures', facing: plane.facing, pos: plane.seamPos, size, close, color: 'accent', color2: 'core', color3: 'accent', p: { ...p, seam: 1 }, glow: 0.65 });
    }
    fx.sound('rise', { volume: 0.14 });
  },
});
