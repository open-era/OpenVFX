import { defineEffect, ease } from '../../core/index.ts';
import { courtBasketball, courtBoards, courtCast } from '../../shapes/court-ball-stretch.ts';

const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'shadow.court-ball-stretch',
  title: 'Ball shadow stretching on court',
  category: 'shadow', kind: 'shadow', objects: ['court', 'ball'],
  use: 'Place at the foot of a stationary basketball as the light drops and its shadow stretches across the free throw line.',
  find: {
    en: ['ball shadow stretching on court', 'basketball shadow lengthens', 'low sun across hardwood', 'long cast shadow on the free throw line'],
    zh: ['球场上拉长的球影', '篮球投影变长', '木地板上的篮球阴影', '夕阳下的罚球线'],
  },
  events: ['level.start'], timing: 'once', duration: 2.4,
  center: [0.72, 0.15], extent: 2.22, extentMax: 2.85,
  params: {
    radius: { default: 0.52, min: 0.36, max: 0.66, about: 'Radius of the basketball in court units.' },
    length: { default: 2.22, min: 1.38, max: 2.94, about: 'Distance from contact to the far end of the shadow in units.' },
    depth: { default: 0.57, min: 0.38, max: 0.77, about: 'Shadow half depth as a fraction of the ball radius.' },
    angle: { default: -0.18, min: -0.3, max: 0.22, about: 'Direction of the cast on the floor in radians.' },
    travel: { default: 0.62, min: 0.34, max: 0.76, about: 'Fraction of the play spent lowering the light.' },
    boards: { default: 9, min: 6, max: 14, about: 'Number of plank courses across the visible floor.' },
    stripe: { default: 0.029, min: 0.016, max: 0.054, about: 'Paint width relative to the court half span.' },
    channel: { default: 0.044, min: 0.024, max: 0.074, about: 'Width of the recessed seams relative to the ball diameter.' },
  },
  variants: {
    sunset: { about: 'Warm sidelight draws a very long shadow over honey coloured boards.',
      colors: ['#fc9634', '#653046', '#ffecac'], params: { length: 2.94, travel: 0.74, angle: -0.23, boards: 12 }, speed: 0.72 },
    floodlit: { about: 'A high arena light throws a short broad silhouette toward the back of the key.',
      params: { length: 1.46, angle: 0.21, depth: 0.75, radius: 0.63, travel: 0.37, stripe: 0.05 }, speed: 1.3 },
    street: { about: 'A small bright ball casts a narrow shadow directly onto the game surface.',
      parts: { court: { off: true } }, params: { radius: 0.4, depth: 0.43, angle: -0.29, channel: 0.063 }, colors: ['#ef6134', '#372455', '#ffda7c'] },
    bronzeChime: { about: 'A large smooth bronze orb gleams in low sunset light while its long shadow stretches across warm boards.',
      colors: ['#d18e3f', '#4a2516', '#ffe0a0'],
      params: { radius: 0.64, length: 2.9, depth: 0.7, angle: -0.26, travel: 0.72, boards: 13, stripe: 0.038, channel: 0.026 }, speed: 0.62 },
  },
  build(fx) {
    const { radius, length, depth, angle, travel, boards, stripe, channel } = fx.p as Record<
      'radius' | 'length' | 'depth' | 'angle' | 'travel' | 'boards' | 'stripe' | 'channel', number>;
    const flat = fx.look.solid > 0 ? 1 : 0;
    const tilt = fx.rand.range(-0.78, -0.18);
    const bearing = angle + fx.rand.range(-0.028, 0.028);
    const k = Math.sqrt(fx.intensity);
    const minScale = fx.look.theme.pixel > 0 ? 0.065 : 0;
    const scale = (u: number) => {
      const envelope = smooth(u / 0.11) * smooth((0.935 - u) / 0.15);
      return envelope < minScale ? 0 : k * envelope;
    };
    const sun = (u: number) => {
      const t = smooth((u - 0.085) / travel);
      return fx.reduced ? 0.54 + 0.17 * t : t;
    };
    const reach = (u: number) => 1.16 * radius + (length - 1.16 * radius) * sun(u);
    const heel = radius * 0.54;
    const offset = (u: number) => (reach(u) - heel) * 0.5 * scale(u);
    const span = 2.22 + 0.82 * Math.max(0, length - 2.22);
    fx.shape(courtBoards, {
      name: 'court', space: 'ground', pos: u => [0.72 * scale(u), 0],
      size: [u => span * scale(u), u => 0.51 * span * scale(u)], glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { rows: Math.round(boards), stripe, sun, grain: fx.rand.range(1, 17) },
    });
    // Leave a transparent margin around both casts for the soft edge.
    const castScale = (u: number) => scale(u) * 1.25;
    // Only the far pole moves. The near pole stays inside the contact patch.
    fx.shape(courtCast, {
      name: 'shadow', space: 'ground', rot: bearing, glow: 0,
      pos: u => [Math.cos(bearing) * offset(u), Math.sin(bearing) * offset(u)],
      size: [u => (reach(u) + heel) * 0.54 * castScale(u), u => radius * depth * (1 + 0.16 * sun(u)) * castScale(u)],
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { flat, blur: u => 0.065 + 0.18 * sun(u), shade: 0.22, tint: fx.recoloured('shadow', true) ? 1 : 0 },
    });
    fx.shape(courtCast, {
      name: 'contact', space: 'ground', glow: 0,
      size: [u => radius * 0.85 * castScale(u), u => radius * depth * 0.63 * castScale(u)],
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { flat, blur: 0.12, shade: 0.085, tint: fx.recoloured('contact', true) ? 1 : 0 },
    });
    fx.shape(courtBasketball, {
      name: 'ball', glow: 0, pos: u => [0, radius * scale(u)], size: u => radius * scale(u) / 0.93,
      color: 'primary', color2: 'secondary', color3: 'accent', p: { tilt, sun, flat, channel },
    });
    fx.sound('sweep', { at: 0.21, volume: 0.14, pitch: 0.72 });
  },
});
