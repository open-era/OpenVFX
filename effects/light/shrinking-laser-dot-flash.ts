import { defineEffect } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.shrinking-laser-dot-flash',
  title: 'Shrinking laser dot flash',
  category: 'light',
  use: 'Play at the sight contact point when a laser locks on, flashing once and tightening to a pinprick before it goes dark.',
  find: {
    en: ['shrinking laser dot flash', 'laser spot contracts', 'laser sight blink', 'target lock pinpoint flash', 'collapsing laser glint'],
    zh: ['收缩的激光点闪光', '激光光斑缩小', '瞄准点闪烁', '锁定目标闪光'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 0.44,
  extent: 0.94,
  extentMax: 1.65,
  kind: 'glow',
  objects: [],
  params: {
    radius: { default: 0.34, min: 0.21, max: 0.46, about: 'Starting radius of the laser spot in world units.' },
    focus: { default: 1.55, min: 0.85, max: 2.5, about: 'How quickly the spot tightens toward its final pinpoint.' },
    center: { default: 0.51, min: 0.28, max: 0.72, about: 'Share of the spot radius filled by the hot center.' },
    spread: { default: 1.65, min: 1.44, max: 2.45, about: 'Starting distance of the closing rim in spot radii.' },
    reach: { default: 2.55, min: 1.65, max: 3.35, about: 'Half length of the reflected glint in spot radii.' },
    width: { default: 0.43, min: 0.16, max: 0.58, about: 'Thickness of the glint relative to the spot radius.' },
    glintTime: { default: 0.18, min: 0.12, max: 0.26, about: 'Seconds until the glint retracts into the spot.' },
  },
  variants: {
    redSight: { about: 'A fast red blink with a narrow glint for a precision sight.', colors: ['#ff241c', '#b01027', '#ff7552', '#fff4e5'], speed: 1.24, params: { radius: 0.26, width: 0.18, focus: 2.1 } },
    scanner: { about: 'A wide green reflection and a slow closing rim mark a completed scan.', colors: ['#40ff96', '#038779', '#c2fd56', '#eefff1'], speed: 0.8, params: { reach: 3.3, spread: 2.4, glintTime: 0.25, focus: 1.1 } },
    pinprick: { about: 'A compact dot with no surrounding ring for a crowded aiming display.', parts: { rim: { off: true } }, params: { radius: 0.22, center: 0.67, reach: 1.8, glintTime: 0.13 } },
    thermostatNight: {
      about: 'A warm amber thermostat light shrinks to a tiny point and goes dark as night mode begins.',
      colors: ['#ce7428', '#71311a', '#ef973e', '#ffcc80'], speed: 0.42, glow: 0.22,
      parts: { glint: { off: true }, rim: { off: true } },
      params: { radius: 0.24, focus: 1.45, center: 0.6, spread: 1.46 },
    },
    tripwire: {
      about: 'A long thin red security beam snaps across a wide red alarm ring when a tripwire is crossed.',
      colors: ['#ff3030', '#8e1119', '#ff7a60', '#fff0e4'], speed: 0.9, glow: 1.35,
      parts: { glint: { glow: 1.45 }, rim: { glow: 1.45, size: 1.1, brightness: 1.08 }, pin: { glow: 1.4 } },
      params: { radius: 0.42, focus: 0.95, center: 0.42, spread: 2.45, reach: 3.3, width: 0.24, glintTime: 0.26 },
    },
  },
  reduced(fx) {
    const { radius, center } = fx.p as Record<'radius' | 'center', number>;
    const r = radius * Math.sqrt(fx.intensity) * fx.rand.range(0.65, 0.72);
    const size = (u: number) => r * (1 - u * u) ** 1.6;
    fx.shape(disc, {
      name: 'dot', dur: 0.4, size: u => size(u) / 0.75, color: 'secondary', color2: 'primary',
      p: { radius: 0.75, hole: -0.24, bloom: 0.35 },
    });
    fx.shape(disc, {
      name: 'pin', dur: 0.4, size: u => size(u) * center / 0.75, color: 'accent', color2: 'core',
      p: { radius: 0.75, hole: -0.24, bloom: 0 },
    });
    fx.sound('hit', { pitch: 1.65, volume: 0.18 });
  },
  build(fx) {
    const { radius, focus, center, spread, reach, width, glintTime } = fx.p as Record<
      'radius' | 'focus' | 'center' | 'spread' | 'reach' | 'width' | 'glintTime', number>;
    const r = radius * Math.sqrt(fx.intensity) * fx.rand.range(0.95, 1.05);
    const angle = fx.rand.range(-0.17, 0.17);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const flat = fx.look.solid > 0;
    const dur = 0.4;
    // Keep a pinpoint after the outer light has gone, then close it by size.
    const spot = (u: number) => r * (0.18 + 0.82 * (1 - u) ** focus) * Math.min(1, (1 - u) / 0.22);
    if (!flat) {
      fx.shape(glow, {
        name: 'spill', dur, color: 'secondary', color2: 'primary', glow: 0.78,
        size: u => spot(u) * (spread + 0.8), alpha: u => 0.9 * (1 - u), p: { power: 1.5 },
      });
    } else {
      fx.shape(disc, {
        name: 'spill', dur, color: 'secondary', color2: 'primary', glow: 0,
        size: u => spot(u) * 1.38, p: { radius: 0.8, hole: -0.2, bloom: 0 },
      });
    }
    fx.shape(ring, {
      name: 'rim', dur: 0.26, color: 'secondary', color2: 'primary', glow: 0.42,
      size: u => r * spread * (1 - u) ** 1.3 / 0.8,
      p: { radius: 0.8, width: u => 0.065 + 0.08 * u, bloom: 0.42 },
    });
    fx.ribbon({
      name: 'glint', dur: glintTime, color: ['primary', 'accent', 'primary'], glow: 0.55,
      path: (s, u) => {
        const distance = (2 * s - 1) * r * reach * (1 - u * u) * (1 - u) ** (0.25 * focus);
        return [distance * dx, distance * dy];
      },
      width: u => r * width * (1 - u * u), taper: s => 1 - Math.abs(2 * s - 1) ** 1.5,
    });
    fx.shape(disc, {
      name: 'dot', dur, size: u => spot(u) / 0.76, color: 'primary', color2: 'accent', glow: 0.2,
      p: { radius: 0.76, hole: -0.24, bloom: 0.65 },
    });
    fx.shape(disc, {
      name: 'pin', dur, size: u => spot(u) * center * (1 + 0.25 * u) / 0.78,
      color: 'accent', color2: fx.recoloured('pin', true) ? 'primary' : 'core', glow: 0.35,
      p: { radius: 0.78, hole: -0.24, bloom: 0.38 },
    });
    fx.sound('hit', { pitch: 1.65, volume: 0.18 });
  },
});
