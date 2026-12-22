import { defineEffect, keys } from '../../core/index.ts';
import { climbingCord, glovedForearm } from '../../shapes/forearm-rope-wrap.ts';

export default defineEffect({
  id: 'status.forearm-rope-wrap',
  title: 'Rope climbing a forearm',
  category: 'status',
  use: 'Play at the middle of a forearm when a snare winds from wrist to elbow, rotating the wrap to follow the limb.',
  find: {
    en: ['rope coils climbing forearm', 'rope winding up arm', 'wrist to elbow binding', 'wrap arm in cord', 'snare tightening around glove'],
    zh: ['绳索沿前臂缠绕', '从手腕缠到手肘', '捆住手臂', '绳圈收紧'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.2, extent: 2.2, extentMax: 2.55,
  kind: 'rings', objects: ['forearm'],
  params: {
    turns: { default: 4, min: 3, max: 6, about: 'Number of turns the rope makes up the sleeve.' },
    reach: { default: 2.04, min: 1.55, max: 2.48, about: 'Distance from the wrist seam to the elbow in units.' },
    radius: { default: 0.5, min: 0.38, max: 0.66, about: 'Radius of the forearm at its broadest point.' },
    thickness: { default: 0.175, min: 0.115, max: 0.23, about: 'Diameter of the braided cord in units.' },
    slack: { default: 0.21, min: 0.05, max: 0.39, about: 'Extra clearance of each loose loop before it grips.' },
    winding: { default: 1.35, min: 0.85, max: 1.58, about: 'Seconds to lay the last turn at the elbow.' },
    angle: { default: 0.84, min: 0.15, max: 1.55, about: 'Direction from wrist to elbow in radians above horizontal.' },
  },
  variants: {
    hemp: { about: 'Three broad turns of rough flax rope catch a short sleeve.', colors: ['#d9923b', '#483032', '#ffdb88', '#fff2cd'], params: { turns: 3, thickness: 0.228, reach: 1.7, winding: 1.04 } },
    tight: { about: 'Six narrow turns bind the full length of the raised arm.', params: { turns: 6, thickness: 0.125, reach: 2.44, slack: 0.07, angle: 1.42 } },
    loose: { about: 'A heavy cord winds slowly in wide loops over an outstretched arm.', params: { angle: 0.24, radius: 0.63, slack: 0.38, winding: 1.57, thickness: 0.21 } },
  },
  build(fx) {
    const { turns, reach, radius, thickness, slack, winding, angle } = fx.p as Record<'turns' | 'reach' | 'radius' | 'thickness' | 'slack' | 'winding' | 'angle', number>;
    // End on a front pass and allow another fraction of a beat to take up the slack.
    const count = Math.round(turns) - 0.5;
    const phase = fx.rand.angle();
    const rot = angle + 0.035 * Math.sin(phase);
    const k = Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.065, 2.15*k], [0.765, 2.15*k], [0.82, 1.91*k], [0.91, 0.73*k], [0.975, 0]);
    const head = (u: number) => Math.min(count + 0.7, u * fx.duration / winding * (count + 0.7));
    const p = { reach, radius, count, width: thickness, phase, head, slack: fx.reduced ? slack*0.18 : slack };
    const common = { dur: fx.duration, size: [size, (u: number) => size(u) * 1.25 / 2.15] as const, rot, glow: 0, facing: 'upright' as const };
    const zAt = (z: number) => (u: number): [number, number, number] => [0, 0, z * (size(u) / 2.15)];
    // Layer rear rope turns, a six-slice thick gloved forearm, and front rope coils gripping the sleeve.
    for (const z of [-0.31, -0.27, -0.23]) {
      fx.shape(climbingCord, { ...common, name: 'underTurns', pos: zAt(z), color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, back: 1 } });
    }
    const armSlices: readonly [number, number][] = [
      [-0.2, 0.86], [-0.15, 0.93], [-0.1, 0.97], [-0.05, 0.99], [0, 1], [0.05, 1],
    ];
    for (const [z, scale] of armSlices) {
      fx.shape(glovedForearm, { ...common, name: 'forearm', pos: zAt(z), color: 'secondary', color2: 'primary', color3: 'accent', p: { reach, radius: radius * scale } });
    }
    for (const z of [0.09, 0.13, 0.17]) {
      fx.shape(climbingCord, { ...common, name: 'coils', pos: zAt(z), color: 'primary', color2: 'accent', color3: 'core', p: { ...p, back: 0 } });
    }
    fx.sound('hit', { at: winding, volume: 0.32, pitch: 0.74 });
    fx.signal('bound', winding);
  },
});
