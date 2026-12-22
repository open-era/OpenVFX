import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { handJaws, puppetLamp } from '../../shapes/hand-jaws.ts';

const duration = 1.05;
type Control = 'radius' | 'gape' | 'biteAt' | 'ears' | 'fangs' | 'rim' | 'rays' | 'snapSize';

function performanceFor(motion: number) {
  return (fx: Fx<Control>) => {
    const { radius, gape, biteAt, ears, fangs, rim, rays, snapSize } = fx.p as Record<Control, number>;
    const size = radius * Math.sqrt(fx.intensity);
    const contact = biteAt * duration;
    const tilt = (fx.rand.next() - 0.5) * 0.18 * motion;
    const reveal = keys([0, 0], [0.07, 0.65], [0.17, 0.96], [0.26, 1], [0.72, 1], [0.81, 0.84], [0.92, 0.16], [0.97, 0]);
    const projection = (u: number) => reveal(u) * size;
    const angle = keys([0, -0.18], [0.24, 0], [biteAt - 0.1, 0.07], [biteAt, 0], [biteAt + 0.06, -0.045], [0.79, 0], [1, 0.11]);
    const jaw = keys([0, 0.31], [0.23, 0.86], [biteAt - 0.12, 1], [biteAt - 0.055, 0.82], [biteAt, 0], [biteAt + 0.065, 0], [biteAt + 0.12, 0.045], [0.81, 0], [1, 0]);
    fx.shape(puppetLamp, {
      name: 'spotlight', size: projection, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { rim: rim * 2.4 },
    });
    fx.shape(handJaws, {
      name: 'shadow', size: projection, rot: u => angle(u) * motion + tilt,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { gape: u => jaw(u) * gape * (0.52 + 0.48 * motion), ear: ears, fang: fangs, rim },
    });
    const sparkLife = 0.23;
    const turn = fx.rand.angle();
    fx.shape(burst, {
      name: 'snap', at: contact, dur: sparkLife,
      pos: u => {
        const t = biteAt + u * sparkLife / duration;
        const tip = 0.49 * projection(t);
        const a = angle(t) * motion + tilt;
        return [Math.cos(a) * tip, Math.sin(a) * tip];
      },
      rot: turn, size: keys([0, size * snapSize * 0.44], [0.14, size * snapSize * (0.5 + 0.5 * motion)], [0.49, size * snapSize * 0.72], [1, 0]),
      color: 'accent', color2: 'secondary', glow: 0,
      p: { spikes: Math.round(rays), inner: 0.32, sharp: 1.35, jitter: 0.22 },
    });
    fx.signal('bite', contact);
    fx.sound('hit', { at: contact, pitch: 1.32, volume: 0.68 });
    fx.feel({ at: contact, shake: 0.12 * motion, hitstop: 32 * motion });
  };
}

export default defineEffect({
  id: 'shadow.hand-jaws',
  title: 'Shadow puppet bite',
  category: 'shadow',
  use: 'Centre the pool of light on a target to show a hand shadow opening its jaws and snapping shut to the right.',
  find: {
    en: ['hand shadow jaws closing', 'shadow puppet bite', 'snapping fingers and thumb', 'wolf hand silhouette', 'shadow play chomp'],
    zh: ['手影张嘴咬合', '手影狼', '手指和拇指合拢', '影子咬人', '手影戏'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 1.85, extentMax: 2.4,
  kind: 'shadow', objects: [],
  params: {
    radius: { default: 1.8, min: 1.1, max: 2.35, about: 'Half size of the hand and its projection in world units.' },
    gape: { default: 1.05, min: 0.62, max: 1.44, about: 'Angle in radians between the finger and thumb before the bite.' },
    biteAt: { default: 0.54, min: 0.41, max: 0.65, about: 'Fraction of the performance at which the jaws meet.' },
    ears: { default: 0.56, min: 0.44, max: 0.69, about: 'Height of the folded fingers forming the ears.' },
    fangs: { default: 0.098, min: 0.04, max: 0.145, about: 'Length of the pointed teeth cast inside the open hand.' },
    rim: { default: 0.021, min: 0.009, max: 0.043, about: 'Width of the coloured edge on the hand and the light.' },
    rays: { default: 7, min: 4, max: 12, about: 'Number of points in the spark where the fingertips meet.' },
    snapSize: { default: 0.24, min: 0.13, max: 0.37, about: 'Size of the contact spark relative to the projection.' },
  },
  variants: {
    candlelight: { about: 'Warm amber light and short teeth give a gentle puppet show.', colors: ['#ffb331', '#68233b', '#ff673d'], params: { ears: 0.47, fangs: 0.04, gape: 0.72, biteAt: 0.63 }, speed: 0.84 },
    wolf: { about: 'Tall ears and long fangs close wide around a violet moon.', colors: ['#9f89ff', '#300c50', '#ff739d'], params: { ears: 0.69, fangs: 0.143, gape: 1.4, rim: 0.034, snapSize: 0.32 } },
    nip: { about: 'A small quick bite with a four-point contact spark suits a light hit.', scale: 0.73, speed: 1.45, params: { rays: 4, snapSize: 0.16, biteAt: 0.42, ears: 0.45 } },
    swell: { about: 'A huge slow projection swells out of the lamp and recedes again before the jaws snap.', scale: 1.12, speed: 0.66, params: { radius: 2.25, fangs: 0.11, rim: 0.026, snapSize: 0.27 } },
    smudge: { about: 'A soft grey shadow whose outline blurs into a wide smoky edge as the jaws close with a faint spark.', colors: ['#8a8a8a'], saturation: 0, brightness: 1.9, edge: 1, speed: 0.88, params: { rim: 0.043, fangs: 0.04, gape: 0.88, biteAt: 0.58, snapSize: 0.16 } },
  },
  build: performanceFor(1),
  reduced: performanceFor(0),
});
