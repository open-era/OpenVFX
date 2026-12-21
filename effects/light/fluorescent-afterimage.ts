import { defineEffect, ease } from '../../core/index.ts';
import { clamp01 } from '../../core/curve.ts';
import type { Fx } from '../../core/types.ts';
import { phosphorBloom, phosphorSockets, phosphorTubes } from '../../shapes/fluorescent-afterimage.ts';

function build(fx: Fx) {
  const { length, gauge, exposure, persistence, drift, spread, burn } = fx.p as Record<
    'length' | 'gauge' | 'exposure' | 'persistence' | 'drift' | 'spread' | 'burn', number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const w = length * k;
  const h = gauge * k;
  const phase = fx.rand.range(0, 11);
  const slip = fx.rand.range(-0.36, 0.36);
  const restart = fx.rand.range(0.177, 0.222);
  const strike = fx.rand.range(0.383, 0.419);
  const cut = strike + 0.185 * exposure;
  const pulses: [number, number][] = calm ? [[0, cut]] : [[0, 0.121 * exposure], [restart, restart + 0.071 * exposure], [strike, cut]];

  // Read back the latest exposure at any age, including in the gaps between strikes.
  const live = (u: number) => {
    let light = 0;
    for (const [on, off] of pulses) {
      const attack = ease.smooth(clamp01((u - on) / (calm ? 0.12 : 0.022)));
      const stop = ease.smooth(clamp01((off - u) / (calm ? 0.13 : 0.018)));
      light = Math.max(light, attack * stop);
    }
    return light;
  };
  const age = (u: number) => {
    let last = 0;
    for (const [on, off] of pulses) {
      const recharge = ease.smooth(clamp01((u - on) / 0.04));
      last += (Math.min(u, off) - last) * recharge;
    }
    return clamp01((u - last) / Math.min(persistence, 0.97 - cut));
  };
  const print = (u: number) => ease.smooth(clamp01(u / 0.085)) * (1 - age(u)) ** 1.35;
  const socket = (u: number) => 1 - ease.smooth(clamp01((u - cut) / 0.106));
  const offset = (u: number) => drift * k * (calm ? 0.55 : 1) *
    (0.87 * ease.outCubic(clamp01(u / 0.148)) + 0.49 * ease.out(age(u)));

  fx.shape(phosphorBloom, {
    name: 'spill', size: [w * 1.11, h * spread], color: 'primary', color2: 'secondary',
    alpha: u => (flat ? 0.23 : 0.56) * live(u), glow: 0.85,
  });
  fx.shape(phosphorSockets, {
    name: 'fixture', size: [w, u => h * (flat ? socket(u) : 1)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    alpha: u => (flat ? 0.87 : 0.44) * socket(u),
  });
  fx.shape(phosphorTubes, {
    name: 'afterimage', size: [w, h], pos: u => [slip * offset(u), -offset(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.35,
    p: { phase, residue: 1, wear: age, charge: u => burn * (flat ? 1.22 * print(u) : 1 - 0.48 * age(u)) },
    alpha: u => flat ? (print(u) > 0.035 ? 1 : 0) : 0.8 * print(u),
  });
  fx.shape(phosphorTubes, {
    name: 'discharge', size: [w, h], color: 'core', color2: 'primary', color3: 'accent',
    glow: 0.74, p: { phase, charge: u => 0.81 + 0.25 * live(u) }, alpha: live,
  });
  fx.sound('hum', { pitch: 0.89, volume: 0.2 });
}

export default defineEffect({
  id: 'light.fluorescent-afterimage',
  title: 'Flickering fluorescent light afterimage',
  category: 'light',
  use: 'Centre on a failing ceiling light to leave a displaced double imprint in view through the blackouts.',
  find: {
    en: ['flickering fluorescent light afterimage', 'tube light ghost during blackout', 'retinal burn in', 'lingering phosphor image', 'failing strip light'],
    zh: ['闪烁的日光灯残影', '荧光灯熄灭余像', '断电灯管重影', '视网膜残像'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.1, extent: 2.32, extentMax: 3.15,
  kind: 'echo', objects: ['fixture'],
  params: {
    length: { default: 2, min: 1.32, max: 2.72, about: 'Half length of the tube assembly.' },
    gauge: { default: 0.51, min: 0.37, max: 0.69, about: 'Sets the thickness and spacing of the glass pair.' },
    exposure: { default: 1, min: 0.69, max: 1.18, about: 'How long the starter holds each discharge.' },
    persistence: { default: 0.36, min: 0.21, max: 0.41, about: 'Fraction of the play needed for a retinal trace to die away.' },
    drift: { default: 0.69, min: 0.34, max: 1.08, about: 'Separation of the phantom tubes below the light.' },
    spread: { default: 2.76, min: 1.85, max: 3.55, about: 'Width of the live spill in multiples of the glass gauge.' },
    burn: { default: 0.91, min: 0.57, max: 1.28, about: 'Thickness of the phosphor print relative to the live tubes.' },
  },
  variants: {
    exitSign: { about: 'A short green emergency fitting leaves a heavy violet ghost.', colors: ['#64ffa8', '#325784', '#d581ff'], params: { length: 1.35, gauge: 0.6, burn: 1.2 } },
    coldStart: { about: 'Thin cold tubes struggle to start with short exposures and a tight echo.', colors: ['#81caff', '#4241b8', '#44ffe2'], params: { gauge: 0.39, drift: 0.37, exposure: 0.71, persistence: 0.25 } },
    sunspot: { about: 'An amber bank leaves a widely displaced print after the power fails.', colors: ['#ffb83d', '#e6494e', '#78d2ff'], params: { spread: 3.4, drift: 1.04, persistence: 0.4, length: 2.39 } },
  },
  build, reduced: build,
});
