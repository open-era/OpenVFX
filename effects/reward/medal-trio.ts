import { defineEffect, ease } from '../../core/index.ts';
import { medalSash, rimSpark, struckMedal } from '../../shapes/medal-trio.ts';

const unit = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

export default defineEffect({
  id: 'reward.medal-trio',
  title: 'Three medals rising in sequence',
  category: 'reward',
  use: 'Play at the centre of a results panel to award three medals one after another from left to right.',
  find: {
    en: ['three medals rising in sequence', 'staggered medal reveal', 'three star medals', 'medals pop up one by one', 'triple award ceremony'],
    zh: ['三枚奖牌依次升起', '奖章逐个弹出', '三星奖牌', '颁奖动画'],
  },
  events: ['achievement', 'reward.big', 'victory'],
  timing: 'once', duration: 2.1, extent: 2.28, extentMax: 2.95,
  kind: 'hud', objects: ['medals', 'ribbons'],
  params: {
    radius: { default: 0.61, min: 0.42, max: 0.7, about: 'Size of each medallion and its folded ribbon.' },
    gap: { default: 0.27, min: 0.12, max: 0.58, about: 'Clear space between neighbouring rims.' },
    rise: { default: 1.38, min: 0.68, max: 1.95, about: 'Vertical travel before each medal settles.' },
    interval: { default: 0.31, min: 0.18, max: 0.43, about: 'Seconds between successive medal launches.' },
    ribbon: { default: 1.12, min: 0.75, max: 1.53, about: 'Length of the striped suspension bands in medal radii.' },
    star: { default: 0.51, min: 0.34, max: 0.58, about: 'Reach of the five raised points on each medal.' },
    glints: { default: 12, min: 5, max: 26, about: 'Number of glints scattered as each medal turns face on.' },
  },
  variants: {
    podium: { about: 'A slow, broad presentation with long ribbons and a shower of glints.', params: { gap: 0.53, interval: 0.42, ribbon: 1.45, glints: 24 }, speed: 0.86 },
    compact: { about: 'A quick tightly spaced row for a small results strip.', params: { radius: 0.45, gap: 0.14, interval: 0.19, rise: 0.76, ribbon: 0.8 }, speed: 1.26 },
    platinum: { about: 'Large silver stars on cool blue enamel for an elite award.', colors: ['#cce7ff', '#234598', '#57e6fa', '#ffffff'], params: { radius: 0.69, star: 0.57, glints: 18 } },
  },
  build(fx) {
    const { radius, gap, rise, interval, ribbon, star, glints } = fx.p as Record<
      'radius' | 'gap' | 'rise' | 'interval' | 'ribbon' | 'star' | 'glints', number>;
    const calm = fx.reduced;
    const stride = 1.72 * radius + gap;
    const metal = fx.recoloured('medals') ? 'primary' : 'gold';
    for (let i = 0; i < 3; i++) {
      const at = interval * i;
      const dur = fx.duration - at - 0.08 - (2 - i) * 0.065;
      const x = (i - 1) * stride;
      const y = i === 1 ? 0.08 : -0.14;
      const yaw = calm ? 0 : fx.rand.range(0.78, 1.16) * fx.rand.sign();
      const angle = fx.rand.range(-0.09, 0.09) + (1 - i) * 0.055;
      const ascent = (t: number) => unit(t / 0.46);
      const exit = (t: number) => smooth(unit((t - dur + 0.36) / 0.36));
      const scale = (u: number) => {
        const t = u * dur;
        return radius * ease.outCubic(unit(t / 0.28)) * (1 - exit(t));
      };
      const height = (u: number) => {
        const t = u * dur;
        const a = ascent(t);
        const travel = smooth(unit(a * 1.24));
        const bounce = calm ? 0 : 0.095 * Math.sin(Math.PI * unit((a - 0.48) / 0.52)) ** 2;
        return y - rise * (calm ? 0.13 : 1) * (1 - travel) + bounce + (calm ? 0 : 0.17 * exit(t));
      };
      const roll = (u: number) => angle + yaw * 0.22 * (1 - ascent(u * dur)) ** 2;
      const offset = (u: number) => scale(u) * (0.66 + ribbon * 0.5);
      const beat = at + 0.36;
      fx.field({
        name: 'glints', at: beat, sprite: 'flare', count: glints * fx.intensity, emit: 0.09,
        from3d: { shape: 'sphere', at: [x, y, 0], r: radius * 1.06 },
        life: [0.34, 0.56], speed: calm ? [0.4, 0.8] : [1.6, 2.85], drag: 3, gravity: 1.8,
        size: [0.075, 0.144], sizeOver: u => Math.sin(Math.PI * u),
        color: ['core', 'accent', 'primary'], glow: 0.64,
      });
      fx.shape(medalSash, {
        name: 'ribbons', at, dur, color: 'secondary', color2: 'accent', color3: 'primary',
        pos: u => [x - Math.sin(roll(u)) * offset(u), height(u) + Math.cos(roll(u)) * offset(u)],
        size: [scale, u => scale(u) * 0.56 * ribbon], rot: roll,
      });
      fx.shape(struckMedal, {
        name: 'medals', at, dur, pos: u => [x, height(u)], size: scale, rot: roll,
        color: metal, color2: 'secondary', color3: 'core',
        p: {
          yaw: u => yaw * (1 - smooth(ascent(u * dur))), stamp: star,
          shine: u => calm ? -0.68 : 2.5 * unit((u * dur - 0.3) / 0.41) - 1.25,
        },
      });
      const catchAngle = fx.rand.range(0.42, 0.92);
      fx.shape(rimSpark, {
        name: 'glints', at: beat + 0.09, dur: 0.37, color: 'accent', color2: 'core',
        pos: [x + 0.81 * radius * Math.cos(catchAngle), y + 0.81 * radius * Math.sin(catchAngle)],
        size: u => radius * (calm ? 0.28 : 0.5) * Math.sin(Math.PI * u) ** 2,
        rot: u => calm ? 0 : 0.5 * u, glow: 0.38,
      });
      fx.sound('chime', { at: beat, pitch: 0.9 + 0.19 * i, volume: 0.6 });
    }
  },
});
