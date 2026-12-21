import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { chimeGlass } from '../../shapes/chime-glass.ts';

export default defineEffect({
  id: 'destruction.glass-wind-chimes', category: 'destruction', title: 'Glass wind chimes cracking',
  use: 'Place at the clapper when a gust swings hanging glass tubes together and cracks their lower ends.',
  find: {
    en: ['glass wind chimes cracking', 'breaking windchimes', 'hanging glass tubes shattering', 'fractured crystal chimes', 'cracked wind bells'],
    zh: ['玻璃风铃开裂', '风铃碎裂', '悬挂玻璃管破碎', '水晶风铃碰撞'],
  },
  timing: 'once', duration: 1.6, events: ['hit.light', 'hit.heavy'], elemental: true,
  kind: 'branch', objects: ['hanger', 'clapper', 'tubes'], extent: 2.08, extentMax: 2.65,
  params: {
    span: { default: 1.24, min: 1, max: 1.52, about: 'Distance from the clapper to the outer suspension cords.' },
    length: { default: 1.95, min: 1.5, max: 2.28, about: 'Length of the longest hanging tube before it cracks.' },
    bore: { default: 0.206, min: 0.15, max: 0.244, about: 'Outside radius of each hollow glass tube.' },
    sway: { default: 0.15, min: 0.045, max: 0.23, about: 'Swing angle of the hanging glass in radians.' },
    interval: { default: 0.115, min: 0.065, max: 0.155, about: 'Seconds between successive breaks across the rack.' },
    depth: { default: 0.64, min: 0.45, max: 0.8, about: 'Distance down each tube where the split starts, as a fraction of its length.' },
    chips: { default: 7, min: 3, max: 12, about: 'Number of splinters knocked off each broken lip.' },
    glint: { default: 0.34, min: 0.18, max: 0.49, about: 'Radius of the brief reflection as the glass gives way.' },
  },
  variants: {
    hairline: { about: 'A slow, delicate nick at each rim for a light touch.', speed: 0.84, params: { bore: 0.15, sway: 0.055, depth: 0.79, chips: 3, glint: 0.19 } },
    squall: { about: 'A sharp gust takes half of every long tube in a spray of splinters.', params: { interval: 0.068, span: 1.5, sway: 0.225, depth: 0.46, chips: 12, length: 2.24 }, speed: 1.16 },
    seaGlass: { about: 'Short, thick green chimes break in a measured sequence.', colors: ['#3ad4be', '#18537b', '#a2ef8c', '#f1fff7'], params: { length: 1.52, bore: 0.24, interval: 0.154, span: 1.1 } },
    glassOrb: { about: 'A round pale glass orb bursts and sheds spinning shards all around it.', colors: ['#9fe8ff', '#2f6fae', '#a8e4f5', '#eafcff'], intensity: 1.5, glow: 0.85,
      params: { span: 1, length: 1.5, bore: 0.244, sway: 0.045, interval: 0.065, depth: 0.5, chips: 12, glint: 0.49 },
      parts: { hanger: { off: true }, tubes: { off: true }, cracks: { off: true }, clapper: { size: 2.8, colors: ['#9fe8ff', '#2f6fae', '#8fd8f0', '#cdefff'] }, glints: { size: 1.1 }, splinters: { size: 2.2, density: 1.2 } } },
  },
  build(fx) {
    const { span, length, bore, sway, interval, depth, chips, glint } = fx.p as Record<'span' | 'length' | 'bore' | 'sway' | 'interval' | 'depth' | 'chips' | 'glint', number>;
    const k = Math.sqrt(fx.intensity);
    const chipSize = bore * k / (1 + 0.48 * fx.look.solid);
    const motion = fx.reduced ? 0.16 : 1;
    const dur = fx.duration - 0.08;
    // Keep contiguous cords and contiguous fracture strokes in their own ribbon batches.
    const glass: (() => void)[] = [];
    const cracks: (() => void)[] = [];
    const reflections: (() => void)[] = [];
    const debris: (() => void)[] = [];
    const top = 1.17;
    const size = (u: number) => k * (1 - ease.smooth(clamp01((u - 0.71) / 0.24)));
    const swing = (u: number) => motion * sway * 1.55 * Math.sin(u * 14 - 1.1) * (1 - u);
    const pendulum = (d: number, u: number): Vec2 => [size(u) * d * Math.sin(swing(u)), size(u) * (top - d * Math.cos(swing(u)))];
    const even = () => 1;

    // The bail, pair of stays and curved rail suspend all four cords from one eye.
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'hanger', dur, segments: 3, taper: even, width: u => 0.058 * size(u), color: ['secondary', 'primary'],
        path: (s, u) => [size(u) * side * s * span * 0.86, size(u) * (1.72 - 0.49 * s)] });
    }
    fx.shape(ring, { name: 'hanger', dur, pos: u => [0, 1.8 * size(u)], size: u => 0.15 * size(u), color: 'accent', color2: 'core', p: { width: 0.31, bloom: 0 } });
    fx.ribbon({ name: 'hanger', dur, segments: 16, taper: s => 0.45 + 0.65 * Math.sin(s * Math.PI), width: u => 0.14 * size(u),
      color: ['secondary', 'accent', 'core', 'accent', 'secondary'], path: (s, u) => [(2*s-1) * (span + 0.22) * size(u), (top + 0.104 * Math.sin(Math.PI*s)) * size(u)] });
    fx.ribbon({ name: 'clapper', dur, segments: 4, taper: even, color: 'accent', width: u => size(u) * 0.038, path: (s, u) => pendulum(2.58 * s - 0.1, u) });
    fx.shape(disc, { name: 'clapper', dur, pos: u => pendulum(1.26, u), size: u => 1.35 * bore * size(u), color: 'secondary', color2: 'accent', p: { hole: -0.1, bloom: 0.12 } });
    fx.ribbon({ name: 'clapper', dur, segments: 8, taper: s => 1 - Math.abs(2 * s - 1), color: ['accent', 'primary', 'secondary'],
      path: (s, u) => pendulum(2.32 + 0.67 * s, u), width: u => 1.8 * bore * size(u) });

    for (let i = 0; i < 4; i++) {
      const outer = i === 0 || i === 3;
      const hand = i < 2 ? 1 : -1;
      const x = -hand * span * (outer ? 1 : 0.385);
      const y = top + (outer ? 0.04 : 0.09);
      const cord = (outer ? 0.56 : 0.39) + fx.rand.next() * 0.1;
      const h = length * ((outer ? 0.73 : 0.95) + 0.05 * fx.rand.next());
      const at = 0.255 + interval * i;
      const snap = at + 0.145;
      const phase = fx.rand.next() * 0.55;
      const cut = depth + (fx.rand.next() - 0.5) * 0.085;
      const angle = (u: number) => {
        const t = u * dur - at;
        const kick = Math.max(0, t) * 16;
        return motion * sway * (Math.cos(8 * t + phase) * (1-u) - hand * Math.sin(kick) * Math.exp(-0.34 * kick));
      };
      // All glass, highlights and splits share the same pivot even as the pipes recoil.
      const point = (u: number, down: number, across = 0): Vec2 => {
        const a = angle(u), c = Math.cos(a), s = Math.sin(a);
        return [size(u) * (x + down*s + across*c), size(u) * (y - down*c + across*s)];
      };
      fx.ribbon({ name: 'hanger', dur, segments: 3, taper: even, color: ['secondary', 'accent'], width: u => size(u) * 0.057,
        path: (s, u) => point(u, s * (cord + 0.06)) });
      // Reserve room for antialiasing even when the glass narrows during the exit.
      const margin = (u: number) => Math.min(0.13*k, 2*size(u));
      const pad = (u: number, r: number) => 1 + margin(u) / Math.max(0.0001, size(u)*r);
      glass.push(() => fx.shape(chimeGlass, { name: 'tubes', dur, pos: u => point(u, cord + h/2), rot: angle,
        size: [u => size(u)*bore + margin(u), u => size(u)*h/2 + margin(u)], color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
        p: { hand, depth: cut, padX: u => pad(u, bore), padY: u => pad(u, h/2),
          shine: u => Math.sin(u * 11 + phase + i), split: u => ease.outCubic(clamp01((u * dur - snap) / 0.09)) } }));

      const fracture = (s: number) => {
        const local = 2*s-1;
        return cut + 0.11*(local+1)/0.74 - 0.51821*Math.max(0, local+0.26) + 0.53206*Math.max(0, local-0.2);
      };
      const seam = (s: number, u: number) => point(u, cord + h*fracture(s), hand*bore*(2*s-1));
      const weight = (u: number) => size(u) * (1 - 0.54 * ease.out(clamp01((dur*u - snap)/0.24)));
      const breakLine = { name: 'cracks', dur, segments: 18, path: seam, taper: even,
        head: (u: number) => ease.out(clamp01((dur*u - at)/0.145)) };
      cracks.push(() => {
        fx.ribbon({ ...breakLine, color: 'secondary', width: u => 0.126 * weight(u) });
        fx.ribbon({ ...breakLine, color: ['accent', 'core', 'core', 'primary'], width: u => 0.054 * weight(u), glow: 0.42 });
        fx.ribbon({ name: 'cracks', dur, segments: 8, taper: s => 1 - 0.9*s, color: ['core', 'accent'],
          head: u => ease.out(clamp01((dur*u - at - 0.045)/0.125)), width: u => 0.054 * weight(u),
          path: (s, u) => point(u, cord + h*(fracture(0.6) - 0.23*s), hand*bore*(0.2 - 0.66*s + 0.34*Math.sin(7*s))) });
      });
      const shine = keys([0, 0], [0.26, 1], [0.52, 0.48], [1, 0]);
      reflections.push(() => fx.shape(burst, { name: 'glints', at: at + 0.045, dur: 0.25, size: u => glint * k * shine(u) * (0.7 + motion * 0.3),
        pos: u => seam(0.6, (at + 0.045 + 0.25*u)/dur), color: 'accent', color2: 'core', glow: 0.7,
        p: { spikes: 4, inner: 0.22, sharp: 1.85, jitter: 0.12 } }));
      debris.push(() => fx.sprites({ name: 'splinters', at: snap, sprite: 'shard', count: chips * fx.intensity,
        from: { shape: 'line', from: seam(0.04, snap/dur), to: seam(0.96, snap/dur) },
        life: [0.32, 0.55], gravity: 6.5*k, dir: 1.45, spread: 4.6, speed: [0.54*k*motion, 1.68*k*motion], drag: 1.7,
        rot: [-2, 2], spin: [-8*motion, 8*motion], size: [0.32*chipSize, 0.63*chipSize], aspect: [1.3, 2.65],
        sizeOver: keys([0, 0.84], [0.15, 1], [0.6, 0.82], [1, 0]), color: ['core', 'primary', 'accent', 'primary'], glow: 0.1 }));
      fx.sound('sparkle', { at, pitch: (outer ? 1.48 : 1.04) + phase*0.28, volume: 0.28 });
      fx.sound('hit', { at: snap, pitch: 1.74, volume: 0.17 });
    }
    for (const draw of [...glass, ...cracks, ...reflections, ...debris]) draw();
    fx.feel({ at: 0.4, shake: 0.045 });
  },
});
