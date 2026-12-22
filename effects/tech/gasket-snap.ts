import { defineEffect, TAU } from '../../core/index.ts';

function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'tech.gasket-snap',
  title: 'Rubber gasket snap',
  category: 'tech',
  use: 'Place at the centre of a hatch when its rubber seal peels out of the groove under tension and snaps back in.',
  find: {
    en: ['rubber gasket peels and snaps', 'elastic seal snaps back', 'O-ring peeling out of a groove', 'hatch seal recoil'],
    zh: ['橡胶密封圈剥离回弹', '舱门胶条弹回', '橡胶垫圈拉伸', '密封圈脱槽复位'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.25, extent: 1.83, extentMax: 2.32, center: [0, 0.44],
  kind: 'peel', objects: ['flange', 'groove'],
  params: {
    radius: { default: 1.38, min: 1, max: 1.65, about: 'Half the width of the seated seal in units.' },
    depth: { default: 0.53, min: 0.38, max: 0.67, about: 'Height of the oval as a fraction of its width.' },
    thickness: { default: 0.23, min: 0.16, max: 0.32, about: 'Cross section of the relaxed rubber cord in units.' },
    lift: { default: 1.24, min: 0.63, max: 1.48, about: 'Distance the rubber stretches out of its seat.' },
    span: { default: 1.17, min: 0.78, max: 1.55, about: 'Angle in radians peeled away on either side of the pull.' },
    tension: { default: 0.49, min: 0.35, max: 0.56, about: 'Fraction of the play spent pulling before release.' },
    bounce: { default: 0.19, min: 0.06, max: 0.32, about: 'Size of the rebound relative to the pull.' },
    ticks: { default: 5, min: 3, max: 9, about: 'Number of short impact strokes at the reseating point.' },
  },
  variants: {
    vacuum: { about: 'A heavy blue vacuum seal pulls slowly away across a broad arc.', colors: ['#547796', '#182436', '#96c8d3'], params: { thickness: 0.32, span: 1.54, tension: 0.56, bounce: 0.07 }, speed: 0.83 },
    silicone: { about: 'A thin orange silicone ring stretches high and bounces twice.', colors: ['#ff7139', '#792849', '#ffbe6a'], params: { lift: 1.48, thickness: 0.17, bounce: 0.32, span: 0.92 } },
    valve: { about: 'A small round valve seal pops back into its seat with a short stroke.', params: { radius: 1.02, depth: 0.67, lift: 0.68, tension: 0.37, ticks: 3 }, speed: 1.32 },
  },
  build(fx) {
    const { radius, depth, thickness, lift, span, tension, bounce, ticks } = fx.p as Record<
      'radius' | 'depth' | 'thickness' | 'lift' | 'span' | 'tension' | 'bounce' | 'ticks', number>;
    const calm = fx.reduced;
    const pull = fx.rand.range(-0.31, 0.31);
    const bias = fx.rand.range(-0.15, 0.15);
    const top = radius * depth;
    const tilt = Math.sqrt(Math.max(0.05, 1 - depth * depth));
    const rear = radius * tilt;
    const height = lift * (calm ? 0.34 : 1) * Math.pow(fx.intensity, 0.22);
    const fallTime = calm ? 0.17 : 0.082;
    const seat = tension + fallTime;
    const reveal = (u: number) => smooth(u / 0.09) * (1 - smooth((u - 0.77) / 0.16));
    const draw = {
      dur: fx.duration, head: 1, tail: 0, alpha: (u: number) => 1 - smooth((u - 0.85) / 0.08),
      taper: () => 1, segments: 36, glow: 0,
    };

    // Measured from the pulled point, so the join is hidden at the front of the flange.
    const profile = (s: number, u: number): number => {
      const a = (s - 0.5) * TAU;
      const load = smooth((u - 0.035) / (tension - 0.035));
      const reach = span * (0.34 + 0.66 * load) * (1 + bias * Math.sign(a));
      const d = Math.abs(a) / reach;
      if (d >= 1) return 0;
      const arch = (1 - d * d) ** 2;
      // The shoulders reseat first. A short damped wave travels back out from contact.
      const release = smooth((u - tension + d * d * 0.041) / fallTime);
      const age = Math.max(0, u - seat - d * 0.053);
      const recoil = calm ? 0 : bounce * Math.sin(age * 53) * Math.exp(-age * 14);
      return arch * (load * (1 - release) + recoil);
    };
    const oval = (offset: number, flex: boolean, layerZ = 0) => (s: number, u: number): [number, number, number] => {
      const angle = (s - 0.5) * TAU + pull;
      const strain = flex ? profile(s, u) : 0;
      return [radius * Math.sin(angle) + bias * height * strain,
        top * Math.cos(angle) + height * strain + offset * thickness * reveal(u),
        -rear * Math.cos(angle) + (layerZ + 0.25 * offset) * thickness * reveal(u) + 0.08 * height * strain];
    };
    const width = (factor: number) => (u: number) => thickness * factor * reveal(u);
    fx.ribbon({ ...draw, name: 'flange', path: oval(-0.27, false, -0.18), width: width(1.96), color: 'secondary' });
    fx.ribbon({ ...draw, name: 'flange', path: oval(0, false, 0), width: width(1.92), color: ['accent', 'core', 'accent', 'primary', 'accent'] });
    // The mounting ears stay on the fixed rim even when the entire back arc lifts clear.
    for (const angle of [-2.55, -1.57, -0.59, 0.59, 1.57, 2.55]) {
      const ear = (r: number, layerZ: number) => (s: number, u: number): [number, number, number] => {
        const size = thickness * reveal(u);
        const x = (radius + size * 0.86) * Math.sin(angle);
        const y = (top + size * 0.81) * Math.cos(angle);
        const z = -(rear + size * 0.81 * tilt) * Math.cos(angle);
        return [x + size * r * Math.cos(TAU * s),
          y + size * r * 0.76 * Math.sin(TAU * s),
          z - size * r * 0.76 * tilt * Math.sin(TAU * s) + layerZ * size];
      };
      fx.ribbon({ ...draw, segments: 8, name: 'flange', path: ear(0.41, -0.12), width: width(0.49), color: 'secondary' });
      fx.ribbon({ ...draw, segments: 8, name: 'flange', path: ear(0.43, 0.06), width: width(0.31), color: 'accent' });
    }
    fx.ribbon({ ...draw, name: 'groove', path: oval(0, false, 0.14), width: width(1.28), color: 'secondary' });
    fx.ribbon({ ...draw, name: 'groove', path: oval(0, false, 0.24), width: width(0.48), color: 'accent' });

    const cord = { ...draw, segments: 48, taper: (s: number) => 1 - 0.17 * Math.exp(-(((s - 0.5) * 8) ** 2)) };
    fx.ribbon({ ...cord, name: 'rubber', path: oval(0.04, true, 0.34), width: width(1.16), color: 'secondary' });
    fx.ribbon({ ...cord, name: 'rubber', path: oval(0.16, true, 0.46), width: width(0.78), color: 'primary' });
    fx.ribbon({ ...cord, name: 'lip', path: oval(0.32, true, 0.58), width: width(0.22), color: ['accent', 'primary', 'core', 'accent', 'primary'] });

    const at = seat * fx.duration;
    const count = Math.max(2, Math.round(ticks * Math.sqrt(fx.intensity)));
    for (let i = 0; i < count; ++i) {
      const a = 2.48 * (i / (count - 1) - 0.5) + fx.rand.range(-0.08, 0.08);
      const length = fx.rand.range(0.28, 0.51) * (calm ? 0.45 : 1);
      fx.ribbon({ name: 'snap', at, dur: 0.19, segments: 5, head: 1, tail: 0,
        path(s, u) {
          const r = thickness * 0.8 + length * (u + s * (1 - u * u));
          return [radius * Math.sin(pull) + r * Math.sin(a),
            top * Math.cos(pull) + r * Math.cos(a),
            -rear * Math.cos(pull) - r * tilt * Math.cos(a) * 0.45];
        },
        taper: s => Math.sin(Math.PI * s), width: u => thickness * 0.55 * (1 - u * u), color: ['primary', 'secondary', 'accent'],
      });
    }
    fx.signal('snap', at);
    fx.sound('hit', { at, pitch: 1.52, volume: 0.54 });
    fx.feel({ at, shake: 0.055 });
  },
});
