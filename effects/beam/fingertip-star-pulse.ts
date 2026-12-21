import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import {
  fingertipSolid, gloveBodySolid, gloveCuffSolid, gloveFoldsSolid,
  pointingGlove, receivingStar, starSolid,
} from '../../shapes/fingertip-star-pulse.ts';

const duration = 1.56;
const launch = 0.08;
const interval = 0.52;

function beat(t: number): number {
  if (t <= 0 || t >= 0.48) return 0;
  return t < 0.105 ? ease.outCubic(t / 0.105) : 1 - ease.inOut((t - 0.105) / 0.375);
}

export default defineEffect({
  id: 'beam.fingertip-star-pulse',
  title: 'Fingertip star pulse',
  category: 'beam',
  use: 'Place the origin at a pointing fingertip and aim at a star to light it up twice as the beam delivers each pulse.',
  find: {
    en: ['fingertip beam makes star pulse', 'finger ray lights up a star', 'point at a star to charge it', 'star brightens on beam contact'],
    zh: ['指尖光束让星星脉动', '手指射出光线点亮星星', '星星受击闪亮', '指向五角星充能'],
  },
  events: ['attack.shoot', 'ui.confirm'],
  timing: 'once', duration, elemental: true,
  extent: 3.46, extentMax: 5.05, center: [1.68, 0],
  kind: 'pathpulse', objects: ['glove', 'star'],
  params: {
    reach: { default: 3.65, min: 2.45, max: 4.85, about: 'Distance from the fingertip to the star when no target is supplied.' },
    width: { default: 0.14, min: 0.075, max: 0.24, about: 'Width of the luminous thread between pulses.' },
    flight: { default: 0.26, min: 0.16, max: 0.39, about: 'Seconds for each bead of light to reach the star.' },
    radius: { default: 0.86, min: 0.62, max: 1.14, about: 'Size of the star and its halo at full charge.' },
    waist: { default: 0.43, min: 0.31, max: 0.54, about: 'Distance to the notches between star points as a share of its size.' },
    gloveSize: { default: 0.82, min: 0.61, max: 1.04, about: 'Size of the hand behind the fingertip.' },
    count: { default: 7, min: 4, max: 10, about: 'Number of short rays cast out by the star on each beat.' },
  },
  variants: {
    wish: { about: 'A little gold star answers a fine, quick thread for a small reward.', colors: ['#ffbe39', '#cc552b', '#ffec86'], params: { reach: 2.6, radius: 0.65, width: 0.08, flight: 0.17, count: 4 } },
    beacon: { about: 'A broad blue ray feeds an oversized star for a major unlock.', colors: ['#42baff', '#4742d3', '#9affdf'], params: { width: 0.23, radius: 1.12, waist: 0.51, count: 10 } },
    distant: { about: 'A slow violet signal crosses a long gap to a sharply pointed star.', colors: ['#be72ff', '#6b30bf', '#ff87bc'], params: { reach: 4.82, flight: 0.38, waist: 0.32, gloveSize: 0.64 }, speed: 0.82 },
    goldenTip: {
      about: 'A gold glow climbs the pointing finger to a bright pulsing fingertip as the hand appears.',
      colors: ['#ffd700', '#c98a00', '#fff6c2'],
      params: { gloveSize: 1.04, width: 0.2 },
      speed: 0.3,
      scale: 1.25,
      glow: 1.6,
      parts: {
        beam: { off: true }, bead: { off: true }, halo: { off: true }, rays: { off: true }, star: { off: true }, starlight: { off: true },
        glove: { speed: 0.87 },
        fingertip: { speed: 0.56 },
      },
    },
  },
  build(fx) {
    const { reach, width, flight, radius, waist, gloveSize, count } = fx.p as Record<
      'reach' | 'width' | 'flight' | 'radius' | 'waist' | 'gloveSize' | 'count', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const first = launch + flight;
    const second = first + interval;
    const k = Math.sqrt(fx.intensity);
    const r = radius * (0.68 + 0.32 * k);
    const w = width * k;
    const phase = fx.rand.next() * TAU;
    const tilt = (fx.rand.next() - 0.5) * 0.24;
    const goal = (): Vec2 => fx.target ?? [reach, 0];
    const [gx, gy] = goal();
    const starPos: Vec3 = [gx, 0, gy];
    const angle = () => Math.atan2(goal()[1], goal()[0]);
    const arcZ = (s: number) => (calm ? 0.08 : 0.18) * Math.sin(Math.PI * s) * (phase < Math.PI ? 1 : -1);
    const along = (s: number): Vec3 => [goal()[0] * s, goal()[1] * s, arcZ(s)];
    const power = (u: number) => (calm ? 0.48 : 1) * (beat(u * duration - first) + 0.88 * beat(u * duration - second));
    const close = keys([0, 1], [0.82, 1], [0.97, 0]);
    const handScale = keys([0, 0.78], [0.09, 1], [0.7, 1], [0.86, 0]);
    const hand = (u: number) => {
      const size = gloveSize * handScale(u);
      return flat && size < 0.19 ? 0 : size;
    };
    const glovePos = (u: number) => {
      const a = angle(), h = hand(u);
      return [h * (0.2 * Math.sin(a) - 0.9 * Math.cos(a)), -h * (0.9 * Math.sin(a) + 0.2 * Math.cos(a))] as Vec2;
    };
    const handTilt = () => -angle();
    fx.mesh({
      name: 'glove', geometry: gloveBodySolid, size: hand, tilt: handTilt,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.65, emissive: 0.3,
      fallback: {
        shape: pointingGlove,
        spec: {
          name: 'glove', size: hand, rot: angle, pos: glovePos,
          color: 'primary', color2: 'secondary', color3: 'accent',
          p: { charge: keys([0, 0], [0.09, 1], [0.64, 0.8], [0.74, 0]) },
        },
      },
    });
    fx.mesh({
      name: 'glove', geometry: gloveCuffSolid, size: hand, tilt: handTilt,
      color: 'secondary', color2: 'accent', color3: 'primary', rim: 0.5, emissive: 0.2,
      fallback: 'none',
    });
    fx.mesh({
      name: 'glove', geometry: gloveFoldsSolid, size: hand, tilt: handTilt,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.16,
      fallback: 'none',
    });

    // The lead bead draws the channel; the last one pulls its tail off the hand.
    const channel = second + 0.15 - launch;
    const head = (u: number) => clamp01(u * channel / flight);
    const tail = (u: number) => clamp01((u * channel - interval - flight) / 0.15);
    const profile = keys([0, 0.35], [0.12, 1], [0.38, 0.82], [0.64, 1], [0.88, 0.76], [1, 0]);
    const ray = { name: 'beam', at: launch, dur: channel, path: along, head, tail, segments: 20, taper: (s: number) => 0.74 + 0.4 * s };
    fx.ribbon({ ...ray, width: u => w * 1.55 * profile(u), color: ['secondary', 'primary', 'secondary'], glow: 0.35 });
    fx.ribbon({ ...ray, width: u => w * 0.62 * profile(u), color: ['accent', 'core', 'accent'], glow: 0.9 });
    const tipScale = keys([0, 0], [0.12, 1], [0.78, 0.86], [1, 0]);
    fx.mesh({
      name: 'fingertip', dur: launch + interval + 0.15, geometry: fingertipSolid,
      size: u => w * 2 * tipScale(u), color: 'primary', color2: 'core', color3: 'accent',
      rim: 0.8, emissive: 0.85,
      fallback: {
        shape: disc,
        spec: {
          name: 'fingertip', dur: launch + interval + 0.15, size: u => w * 2 * tipScale(u),
          color: 'primary', color2: 'core', glow: 0.85, p: { radius: 0.59, hole: -0.1 },
        },
      },
    });

    for (let i = 0; i < 2; i++) {
      const at = launch + i * interval;
      const hit = at + flight;
      const bead = (u: number) => (0.1 + 0.55 * w) * (0.65 + 0.35 * Math.sin(Math.PI * u));
      fx.shape(disc, { name: 'bead', at, dur: flight, pos: along, rot: angle,
        size: [u => bead(u) * 2.5, u => bead(u) * 1.35], color: 'accent', color2: 'core', glow: 0.85, p: { radius: 0.59, hole: -0.1 } });
      const haloSize = r * (calm ? 1.13 : 1.54);
      fx.mesh({
        name: 'halo', at: hit, dur: 0.41, geometry: 'ring3', pos: starPos,
        rot: Math.PI / 2 + (i ? -0.22 : 0.22), tilt: Math.PI / 2 - 0.12,
        size: u => haloSize * (0.23 + 0.68 * ease.outCubic(u)),
        color: 'accent', color2: 'core', color3: 'primary', rim: 0.8, emissive: 0.88,
        alpha: flat ? 1 : keys([0, 0.85], [0.32, 0.68], [1, 0]),
        fallback: {
          shape: ring,
          spec: {
            name: 'halo', at: hit, dur: 0.41, pos: goal, size: haloSize,
            color: 'accent', color2: 'primary', glow: 0.72,
            alpha: flat ? 1 : keys([0, 0.85], [0.32, 0.68], [1, 0]),
            p: { radius: u => 0.23 + 0.68 * ease.outCubic(u), width: u => flat ? (u < 0.72 ? 0.12 - 0.085 * u : 0) : 0.09 * (1 - u) ** 1.5 },
          },
        },
      });
      const rays = Math.max(2, Math.round(count * k * (calm ? 0.5 : 1)));
      for (let j = 0; j < rays; j++) {
        const a = phase + i * 0.6 + TAU * (j + fx.rand.next() * 0.3) / rays;
        const elev = calm ? 0 : (fx.rand.next() - 0.5) * 1.1;
        const len = r * (calm ? 1.12 : 1.44 + 0.49 * fx.rand.next());
        const ce = Math.cos(elev), se = Math.sin(elev);
        fx.ribbon({ name: 'rays', at: hit + 0.025, dur: 0.28 + 0.12 * fx.rand.next(), segments: 5,
          path: s => [goal()[0] + Math.cos(a) * ce * len * s, goal()[1] + Math.sin(a) * ce * len * s, se * len * s],
          head: u => 0.35 + 0.65 * ease.outCubic(u), tail: u => 0.35 + 0.65 * u,
          width: u => r * 0.16 * (1 - u * u), taper: s => 1.36 - 0.8 * s,
          color: j % 2 ? 'accent' : 'primary', glow: 0.88 });
      }
      fx.sound('sparkle', { at: hit, pitch: 1.04 + i * 0.32, volume: 0.52 });
    }
    if (!flat) fx.shape(glow, { name: 'halo', pos: () => [goal()[0], goal()[1], -0.08], size: u => r * (0.88 + 0.82 * power(u)) * close(u),
      color: 'primary', alpha: u => 0.14 + 0.72 * power(u), glow: 1 });
    const starRot = (u: number) => (calm ? 0 : 0.25 + 0.28 * Math.sin(u * TAU));
    const starTilt = (u: number) => -(tilt + (calm ? 0 : 0.095 * power(u)));
    const starShape2d = (u: number) => tilt + (calm ? 0 : 0.095 * power(u));
    fx.mesh({
      name: 'star', geometry: starSolid(waist, 0.38, 0.05), pos: starPos,
      rot: starRot, tilt: starTilt,
      size: u => r * (0.54 + 0.54 * power(u)) * close(u),
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.65, emissive: 0.26,
      fallback: {
        shape: receivingStar,
        spec: {
          name: 'star', pos: goal, rot: starShape2d,
          size: u => r * (0.54 + 0.54 * power(u)) * close(u),
          color: 'primary', color2: 'secondary', color3: 'core', glow: 0.18,
          p: { waist, power },
        },
      },
    });
    const coreFactor = 0.51 * (1 + (waist - 0.43) * 0.7);
    fx.mesh({
      name: 'starlight', geometry: starSolid(waist, 0.46, 0.05), pos: starPos,
      rot: starRot, tilt: starTilt,
      size: u => r * coreFactor * power(u),
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.85, emissive: 0.85,
      fallback: {
        shape: receivingStar,
        spec: {
          name: 'starlight', pos: goal, size: u => r * coreFactor * power(u),
          rot: starShape2d, color: 'accent', color2: 'primary', color3: 'core', glow: 0.85,
          p: { waist, power: 1 },
        },
      },
    });
    fx.signal('contact', first);
    fx.sound('zap', { at: launch, pitch: 1.45, volume: 0.34 });
  },
});
