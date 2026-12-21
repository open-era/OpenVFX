import { defineEffect, ease, keys } from '../../core/index.ts';
import { votiveBust } from '../../shapes/votive-bust.ts';

export default defineEffect({
  id: 'destruction.statue-afterimages',
  title: 'Crumbling statue afterimages',
  category: 'destruction',
  use: 'Play at the centre of a shattered shrine statue to leave its airborne likenesses hovering over falling stone.',
  find: {
    en: ['crumbling statue leaves floating afterimages', 'stone guardian falls apart', 'ghost copies above rubble', 'shattered idol echoes', 'haunted bust disintegrates'],
    zh: ['雕像崩塌留下悬浮残影', '石像碎裂', '神像幻影', '石雕化为碎石', '漂浮的重影'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.45,
  extent: 2.48, extentMax: 3.25, kind: 'echo', objects: ['statue'], elemental: true,
  params: {
    radius: { default: 1.42, min: 1.05, max: 1.72, about: 'Size of the carved bust and its impressions.' },
    crumble: { default: 0.85, min: 0.6, max: 1.14, about: 'Seconds from the first fracture until the base gives way.' },
    spread: { default: 1.34, min: 0.96, max: 1.7, about: 'Sideways drift of the two outer images.' },
    height: { default: 0.87, min: 0.48, max: 1.32, about: 'Height of the central image above the broken statue.' },
    linger: { default: 0.54, min: 0.32, max: 0.69, about: 'Fraction of the floating interval before the echoes unravel.' },
    chips: { default: 52, min: 22, max: 86, about: 'Number of stone flakes torn free from the courses.' },
    scatter: { default: 1.6, min: 0.75, max: 2.54, about: 'Outward speed of tumbling fragments.' },
  },
  variants: {
    jade: { about: 'A jade guardian breaks slowly under three close, pale green impressions.', colors: ['#53cc94', '#145461', '#fff3ae'], params: { spread: 1.03, crumble: 1.14, scatter: 0.84, linger: 0.68 }, speed: 0.85 },
    sundering: { about: 'An abrupt gilded collapse hurls a dense shower of stone beneath widely spaced ghosts.', colors: ['#ffa24b', '#99413b', '#fff3a2'], params: { chips: 84, scatter: 2.45, spread: 1.69, height: 0.56, crumble: 0.61 }, speed: 1.23 },
    ascension: { about: 'A small violet idol leaves high silver echoes and very little debris.', colors: ['#9971ee', '#433685', '#a8f7ff'], params: { radius: 1.08, height: 1.32, linger: 0.66, chips: 22 }, parts: { dust: { off: true } } },
  },
  build(fx) {
    const { radius, crumble, spread, height, linger, chips, scatter } = fx.p as Record<
      'radius' | 'crumble' | 'spread' | 'height' | 'linger' | 'chips' | 'scatter', number>;
    const salt = fx.rand.next() * 11;
    const handed = fx.rand.next() < 0.5 ? -1 : 1;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const start = 0.16;
    const base = -0.26;
    // Two displaced impressions detach first; the last one hangs on the centre line.
    for (const side of [-handed, handed, 0]) {
      const outer = side !== 0;
      const phase = fx.rand.next() * 6.28;
      const at = start + crumble * (outer ? (side === handed ? 0.24 : 0.12) : 0.32);
      const dur = (outer ? 2.04 + 0.1 * side * handed : 2.35) - at;
      const drift = (u: number) => calm ? 0.8 : ease.outCubic(Math.min(1, u * 2.38));
      fx.shape(votiveBust, {
        name: 'echoes', at, dur,
        pos: u => [side * spread * drift(u), base + height * (outer ? 0.56 : 1) * drift(u) + (calm ? 0 : 0.065 * Math.sin(phase + u * 7))],
        rot: u => side * 0.08 * drift(u),
        size: u => r * (1 - (outer ? 0.33 : 0.12) * drift(u)) * (1 - ease.inCubic(Math.max(0, (u - 0.85) / 0.15))),
        color: outer ? 'accent' : 'primary', color2: 'secondary', color3: 'core', glow: 0.34,
        alpha: u => flat ? 1 : Math.min(1, 8 * u) * (outer ? 0.86 : 0.97) * (1 - u ** 5),
        p: { echo: 1, salt: salt + side, vanish: u => (u - linger) / (1 - linger) * 1.27 },
      });
    }
    fx.shape(votiveBust, {
      name: 'statue', dur: start + crumble, pos: [0, base], size: r,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { salt, fracture: u => u, vanish: u => 1.66 * u - 0.46 },
    });
    // The release moves down across the cap, face, shoulders and finally the plinth.
    const toss = scatter * (calm ? 0.4 : 1);
    for (let row = 0; row < 5; row++) {
      const level = 0.7 - 0.36 * row;
      const width = r * (row === 3 ? 0.56 : row === 0 ? 0.29 : 0.39);
      const y = base + level * r;
      const life = 0.65 - row * 0.075;
      fx.sprites({
        name: 'rubble', sprite: 'shard', at: (start + crumble) * (0.37 + row * 0.117), emit: crumble * 0.19,
        from: { shape: 'line', from: [-width, y], to: [width, y] }, count: fx.intensity * chips / 5,
        life: [life * 0.69, life], size: [0.053*r, 0.124*r], aspect: [0.82, 1.6],
        sizeOver: keys([0, 0.38], [0.16, 1], [0.62, 0.94], [1, 0]),
        dir: 0, spread: Math.PI * 2, speed: [toss * 0.26, toss], gravity: calm ? 4 : 10, drag: 1.1,
        spin: calm ? [-1, 1] : [-8, 8], color: ['accent', 'primary', 'secondary'],
      });
    }
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'dust', sprite: 'puff', at: start + crumble * 0.72, emit: 0.23, count: chips * fx.intensity * 0.23,
        from: { shape: 'line', from: [0, base - 0.8 * r], to: [0.46 * side * r, base - 0.76 * r] },
        life: [0.32, 0.61], gravity: -0.85, dir: side > 0 ? 0.19 : Math.PI - 0.19, spread: 0.47,
        speed: [0.25 * toss, 1.18 * toss], drag: 2.2, size: [0.056*r, 0.17*r],
        sizeOver: keys([0, 0.21], [0.38, 1], [1, 0]), alphaOver: u => 0.75 * (1-u*u), color: ['secondary', 'primary'],
      });
    }
    fx.feel({ shake: 0.13 });
    fx.sound('hit', { at: start, pitch: 0.62, volume: 0.7 });
    fx.sound('whoosh', { at: start + crumble * 0.38, volume: 0.28, pitch: 0.81 });
  },
});
