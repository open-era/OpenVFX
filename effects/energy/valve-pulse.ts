import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

const duration = 1.65;
const full = () => 1;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export default defineEffect({
  id: 'energy.valve-pulse',
  title: 'Valve pressure pulse',
  category: 'energy',
  use: 'Place at a shutoff valve and aim along the outlet to turn the wheel, lift the gate and send one amber pressure pulse down the pipe.',
  find: {
    en: ['valve opens sending amber pulse', 'open a pipe valve', 'pressure wave down a line', 'turn handwheel', 'hydraulic surge', 'pipeline flow', 'gate valve release'],
    zh: ['阀门开启发出琥珀色脉冲', '管道压力波', '转动手轮', '闸阀开启', '液压脉冲'],
  },
  events: ['charge.release'],
  timing: 'once', duration, center: [1.35, 0.32], extent: 2.95, extentMax: 3.85,
  kind: 'sweep', objects: ['pipe', 'valve', 'wheel'],
  params: {
    reach: { default: 3.85, min: 2.65, max: 4.7, about: 'Distance from the gate to the outlet in units.' },
    bore: { default: 0.22, min: 0.15, max: 0.3, about: 'Inside radius of the pipe and its pressure front.' },
    wheel: { default: 0.67, min: 0.49, max: 0.86, about: 'Outer radius of the handwheel.' },
    opening: { default: 0.4, min: 0.26, max: 0.54, about: 'Seconds before the rising gate releases the charge.' },
    length: { default: 1.32, min: 0.72, max: 2, about: 'Length of the amber wake behind the pressure front.' },
    sparks: { default: 15, min: 5, max: 28, about: 'Number of sparks shaken loose when the gate lifts.' },
  },
  variants: {
    coolant: { about: 'A wide blue coolant slug rolls through a large slow valve.', colors: ['#33dcff', '#195794', '#91fff8', '#e6ffff'], params: { bore: 0.3, opening: 0.53, length: 1.95, sparks: 6 } },
    ignition: { about: 'A quick red ignition kick spits sparks through a short fuel line.', colors: ['#ff5727', '#882644', '#ffa13e', '#fff2bd'], params: { reach: 2.75, opening: 0.26, sparks: 28, length: 0.77 }, speed: 1.22 },
    pilot: { about: 'A slim pilot line carries a green signal past a small wheel.', colors: ['#9df845', '#236761', '#34d990', '#eeffbb'], params: { bore: 0.15, wheel: 0.5, reach: 4.55, sparks: 5 } },
  },
  build(fx) {
    const { reach, bore, wheel, opening, length, sparks } = fx.p as Record<'reach' | 'bore' | 'wheel' | 'opening' | 'length' | 'sparks', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const arrival = 1.16;
    const travel = arrival + 0.14 - opening;
    const hardware = 1.55;
    const body = keys([0, 0.2], [0.075, 1], [0.83, 1], [1, 0]);
    const lift = (u: number) => ease.inOut(clamp((u * hardware - 0.06) / (opening - 0.06)));
    const outside = bore + 0.104;
    const axle = 1.06;
    const span = (u: number) => u < 0.78 ? 1 : ease.out(body(u));
    const tube = (s: number, u: number) => (-1.04 + (reach + 1.04) * s) * span(u);

    // The bore stays on the line even in wind. Double lips leave a clear channel for the charge.
    fx.ribbon({ name: 'pipe', dur: hardware, path: (s, u) => [tube(s, u), 0], width: u => 2 * outside * body(u),
      color: 'secondary', glow: 0, segments: 6, taper: full });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'pipe', dur: hardware, path: (s, u) => [tube(s, u), side * (bore + 0.041) * body(u)],
        width: u => 0.085 * body(u), color: side > 0 ? 'primary' : 'accent', glow: 0, segments: 6, taper: full });
    }
    for (const x of [-0.94, -0.46, 0.46, reach - 0.09]) {
      fx.ribbon({ name: 'pipe', dur: hardware, path: (s, u) => [x * span(u), (2 * s - 1) * (outside + 0.105) * body(u)],
        width: u => 0.16 * body(u), color: ['secondary', 'accent', 'primary', 'core'], segments: 8, taper: full, glow: 0 });
    }
    fx.shape(disc, { name: 'valve', dur: hardware, size: u => (outside + 0.26) * body(u), color: 'primary', color2: 'secondary',
      p: { radius: 0.89, hole: -0.2, bloom: 0 }, glow: 0 });
    fx.ribbon({ name: 'valve', dur: hardware, path: (s, u) => [(s - 0.5) * 0.96 * body(u), 0],
      width: u => bore * 1.9 * body(u), segments: 4, taper: full, color: 'secondary', glow: 0 });
    fx.ribbon({ name: 'valve', dur: hardware, path: (s, u) => [0, outside * body(u) * (1 - s) + axle * s],
      width: u => 0.17 * body(u), segments: 4, taper: full, color: 'accent', glow: 0 });
    fx.ribbon({ name: 'valve', dur: hardware, path: (s, u) => [(s - 0.5) * 0.64, (outside + 0.18) * body(u)],
      width: u => 0.15 * body(u), segments: 4, taper: full, color: ['secondary', 'core', 'primary'], glow: 0 });

    // A horizontal torus on the spindle; project the rotating spokes at the flat host's 30-degree elevation.
    fx.mesh({ name: 'wheel', dur: hardware, geometry: 'ring3', pos: [0, 0, axle / Math.cos(Math.PI / 6)],
      size: u => wheel * body(u), rot: u => phase + lift(u) * Math.PI, color: 'accent', color2: 'secondary',
      color3: 'primary', rim: 0.45, emissive: 0.14,
      fallback: { shape: ring, spec: { dur: hardware, pos: [0, axle], size: [u => 1.12 * wheel * body(u), u => 0.56 * wheel * body(u)],
        color: 'accent', p: { radius: 0.8, width: 0.19, bloom: 0 } } } });
    for (let i = 0; i < 3; i++) {
      fx.ribbon({ name: 'wheel', dur: hardware, path: (s, u) => {
        const angle = phase + i * Math.PI * 2 / 3 + lift(u) * (calm ? 0.32 : Math.PI * 0.88);
        const r = 0.89 * wheel * s * body(u);
        const z = r * Math.sin(angle);
        return [r * Math.cos(angle), axle + 0.5 * z];
      }, width: u => 0.15 * wheel * body(u), color: i === 0 ? 'gold' : 'primary', glow: 0, taper: full, segments: 4 });
    }
    fx.shape(disc, { name: 'wheel', dur: hardware, pos: [0, axle], size: u => 0.31 * wheel * body(u),
      color: 'accent', color2: 'core', p: { hole: -0.2, bloom: 0 } });

    // The bright inlet is held against the shutter until the stem has cleared the pipe.
    fx.ribbon({ name: 'charge', path: s => [-0.86 + 0.86 * s, 0], dur: opening + 0.21,
      width: u => 1.7 * bore * fade(0.22, 0.38)(u), color: ['secondary', 'gold', 'gold'], glow: 0.22, taper: full, segments: 12 });
    fx.ribbon({ name: 'valve', dur: hardware, path: (s, u) => [0, ((s * 2 - 1) * outside + lift(u) * (outside + bore + 0.055)) * body(u)],
      width: u => 0.29 * body(u), color: ['primary', 'core', 'accent'], taper: full, glow: 0, segments: 8 });

    const head = (u: number) => {
      const t = clamp(u * travel / (arrival - opening));
      return reach * (calm ? 0.45 + t * 0.55 : t * (1.18 - 0.18 * t));
    };
    const wake = (u: number) => Math.min(head(u), calm ? reach : length) * clamp((1 - u) * travel / 0.14);
    const energy = fade(0.08, 0.14 / travel);
    fx.ribbon({ name: 'pulse', at: opening, dur: travel, path: (s, u) => [head(u) - (1 - s) * wake(u), 0],
      width: u => bore * 2.04 * energy(u), taper: s => 0.15 + 0.85 * ease.out(s),
      color: ['secondary', 'gold', 'gold', 'gold'], glow: 0.12, segments: 20 });
    fx.ribbon({ name: 'crest', at: opening, dur: travel, path: (s, u) => [head(u) - (1 - s) * wake(u), 0],
      width: u => bore * 0.68 * energy(u), taper: s => Math.sqrt(s), color: ['gold', 'core', 'core'], glow: 0.46, segments: 16 });
    fx.shape(disc, { name: 'pulse', at: opening, dur: travel, pos: u => [head(u), 0],
      size: [u => bore * 1.73 * energy(u), u => bore * 2.23 * energy(u)],
      color: 'gold', color2: 'core', glow: 0.35, p: { hole: -0.15, radius: 0.62 } });
    fx.shape(ring, { name: 'crest', at: opening, dur: travel, pos: u => [head(u), 0],
      size: [u => 1.56 * outside * energy(u), u => 2.9 * outside * energy(u)],
      color: 'gold', color2: 'core', glow: 0.38, p: { radius: 0.62, width: 0.15, bloom: 0.6 } });

    for (const outlet of [false, true]) {
      const x = outlet ? reach - 0.08 : 0;
      fx.field({ name: 'sparks', at: outlet ? arrival : opening - 0.055, count: sparks * fx.intensity * (outlet ? 0.7 : 1),
        sprite: 'spark', from3d: { shape: 'sphere', at: [x, 0, 0], r: bore * 0.88 },
        speed: calm ? 0.42 : [1.1, outlet ? 2.15 : 3.7], drag: 3.2, gravity: 1.9, life: [0.17, 0.36],
        size: [0.04 * k, 0.084 * k], sizeOver: u => 1 - u * u, aspect: [1.3, 2.7], color: ['core', 'gold', 'accent'], glow: 0.75 });
    }
    fx.signal('open', opening);
    fx.signal('arrival', arrival);
    fx.sound('hit', { at: opening, pitch: 1.35, volume: 0.36 });
    fx.sound('chime', { at: 1.19, pitch: 1.18, volume: 0.24 });
  },
});
