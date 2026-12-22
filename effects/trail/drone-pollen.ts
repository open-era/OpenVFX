import { defineEffect, fade, keys } from '../../core/index.ts';
import { pollenCopter } from '../../shapes/pollen-copter.ts';

export default defineEffect({
  id: 'trail.drone-pollen', category: 'trail', title: 'Fast drone leaving a pollen trail',
  use: 'Place at the midpoint of a pollination run and aim along the crop row for a quick quadcopter flyby.',
  find: {
    en: ['fast drone leaving pollen trail', 'pollinator drone', 'quadcopter scattering pollen', 'crop dusting flyby', 'pollen wake'],
    zh: ['无人机高速飞过留下花粉轨迹', '授粉无人机', '四旋翼飞行器', '播撒花粉', '花粉尾迹'],
  },
  events: ['dash'], timing: 'once', duration: 1.52, extent: 3.6, extentMax: 4.7,
  kind: 'trail', objects: ['drone'],
  params: {
    range: { default: 5.4, min: 3.4, max: 7, about: 'Distance covered along the flight line in units.' },
    span: { default: 1.1, min: 0.65, max: 1.24, about: 'Half span of the drone including the rotor guards.' },
    rotor: { default: 0.295, min: 0.21, max: 0.37, about: 'Radius of each fan relative to the half span.' },
    bank: { default: 0.46, min: 0.08, max: 0.86, about: 'Height of the bank over the middle of the run.' },
    count: { default: 7, min: 4, max: 15, about: 'Grains released per pulse of the spreader.' },
    grain: { default: 0.085, min: 0.06, max: 0.115, about: 'Radius of the larger pollen grains.' },
    spread: { default: 1.55, min: 0.65, max: 2.6, about: 'Top speed at which the rotor wash scatters pollen.' },
    linger: { default: 0.62, min: 0.35, max: 0.72, about: 'Seconds the last grains hang in the air after each pulse.' },
  },
  variants: {
    orchard: { about: 'A large orchard drone casts a wide cloud of golden pollen.',
      colors: ['#ffbf33', '#954612', '#fff28a'], params: { span: 1.15, spread: 2.5, count: 14, grain: 0.1 } },
    scout: { about: 'A fast scouting drone flies straight and lays down a narrow line of amber marker pollen.',
      speed: 1.35, colors: ['#f69b20', '#344b9e', '#28bed0'],
      params: { span: 1, rotor: 0.34, bank: 0.1, spread: 1.05, grain: 0.095, count: 9, linger: 0.7 } },
    moonflower: { about: 'A steep bank leaves a long trail of luminous lilac grains for night crops.',
      colors: ['#d2abff', '#7444c1', '#75ffed'], params: { bank: 0.85, range: 4.4, linger: 0.72, grain: 0.11 } },
    blossomReach: { about: 'A slow, low pollination drone drifts close among blossoms, trailing a dense cloud of soft pink and cream pollen that hangs in the air.',
      colors: ['#ff9fc4', '#b83d74', '#fff3c4'], speed: 0.62, glow: 1.2,
      params: { range: 3.4, span: 0.86, rotor: 0.27, bank: 0.08, count: 15, grain: 0.078, spread: 0.9, linger: 0.72 } },
  },
  build(fx) {
    const { range, span, rotor, bank, count, grain, spread, linger } = fx.p as Record<
      'range' | 'span' | 'rotor' | 'bank' | 'count' | 'grain' | 'spread' | 'linger', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const flight = 0.84;
    const width = range * (calm ? 0.35 : 1);
    const rise = bank * (calm ? 0.25 : 1) * fx.rand.range(0.9, 1.1);
    const x = (u: number) => width * (u - 0.5 - 0.026 * Math.sin(2 * Math.PI * u));
    const y = (u: number) => rise * (Math.sin(Math.PI * u) - 0.5);
    const tilt = (u: number) => Math.atan2(Math.PI * rise * Math.cos(Math.PI * u), width) - 0.09;
    const hull = span * Math.pow(fx.intensity, 0.2);
    const unfold = fade(0.12, 0.16);
    const size = (u: number) => hull * unfold(u);
    const speed = spread * (calm ? 0.33 : 1);
    const radius = grain * Math.pow(fx.intensity, 0.22) * (fx.look.solid > 0 ? 0.87 : 1.22);
    const pollenTone = fx.recoloured('pollen') ? 'primary' : 'gold';

    // Each pulse is left in place as the craft advances. Alternating ports feed the two slipstreams.
    for (let i = 0; i < 23; i++) {
      const u = 0.085 + i * 0.036;
      const side = i % 2 ? 1 : -1;
      const px = x(u) - 0.66 * size(u);
      const py = y(u) + side * 0.075 * size(u);
      const at = u * flight;
      fx.sprites({ name: 'pollen', at, count: count * fx.intensity, sprite: 'mote',
        from: { shape: 'disc', r: 0.14 * size(u), at: [px, py] },
        life: [0.56 * linger, linger], dir: Math.PI - side * 0.75, spread: 2.9,
        speed: [0.3 * speed, speed], drag: 1.65, gravity: 1.6,
        size: [radius * 0.52, radius], sizeOver: keys([0, 0.6], [0.14, 1], [0.62, 0.84], [1, 0]),
        color: [pollenTone, pollenTone, pollenTone, 'secondary'], alphaOver: fade(0.06, 0.45), glow: 0.45,
      });
      if (i % 2 === 0) {
        fx.sprites({ name: 'clusters', at, count: 2 * fx.intensity, sprite: 'disc',
          from: { shape: 'disc', r: 0.12 * size(u), at: [px, y(u)] },
          life: [0.62 * linger, linger], speed: [0.25 * speed, 0.88 * speed], drag: 1.35, gravity: 2.3,
          size: [radius * 0.76, radius * 1.3], sizeOver: keys([0, 0.5], [0.18, 1], [0.58, 0.86], [1, 0]),
          color: ['core', 'accent', 'primary'], alphaOver: fade(0.05, 0.32), glow: 0.12,
        });
      }
    }
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'slipstream', dur: flight, segments: 16,
        path: (s, u) => {
          const t = Math.max(0, u - (1 - s) * (calm ? 0.12 : 0.28));
          const a = tilt(t);
          const lateral = side * (0.16 + 0.16 * s);
          return [x(t) - size(t) * (0.53 * Math.cos(a) + lateral * Math.sin(a)),
            y(t) + size(t) * (lateral * Math.cos(a) - 0.53 * Math.sin(a))];
        },
        width: u => 0.058 * size(u), taper: s => s * (2 - s), color: ['secondary', 'primary', 'core'], glow: 0.32,
      });
    }
    fx.shape(pollenCopter, { name: 'drone', dur: flight, size, pos: u => [x(u), y(u)],
      rot: tilt,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { rotor, phase: u => phase + (calm ? 0.8 : 23) * u },
    });
    fx.sound('hit', { at: 0.06, volume: 0.14, pitch: 1.7 });
  },
});
