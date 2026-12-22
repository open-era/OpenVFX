import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { clayWax } from '../../shapes/clay-wax.ts';

export default defineEffect({
  id: 'text.clay-wax-lock', category: 'text', title: 'Clay letters locking into wax',
  use: 'Center on a document or a solved word as the clay initials press into soft sealing wax.',
  find: {
    en: ['clay letters locking into wax', 'press a monogram into sealing wax', 'clay type snapping into a wax seal', 'embossed initials'],
    zh: ['陶土字母嵌入封蜡', '火漆印章压字', '黏土字母依次落印'],
  },
  events: ['ui.confirm'], kind: 'glyph', objects: ['wax'], needs: ['text'],
  timing: 'once', duration: 1.8, extent: 2.35, extentMax: 3.45,
  params: {
    radius: { default: 2.05, min: 1.45, max: 2.65, about: 'Scale of the wax pool and the type it receives.' },
    flow: { default: 1, min: 0.25, max: 1.5, about: 'How unevenly the melted wax spills around the die.' },
    rim: { default: 0.64, min: 0.58, max: 0.69, about: 'Radius of the pressed groove relative to the pool.' },
    typeSize: { default: 0.94, min: 0.68, max: 1.04, about: 'Share of the die width filled by the clay lettering.' },
    travel: { default: 0.63, min: 0.32, max: 0.84, about: 'Distance the loose type travels in pool radii.' },
    stagger: { default: 0.39, min: 0.12, max: 0.58, about: 'Seconds between the first and last impressions.' },
    count: { default: 12, min: 5, max: 23, about: 'Number of wax beads squeezed out around the rim.' },
  },
  variants: {
    signet: { about: 'A small, quick vermilion seal with warm ivory initials.', scale: 0.8, speed: 1.3, colors: ['#e43829', '#711223', '#ffbc68', '#fff2d3'], params: { flow: 0.45, stagger: 0.15 } },
    molten: { about: 'An oversized pour of copper wax that spatters as the type sinks in.', colors: ['#ef7b29', '#7b2516', '#ffcb55', '#fff7ca'], params: { radius: 2.5, flow: 1.45, count: 22, travel: 0.8 } },
    porcelain: { about: 'Cool blue clay locks slowly into a round, finely pressed seal.', colors: ['#427bcc', '#172563', '#5de6dd', '#edffff'], params: { flow: 0.27, typeSize: 0.76, stagger: 0.55, count: 5 } },
    trophyLift: { about: 'Glossy gold wax lifts a clean engraved inscription away in reverse, like a wax rubbing taken off a trophy plate.', colors: ['#e3ae3a', '#6a4012', '#ffe08a', '#fffbe8'], reverse: true, scale: 0.95, speed: 1.08, params: { flow: 0.55, travel: 0.84, typeSize: 0.9, stagger: 0.22, count: 9 } },
  },
  build(fx) {
    const { radius, flow, rim, typeSize, travel, stagger, count } = fx.p as Record<'radius' | 'flow' | 'rim' | 'typeSize' | 'travel' | 'stagger' | 'count', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.18 : 1;
    const phase = fx.rand.range(0, Math.PI * 2);
    const glyphs = Array.from(fx.label.trim() || 'WAX');
    const widths = glyphs.map(c => /[MW@]|[^ -~]/.test(c) ? 1.42 : /[ilI !.]/.test(c) ? 0.64 : /[0-9]/.test(c) ? 0.84 : 1.06);
    const span = widths.reduce((a, b) => a + b, 0);
    const cap = R * typeSize * Math.min(0.52, 1.86 * rim / span);
    const entry = (u: number) => ease.outCubic(clamp01(u * 7));
    const exit = (u: number) => {
      const t = clamp01((u - 0.73) / 0.23);
      return 1 - t * t * (3 - 2 * t);
    };
    const first = 0.43;
    const times = glyphs.map((_, i) => first + stagger * (glyphs.length === 1 ? 0.5 : i / (glyphs.length - 1)));
    const last = times[times.length - 1]!;
    const pressure = (u: number) => {
      let pulse = 0;
      for (const at of times) {
        const t = clamp01((u * fx.duration - at) / 0.2);
        pulse = Math.max(pulse, 4 * t * (1 - t) ** 2);
      }
      return pulse * calm;
    };
    const pool = (u: number) => R * entry(u) * exit(u);
    const wide = (u: number) => pool(u) * (1 + 0.07 * pressure(u));
    const tall = (u: number) => pool(u) * (1 - 0.045 * pressure(u));
    const pour = { phase, flow, rim, pressure, polish: (u: number) => -1.4 + 2.8 * clamp01((u * fx.duration - last) / 0.48) };
    fx.shape(clayWax, {
      name: 'wax', dur: fx.duration, size: [wide, tall],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: pour,
    });
    fx.shape(clayWax, {
      name: 'wax', dur: fx.duration, size: [wide, tall],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { ...pour, collar: 1 },
    });
    let cursor = -span / 2;
    glyphs.forEach((text, i) => {
      const x = (cursor + widths[i]! / 2) * cap;
      cursor += widths[i]!;
      if (text === ' ') return;
      const hit = times[i]!;
      const twist = fx.rand.range(0.21, 0.45) * (i % 2 ? -1 : 1) * calm;
      const flight = (u: number) => 1 - ease.inCubic(clamp01((u * fx.duration - hit + 0.34) / 0.34));
      const press = (u: number) => Math.sin(Math.PI * clamp01((u * fx.duration - hit) / 0.16)) * calm;
      const height = (u: number) => cap * exit(u) * ease.outCubic(clamp01((u * fx.duration - hit + 0.42) / 0.17))
        * (1 + 0.22 * flight(u) * calm - 0.14 * press(u));
      const center = (u: number): [number, number] => [x * exit(u) - twist * flight(u) * cap * 0.32, R * travel * calm * flight(u) - 0.05 * cap * press(u)];
      const rot = (u: number) => twist * flight(u);
      fx.text({ name: 'sockets', dur: fx.duration, text, color: 'secondary', size: u => 1.12 * cap * entry(u) * exit(u), pos: u => [x * entry(u) * exit(u), -0.035 * cap * entry(u) * exit(u)] });
      fx.text({ name: 'clay', dur: fx.duration, text, color: 'accent', rot, size: u => 1.05 * height(u),
        pos: u => [center(u)[0], center(u)[1] - height(u) * (0.07 + 0.08 * flight(u))] });
      fx.text({ name: 'letters', dur: fx.duration, text, color: 'core', rot, size: height, pos: center });
    });
    fx.sprites({
      name: 'beads', sprite: 'mote', at: first, emit: stagger, count: count * fx.intensity,
      from: { shape: 'ring', r: R * 0.73 }, speed: [R * 0.8 * calm, R * 1.65 * calm], gravity: R * 1.6 * calm, drag: 3.8,
      size: [0.027 * R, 0.063 * R], sizeOver: keys([0, 0.4], [0.2, 1], [0.61, 0.85], [1, 0]), life: [0.25, 0.43],
      color: ['accent', 'primary', 'secondary'], glow: 0.08,
    });
    if (glyphs.length > 1) fx.sound('hit', { at: first, pitch: 1.35, volume: 0.36 });
    fx.sound('hit', { at: last, pitch: 0.96, volume: 0.36 });
    fx.feel({ at: last, shake: 0.055 });
    fx.signal('locked', last);
  },
});
