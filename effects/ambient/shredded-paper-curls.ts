import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';

// Distance travelled from rest with linear air resistance, in terminal-speed units.
function glide(t: number): number {
  return t - (1 - Math.exp(-3.8 * t)) / 3.8;
}

export default defineEffect({
  id: 'ambient.shredded-paper-curls',
  title: 'Falling shredded paper curls',
  category: 'ambient',
  use: 'Place at the centre of the fall when a shredder spills long curled strips or a bundle of cut paper scatters overhead.',
  find: {
    en: ['shredded paper curls falling', 'paper shredder', 'curled paper strips', 'falling paper shreds', 'paper spirals', 'ticker tape shower'],
    zh: ['卷曲的碎纸条飘落', '碎纸机', '碎纸条', '纸卷飘落', '螺旋纸带', '纸条雨'],
  },
  events: ['victory'],
  timing: 'once',
  duration: 3,
  extent: 3.8,
  extentMax: 5,
  kind: 'strips',
  objects: [],
  params: {
    count: { default: 16, min: 9, max: 22, about: 'Number of paper strips released in the shower.' },
    spread: { default: 5.6, min: 2.8, max: 7, about: 'Width of the opening that scatters the shreds, in units.' },
    length: { default: 1.77, min: 1.05, max: 2.1, about: 'End-to-end length of a full curl in units.' },
    width: { default: 0.185, min: 0.13, max: 0.24, about: 'Width of the paper where its broad face turns towards the viewer.' },
    curl: { default: 0.21, min: 0.12, max: 0.32, about: 'Radius in units of each turn made by the paper.' },
    turns: { default: 1.8, min: 1, max: 2.65, about: 'Number of coils along a typical strip.' },
    sway: { default: 0.34, min: 0, max: 0.65, about: 'Sideways drift in units, with 0 for no rocking or drift.' },
    flutter: { default: 1, min: 0.4, max: 1.7, about: 'How quickly the shreds rock and twist during descent.' },
  },
  variants: {
    newsprint: {
      about: 'A narrow spill of closely cut newsprint with long loose bends.',
      colors: ['#e9dfc9', '#786d64', '#bbb6ab', '#fff8e6'],
      params: { count: 20, spread: 3.8, turns: 1.1, width: 0.13, curl: 0.14 },
    },
    corkscrews: {
      about: 'A few broad, tightly wound paper coils drift slowly apart.',
      speed: 0.8, params: { count: 12, turns: 2.55, length: 2, width: 0.19, curl: 0.3, sway: 0.52 },
    },
    parade: {
      about: 'A wide flurry of short bright ticker tape tumbles across the street.',
      colors: ['#f04d50', '#3867bb', '#ffc544', '#fff1e2'],
      params: { count: 22, spread: 7, length: 1.14, flutter: 1.6, sway: 0.6, turns: 1.36 },
    },
  },
  build(fx) {
    const { count, spread, length, width, curl, turns, sway, flutter } = fx.p as Record<
      'count' | 'spread' | 'length' | 'width' | 'curl' | 'turns' | 'sway' | 'flutter', number>;
    const { gravity, wind, lift, floor, theme } = fx.look;
    const calm = fx.reduced;
    const n = Math.max(6, Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.6 : 1)));
    const drift = sway * (calm ? 0.22 : 1);
    const rate = flutter * (calm ? 0.24 : 1);
    const depthNames = ['fineShreds', 'looseStrips', 'wideCurls'] as const;
    const faces = ['primary', 'accent', 'core'] as const;
    const fall = gravity * (calm ? 0.52 : 1) - lift * 0.09;
    const travel = Math.min(1, Math.abs(fall));
    const up = fall < 0 ? -1 : 1;

    // Interleave the three depths across the opening, drawing the widest cuts last.
    for (let depth = 0; depth < 3; depth++) {
      for (let i = depth; i < n; i += 3) {
        const lane = (i + 0.14 + 0.72 * fx.rand.next()) / n - 0.5;
        const x = lane * spread;
        const y = (fx.rand.next() - 0.5) * 4 * (1 - travel) + up * travel * (2.2 + 0.48 * fx.rand.next());
        // Separate neighbouring cuts in time so the long ends don't arrive as a single curtain.
        const at = i === 0 ? 0 : 1.15 * ((i * 0.618 + 0.24 * fx.rand.next()) % 1);
        const dur = Math.min(2.95 - at, 1.9 + 0.42 * fx.rand.next() - 0.16 * depth);
        const scale = 0.62 + depth * 0.17 + 0.2 * fx.rand.next();
        const span = length * scale;
        const radius = curl * scale * (0.78 + 0.42 * fx.rand.next()) * Math.min(1, length / 1.55);
        const cycles = turns * (0.72 + 0.5 * fx.rand.next()) * Math.min(1, length / 1.7);
        const phase = TAU * fx.rand.next();
        const hand = fx.rand.next() < 0.5 ? -1 : 1;
        const beat = rate * TAU * (1.06 + 0.75 * fx.rand.next());
        const tilt = (fx.rand.next() - 0.5) * 0.84;
        const face = faces[(i + Math.floor(i / 3)) % 3]!;
        const paint: Role[] = [];
        // Put the edge-on pinches at the boundaries of successive light and shaded faces.
        const angle = (s: number) => phase + TAU * cycles * s + 0.38 * Math.sin(s * TAU + phase);
        // The narrow back row needs fewer samples per turn than a broad foreground curl.
        const segments = Math.min(18 + 3 * depth, Math.ceil((8 + depth) * cycles) + 2);
        for (let j = 0; j <= segments; j++) {
          const z = Math.cos(angle(j / segments));
          paint.push(z < -0.24 ? 'secondary' : z > 0.97 ? 'core' : face);
        }
        const breadth = width * scale * (theme.pixel > 0 ? 1.16 : 1);
        fx.ribbon({
          name: depthNames[depth]!, at, dur, segments, head: 1, tail: 0,
          color: paint, glow: 0, alpha: 1,
          width: u => breadth * ease.smooth(clamp01(u * 8)) * ease.smooth(clamp01((1 - u) * 6)),
          taper: s => 0.48 + 0.52 * Math.abs(Math.cos(angle(s))),
          path: (s, u) => {
            const t = u * dur;
            const d = glide(t);
            const rock = phase + beat * u;
            const bend = angle(s) + 0.32 * Math.sin(rock + s * 2);
            const lean = tilt + drift * Math.sin(rock);
            const across = hand * radius * Math.sin(bend);
            const along = (0.5 - s) * span + Math.min(radius * 0.46, span * 0.11 / cycles) * Math.cos(bend);
            const cx = x + drift * Math.cos(rock) + wind * d / 3.8;
            const cy = y - 5.1 * fall * d / glide(dur);
            return [cx + across * Math.cos(lean) - along * Math.sin(lean),
              Math.max(floor?.y ?? -Infinity, cy + along * Math.cos(lean) + across * Math.sin(lean))];
          },
        });
      }
    }
    fx.sound('rain', { volume: 0.12, pitch: 1.45 });
  },
});
