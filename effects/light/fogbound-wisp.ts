import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { wispAureole, wispFog } from '../../shapes/fogbound-wisp.ts';

type Params = 'travel' | 'bob' | 'radius' | 'halo' | 'depth' | 'curl' | 'current' | 'layers';

function drift(fx: Fx<Params>, calm: boolean): void {
  const { travel, bob, radius, halo, depth, curl, current, layers } = fx.p;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const reach = travel * (calm ? 0.38 : 1);
  const x = (u: number) => reach * (1 - Math.pow(1 - u, 1.45) - 0.53);
  const y = (u: number) => 0.13 + bob * (calm ? 0.18 : 1) * Math.sin(phase * 0.28 + 7.5 * u);
  const light = keys([0, 0], [0.11, 1], [0.33, 0.9], [0.46, 1], [0.68, 0.6], [0.83, 0]);
  const size = (u: number) => radius * (0.78 + 0.22 * k) * light(u);
  const banks = Math.round(layers);
  // The wisp leaves in front of the bank and sinks back into it as it drifts on.
  const lightZ = (u: number) => depth * (0.44 - 0.94 * u + 0.12 * Math.sin(phase * 0.9 + 4.6 * u));
  function bank(i: number, front: boolean): void {
    const lane = front ? 0 : i / (banks - 1) * 2 - 1;
    const width = front ? 1.57 : 1.78 - Math.abs(lane) * 0.37;
    const height = depth * (front ? 0.48 : 0.81);
    const offset = fx.rand.next() * 0.26;
    const pass = current * (calm ? 0.12 : 1);
    const center = (u: number) => (front ? 1.14 : 0.43) + offset - pass * (u - 0.4) * (front ? 0.8 : 0.45);
    const rise = (u: number) => front ? y(u) - Math.max(0, 0.62 - u) * 1.55 : lane * depth * 0.66;
    // Mist folds stack back through depth: the low lane sits level with the wisp, the high lanes recede.
    const zFold = (u: number) => front
      ? depth * (0.9 + 0.1 * (u - 0.5) + 0.04 * Math.sin(phase + 2.6 * u))
      : depth * (-0.58 * (lane + 1) + 0.08 * (u - 0.5) + 0.05 * Math.sin(phase + 1.7 * i + 2.2 * u));
    const veil = keys([0, 0], [0.16 + offset * 0.5, 1], [0.65 + lane * 0.05, 1], [0.94 + lane * 0.03, 0]);
    fx.shape(wispFog, {
      name: front ? 'veil' : 'mist', pos: u => [center(u), rise(u), zFold(u)],
      facing: front ? undefined : [lane * 0.42, 0.12 * lane * Math.cos(phase + i), 1],
      size: [u => width * (flat ? veil(u) : Math.sqrt(veil(u))), u => height * veil(u)],
      color: front || lane > 0 ? 'accent' : 'secondary', color2: front ? 'secondary' : 'primary', color3: 'core',
      alpha: flat ? 1 : u => veil(u) * (front ? 0.88 : 0.62), glow: 0.06,
      p: {
        flow: pass * 2.3, curl, lamp: u => (x(u) - center(u)) / width,
        shine: u => light(u) * (flat ? 0.48 : 0.9) * Math.exp(-5 * (rise(u) - y(u)) ** 2),
      },
    });
  }
  for (let i = banks - 1; i >= 0; i--) bank(i, false);
  fx.shape(wispAureole, {
    name: 'aureole', pos: u => [x(u), y(u), lightZ(u)], size: u => size(u) * halo,
    color: 'primary', color2: 'accent', glow: 0.86, alpha: flat ? 1 : light,
    p: { gleam: u => 0.9 + (calm ? 0 : 0.12) * Math.sin(phase + u * 12) },
  });
  fx.shape(disc, {
    name: 'beacon', pos: u => [x(u), y(u), lightZ(u)], size: u => 1.65 * size(u),
    color: flat ? 'secondary' : 'primary', color2: 'core', glow: 0.84, p: { radius: 0.49, hole: -0.4, bloom: 1.1 },
  });
  bank(0, true);
  fx.sound('sweep', { volume: 0.21, pitch: 0.68 });
}

export default defineEffect({
  id: 'light.fogbound-wisp',
  title: 'Small light drifting into fog',
  category: 'light',
  use: 'Place at the edge of a fog bank to let a lone guiding light drift right and disappear behind the mist.',
  find: {
    en: ['small light drifting into fog', 'wisp fading into mist', 'lost guiding light', 'firefly vanishing in haze'],
    zh: ['微光飘入雾中', '迷雾中的引路灯', '光点消失在薄雾里', '雾中萤火'],
  },
  events: ['teleport.out'],
  timing: 'once', duration: 3.2, extent: 2.65, extentMax: 3.2,
  kind: 'glow', objects: [], elemental: true,
  params: {
    travel: { default: 2.7, min: 1.7, max: 3.4, about: 'Distance the light travels across the fog.' },
    bob: { default: 0.27, min: 0.06, max: 0.48, about: 'Height of the dip in the flight path.' },
    radius: { default: 0.2, min: 0.14, max: 0.28, about: 'Radius of the light before it recedes.' },
    halo: { default: 3.6, min: 2.4, max: 4.6, about: 'Spread of the glimmer around the light in core radii.' },
    depth: { default: 0.9, min: 0.55, max: 1.3, about: 'Thickness of the mist bank.' },
    curl: { default: 0.82, min: 0.22, max: 1.15, about: 'How strongly the edges of the fog roll.' },
    current: { default: 1, min: 0.35, max: 1.55, about: 'Speed of the fog blowing across the light.' },
    layers: { default: 4, min: 2, max: 6, about: 'Number of overlapping folds in the distant mist.' },
  },
  variants: {
    marsh: { about: 'A green marsh light skims low over a thin layer of vapour.', colors: ['#a2ffc5', '#146b79', '#4db594'], params: { depth: 0.55, bob: 0.09, layers: 3, travel: 3.3 } },
    dusk: { about: 'A warm amber glimmer lingers in deep violet evening fog.', colors: ['#ffbc63', '#583482', '#aa588d'], speed: 0.72, params: { halo: 4.4, layers: 6, depth: 1.25, current: 0.48 } },
    snow: { about: 'A cold pinpoint bobs into fast banks of windblown white mist.', colors: ['#e6fbff', '#448cce', '#91b7ff'], speed: 1.34, params: { radius: 0.15, bob: 0.45, current: 1.55, curl: 1.12 } },
    winding: { about: 'A bright guide light snakes in wide bends through a thick luminous mist bank.', colors: ['#cfeaff', '#2a4a7a', '#ffd98a'], speed: 0.72, glow: 1.5, intensity: 1.15, stretch: [1.25, 1.45], params: { travel: 3.4, bob: 0.48, radius: 0.24, halo: 4.6, depth: 0.9, curl: 0.9, current: 0.45, layers: 5 } },
  },
  build(fx) { drift(fx, false); },
  reduced(fx) { drift(fx, true); },
});
