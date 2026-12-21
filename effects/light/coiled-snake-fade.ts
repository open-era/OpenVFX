import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { coilViper } from '../../shapes/coiled-snake-fade.ts';

const duration = 4.2;

export default defineEffect({
  id: 'light.coiled-snake-fade',
  title: 'Coiled snake glow slowly fades',
  category: 'light',
  use: 'Place at the centre of a resting serpent as its magical charge ebbs without disturbing its coils.',
  find: {
    en: ['coiled snake glow slowly fades', 'curled viper losing its light', 'serpent coils dim in place', 'fading luminous snake'],
    zh: ['盘蛇的光芒缓缓消退', '盘绕的蛇逐渐变暗', '发光的毒蛇', '蛇身光纹熄灭'],
  },
  events: ['death.enemy'], timing: 'once', duration, elemental: true,
  extent: 1.65, extentMax: 2.08, center: [0, 0.35],
  kind: 'glow', objects: ['snake', 'tongue'],
  params: {
    radius: { default: 1.16, min: 0.88, max: 1.44, about: 'Radius of the outer turn on the floor.' },
    turns: { default: 2.32, min: 1.78, max: 2.7, about: 'Number of turns from the tail to the raised neck.' },
    girth: { default: 0.38, min: 0.29, max: 0.46, about: 'Thickness of the body in units of the coil spacing.' },
    height: { default: 1.23, min: 0.98, max: 1.52, about: 'Height of the alert head above the coil.' },
    bend: { default: 0.29, min: 0.17, max: 0.42, about: 'Sideways bow of the raised neck.' },
    bands: { default: 17, min: 9, max: 25, about: 'Number of luminous lozenges along the coiled back.' },
    decay: { default: 1.35, min: 0.65, max: 2.5, about: 'How quickly the charge drains from the scales.' },
    reach: { default: 0.32, min: 0.18, max: 0.49, about: 'Length of the forked tongue.' },
  },
  variants: {
    jade: { about: 'A slender jade adder with tightly spaced flecks and a lingering shine.',
      colors: ['#29dda3', '#114260', '#f8dc65'], params: { girth: 0.3, bands: 24, decay: 0.78, height: 1.46 } },
    ember: { about: 'A thick copper viper with broad ember markings that cool quickly.',
      colors: ['#ff802c', '#6b203a', '#ffda59'], params: { girth: 0.46, turns: 1.84, bands: 10, decay: 2.2 }, speed: 1.25 },
    hatchling: { about: 'A small low coil with a short tongue and a shallow bend.',
      scale: 0.68, params: { radius: 0.89, height: 1, reach: 0.19, bend: 0.17, bands: 12 }, mirror: true },
  },
  build(fx) {
    const { radius, turns, girth, height, bend, bands, decay, reach } = fx.p as Record<
      'radius' | 'turns' | 'girth' | 'height' | 'bend' | 'bands' | 'decay' | 'reach', number>;
    const k = Math.sqrt(fx.intensity);
    const tau = 2 * Math.PI;
    const lean = fx.rand.range(-0.07, 0.07);
    const phase = fx.rand.range(-0.26, 0.26);
    const flat = fx.look.solid > 0;
    const charge = (u: number) => Math.pow(clamp01(1 - u / 0.91), decay);
    const last = (u: number) => 1 - ease.smooth(clamp01((u - 0.72) / 0.255));
    const body = (u: number) => flat ? 1 : last(u) * (0.37 + 0.63 * charge(u));
    const scale = (u: number) => k * (flat ? last(u) : 1);
    const thick = girth * radius / turns * 2;
    const back = (s: number) => ease.smooth(clamp01(s * 4.7)) * (1 - 0.12 * s - 0.28 * s ** 5);
    const neckWidth = (s: number) => (0.87 + 0.16 * s) * (0.5 + 0.25 * turns / radius);
    const coil = (s: number, u: number): [number, number] => {
      const a = Math.PI * 0.5 - (1 - s) * tau * turns + phase;
      const r = radius * (1 - s) * scale(u);
      return [r * Math.cos(a), 0.72 * r * Math.sin(a)];
    };
    const neck = (s: number, u: number): [number, number] => [
      scale(u) * (bend * Math.sin(tau * s) + lean * s), scale(u) * height * s,
    ];
    const head = 0.33 + 0.26 * girth;
    const face = (u: number): [number, number] => [scale(u) * (lean + head * 0.36), scale(u) * height];

    fx.shape(glow, { name: 'pool', space: 'ground', dur: duration, size: u => 1.34 * radius * k * Math.sqrt(charge(u)),
      color: 'accent', alpha: u => 0.56 * charge(u), glow: 0.85 });
    fx.light({ name: 'pool', dur: duration, radius: 1.35 * radius * k, color: 'primary', intensity: u => 0.76 * charge(u) });

    // The taper goes to zero only at the tail. The last turn runs into the foot of the upright S.
    for (const floor of [true, false]) {
      const path = floor ? coil : neck;
      const taper = floor ? back : neckWidth;
      const placement = floor ? { space: 'ground' as const } : {};
      const route = { path, taper, ...placement, dur: duration, segments: floor ? 72 : 24, head: 1, tail: 0 };
      fx.ribbon({ ...route, name: 'aura', width: u => thick * scale(u) * (1.08 + 0.54 * charge(u)),
        color: ['secondary', 'primary', 'accent'], glow: 0.94, alpha: u => 0.36 * charge(u) });
      fx.ribbon({ ...route, name: 'snake', width: u => thick * scale(u), color: 'secondary', alpha: body, glow: 0 });
      fx.ribbon({ ...route, name: 'snake', width: u => thick * scale(u) * (0.35 + 0.43 * charge(u)),
        color: ['primary', 'accent', 'primary'], alpha: body, glow: 0.12 });
      const repeat = floor ? Math.round(bands) : Math.round(bands * 0.33);
      // Keep sampled diamond tips on vertices even as the band count changes.
      fx.ribbon({ ...route, name: 'scales', segments: repeat * (repeat < 14 ? 6 : 4), taper: s => {
        const diamond = 1 - 2 * Math.abs((s * repeat + 0.5) % 1 - 0.5);
        return taper(s) * (0.07 + 0.61 * diamond ** 2);
      }, width: u => thick * scale(u) * Math.sqrt(charge(u)),
      color: ['accent', 'core', 'accent'], alpha: u => flat ? 1 : charge(u), glow: 0.82 });
    }
    const tongue = (s: number, u: number, fork: number): [number, number] => {
      const [x, y] = face(u);
      const dist = s * reach;
      return [x + scale(u) * (0.74 * head + dist), y + scale(u) * (-0.28 * head - 0.17 * dist + fork * Math.max(0, s - 0.45) * reach * 0.63)];
    };
    for (const fork of [-1, 1]) {
      fx.ribbon({ name: 'tongue', dur: duration, segments: 10, path: (s, u) => tongue(s, u, fork),
        head: 1, tail: 0, width: u => 0.056 * scale(u), taper: s => 1 - 0.72 * s,
        color: 'accent', alpha: body, glow: 0.15 });
    }
    fx.shape(coilViper, { name: 'snake', dur: duration, pos: face, size: [u => head * scale(u), u => head * 0.8 * scale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { shine: charge }, alpha: body, glow: 0.04 });
    fx.sound('hiss', { volume: 0.14, pitch: 0.82 });
  },
});
