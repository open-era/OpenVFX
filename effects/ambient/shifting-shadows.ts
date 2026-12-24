import { defineEffect } from '../../core/index.ts';
import { frondShade } from '../../shapes/frond-shade.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function cast(fx: Builder, motion: number) {
  const { reach, breadth, sway, spacing, blade, curl, softness } = fx.p as Record<'reach' | 'breadth' | 'sway' | 'spacing' | 'blade' | 'curl' | 'softness', number>;
  const size = reach * Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(0, 1) * Math.PI * 2;
  const parts = ['farShade', 'nearShade', 'crossShade'] as const;
  const roles = ['secondary', 'primary', 'accent'] as const;
  parts.forEach((name, i) => {
    const side = i - 1;
    const start = phase + i * 2.1 + fx.rand.range(0, 1) * 0.45;
    const waved = (u: number) => Math.sin(2 * Math.PI * u + start);
    const tinted = fx.recoloured(name);
    fx.shape(frondShade, {
      name, space: 'ground', dur: 6, size: size * [1, 0.92, 0.97][i]!,
      color: fx.recoloured(name, true) ? 'primary' : roles[i]!, color2: tinted ? roles[i]! : 'dark',
      glow: 0, close: { size: u => Math.max(0, 1 - u * 1.2) ** 2 },
      p: {
        root: side * spacing,
        angle: u => -side * spacing * 0.77 + motion * sway * waved(u),
        bend: u => curl * Math.cos(start + 0.45) + motion * sway * 0.35 * Math.cos(4 * Math.PI * u + start),
        phase: start, breadth, blade, blur: softness,
        weight: flat ? 1 : 0.74, tint: tinted ? 1 : [0.21, 0.15, 0.1][i]!,
      },
    });
  });
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.14 });
}

export default defineEffect({
  id: 'ambient.shifting-shadows',
  title: 'Shifting shadows',
  category: 'ambient',
  use: 'Lay overlapping palm shadows on the ground beneath a canopy as a breeze shifts the shade.',
  find: {
    en: ['overlapping dark shadows shifting', 'swaying palm shadows', 'moving leaf shadows', 'shifting shade', 'dappled ground shadow'],
    zh: ['重叠移动的暗影', '摇曳的棕榈叶影', '地面树影', '斑驳树荫'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.6,
  extent: 2.6, extentMax: 3.65,
  kind: 'shadow', objects: [],
  params: {
    reach: { default: 2.65, min: 1.7, max: 3.8, about: 'Length scale of the shadows cast across the ground.' },
    breadth: { default: 0.94, min: 0.6, max: 1.18, about: 'How far the leaflets spread from the spine.' },
    sway: { default: 0.21, min: 0.05, max: 0.31, about: 'Angle swept by each independently moving shadow.' },
    spacing: { default: 0.41, min: 0.22, max: 0.53, about: 'Distance between the three stems at the edge of the shade.' },
    blade: { default: 0.91, min: 0.65, max: 1.23, about: 'Width of the individual fingers of shade.' },
    curl: { default: 0.13, min: 0.035, max: 0.22, about: 'Bow of each shadow along its length.' },
    softness: { default: 1, min: 0.4, max: 2, about: 'Width of the soft shadow rim near the tips.' },
  },
  variants: {
    afternoon: {
      about: 'A single long shadow drifts slowly over the ground in low afternoon light.',
      speed: 0.42, stretch: [1.4, 0.84], colors: ['#574258', '#39334c', '#5b4656'],
      params: { reach: 3.3, breadth: 0.86, blade: 1.22, sway: 0.28, softness: 1.7 },
      parts: { farShade: { off: true }, crossShade: { off: true } },
    },
    thicket: {
      about: 'Wide, densely overlapping leaves shade a sheltered spot under a thick canopy.',
      params: { breadth: 1.18, blade: 1.2, spacing: 0.28, reach: 2.1, sway: 0.08 },
    },
    gust: {
      about: 'Narrow strips of shade swing apart quickly in a gust of wind.',
      speed: 1.65, params: { sway: 0.31, spacing: 0.5, curl: 0.18, breadth: 0.71, blade: 0.73 },
    },
    curtain: {
      about: 'Leaf shadows turn steadily over a cool surface like silhouettes cast across a sheer curtain.',
      spin: 0.85, colors: ['#465064', '#2c3445', '#55617a'],
      params: { sway: 0.07, breadth: 0.72, blade: 0.82, curl: 0.16, spacing: 0.36, reach: 2.85, softness: 0.75 },
      parts: {
        farShade: { rotation: 2.094, offset: [-0.2, 0.18] },
        crossShade: { rotation: -2.094, offset: [-0.2, -0.18] },
      },
    },
    glowCurtain: {
      about: 'A hanging curtain of pale glowing fronds drifts slowly across the ground.',
      colors: ['#f2fff9', '#86f2d4', '#c4ffe9'],
      speed: 0.4, spin: 0.03,
      params: { reach: 2.8, breadth: 0.92, blade: 1, curl: 0.14, spacing: 0.22, sway: 0.16, softness: 2 },
      parts: {
        farShade: { rotation: -1.7402, offset: [-0.38, 0.16] },
        nearShade: { rotation: -1.5708, offset: [0, -0.02] },
        crossShade: { rotation: -1.4014, offset: [0.38, -0.14] },
      },
    },
  },
  build(fx) { cast(fx, 1); },
  reduced(fx) { cast(fx, 0.12); },
});
