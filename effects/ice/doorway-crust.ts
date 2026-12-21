import { defineEffect, ease, fall, ramp } from '../../core/index.ts';
import { doorwayRime } from '../../shapes/doorway-rime.ts';

export default defineEffect({
  id: 'ice.doorway-crust',
  title: 'Ice cracking off a doorway',
  category: 'ice',
  use: 'Place at the middle of a frozen doorway when a blow breaks the ice seal and clears the passage.',
  find: {
    en: ['ice crust cracking off doorway', 'frozen door breaks open', 'shatter ice seal', 'frost falling off door frame', 'break through frozen entrance'],
    zh: ['门口冰壳碎裂脱落', '冰封的门破开', '打碎冰封入口', '门框冰块掉落'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.38, elemental: true,
  extent: 2.15, extentMax: 2.65,
  kind: 'debris', objects: ['doorframe'],
  params: {
    width: { default: 1.68, min: 1.2, max: 2.28, about: 'Clear distance between the two doorposts.' },
    grain: { default: 3.2, min: 2.2, max: 4.6, about: 'Higher values divide the ice into smaller plates.' },
    gap: { default: 0.016, min: 0.006, max: 0.034, about: 'How far the frost splits before the plates break loose.' },
    thaw: { default: 0.38, min: 0.24, max: 0.51, about: 'Seconds for the crack to reach the corners.' },
    count: { default: 24, min: 12, max: 48, about: 'Number of large chips knocked out of the seal.' },
    throwSpeed: { default: 1.65, min: 0.75, max: 2.65, about: 'Outward speed of the flying chips.' },
    thickness: { default: 0.105, min: 0.062, max: 0.15, about: 'Thickness of loose ice and of the hanging teeth.' },
  },
  variants: {
    gatehouse: { about: 'A wide gate sheds thick slabs in a slow collapse.', params: { width: 2.25, grain: 2.3, thickness: 0.145, thaw: 0.5 }, speed: 0.84 },
    splinters: { about: 'A brittle glaze breaks into a fast spray of fine crystals.', params: { grain: 4.5, count: 46, thickness: 0.068, throwSpeed: 2.55, thaw: 0.25 } },
    keyhole: { about: 'A narrow passage opens quietly with very little scatter.', params: { width: 1.24, gap: 0.03, count: 12, throwSpeed: 0.8 }, parts: { powder: { off: true } } },
    sparkleCrack: {
      about: 'A lone sheet of ice splits into fine crack lines and crumbles into a bright cloud of glowing sparkles instead of solid shards.',
      colors: ['#c9f5ff', '#6fd6ff', '#ffffff'], glow: 1.6, density: 2, speed: 1,
      params: { grain: 4.4, gap: 0.026, count: 48, throwSpeed: 2.6, thaw: 0.5 },
      parts: {
        doorframe: { off: true }, icicles: { off: true }, shards: { off: true },
        powder: { sprite: 'star', size: 3.2, glow: 3, brightness: 1.3, delay: 0.12 },
      },
    },
  },
  build(fx) {
    const { width, grain, gap, thaw, count, throwSpeed, thickness } = fx.p as Record<
      'width' | 'grain' | 'gap' | 'thaw' | 'count' | 'throwSpeed' | 'thickness', number>;
    const w = width / 2;
    const h = 1.26;
    const clear = thaw + 0.49;
    const collapse = fall(0.72, ease.out);
    const frameTime = clear + 0.29;
    const retract = (u: number) => 0.5 * (1 - collapse(u));
    // The lintel rests on two rebated posts. Keep the inside hollow as the seal gives way.
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'doorframe', dur: frameTime, segments: 2, taper: () => 1, tail: retract, head: u => 1 - retract(u),
        path: s => [side * (w + 0.09), -h - 0.08 + s * (2*h + 0.15)],
        width: u => 0.21 * collapse(u), color: 'secondary', glow: 0 });
      fx.ribbon({ name: 'doorframe', dur: frameTime, segments: 2, taper: () => 1, tail: retract, head: u => 1 - retract(u),
        path: s => [side * (w + 0.035), -h + s * (2*h)],
        width: u => 0.045 * collapse(u), color: 'accent', glow: 0 });
      for (const y of [-h, h]) {
        fx.ribbon({ name: 'doorframe', dur: frameTime, segments: 2, taper: () => 1, tail: retract, head: u => 1 - retract(u),
          path: s => [side * (w - 0.06 + s * 0.31), y],
          width: u => 0.19 * collapse(u), color: 'primary', glow: 0 });
      }
    }
    fx.ribbon({ name: 'doorframe', dur: frameTime, segments: 2, taper: () => 1, tail: retract, head: u => 1 - retract(u),
      path: s => [(2*s - 1) * (w + 0.28), h + 0.125],
      width: u => 0.18 * collapse(u), color: 'secondary', glow: 0 });
    fx.ribbon({ name: 'doorframe', dur: frameTime, segments: 2, taper: () => 1, tail: retract, head: u => 1 - retract(u),
      path: s => [(2*s - 1) * (w + 0.3), h + 0.20],
      width: u => 0.05 * collapse(u), color: 'accent', glow: 0 });
    fx.shape(doorwayRime, { name: 'crust', dur: clear, size: 1.5,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
      p: { span: w / 1.5, grain, split: gap,
        front: u => 2.05 * Math.min(1, u * clear / thaw),
        breach: u => 3.1 * Math.max(0, (u * clear - 0.76 * thaw) / (clear - 0.76 * thaw)) },
    });
    // Teeth stay attached to the lintel slightly longer than the flat sheet.
    for (let i = 0; i < 9; i++) {
      const x = w * (i - 4) * 0.22;
      const length = 0.16 + 0.28 * (0.5 + 0.5 * Math.cos(i*4.6));
      const dur = thaw + 0.27 + 0.12 * Math.abs(x / w);
      fx.ribbon({ name: 'icicles', dur, segments: 4,
        path: (s, u) => [x + s * 0.033, h + 0.05 - s * length * collapse(u)],
        width: u => thickness * 1.35 * collapse(u), taper: s => 1 - s,
        color: ['accent', 'core'], glow: 0.08 });
    }
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const band = Math.floor(i / 4);
      const x = side * w * ([0.25, 0.58, 0.71][band]! + 0.18 * Math.sin(i * 4.1));
      const y = [0.19, 0.91, -0.62][band]! + 0.23 * Math.cos(i * 2.5);
      const at = thaw * 0.8 + 0.065 + band * 0.092 + (i % 4) * 0.019;
      const from: { shape: 'point'; at: [number, number] } = { shape: 'point', at: [x, y] };
      fx.sprites({ name: 'shards', at, from, sprite: 'shard', count: count * fx.intensity / 12,
        life: [0.34, 0.61], dir: side > 0 ? 0.38 : Math.PI - 0.38, spread: 1.45,
        speed: [throwSpeed * 0.38, throwSpeed], drag: 1.3, gravity: 8, spin: [-8, 8],
        size: [thickness * 0.65, thickness * 1.27], sizeOver: fall(0.34), aspect: [1.2, 2.1],
        color: ['primary', 'accent', 'secondary'], glow: 0.08 });
      fx.sprites({ name: 'powder', at, from, sprite: 'mote', count: count * fx.intensity / 6,
        life: [0.2, 0.49], spread: Math.PI * 2, dir: 0, speed: [0.45, throwSpeed * 1.35],
        drag: 3.1, gravity: 4, size: [0.024, 0.058], sizeOver: ramp(1, 0, ease.out),
        color: ['core', 'primary', 'accent'], glow: 0.45 });
    }
    fx.feel({ at: thaw * 0.8, shake: 0.09 });
    fx.sound('hit', { at: thaw * 0.8 });
  },
});
