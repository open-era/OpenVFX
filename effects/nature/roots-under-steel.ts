import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { rootGrate } from '../../shapes/roots-under-steel.ts';

export default defineEffect({
  id: 'nature.roots-under-steel', title: 'Green roots spreading beneath metal', category: 'nature',
  use: 'Place at the centre of a steel grate when roots creep through its vents and spread beneath the lower lip.',
  find: {
    en: ['green roots spreading beneath metal', 'roots growing under a steel grate', 'branching vines behind vents', 'overgrown metal floor', 'tree roots under iron plating'],
    zh: ['金属板下蔓延的绿色树根', '钢格栅下生根', '根须从通风口伸出', '藤蔓侵入铁板下方'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.2, extent: 2.36, extentMax: 3.05, center: [0, -0.95],
  kind: 'growth', objects: ['grate'],
  params: {
    count: { default: 7, min: 4, max: 9, about: 'Number of taproots fanning out under the steel.' },
    spread: { default: 2.04, min: 1.35, max: 2.66, about: 'Horizontal reach on either side of the grate.' },
    depth: { default: 2.61, min: 1.86, max: 3.32, about: 'Depth reached by the central roots beneath the lip.' },
    width: { default: 0.285, min: 0.19, max: 0.37, about: 'Thickness of a root at its crown.' },
    curl: { default: 0.119, min: 0.045, max: 0.19, about: 'Sideways meander of the taproots and fine tips.' },
    growth: { default: 1.04, min: 0.64, max: 1.32, about: 'Seconds for the leading root to reach its full depth.' },
    plate: { default: 1.76, min: 1.27, max: 2.09, about: 'Half width of the vented metal plate.' },
    slot: { default: 0.13, min: 0.078, max: 0.169, about: 'Width of the openings as a fraction of the plate half width.' },
  },
  variants: {
    mangrove: { about: 'A wide bank of thick, shallow roots pushes under a long grate.',
      params: { count: 5, width: 0.32, spread: 2.62, depth: 1.89, growth: 0.85, plate: 2.06 } },
    deepBore: { about: 'Four long roots twist down a narrow shaft in search of water.',
      params: { count: 4, depth: 3.3, spread: 1.35, plate: 1.32, curl: 0.18, growth: 1.28 }, speed: 0.86 },
    copperWire: { about: 'Fine copper tendrils race through the vents of a derelict machine.',
      colors: ['#ed772d', '#7a3121', '#ffc560', '#fff2b9'], parts: { grate: { colors: ['#244356', '#51677a', '#b7d2df'] } },
      params: { count: 9, width: 0.19, curl: 0.049, slot: 0.168, growth: 0.66 } },
    rafterRoots: { about: 'New green roots thread down between the narrow gaps of overhead timber beams.',
      colors: ['#2f9e4f', '#1b5e33', '#a8f06e', '#f4ffd0'], parts: { grate: { colors: ['#2a1a10', '#70482a', '#c79b63'] } },
      params: { count: 9, width: 0.25, slot: 0.078, plate: 1.94, spread: 2.2, depth: 2.82, curl: 0.09, growth: 1.26 }, speed: 0.94 },
  },
  build(fx) {
    const { count, spread, depth, width, curl, growth, plate, slot } = fx.p as Record<
      'count' | 'spread' | 'depth' | 'width' | 'curl' | 'growth' | 'plate' | 'slot', number>;
    const k = Math.sqrt(fx.intensity), n = Math.round(count), calm = fx.reduced;
    const metal = k * plate, rootLife = 2.06;
    const open = keys([0, 0.24], [0.09, 1], [0.76, 1], [0.85, 0.86], [0.96, 0], [1, 0]);
    const phase = fx.rand.range(0, 6.28);
    for (let i = 0; i < n; i++) {
      const lane = i * 2 / (n - 1) - 1;
      const x = spread * lane * fx.rand.range(0.91, 1.04);
      const start = 0.045 + 0.15 * Math.abs(lane) + fx.rand.range(0, 0.067);
      const span = growth * fx.rand.range(0.87, 1.02);
      const deep = depth * (1 - 0.56 * lane * lane) * fx.rand.range(0.86, 1.04);
      const girth = width * k * fx.rand.range(0.86, 1.12);
      const angle = fx.rand.range(0, 6.28), origin = plate * 0.42 * lane;
      const crown = 0.135 * plate;
      // 3D-first: each taproot stays close to the grate plane while it passes through a vent, then fans
      // toward or away from the viewer once it clears the lower lip. The seeded angle picks a smooth
      // depth direction and a small start offset, so the 2D projection keeps its exact x/y and timing.
      const zReach = -0.36 * lane + 0.28 * Math.sin(angle * 1.7 + i * 1.3) * Math.cos(angle * 0.9 - i);
      const zStart = 0.04 * Math.cos(angle * 2.1 + i * 0.7);
      const spine = (s: number): Vec3 => {
        const wave = Math.sin(11 * s + angle) + 0.33 * Math.sin(22 * s - angle);
        const drift = curl * Math.sin(Math.PI * s) * wave;
        const rx = k * (origin + (x - origin) * (s + 0.17 * Math.sin(Math.PI * s)) + drift);
        const ry = k * (crown - (deep + crown) * s + drift * lane * 0.64);
        const spread = ease.smooth(clamp01((-ry - 0.3 * metal) / (0.55 * metal)));
        const rz = k * (zStart + zReach * spread + 0.09 * Math.sin(11 * s + angle) * spread);
        return [rx, ry, rz];
      };
      // Both forks and their parent use the same growing coordinate, so a fork
      // never floats ahead of the point where it joins the main root.
      const front = (u: number) => ease.out(clamp01((u * rootLife - start) / span));
      const close = (u: number) => ease.smooth(clamp01((0.99 - u - 0.032 * Math.abs(lane)) / 0.24));
      const body = (u: number) => girth * ease.out(clamp01((rootLife * u - start) / 0.21)) * close(u);
      const locate = (p: Vec3, u: number): Vec3 => {
        const f = calm ? 1 : close(u);
        return [p[0] * f, p[1] * f, p[2] * f];
      };
      const root = { dur: rootLife, head: 1, tail: 0, segments: 15,
        path: (s: number, u: number) => locate(spine(s * (calm ? 1 : front(u))), u),
        taper: (s: number) => (1 - s) ** 0.64 * (1 + 0.084 * Math.sin(20 * s + angle)) };
      fx.ribbon({ ...root, name: 'roots', width: body,
        color: fx.recoloured('roots') ? ['secondary', 'secondary', 'accent'] : ['secondary', 'good', 'good'], glow: 0 });
      fx.ribbon({ ...root, name: 'sap', width: u => body(u) * 0.64,
        color: fx.recoloured('sap') ? ['primary', 'primary', 'accent', 'core'] : ['primary', 'good', 'good', 'accent'], glow: 0.16 });

      for (let j = 0; j < 3; j++) {
        const joint = 0.32 + j * 0.2 + fx.rand.range(-0.034, 0.034);
        const [ax, ay, az] = spine(joint);
        const side = (i + j) % 2 ? -1 : 1;
        const dx = side * k * spread * fx.rand.range(0.14, 0.25) * (1 - 0.16 * j) * (1 - 0.24 * Math.abs(lane));
        const dy = k * depth * fx.rand.range(0.18, 0.3) * (1 - 0.14 * j) * (1 + 0.22 * Math.abs(lane));
        const dz = k * (zReach * 0.62 + side * 0.14 + 0.12 * Math.sin(angle * 2.1 + j * 1.9 + i));
        const fork = (u: number) => clamp01((front(u) - joint) / (0.42 - j * 0.086));
        fx.ribbon({ name: 'rootlets', head: 1, tail: 0, segments: 6, dur: rootLife,
          path: (s, u) => {
            const f = s * (calm ? 1 : fork(u));
            const twist = curl * k * Math.sin(8 * f + angle) * f * 0.6;
            const spreadOut = ease.out(f);
            return locate([ax + dx * spreadOut + twist, ay - dy * f + 0.42 * twist,
              az + dz * spreadOut + 0.22 * twist * side], u);
          },
          taper: s => (1 - s) ** 0.63, width: u => body(u) * (0.63 - 0.085 * j) * fork(u),
          color: fx.recoloured('rootlets') ? ['primary', 'accent', 'core'] : ['good', 'good', 'accent'], glow: 0.26 });
      }
    }
    fx.shape(rootGrate, { name: 'grate', dur: 2.2, pos: [0, 0, 0.06], facing: 'upright',
      size: [u => metal * open(u), u => 0.31 * metal * open(u)],
      color: 'primary', color2: fx.recoloured('grate') ? 'secondary' : 'primary', color3: fx.recoloured('grate') ? 'accent' : 'core', glow: 0,
      p: { slot, phase, tint: fx.recoloured('grate') ? 1 : 0, glint: u => calm ? 0.3 : 2.8 * ease.out(u) - 1.25 } });
    fx.sound('hit', { at: 0.08, pitch: 0.67, volume: 0.35 });
    fx.sound('pop', { at: growth * 0.49, pitch: 0.79, volume: 0.22 });
  },
});
