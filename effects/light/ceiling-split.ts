import { defineEffect, ease, keys } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { splitLip } from '../../shapes/ceiling-split.ts';

type Controls = 'span' | 'height' | 'opening' | 'splitTime' | 'splay' | 'dust' | 'spill' | 'brightness';

function progress(u: number, start: number, end: number) {
  return ease.smooth(Math.max(0, Math.min(1, (u - start) / (end - start))));
}

export default defineEffect({
  id: 'light.ceiling-split', title: 'Light through a splitting ceiling', category: 'light',
  use: 'Place on the floor below a failing roof as the first cracks let shafts of light into the room.',
  find: {
    en: ['light leaking through splitting ceiling', 'ceiling cracks open', 'sunbeams through a broken roof', 'light pouring through a widening fissure', 'dust in shafts of daylight'],
    zh: ['天花板开裂漏光', '屋顶裂开透光', '阳光穿过屋顶裂缝', '裂隙光束', '光柱中的落尘'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.4,
  kind: 'lightcast', objects: [], center: [0, 1.25], extent: 1.86, extentMax: 2.5,
  params: {
    span: { default: 1.42, min: 0.86, max: 1.98, about: 'Distance the break propagates to either side.' },
    height: { default: 2.58, min: 1.96, max: 3.18, about: 'Height of the cracked ceiling above the lit floor.' },
    opening: { default: 0.23, min: 0.08, max: 0.39, about: 'Angle the two jagged edges pull apart in radians.' },
    splitTime: { default: 0.78, min: 0.42, max: 1.1, about: 'Seconds for the fracture to reach both tips.' },
    splay: { default: 0.32, min: 0.08, max: 0.56, about: 'Outward cast of the shafts at floor level.' },
    dust: { default: 49, min: 12, max: 96, about: 'Number of grains shaken loose into the light.' },
    spill: { default: 0.46, min: 0.26, max: 0.68, about: 'Radius of each patch of reflected light.' },
    brightness: { default: 0.74, min: 0.38, max: 1, about: 'Strength of the light transmitted through the split.' },
  },
  variants: {
    hairline: { about: 'A fine cold leak slowly spreads across a quiet room.', colors: ['#94dafa', '#4269ae', '#badcfa', '#f1ffff'], params: { opening: 0.09, splitTime: 1.08, splay: 0.12, dust: 16, spill: 0.3, brightness: 0.46 } },
    sunbreak: { about: 'A broad burst of amber sunlight breaks through a dusty roof.', colors: ['#ffbf51', '#c3602e', '#ffe785', '#fffbe0'], params: { span: 1.84, opening: 0.35, dust: 91, splitTime: 0.46, spill: 0.62, brightness: 0.97 } },
    vault: { about: 'Tall violet rays fan across the floor below a narrow vault.', colors: ['#ba8eff', '#5235ba', '#60edff', '#f7eeff'], params: { height: 3.15, span: 0.97, splay: 0.55, opening: 0.29, spill: 0.34 } },
  },
  build(fx) {
    const { span, height, opening, splitTime, splay, dust, spill, brightness } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const split = splitTime / 2.4;
    const end = (u: number) => 1 - progress(u, 0.68, 0.94);
    const advance = (u: number) => progress(u, 0, split);
    const widen = (u: number) => progress(u, split * 0.3, split + 0.16);
    const angle = fx.rand.range(-0.085, 0.085);
    const plane = height * 0.915;
    const skew = fx.rand.range(-0.09, 0.09);

    // The two banks shear apart in the ceiling plane. Each has branches and a broken, raised lip.
    for (const side of [-1, 1]) {
      const yaw = angle + (side < 0 ? Math.PI : 0);
      const length = span * fx.rand.range(0.89, 1.02);
      for (const bank of [-1, 1]) {
        fx.mesh({
          name: 'fracture', geometry: 'cracks', pos: [0, 0, height], variation: 0,
          rot: u => yaw + bank * opening * widen(u), tilt: bank * 0.055,
          size: u => length * advance(u) * end(u),
          color: bank > 0 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
          rim: 0.7, emissive: brightness,
          fallback: { shape: splitLip, spec: {
            pos: [side * length * 0.5, plane], size: [length * 0.5, 0.27],
            color: 'core', color2: bank > 0 ? 'accent' : 'primary', glow: 0.76,
            p: { side, bank, phase: length, gap: u => opening * 1.6 * widen(u), reach: u => advance(u) * end(u) },
          } },
        });
      }
    }

    const pool = (u: number) => progress(u, split * 0.4, split + 0.08) * (1 - progress(u, 0.62, 0.87));
    fx.shape(flat ? disc : glow, {
      name: 'spill', space: 'ground', pos: [0.15 + skew, skew], rot: angle,
      size: [u => (span * 0.66 + spill + splay * 0.5) * pool(u), u => spill * 0.65 * pool(u)],
      color: 'secondary', color2: 'primary', glow: 0.5,
      alpha: flat ? 1 : u => brightness * pool(u),
      p: flat ? { radius: 0.9, hole: -0.1 } : { power: 1.6 },
    });
    // Each cone runs from the pool back to a different depth along the break.
    for (const i of [0, -2, 2]) {
      const station = Math.abs(i) * 0.255 + (i ? fx.rand.range(-0.065, 0.065) : 0);
      const x = Math.sign(i) * station * span;
      const depth = x * angle + opening * fx.rand.range(-0.36, 0.36) + skew;
      const dx = i * splay * 0.35 + 0.15 + skew;
      const floorX = x + dx;
      const start = split * (station + 0.07) + fx.rand.range(0, 0.035);
      const lit = (u: number) => progress(u, start, start + 0.15) * (1 - progress(u, 0.68 - station * 0.1, 0.88 - station * 0.13));
      const weight = (1 - station * 0.6) * brightness;
      if (!flat) fx.mesh({
        name: 'rays', geometry: 'spikes', pos: [floorX, depth, 0], dur: 2.16,
        size: Math.hypot(height, dx), tilt: -Math.atan2(dx, height), variation: 0,
        color: i ? 'secondary' : 'accent', color2: 'secondary', color3: 'primary',
        alpha: u => lit(u * 0.9) * weight * 0.2, emissive: 0.86, rim: 0.12,
        fallback: 'none',
      });
      const cut = (i === 0 ? 1.48 : i === 2 ? 0.82 : 1.07) * fx.rand.range(0.85, 1.13);
      fx.ribbon({
        name: 'rays', dur: 2.16, segments: 12, path: s => [x + dx * s, plane * (1 - s)],
        width: u => (0.07 + opening * 0.78) * cut * k * lit(u * 0.9) * (0.5 + 0.5 * widen(u * 0.9)) * (0.55 + brightness * 0.55),
        taper: s => (0.32 + s * 1.35) * (1 - progress(s, 0.64, 1)),
        color: i ? ['core', 'primary', 'secondary', 'secondary'] : ['core', 'accent', 'accent', 'primary'],
        alpha: flat ? 1 : 0.66 * weight, glow: 0.74,
      });
      fx.field({
        name: 'dust', sprite: 'mote', at: start * 2.4, count: dust * fx.intensity / 3,
        emit: 0.37, life: [0.67, 1.13], from3d: { shape: 'box', at: [x, plane - 0.06, depth], w: span * 0.28, h: 0.11, d: opening * 1.8 },
        speed: [0.06, 0.39], dir: i < 0 ? Math.PI : 0, spread: 1.7, gravity: 3.8, drag: 0.68,
        flow: { strength: 0.12, z: 0.25, scale: 0.32 }, dragZ: 1.2,
        size: [0.021, 0.054], sizeOver: keys([0, 0], [0.16, 1], [0.6, 0.8], [1, 0]),
        color: ['core', 'accent', 'secondary'], glow: 0.55,
      });
    }
    // The bloom is confined to the fracture; only the transmitted light reaches the floor.
    fx.shape(flat ? disc : glow, {
      name: 'seam', pos: [0, plane], size: [u => span * (flat ? 0.71 : 1.05) * advance(u) * end(u), u => (flat ? 0.06 : 0.17 + opening) * end(u)],
      color: 'primary', color2: 'core', alpha: flat ? 1 : u => brightness * 0.78 * widen(u) * end(u), glow: 0.88,
      p: flat ? { radius: 0.91, hole: -0.1 } : { power: 2 },
    });
    fx.light({ name: 'spill', color: 'accent', pos: [0, 0.26], radius: span + spill,
      intensity: u => brightness * 1.28 * widen(u) * end(u) });
    fx.feel({ at: splitTime * 0.33, shake: 0.085 });
    fx.sound('hit', { at: 0.03, pitch: 0.62, volume: 0.4 });
    fx.sound('sparkle', { at: splitTime * 0.56, pitch: 0.74, volume: 0.12 });
  },
});
