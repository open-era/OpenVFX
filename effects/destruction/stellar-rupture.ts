import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { stellarCrust, stellarLance } from '../../shapes/stellar-rupture.ts';

export default defineEffect({
  id: 'destruction.stellar-rupture',
  title: 'Star splitting open',
  category: 'destruction',
  use: 'Place at the centre of a dying star when its surface splits open and exposes a flash of plasma.',
  find: {
    en: ['star surface splitting with flash', 'sun breaking apart', 'stellar rupture', 'cracked photosphere', 'star core bursting out', 'solar fracture'],
    zh: ['恒星表面裂开闪光', '太阳裂开', '星体破裂', '恒星内核爆闪', '光球层撕裂'],
  },
  events: ['explode.large'],
  timing: 'once', duration: 1.1, extent: 2.6, extentMax: 3.65,
  kind: 'deform', objects: ['star'], elemental: true,
  params: {
    radius: { default: 1.14, min: 0.78, max: 1.5, about: 'Radius of the unbroken star in units.' },
    grain: { default: 5, min: 2.5, max: 9, about: 'Number of convection cells across a stellar radius.' },
    angle: { default: 0, min: -1.57, max: 1.57, about: 'Tilt of the split in radians from the vertical, before small variations in the fault.' },
    opening: { default: 0.46, min: 0.22, max: 0.64, about: 'Distance each half travels in star radii.' },
    delay: { default: 0.26, min: 0.16, max: 0.36, about: 'Seconds for the fault to spread before the core flashes.' },
    flare: { default: 1.9, min: 1.3, max: 2.35, about: 'Length of the flash along the split in star radii.' },
    sparks: { default: 28, min: 9, max: 54, about: 'How many plasma streaks escape from the two ends of the split.' },
    speed: { default: 7, min: 4.5, max: 9, about: 'Launch speed of the fastest plasma streaks in units per second.' },
  },
  variants: {
    redGiant: { about: 'A bloated red sun slowly opens to reveal a golden interior.', colors: ['#ff671e', '#981238', '#ffca48', '#fff7d6'], params: { radius: 1.48, delay: 0.36, grain: 3, opening: 0.56 }, speed: 0.78 },
    whiteDwarf: { about: 'A tiny blue star splits in a quick pair of needle jets.', colors: ['#76ceff', '#3947ce', '#abfaff', '#ffffff'], params: { radius: 0.8, delay: 0.17, flare: 2.3, sparks: 14, speed: 8.6 }, speed: 1.3 },
    equatorial: { about: 'A horizontal fault showers debris across the equator of a tightly packed star.', params: { angle: 1.57, grain: 8, opening: 0.27, sparks: 52, flare: 1.5 } },
  },
  build(fx) {
    const { radius, grain, opening, delay, flare, sparks, speed } = fx.p as Record<'radius' | 'grain' | 'opening' | 'delay' | 'flare' | 'sparks' | 'speed', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const tilt = fx.p.angle + (fx.rand.next() - 0.5) * 0.88;
    const axis = tilt + Math.PI / 2;
    const start = delay / 0.94;
    const phase = fx.rand.next();
    const flat = fx.look.solid > 0;
    const scale = keys([0, 0.76], [0.12, 1], [start, 1], [start + 0.09, 1.06], [0.59, 0.94], [0.8, 0.55], [1, 0]);
    const crustP = { grain, phase, remnant: scale, fault: (u: number) => 1.1 * Math.min(1, u / start),
      gap: (u: number) => opening * ease.outCubic(Math.min(1, Math.max(0, (u - start) / 0.42))),
      heat: keys([0, 0], [start, 1], [0.66, 0.25], [1, 0]) };
    // Build the splitting star from spherical front/back slices so the rupture canyon reads in 3D.
    for (const [zf, rf] of [[-0.45, 0.89], [-0.24, 0.97], [0.24, 0.97], [0.45, 0.89]] as const) {
      fx.shape(stellarCrust, {
        name: 'star', dur: 0.94, pos: u => [0, 0, zf * r * scale(u)], facing: 'upright',
        size: (r * rf) / 0.55, rot: tilt,
        color: 'secondary', color2: 'secondary', color3: 'primary', glow: 0,
        alpha: flat ? 1 : fall(0.59), p: crustP,
      });
    }
    fx.shape(stellarCrust, {
      name: 'star', dur: 0.94, pos: [0, 0, 0], facing: 'upright', size: r / 0.55, rot: tilt,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.24,
      alpha: flat ? 1 : fall(0.59), p: crustP,
    });
    const seam = (s: number): [number, number, number] => {
      const y = s * 2 - 1;
      const t = y * 1.65 + phase;
      const tooth = (x: number) => Math.abs(x - Math.floor(x) - 0.5) - 0.25;
      const x = 0.32 * tooth(t) + 0.12 * tooth(t * 2.7) - 0.15 * y;
      const z = r * 0.48 * Math.sqrt(Math.max(0.05, 1 - y * y * 0.85));
      return [r * (x * Math.cos(tilt) - y * Math.sin(tilt)), r * (x * Math.sin(tilt) + y * Math.cos(tilt)), z];
    };
    fx.ribbon({ name: 'fault', dur: delay + 0.15, path: seam,
      head: u => 0.5 + 0.5 * Math.min(1, u * (delay + 0.15) / delay), tail: u => 0.5 - 0.5 * Math.min(1, u * (delay + 0.15) / delay),
      width: keys([0, 0.018 * r], [delay / (delay + 0.15), 0.1 * r], [1, 0]),
      color: ['accent', 'core', 'accent'], glow: 0.9,
    });
    const flash = keys([0, 0.08], [0.22, 1], [0.54, 0.66], [1, 0]);
    fx.shape(burst, { name: 'flash', at: delay - 0.025, dur: 0.25, pos: [0, 0, 0.05], facing: 'upright', rot: axis,
      size: u => r * flare * flash(u), color: 'accent', color2: 'core', glow: 0.96,
      p: { spikes: 9, sharp: 3, inner: 0.14, jitter: 0.42 } });
    fx.shape(stellarLance, { name: 'flash', at: delay - 0.035, dur: 0.32, pos: [0, 0, 0], facing: 'upright', rot: axis,
      size: [u => r * flare * flash(u), u => 0.46 * r * flash(u)], color: 'primary', color2: 'core', glow: 1,
      p: { waist: flat ? 0.86 : 0.72 } });
    fx.shape(stellarLance, { name: 'flash', at: delay - 0.035, dur: 0.32, pos: [0, 0, 0], facing: 'floor', rot: axis,
      size: [u => r * flare * flash(u), u => 0.42 * r * flash(u)], color: 'primary', color2: 'core', glow: 0.85,
      alpha: 0.7, p: { waist: flat ? 0.86 : 0.72 } });
    for (const side of [-1, 1]) {
      const dir = axis + (side < 0 ? Math.PI : 0);
      fx.sprites({ name: 'jets', sprite: 'spark', at: delay, emit: 0.095,
        count: Math.round(sparks * fx.intensity / 2), life: [0.26, 0.6],
        from: { shape: 'point', at: [0.61 * r * Math.cos(dir), 0.61 * r * Math.sin(dir)] },
        dir, spread: 0.88, speed: [0.45 * speed * k, speed * k], drag: 3.5,
        depthOffset: p => (p.r[3] - 0.5) * 2.2 * r * k * (0.35 + 0.65 * p.u),
        size: [0.058 * k, 0.105 * k], aspect: [1.8, 3.8], sizeOver: fall(0.32),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.85 });
    }
    fx.feel({ at: delay, shake: 0.19, zoom: 0.025 });
    fx.sound('hit', { at: delay, pitch: 0.58 });
  },
});
