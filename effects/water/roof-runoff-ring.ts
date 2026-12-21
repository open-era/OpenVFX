import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'water.roof-runoff-ring', category: 'water', title: 'Lightning on a ring of roof runoff',
  use: 'Place at ground level under a round roof when lightning picks out the curtain of water spilling from its eaves.',
  find: {
    en: ['lightning illuminates roof runoff ring', 'flash lighting a circle of falling rainwater', 'rain curtain around pavilion eaves', 'storm lit roof drips', 'circular waterfall from gutter'],
    zh: ['闪电照亮屋檐环形雨帘', '亭子屋檐落水', '雷雨中屋顶流水', '环形滴水涟漪'],
  },
  events: ['water.splash'], elemental: true, kind: 'drops', objects: ['roof'],
  timing: 'once', duration: 1.65, center: [0, 1.8], extent: 2.75, extentMax: 3.55,
  params: {
    radius: { default: 1.98, min: 1.38, max: 2.55, about: 'Radius of the circular eave in units.' },
    height: { default: 1.95, min: 1.5, max: 2.44, about: 'Height of the gutter above the puddle.' },
    depth: { default: 0.22, min: 0.14, max: 0.32, about: 'Foreshortening of the eave and its matching footprint.' },
    count: { default: 26, min: 14, max: 36, about: 'Number of separate streams around the roof.' },
    width: { default: 0.064, min: 0.038, max: 0.095, about: 'Width of the heavy strands of water in units.' },
    flight: { default: 0.39, min: 0.29, max: 0.49, about: 'Seconds for runoff to reach the ground in normal gravity.' },
    flash: { default: 0.36, min: 0.22, max: 0.58, about: 'Seconds before lightning reaches the roof.' },
    spread: { default: 0.38, min: 0.18, max: 0.56, about: 'Distance the splash ripples travel beyond the eave.' },
  },
  variants: {
    cloudburst: { about: 'Dense ropes of water tumble from a broad canopy in a sudden squall.',
      params: { radius: 2.47, count: 36, flight: 0.3, width: 0.088, flash: 0.25, spread: 0.55 } },
    drizzle: { about: 'Thin, widely spaced trickles fall slowly from a small, low shelter.',
      params: { radius: 1.45, height: 1.56, count: 14, width: 0.042, flight: 0.48, spread: 0.21 }, speed: 0.84 },
    moonlit: { about: 'A late lavender flash reveals silver rain falling from a high rotunda.',
      colors: ['#86ccff', '#524ba0', '#ccacff', '#effffe'], params: { flash: 0.57, height: 2.42, depth: 0.3, count: 20 } },
  },
  build(fx) {
    const { radius, height, depth, count, width, flight, flash, spread } = fx.p as Record<
      'radius' | 'height' | 'depth' | 'count' | 'width' | 'flight' | 'flash' | 'spread', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const line = width * k * Math.sqrt(fx.look.chunk);
    const eave = radius * depth;
    const pitch = 0.54 + 0.76 * eave;
    const peak = height + pitch;
    const light = keys([0, 0], [flash - 0.055, 0], [flash + 0.02, calm ? 0.38 : 1], [flash + 0.15, 0.46], [flash + 0.42, 0]);
    const level = () => 1;
    const taper = (s: number) => 0.3 + 0.7 * Math.sin(Math.PI * s);
    const wet = fade(0.09, 0.32);
    const waterTime = 1.46;
    const flow = calm ? flight * 1.18 : flight;
    const gravity = fx.look.gravity - fx.look.lift * flow * flow / (2 * height);
    const drift = 0.5 * fx.look.wind * flow * flow;
    const floor = fx.look.floor;
    const phase = fx.rand.angle();

    const rippleFade = fade(0.11, 0.73);
    // Water meets the ground in a narrow annulus, not in the middle of the shelter.
    for (let j = 0; j < 3; j++) {
      const at = flow + j * 0.22;
      const dur = 1.56 - at;
      const swell = (s: number, u: number) => radius + spread * (j === 1 ? -0.9 : 1) * ease.outCubic(u)
        + 0.055 * (1 - u) * Math.sin(s * TAU * 15 + phase + j) * Math.cos(s * TAU * 4 + 6 * u);
      fx.ribbon({ name: 'ripples', at, dur, segments: 36,
        path: (s, u) => [swell(s, u) * Math.cos(TAU * s), depth * swell(s, u) * Math.sin(TAU * s)],
        width: u => line * (j === 0 ? 1.75 : 1.22) * rippleFade(u),
        taper: s => 0.69 + 0.48 * Math.cos(12 * TAU * s + phase + j),
        color: j === 1 ? ['secondary', 'accent', 'secondary'] : ['primary', 'core', 'primary'], glow: 0.27 });
    }

    // The far curtain is behind the scalloped fascia; the near one hangs over it.
    const n = Math.round(count);
    const angles = Array.from({ length: n }, (_, i) => phase + TAU * (i + fx.rand.range(-0.24, 0.24)) / n);
    const streamFade = fade(0.08, 0.23);
    const sprays: Array<() => void> = [];
    for (const near of [false, true]) {
      if (near) {
        const roofTime = 1.27;
        const rim = (u: number) => k * wet(u) * (1 + 0.38 * light(u * roofTime));
        for (const side of [-1, 1]) {
          fx.ribbon({ name: 'roof', dur: roofTime, segments: 6,
            path: s => [side * radius * s, height + pitch * (1 - s) ** 2 + 0.09 * Math.sin(Math.PI * s)],
            width: u => 0.105 * rim(u), taper: level, color: ['accent', 'secondary', 'primary'] });
        }
        for (let rib = -2; rib <= 2; rib++) {
          const x = rib * 0.37;
          fx.ribbon({ name: 'roof', dur: roofTime, segments: 4,
            path: s => [radius * x * s ** 1.28, peak - (pitch + eave * Math.sqrt(1 - x * x)) * (1.55 * s - 0.55 * s * s)],
            width: u => 0.054 * rim(u), taper, color: ['primary', 'secondary', 'accent'] });
        }
        fx.ribbon({ name: 'roof', dur: roofTime, segments: 32,
          path: s => [radius * Math.cos(TAU * s), height + eave * Math.sin(TAU * s)],
          width: u => 0.105 * rim(u), taper: level, color: ['secondary', 'primary', 'secondary', 'accent', 'secondary'] });
        fx.ribbon({ name: 'runoff', dur: roofTime, segments: 32,
          path: s => [radius * Math.cos(TAU * s), height + eave * Math.sin(TAU * s) - 0.047],
          width: u => line * wet(u) * (0.61 + 1.32 * light(u * roofTime)), taper: level,
          color: ['primary', 'accent', 'core', 'accent', 'primary'], glow: 0.67 });
      }
      angles.forEach((angle, i) => {
        const z = Math.sin(angle);
        if ((z < 0) !== near) return;
        const x = radius * Math.cos(angle);
        const y = height + eave * z;
        const thick = line * (near ? 1.48 : 0.98) * fx.rand.range(0.78, 1.26);
        const delay = fx.rand.range(0.01, 0.18);
        const end = i % 3 ? delay + fx.rand.range(0.15, 0.36) : fx.rand.range(0.7, 0.9);
        const jet = fx.rand.range(0.01, 0.055) * x;
        const wave = fx.rand.angle();
        const time = (u: number) => u * waterTime;
        const route = (s: number, u: number): [number, number] => {
          const d = s * s;
          const h = y - height * gravity * d;
          return [x + jet * s + drift * d + 0.018 * s * Math.sin(9 * s - 14 * u + wave),
            floor && y >= floor.y ? Math.max(floor.y, h) : h];
        };
        fx.ribbon({ name: 'runoff', dur: waterTime, segments: 3, path: route,
          head: u => clamp01((time(u) - delay) / flow), tail: u => clamp01((time(u) - end) / flow),
          width: u => thick * streamFade(u) * (0.79 + 1.17 * light(time(u)) + 0.16 * Math.sin(17 * u + wave)),
          taper: s => 0.8 - 0.28 * s + 0.24 * Math.sin(15 * s + wave), color: near ? ['accent', 'primary', 'core'] : ['secondary', 'primary', 'secondary'], glow: 0.28 });
        sprays.push(() => fx.sprites({ name: 'drops', at: delay, count: 5 * fx.intensity, emit: 0.77,
          sprite: 'spark', from: { shape: 'point', at: [x, y] }, life: flow, speed: Math.abs(jet) / flow,
          dir: x < 0 ? Math.PI : 0, spread: 0.2, gravity: 2 * height / (flow * flow),
          size: [0.37 * thick, 0.69 * thick], aspect: [1.3, 2.55], rot: 'velocity',
          sizeOver: fade(0.19, 0.17), color: ['primary', 'core', 'accent'], glow: 0.5 }));
        if (i % 2 === 0 && gravity > 0) {
          const [px, py] = route(1, 0);
          const splashAt = delay + flow;
          const splashSize = fx.rand.range(0.56, 0.97) * spread;
          fx.ribbon({ name: 'ripples', at: splashAt, dur: 0.51, segments: 5,
            path: (s, u) => [px + splashSize * ease.outCubic(u) * Math.cos(s * Math.PI),
              py - 0.27 * splashSize * ease.outCubic(u) * Math.sin(s * Math.PI)],
            width: u => line * 0.92 * rippleFade(u), taper, color: ['accent', 'core', 'primary'], glow: 0.31 });
          sprays.push(() => fx.sprites({ name: 'drops', at: splashAt, count: 6 * fx.intensity, emit: 0.49,
            sprite: 'mote', from: { shape: 'point', at: [px, py] }, life: [0.16, 0.29],
            gravity: 15, dir: Math.PI / 2, spread: 1.84, speed: [1.23, 2.32], size: [0.5 * line, 0.98 * line],
            sizeOver: fade(0.1, 0.6), color: ['core', 'accent', 'primary'], glow: 0.36 }));
        }
      });
    }
    // Keep the flying water in one batch above the continuous strands.
    for (const spray of sprays) spray();
    // The leader strikes the finial and splits along the two slopes towards the wet rim.
    const reach = 1.42 + 0.12 * (pitch - 0.9);
    const lean = fx.rand.range(-0.46, 0.46);
    const offsets = Array.from({ length: 13 }, (_, i) => i === 12 ? 0 : fx.rand.range(-0.19, 0.19));
    const channel = (s: number): [number, number] => {
      const p = s * 12;
      const i = Math.min(11, Math.floor(p));
      return [lean * (1 - s) + offsets[i]! * (1 - p + i) + offsets[i + 1]! * (p - i), peak + reach * (1 - s)];
    };
    const strike = keys([0, 0.05], [0.16, 1], [0.4, 0.75], [0.8, 0.31], [1, 0]);
    const charge = k * (calm ? 0.047 : 0.086) * Math.sqrt(fx.look.chunk);
    for (const corona of [true, false]) {
      fx.ribbon({ name: 'stormBolt', at: flash - 0.065, dur: 0.41, segments: 12, path: channel,
        head: u => clamp01(u / 0.16), width: u => charge * (corona ? 2.2 : 1) * strike(u),
        taper: s => 0.57 + s * 0.48, color: corona ? 'primary' : 'core', glow: corona ? 0.62 : 1 });
    }
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'stormForks', at: flash, dur: 0.29, segments: 9,
        path: s => [side * radius * s, height + pitch * (1 - s) ** 2 + 0.09 * Math.sin(Math.PI * s)
          + 0.058 * Math.sin(28 * s + phase * side) * Math.sin(Math.PI * s)],
        head: u => clamp01(u * 3.7), width: u => charge * 1.22 * strike(u), taper: s => 1 - 0.5 * s,
        color: ['core', 'accent', 'core'], glow: 0.88 });
    }
    fx.shape(glow, { name: 'stormContact', at: flash, dur: 0.38, pos: [0, peak],
      size: [0.48 * radius, 0.5 * pitch], color: 'core', alpha: u => (calm ? 0.26 : 0.74) * strike(u), glow: 0.89 });
    fx.light({ name: 'stormContact', pos: [0, height], dur: 1.16, radius: radius * 1.2,
      color: 'core', intensity: u => light(u * 1.16) * 1.8 });
    fx.feel({ at: flash + 0.09, shake: 0.065 });
    fx.sound('hit', { at: flash + 0.09, pitch: 0.52, volume: 0.43 });
    fx.sound('pop', { at: flow + 0.08, pitch: 1.32, volume: 0.22 });
  },
});
