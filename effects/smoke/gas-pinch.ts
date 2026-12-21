import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import { gasBud, gasCollector, gasThroat } from '../../shapes/gas-pinch.ts';

type Param = 'reach' | 'width' | 'radius' | 'curl' | 'pinch' | 'drift' | 'count' | 'pole';

export default defineEffect({
  id: 'smoke.gas-pinch', title: 'Pale gas stream pinching off', category: 'smoke',
  use: 'Place at a valve facing right as its last thread of gas closes and a detached puff drifts away.',
  find: {
    en: ['pale gas stream pinching off', 'gas jet breaking into a puff', 'vapour neck closing', 'last breath of steam', 'detached mist puff'],
    zh: ['淡色气流收缩断开', '气柱缩颈断裂', '蒸汽喷流断开', '阀门关闭时的最后一团雾气'],
  },
  events: ['charge.release'], kind: 'vapour', objects: ['fittings'], elemental: true,
  timing: 'once', duration: 1.8, center: [1.9, 0], extent: 2.28, extentMax: 3.24,
  params: {
    reach: { default: 2.56, min: 2.02, max: 3.08, about: 'Distance from the nozzle to the head before separation.' },
    width: { default: 0.68, min: 0.44, max: 0.91, about: 'Thickness of the stream feeding the puff.' },
    radius: { default: 0.69, min: 0.46, max: 0.86, about: 'Size of the cloud that gathers ahead of the neck.' },
    curl: { default: 0.29, min: 0.06, max: 0.48, about: 'Depth of the rolling bends along the jet.' },
    pinch: { default: 0.86, min: 0.66, max: 1.03, about: 'Seconds from opening the valve until the throat seals.' },
    drift: { default: 0.95, min: 0.28, max: 1.32, about: 'Distance the puff coasts after breaking free.' },
    count: { default: 12, min: 5, max: 23, about: 'Number of small eddies shed by the separated cloud.' },
    pole: { default: 0, min: 0, max: 1, about: 'Height of a receiving pole that catches the gas, 0 for none.' },
  },
  variants: {
    poleFeed: { about: 'Luminous gas feeds the collar of a tall receiving pole.', colors: ['#37e7fb', '#4763dc', '#aaffd9', '#e5ffff'],
      params: { pole: 1, curl: 0.17, pinch: 1.03, radius: 0.49, drift: 0.28, count: 7 }, parts: { stream: { blend: 'add' } } },
    coldBreath: { about: 'A broad icy breath rolls into a slow cloud just beyond the mouth.', colors: ['#9abbdc', '#587899', '#c3edf7', '#f7ffff'],
      params: { width: 0.9, radius: 0.84, reach: 2.04, drift: 0.54, count: 20 }, speed: 0.77 },
    leak: { about: 'A thin green leak snaps shut and throws a small puff downwind.', colors: ['#9fd864', '#408165', '#e7fe73', '#ffffd9'],
      params: { width: 0.45, radius: 0.48, reach: 2.94, curl: 0.45, drift: 1.26, pinch: 0.68 }, speed: 1.18 },
  },
  build(fx) {
    const { reach, width, radius, curl, pinch, drift, count, pole } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * TAU;
    const roll = (0.85 + fx.rand.next() * 0.55) * (fx.reduced ? 0.2 : 1);
    const flat = fx.look.solid > 0;
    const feed = pinch + 0.46;
    const head = (t: number) => reach * k * (0.08 + 0.92 * ease.outCubic(Math.min(1, t / (pinch * 0.87))));
    const coast = drift * k * (1 - pole) * (fx.reduced ? 0.35 : 1);
    const detach = (t: number) => ease.out(Math.max(0, (t - pinch) / (1.73 - pinch)));
    const cloudX = (t: number) => head(t) + coast * detach(t);
    const cloudY = (t: number) => 0.34 * coast * detach(t) * detach(t);

    const bend = curl * (fx.reduced ? 0.45 : 1);
    const flow = (u: number) => u * feed * (fx.reduced ? 1 : 6.5);
    const thickness = keys([0, 0.12], [0.13, 1], [pinch / feed, 1], [0.91, 0.45], [1, 0]);

    if (pole > 0) {
      fx.shape(gasCollector, { name: 'fittings', dur: 1.68, facing: 'upright', pos: [k * (reach + radius * 0.44), 0, 0],
        size: [0.18 * k, pole * 1.43 * k], color: 'primary', color2: 'secondary', color3: 'core',
        alpha: fade(0.09, 0.22), p: { charge: keys([0, 0], [pinch * 0.32, 0], [pinch * 0.44, 1], [0.8, 0.7], [1, 0]) } });
    }
    fx.shape(gasCollector, { name: 'fittings', dur: feed + 0.1, facing: 'upright', pos: [-0.09 * k, 0, 0], rot: Math.PI * 0.5,
      size: [width * 0.62 * k, 0.22 * k], color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: fade(0.07, 0.22), p: { charge: fade(0.16, 0.45) } });
    fx.shape(gasThroat, {
      name: 'stream', dur: feed, facing: 'upright', pos: u => [head(u * feed) * 0.5, 0, 0],
      size: [u => head(u * feed) * 0.64, width * k * 1.25], material: 'steam',
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0.1,
      alpha: flat ? 1 : fade(0.08, 0.3),
      p: {
        phase, curl: bend, flow, thickness,
        seal: u => ease.smooth(Math.max(0, Math.min(1, (u * feed / pinch - 0.5) * 2))),
        retreat: u => ease.out(Math.max(0, Math.min(1, (u * feed - pinch) / 0.23))),
      },
    });
    // A pair of rolling filaments wrap the throat until the waist breaks.
    const opening = fade(0.14, 0.39);
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'stream', dur: pinch, material: 'steam', segments: 40,
        path: (s, u) => {
          const t = u * pinch;
          const a = 9 * s - flow(t / feed) + phase;
          const envelope = Math.sin(Math.PI * s) * width * k;
          const y = bend * (0.72 * Math.sin(a) + 0.28 * Math.sin(a * 1.94));
          const orbit = side * (0.12 + 0.21 * s) * thickness(t / feed);
          return [head(t) * s, envelope * (y + 0.44 * orbit * Math.sin(a)), envelope * (0.46 * bend + orbit) * Math.cos(a)];
        }, width: u => width * k * 0.32 * thickness(u * pinch / feed),
        color: side > 0 ? 'core' : 'accent', alpha: u => 0.36 * opening(u), glow: 0.1 });
    }
    fx.sprites({ name: 'eddies', sprite: 'puff', at: pinch - 0.06, emit: 0.17, count: count * fx.intensity,
      depthOffset: p => (p.r[3] - 0.5) * (radius * k + coast * p.u),
      from: { shape: 'disc', at: [reach * k, 0], r: 0.57 * radius * k }, life: [0.32, 0.61],
      dir: 0, spread: 2.5, speed: [0.38 * coast, 1.82 * coast + 0.23 * k], gravity: -0.9 * k,
      size: [0.12 * radius * k, 0.29 * radius * k], sizeOver: keys([0, 0.35], [0.44, 1], [1, 0]),
      color: ['primary', 'accent', 'core'], material: 'steam', alpha: flat ? 0.72 : 0.52, alphaOver: fade(0.24, 0.5), glow: 0.07 });
    fx.volume({
      name: 'puff', dur: 1.73, fallback: gasBud, thickness: 0.94, density: 1.35, turbulence: 1.1, flow: roll,
      pos: u => [cloudX(u * 1.73), cloudY(u * 1.73), 0.32 * coast * detach(u * 1.73) * Math.sin(phase)],
      size: u => 1.14 * radius * k * (0.06 + 0.94 * ease.out(Math.min(1, 1.73 * u / pinch))) * (1 + 0.33 * detach(u * 1.73)),
      color: 'core', color2: 'primary', color3: 'secondary', material: 'steam', alpha: fade(0.09, 0.36), glow: 0.08,
      p: { phase, roll: u => roll * u, fray: u => ease.in(Math.max(0, (u - 0.59) / 0.41)) },
    });
    fx.sound('hiss', { volume: 0.38 });
  },
});
