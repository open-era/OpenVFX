import { defineEffect, TAU } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Controls = 'radius' | 'weave' | 'turns' | 'width' | 'bindTime' | 'sparks' | 'glint';
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const wave = (s: number, turns: number, strand: number) => TAU * (s * turns + strand / 3);

// The three threads trace a figure eight in cross-section in real 3D depth. Pinch only the
// receding half at each crossing so a thread alternates over, then under.
function thread(s: number, radius: number, weave: number, turns: number, strand: number, start: number) {
  const a = start - TAU * s;
  const w = wave(s, turns, strand);
  const r = radius * (1 + weave * Math.sin(w));
  const z = radius * weave * 1.15 * Math.sin(2 * w);
  return [r * Math.cos(a), r * Math.sin(a), z] as const;
}
function crossing(s: number, turns: number, strand: number) {
  const depth = Math.sin(2 * wave(s, turns, strand));
  return 0.25 + 0.75 * smooth((depth + 0.86) / 0.61);
}

export default defineEffect({
  id: 'light.braided-gold-ring',
  title: 'Braided gold ring',
  category: 'light',
  use: 'Centre on a character receiving a ward as three golden strands weave into a glowing ring and seal with a spark.',
  find: {
    en: ['golden strands braid glowing ring', 'braided gold halo', 'interlaced threads of light', 'woven luminous circle', 'gold filaments weave a ward'],
    zh: ['金色光丝编织光环', '三股金线交织成环', '金色编织光圈', '光丝护环'],
  },
  events: ['levelup', 'pickup.powerup'],
  timing: 'once', duration: 1.65, extent: 1.85, extentMax: 2.65,
  kind: 'rings', objects: [],
  params: {
    radius: { default: 1.18, min: 0.78, max: 1.65, about: 'Distance from the centre to the middle of the braid.' },
    weave: { default: 0.115, min: 0.075, max: 0.17, about: 'How far the threads bow to either side as a share of the radius.' },
    turns: { default: 5, min: 3, max: 7, about: 'Number of complete weaving cycles around the ring.' },
    width: { default: 0.065, min: 0.043, max: 0.095, about: 'Thickness of each thread relative to the ring radius.' },
    bindTime: { default: 0.68, min: 0.42, max: 0.92, about: 'Seconds until the three leading tips meet their starting ends.' },
    sparks: { default: 26, min: 8, max: 54, about: 'How many flecks break away when the ring closes.' },
    glint: { default: 0.28, min: 0.16, max: 0.42, about: 'Reach of the star that ties the knot, relative to the radius.' },
  },
  variants: {
    moonlace: { about: 'A fine, tightly woven silver blue halo for a quiet blessing.', colors: ['#bfeaff', '#688be8', '#eaffff'], params: { turns: 7, width: 0.045, weave: 0.085, sparks: 10 }, speed: 0.84 },
    sunKnot: { about: 'Thick amber loops snap together in a shower of sparks for a stronger ward.', colors: ['#ffbe32', '#ed7021', '#fff496'], params: { turns: 3, weave: 0.16, width: 0.092, sparks: 52, bindTime: 0.45, glint: 0.4 } },
    roseBand: { about: 'A small rose and ivory braid closes without loose flecks around a marked ally.', colors: ['#ff82ad', '#be3975', '#fff4db'], params: { radius: 0.83, turns: 4, bindTime: 0.86 }, parts: { sparks: { off: true } } },
  },
  build(fx) {
    const { radius, weave, turns, width, bindTime, sparks, glint } = fx.p as Record<Controls, number>;
    const n = Math.round(turns), k = Math.sqrt(fx.intensity), r = radius * k;
    const start = Math.PI / 2 + (fx.rand.next() - 0.5) * 0.7;
    const flat = fx.look.solid > 0;
    const head = (u: number) => { const t = clamp(u * fx.duration / bindTime); return t * (1.4 - 0.4 * t); };
    const tail = (u: number) => smooth((u - 0.68) / 0.27);
    const thickness = (u: number) => r * width * (1 + (flat ? 0.14 : 0.4) * Math.exp(-(((u * fx.duration - bindTime) / 0.12) ** 2))) * (1 - smooth((u - 0.74) / 0.21));
    const ribbonEnd = fx.duration * 0.92;
    const time = (u: number) => u * ribbonEnd / fx.duration;
    if (!flat) fx.ribbon({ name: 'aureole', dur: ribbonEnd, segments: 48,
      path: s => thread(s, r, 0, n, 0, start), head: u => head(time(u)), tail: u => tail(time(u)),
      taper: () => 1, width: u => thickness(time(u)) * 4.5, alpha: u => 0.12 * (1 - smooth((u - 0.7) / 0.3)),
      color: fx.recoloured('aureole') ? 'primary' : 'gold', glow: 1 });
    const names = ['filament', 'twist', 'lace'] as const;
    const tones = ['primary', 'secondary', 'accent'] as const;
    for (let j = 0; j < 3; j++) {
      const name = names[j]!, color = fx.recoloured(name) ? tones[j]! : 'gold';
      const path = (s: number) => thread(s, r, weave, n, j, start);
      // Keep the samples on the same crossings as the free ends move.
      fx.ribbon({ name, dur: ribbonEnd, path: (s, u) => path(Math.min(head(time(u)), Math.max(tail(time(u)), s))),
        segments: 120, taper: s => crossing(s, n, j), width: u => thickness(time(u)) * 1.23,
        alpha: u => 1 - smooth((u - 0.87) / 0.13), color, glow: 0.65 });
      fx.shape(flat ? burst : glow, { name: 'tips', pos: u => path(head(u)),
        size: u => r * glint * (flat ? 0.52 : 0.85) * (1 - smooth((u * fx.duration - bindTime) / 0.15)),
        p: flat ? { spikes: 4, jitter: 0, inner: 0.26 } : {},
        color: fx.recoloured('tips') ? 'primary' : 'gold', color2: 'core', glow: 1 });
    }
    fx.shape(burst, { name: 'knot', at: bindTime, dur: 0.44, pos: thread(0, r, 0, n, 0, start),
      size: u => r * glint * 1.25 * (1 - smooth((u - 0.1) / 0.85)), color: fx.recoloured('knot') ? 'primary' : 'gold', color2: 'core',
      p: { spikes: 4, sharp: 1.8, inner: 0.24, jitter: 0 }, glow: 0.8 });
    fx.sprites({ name: 'sparks', at: bindTime, emit: 0.15, count: sparks * fx.intensity, from: { shape: 'ring', r },
      depthOffset: (p) => (p.r[3] - 0.5) * 2.4 * r * weave,
      sprite: 'mote', life: [0.28, 0.52], speed: [0.65 * k, 1.7 * k], drag: 2.4,
      size: flat ? [0.028 * k, 0.061 * k] : [0.055 * k, 0.115 * k],
      sizeOver: u => 1 - smooth((u - 0.06) / 0.9), color: fx.recoloured('sparks') ? ['core', 'accent', 'primary'] : ['core', 'gold'], glow: 0.9 });
    fx.sound('hit', { at: bindTime, volume: 0.28 });
  },
  reduced(fx) {
    const { radius, weave, turns, width, bindTime, glint } = fx.p as Record<Controls, number>;
    const r = radius * Math.sqrt(fx.intensity), n = Math.round(turns), start = Math.PI / 2;
    const names = ['filament', 'twist', 'lace'] as const;
    const tones = ['primary', 'secondary', 'accent'] as const;
    for (let j = 0; j < 3; j++) {
      const name = names[j]!;
      fx.ribbon({ name, dur: 0.93 * fx.duration, path: s => thread(s, r, weave, n, j, start), segments: 96, taper: s => crossing(s, n, j),
        width: u => 1.15 * r * width * smooth(u * 0.93 * fx.duration / bindTime) * (1 - smooth((u - 0.65) / 0.35)),
        color: fx.recoloured(name) ? tones[j]! : 'gold', glow: 0.45 });
    }
    fx.shape(burst, { name: 'knot', at: bindTime, dur: 0.46, pos: [0, r], size: u => r * glint * 0.7 * Math.sin(Math.PI * u),
      color: fx.recoloured('knot') ? 'primary' : 'gold', color2: 'core', p: { spikes: 4, jitter: 0 }, glow: 0.5 });
    fx.sound('hit', { at: bindTime, volume: 0.28 });
  },
});
