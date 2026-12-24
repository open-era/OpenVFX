import { defineEffect, ease, ramp } from '../../core/index.ts';
import { splash } from '../../shapes/matter.ts';
import { glow, ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'water.mast-overboard',
  title: 'Falling mast in glowing surf',
  category: 'water',
  use: 'Play at the waterline midway along the fallen mast when a ship loses its rigging.',
  find: {
    en: ['falling mast splashing glowing surf', 'ship mast topples into luminous waves', 'broken yardarm overboard', 'shipwreck spray'],
    zh: ['桅杆倒入发光的海浪', '断桅落水', '海难浪花', '荧光海水飞溅'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.85, center: [0, 0.94], extent: 2.42, extentMax: 3.15,
  kind: 'spray', objects: ['rigging', 'mast'], elemental: true,
  params: {
    length: { default: 2.76, min: 2.2, max: 3.2, about: 'Length from broken heel to masthead.' },
    yard: { default: 0.71, min: 0.44, max: 0.9, about: 'Reach of the yardarm on either side of the spar.' },
    fallTime: { default: 0.72, min: 0.48, max: 0.87, about: 'Seconds until the spar strikes the sea.' },
    width: { default: 2.15, min: 1.84, max: 2.65, about: 'Half-width of the luminous wave front.' },
    chop: { default: 0.08, min: 0.03, max: 0.16, about: 'Height of the curling wavelets.' },
    radius: { default: 0.83, min: 0.56, max: 1.03, about: 'Radius of the plume at the masthead.' },
    count: { default: 23, min: 10, max: 43, about: 'Number of drops thrown from the main splash.' },
  },
  variants: {
    squall: { about: 'A tall rig slams down hard into rough green surf.', colors: ['#26eeb9', '#125681', '#ffb83f'], params: { length: 3.15, fallTime: 0.5, chop: 0.15, radius: 1, count: 40 } },
    skiff: { about: 'A short spar tips softly into sheltered shallows.', scale: 0.8, params: { length: 2.24, yard: 0.46, width: 1.89, count: 12, radius: 0.6, chop: 0.04 } },
    moonlit: { about: 'A slow silver fall in violet phosphorescence.', speed: 0.78, colors: ['#86ccff', '#623add', '#dbbeff'], params: { fallTime: 0.85, width: 2.57, yard: 0.87 } },
    biolume: { about: 'A splash bursts into sparkling turquoise and cyan bioluminescent droplets.', colors: ['#5cffe4', '#1ea8ff', '#ecfffb'], speed: 1.1, glow: 1.5, density: 1.3, particleSize: 0.92, params: { count: 43, radius: 0.94, width: 2.42, chop: 0.12, fallTime: 0.66 }, parts: { droplets: { glow: 1.5, size: 1.05 }, surf: { glow: 1.35 }, phosphor: { glow: 1.2 } } },
  },
  build(fx) {
    const { length, yard, fallTime, width, chop, radius, count } = fx.p as Record<'length' | 'yard' | 'fallTime' | 'width' | 'chop' | 'radius' | 'count', number>;
    const phase = fx.rand.angle();
    const lean = fx.rand.range(0.1, 0.23);
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const hit = 0.34 * length;
    const span = fallTime + 0.58;
    const end = (u: number) => 1 - Math.min(1, Math.max(0, (u - 0.65) / 0.33)) ** 2;
    const taper = (s: number) => Math.sin(Math.PI * s) ** 0.65;

    // A single hinge keeps the stays attached. The yard rolls edge-on as it meets the water.
    function rig(u: number, along: number, across: number): [number, number] {
      const t = u * span;
      const f = Math.min(1, t / fallTime);
      const sink = Math.max(0, (t - fallTime) / 0.58);
      const start = calm ? 0.65 : lean;
      const a = start + (Math.PI / 2 - start) * (calm ? f : f * (0.22 + 0.78 * f));
      const side = across * (1 - 0.88 * f ** 4);
      return [length * (along * Math.sin(a) - 0.46) + side * Math.cos(a),
        along * length * Math.cos(a) - side * Math.sin(a) - 0.14 * sink + 0.055 * Math.sin(sink * 7)];
    }
    const weight = (u: number) => Math.min(1, (1 - u) * 2.7);
    for (const sign of [-1, 1]) {
      fx.ribbon({ name: 'rigging', dur: span, segments: 10, color: 'secondary', width: u => 0.048 * weight(u), taper: () => 1,
        path: (s, u) => rig(u, 0.1 + 0.59 * s, sign * yard * (s - 0.09 * Math.sin(Math.PI * s))) });
      fx.ribbon({ name: 'rigging', dur: span, segments: 5, color: 'accent', width: u => 0.03 * weight(u), taper: () => 1,
        path: (s, u) => rig(u, 0.69 + 0.21 * s, sign * yard * (1 - s)) });
    }
    fx.ribbon({ name: 'mast', dur: span, segments: 6, color: ['secondary', 'accent', 'accent'],
      width: u => 0.16 * weight(u), taper: s => 1 - 0.45 * s, path: (s, u) => rig(u, s, 0) });
    fx.ribbon({ name: 'mast', dur: span, segments: 4, color: 'core', width: u => 0.032 * weight(u),
      taper: s => 1 - 0.65 * s, path: (s, u) => rig(u, s, -0.042 * (1 - 0.4 * s)) });
    fx.ribbon({ name: 'mast', dur: span, segments: 8, color: ['secondary', 'accent', 'secondary'], width: u => 0.096 * weight(u),
      taper: s => 0.76 + 0.36 * taper(s), path: (s, u) => rig(u, 0.69, yard * (2 * s - 1)) });
    fx.ribbon({ name: 'rigging', dur: span, segments: 15, color: ['accent', 'accent', 'core'], width: u => 0.3 * weight(u),
      taper: s => 1 - s ** 1.5, path: (s, u) => rig(u, 0.94 - 0.04 * s + 0.028 * s * Math.sin(8 * s - (calm ? 3 : 13) * u + phase), -0.88 * yard * s) });

    // Two contacts follow the spar from the heel to the faster tip.
    for (const tip of [false, true]) {
      const x = tip ? hit : -0.19 * length;
      const r = radius * (tip ? 1 : 0.64) * k;
      const at = fallTime + (tip ? 0.035 : 0);
      const lift = (tip ? 1 : 0.82) * (calm ? 0.6 : 1);
      fx.shape(splash, { name: 'crown', at, dur: tip ? 0.68 : 0.5, pos: [x, 0.6 * r],
        size: [1.08 * r, r], rot: fx.rand.range(-0.14, -0.03), color: 'core', color2: 'primary', color3: 'secondary',
        glow: 0.27, alpha: u => 1 - u ** 3, p: { age: u => u, lift, spread: 1 } });
      fx.sprites({ name: 'droplets', sprite: 'drop', at: at + 0.06, emit: 0.105, count: count * (tip ? 1 : 0.45) * fx.intensity,
        from: { shape: 'box', at: [x, 0.09 * r], w: 0.56 * r, h: 0.1 * r }, dir: tip ? 1.37 : 1.78, spread: 1.28,
        speed: [3.9 * r * lift, 6.4 * r * lift], gravity: 14 * r * lift, life: [0.4, 0.64],
        size: [0.044 * r, 0.098 * r], sizeOver: u => 1 - u ** 2, velocityStretch: 0.15,
        color: ['core', 'primary', 'accent'], glow: 0.42 });
    }
    fx.sprites({ name: 'droplets', sprite: 'drop', at: fallTime, emit: 0.085, count: count * 0.85 * fx.intensity,
      from: { shape: 'box', at: [0.12 * length, 0.02], w: length * 0.64, h: 0.065 },
      dir: 1.34, spread: 0.98, speed: [2.7 * radius, (calm ? 3.5 : 6.4) * radius], gravity: 16 * radius,
      life: [0.28, 0.51], size: [0.036, 0.083], sizeOver: u => 1 - u * u, velocityStretch: 0.21,
      color: ['core', 'primary', 'accent'], glow: 0.64 });
    // The displaced sheet splits into two curling lips before it breaks into droplets.
    for (const side of [-1, 1]) {
      const height = radius * (side === 1 ? 1.52 : 1.09) * (calm ? 0.58 : 1);
      const reach = radius * (side === 1 ? 0.86 : 1.28);
      for (const rim of [false, true]) {
        fx.ribbon({ name: 'crown', at: fallTime + (side === 1 ? 0.008 : 0.056), dur: side === 1 ? 0.57 : 0.43, segments: 20,
          color: rim ? ['primary', 'core', 'core'] : ['secondary', 'primary', 'primary'], glow: rim ? 0.65 : 0.12,
          width: u => (rim ? 0.079 : 0.32) * radius * (1 - u * u), taper: s => (1 - s) ** 0.58,
          head: ramp(0.04, 1, ease.outExpo), tail: u => u ** 3,
          path: (s, u) => {
            const rise = (1 - (1 - u) ** 6) * (1 - u * u);
            const x = reach * (0.16 + 0.55 * s + 0.35 * s ** 3 + 0.36 * u);
            return [hit + side * (x - (rim ? 0.13 * radius * (1 - s) : 0)), height * rise * s * (1.84 - 1.08 * s ** 3)];
          } });
      }
    }
    fx.shape(glow, { name: 'phosphor', dur: 1.76, pos: [0, -0.07], size: [width, u => 0.43 * end(u)],
      color: 'primary', glow: 0.8, alpha: u => (0.36 + 0.53 * Math.exp(-(((1.76 * u - fallTime) / 0.2) ** 2))) * end(u) });
    for (let j = 0; j < 2; j++) {
      fx.shape(ring, { name: 'ripples', at: fallTime + 0.12 * j, dur: 0.62, pos: [0.25, -0.09],
        size: [width, 0.4 + j * 0.15], color: j ? 'primary' : 'core', glow: 0.56,
        p: { radius: ramp(0.11, 0.76, ease.outCubic), width: u => 0.128 * (1 - u) }, alpha: u => end(u) });
    }
    for (let row = 0; row < 3; row++) {
      const wave = (s: number, u: number): [number, number] => {
        const w = 16 * s + phase + 2 * row - u * (calm ? 1 : 5);
        return [(2 * s - 1) * width * (1 - 0.13 * row) * end(u),
          -0.12 * row + chop * (Math.sin(w) + 0.51 * Math.sin(2.4 * w)) * end(u)];
      };
      fx.ribbon({ name: 'surf', dur: 1.75, segments: 52, color: row === 0 ? 'primary' : 'secondary', glow: 0.24,
        path: wave, width: u => (0.2 - 0.043 * row) * end(u), taper });
      fx.ribbon({ name: 'surf', dur: 1.75, segments: 52, color: row === 0 ? 'core' : 'primary', glow: 0.76,
        path: (s, u) => { const [x, y] = wave(s, u); return [x, y + (0.07 - 0.017 * row) * taper(s) * end(u)]; },
        width: u => (0.057 + 0.024 * k) * end(u), taper: s => taper(s) * Math.max(0, Math.sin(29 * s + row + phase) + 0.39) });
    }
    fx.feel({ at: fallTime, shake: 0.22, hitstop: 24 });
    fx.sound('hit', { at: fallTime, pitch: 0.68, volume: 0.75 });
  },
});
