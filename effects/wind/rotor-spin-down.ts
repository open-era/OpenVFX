import { defineEffect, keys } from '../../core/index.ts';
import { rotorBearing, sweptRotor } from '../../shapes/swept-rotor.ts';

const duration = 2.8;
const tau = Math.PI * 2;

function coast(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const blades = Math.round(p.count!);
  const radius = p.radius! * Math.sqrt(fx.intensity);
  const turns = calm ? 0.09 : p.turns!;
  const progress = (u: number) => Math.max(0, 1 - u / p.brake!);
  // Integrate a steadily falling angular velocity. Once the brake catches,
  // hold the last angle long enough to see that the rotor has stopped.
  const angle = (u: number) => 0.28 - tau * turns * progress(u) ** 2.3;
  const collapse = keys([0, 1], [0.83, 1], [0.88, 0.87], [0.96, 0], [1, 0]);
  const size = (u: number) => radius * collapse(u);
  const cups = p.cups! > 0.5;
  const sweep = cups ? 0 : p.sweep!;
  const chord = Math.min(p.chord!, 0.99 / blades);

  for (let i = 0; i < blades; i++) {
    const phase = i * tau / blades - sweep;
    for (let j = 0; j < 2; j++) {
      const orbit = (cups ? 0.72 : 0.89) + (j ? 0.075 : -0.036);
      const reach = p.wake! * tau / blades * (j ? 0.62 : 1) * (calm ? 0.32 : 1);
      fx.ribbon({
        name: 'slipstream', dur: duration * p.brake!,
        path: (s, u) => {
          const a = angle(u * p.brake!) + phase - (1 - s) * reach * (1 - u) ** 1.3;
          const r = radius * (orbit + 0.026 * (1 - s));
          return [Math.cos(a) * r, Math.sin(a) * r];
        },
        width: u => radius * (j ? 0.032 : 0.088) * (1 - u) * (calm ? 0.48 : 1),
        taper: s => s ** 0.7, color: j ? ['primary', 'core'] : ['secondary', 'accent', 'core'],
        glow: 0.62,
      });
    }
  }
  fx.shape(sweptRotor, {
    name: 'blades', dur: duration, size, rot: angle, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { blades, sweep, chord, cup: cups ? 1 : 0 },
  });
  fx.sprites({
    name: 'dust', sprite: 'mote', count: p.dust! * fx.intensity, at: 0.14, emit: 1.15,
    life: [0.68, 1.18], dir: 0, spread: tau, speed: [1.1 * radius, 2.05 * radius], drag: 2.25,
    gravity: 2.25, size: [0.044, 0.081], sizeOver: keys([0, 0], [0.21, 1], [0.6, 0.86], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.12,
  });
  fx.shape(rotorBearing, {
    name: 'bearing', dur: duration, size: u => size(u) * p.hub!, rot: angle,
    color: 'accent', color2: 'secondary', color3: 'core',
    p: { lock: keys([0, 0], [p.brake! - 0.04, 0], [p.brake!, 1], [0.88, 1]) },
  });
  fx.sound('whoosh', { pitch: 0.78, volume: 0.5 });
  fx.sound('click' as Parameters<typeof fx.sound>[0], { at: duration * p.brake!, volume: 0.38 });
  fx.signal('stopped', duration * p.brake!);
}

export default defineEffect({
  id: 'wind.rotor-spin-down',
  title: 'Spinning blades slowing down',
  category: 'wind',
  use: 'Place at the axle of a fan or propeller when its power cuts out and the blades coast to a stop.',
  find: {
    en: ['spinning blades slowing down', 'rotor spin down', 'fan switching off', 'propeller coasting to a stop', 'wind turbine braking'],
    zh: ['叶片旋转减速', '风扇停转', '螺旋桨慢慢停下', '转子制动'],
  },
  events: ['charge.release'],
  timing: 'once', duration, extent: 2.25, extentMax: 2.95,
  kind: 'orbit', objects: ['blades', 'bearing'],
  params: {
    count: { default: 3, min: 2, max: 6, about: 'Number of blades sharing the axle.' },
    radius: { default: 1.85, min: 1.25, max: 2.45, about: 'Reach of the spinning tips in world units.' },
    chord: { default: 0.19, min: 0.11, max: 0.23, about: 'Half breadth of a blade at the tip relative to its reach.' },
    sweep: { default: 0.34, min: 0.04, max: 0.56, about: 'Backward curve of each blade in radians.' },
    hub: { default: 0.235, min: 0.19, max: 0.33, about: 'Bearing radius relative to the rotor.' },
    turns: { default: 2.35, min: 1.1, max: 3.8, about: 'Revolutions left when the motor cuts out.' },
    brake: { default: 0.71, min: 0.52, max: 0.79, about: 'Fraction of the play spent braking before the spindle locks.' },
    wake: { default: 0.83, min: 0.36, max: 1.12, about: 'Length of a tip trail as a share of blade spacing.' },
    dust: { default: 16, min: 0, max: 68, about: 'Loose grains settling out of the draft, 0 for none.' },
    cups: { default: 0, min: 0, max: 1, about: 'Above half, replace the blades with wind-catching cups on spokes.' },
  },
  variants: {
    dustCups: { about: 'Three hollow wind cups slow as a cloud of ochre dust settles around them.',
      colors: ['#edb570', '#764534', '#ffe7a1'], params: { cups: 1, dust: 68, chord: 0.21, turns: 1.65, wake: 0.52 } },
    vanes: { about: 'A dense fan of broad straight vanes brakes sharply in a clean vent.',
      colors: ['#81d6bf', '#315261', '#ffbf59'], params: { count: 6, sweep: 0.04, chord: 0.16, brake: 0.56, hub: 0.32, dust: 0 } },
    nightTrail: { about: 'Two narrow blades draw long luminous arcs against the night sky.',
      colors: ['#638af7', '#352971', '#46fff3', '#daffff'], params: { count: 2, chord: 0.13, wake: 1.12, turns: 3.35, dust: 0 },
      parts: { slipstream: { blend: 'add', glow: 1.5 } } },
    fanShadow: { about: 'Dark fan blades and long trailing shadow arcs coast to a stop as if cast on a wall.',
      colors: ['#575d72', '#303445', '#8f95ab'], glow: 0, speed: 0.85,
      params: { count: 4, chord: 0.21, sweep: 0.46, hub: 0.21, turns: 2.2, brake: 0.78, wake: 1.08, dust: 0 },
      parts: {
        slipstream: { size: 1.45, opacity: 0.85, colors: ['#3c4155', '#5a6076', '#8b92a8'] },
        bearing: { colors: ['#343949', '#202331', '#6c7288'] },
      } },
  },
  build(fx) { coast(fx, false); },
  reduced(fx) { coast(fx, true); },
});
