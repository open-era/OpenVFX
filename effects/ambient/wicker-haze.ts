import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { caneShade, wickerMist } from '../../shapes/wicker-haze.ts';

type Params = 'radius' | 'rows' | 'reed' | 'bend' | 'pulses' | 'depth' | 'diffusion' | 'curl' | 'dust';

function breathing(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { radius, rows, reed, bend, pulses, depth, diffusion, curl, dust } = fx.p as Record<Params, number>;
    const phase = fx.rand.next() * 2 * Math.PI;
    const seed = fx.rand.next() * 15;
    const size = radius * Math.sqrt(fx.intensity);
    const cycles = calm ? 1 : Math.round(pulses);
    const turn = (u: number) => u * 2 * Math.PI;
    const heat = (u: number) => 0.62 - depth * (calm ? 0.12 : 0.48) * Math.cos(cycles * turn(u) + phase);
    const flat = fx.look.solid > 0;
    const shut = keys([0, 1], [0.12, 0.97], [0.68, 0], [1, 0]);
    const close = { size: shut };
    const mist = { heat, seed, curl: curl * (calm ? 0.4 : 1), phase: turn };

    // The halo follows the change in the wick a little late, like light diffusing into dust.
    fx.shape(wickerMist, {
      name: 'haze', size: size * diffusion, color: fx.recoloured('haze') ? 'secondary' : 'gold', color2: 'gold', color3: 'secondary',
      alpha: flat ? 1 : u => 0.32 + 0.52 * heat(u), glow: 0.44, close,
      p: { ...mist, heat: u => heat(u - 0.055 / cycles) },
    });
    fx.shape(wickerMist, {
      name: 'wick', size: size * 1.34, color: fx.recoloured('wick') ? 'accent' : 'gold',
      color2: fx.recoloured('wick') ? 'primary' : 'core', color3: 'accent',
      alpha: flat ? 1 : u => 0.54 + 0.44 * heat(u), glow: 0.6, close,
      p: { ...mist, curl: curl * 0.32, phase: u => phase - turn(u) },
    });
    fx.shape(caneShade, {
      name: 'wicker', size, color: 'gold', color2: 'secondary', color3: 'accent', glow: 0, close,
      p: { rows: Math.round(rows), reed, bend, phase, heat },
    });
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: dust * fx.intensity, life: [0.65, 1],
      from: { shape: 'disc', at: [0, 0.35 * size], r: 0.58 * size },
      speed: [0.03 * size, 0.2 * size], gravity: -size * (calm ? 0.25 : 0.89), drag: 0.35,
      size: [0.039 * size, 0.074 * size], sizeOver: keys([0, 0], [0.28, 1], [0.7, 0.8], [1, 0]),
      color: ['accent', 'core', 'gold'], glow: 0.65, close: { size: keys([0, 1], [0.33, 0], [1, 0]) },
    });
    fx.sound('rain', { loop: true, volume: 0.07, pitch: 0.65 });
  };
}

export default defineEffect({
  id: 'ambient.wicker-haze', title: 'Warm haze pulsing through wicker', category: 'ambient',
  use: 'Place at the centre of a woven lantern for a soft pulse of light through the cane and dust above it.',
  find: {
    en: ['warm haze pulsing through wicker', 'breathing rattan lantern', 'lamplight through basket weave', 'woven shade glowing in mist'],
    zh: ['藤编灯罩透出的暖雾', '竹编灯笼呼吸光', '透过藤条的灯光', '暖光中的浮尘'],
  },
  kind: 'glow', objects: ['wicker'], events: ['fire.burn'], elemental: true,
  timing: 'loop', duration: 3, release: 0.65, extent: 2.5, extentMax: 3.9,
  params: {
    radius: { default: 1.3, min: 0.85, max: 1.7, about: 'Half size of the shade and its pool of light.' },
    rows: { default: 4, min: 3, max: 7, about: 'Number of cane spacings from the middle to one side.' },
    reed: { default: 0.255, min: 0.13, max: 0.31, about: 'Width of the splints relative to the weave spacing.' },
    bend: { default: 0.32, min: 0.08, max: 0.68, about: 'How far the sides curve in at the bound ends.' },
    pulses: { default: 2, min: 1, max: 4, about: 'Whole light pulses in a three second cycle.' },
    depth: { default: 0.74, min: 0.25, max: 0.98, about: 'Contrast between the low wick and its brightest pulse.' },
    diffusion: { default: 1.86, min: 1.46, max: 2.23, about: 'Spread of the outer mist relative to the shade.' },
    curl: { default: 0.31, min: 0.1, max: 0.5, about: 'How deeply the eddies cut into the haze.' },
    dust: { default: 14, min: 5, max: 30, about: 'Dust motes lit by the shade each second.' },
  },
  variants: {
    nightLight: { about: 'A small close weave with a slow honey glow for a bedside lamp.', scale: 0.74, colors: ['#ffa942', '#762e18', '#ffc867'], params: { rows: 7, pulses: 1, depth: 0.32, dust: 6 } },
    brazier: { about: 'A squat open basket with quick copper pulses and thick swirling dust.', colors: ['#ff8837', '#702212', '#ffcf53'], params: { rows: 3, reed: 0.16, pulses: 4, dust: 27, curl: 0.49, bend: 0.6 } },
    moonMist: { about: 'Cool mist spreads far from a tightly bound blue lantern.', colors: ['#71bdff', '#39388e', '#9afbe9'], params: { diffusion: 2.21, reed: 0.29, bend: 0.12, pulses: 1 }, parts: { dust: { off: true } } },
    seamGlow: { about: 'Warm amber haze seeping through the narrow seams of a tight, straight cane weave.', colors: ['#ffb347', '#7a3410', '#ffe8a3'], scale: 1.12, params: { rows: 7, reed: 0.31, bend: 0.1, pulses: 2, depth: 0.95, diffusion: 1.74, curl: 0.11, dust: 5 } },
  },
  build: breathing(false), reduced: breathing(true),
});
