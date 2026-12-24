import { defineEffect, TAU } from '../../core/index.ts';
import { stellarDisc, stellarGlint, stellarPlage } from '../../shapes/stellar-hot-spots.ts';

// Rapid magnetic heating followed by a longer cooling tail. Time wraps at the loop seam.
function pulse(t: number, peak: number, span: number): number {
  const dt = (t - peak + 4.5) % 3 - 1.5;
  const v = Math.max(0, 1 - Math.abs(dt) / (dt < 0 ? 0.24 * span : span));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'light.stellar-hot-spots',
  title: 'Flashing stellar hot spots',
  category: 'light',
  use: 'Place at the centre of a star to show active patches flaring in sequence across its photosphere.',
  find: {
    en: ['stellar hot spots flashing brighter', 'solar active regions', 'pulsing star surface', 'photosphere flashes', 'flickering solar plages'],
    zh: ['恒星表面热点闪亮', '太阳活动区', '光球层闪耀', '太阳光斑', '恒星耀斑'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 2.1, extentMax: 3,
  kind: 'glints', objects: ['star'], elemental: true,
  params: {
    radius: { default: 1.45, min: 0.9, max: 1.95, about: 'Radius of the stellar surface in world units.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of active regions sharing the three-second cycle.' },
    patch: { default: 0.34, min: 0.22, max: 0.46, about: 'Size of each bright cluster relative to the stellar radius.' },
    cooling: { default: 0.59, min: 0.32, max: 0.94, about: 'Seconds for an active region to cool after a flash.' },
    rays: { default: 0.51, min: 0.28, max: 0.74, about: 'Length of the diffraction rays in stellar radii.' },
    fringe: { default: 0.18, min: 0.06, max: 0.29, about: 'Reach of the luminous fringe beyond the limb.' },
    grain: { default: 6, min: 3, max: 11, about: 'Number of convection cells per stellar radius.' },
    ejecta: { default: 11, min: 5, max: 21, about: 'Sparks expelled by each magnetic flash.' },
  },
  variants: {
    redGiant: { about: 'Broad slow blooms spread over a swollen red sun.', colors: ['#ff802e', '#a51d32', '#ffce58', '#fffbc1'], params: { radius: 1.85, count: 3, patch: 0.45, cooling: 0.92, grain: 3.5 } },
    whiteDwarf: { about: 'A small blue star flashes with sharp narrow rays.', colors: ['#56caff', '#364abe', '#84fffa', '#f7fffe'], params: { radius: 0.95, cooling: 0.37, rays: 0.7, patch: 0.25 } },
    solarMaximum: { about: 'Many bright regions erupt in overlapping showers of sparks.', params: { count: 7, cooling: 0.81, ejecta: 21, fringe: 0.29, grain: 9 }, colors: ['#ffb12d', '#bc3d15', '#ffdd72', '#fffde8'] },
    rhythmBeat: { about: 'Hot spots flare on a crisp even beat across a dark star, faster and punchier for rhythm and music cues.', speed: 1.5, colors: ['#6d28d9', '#150a3d', '#ff2d95', '#fffbe6'], params: { count: 5, cooling: 0.4, patch: 0.44, rays: 0.74, grain: 4.5, ejecta: 13 } },
  },
  build(fx) {
    const { radius, count, patch, cooling, rays, fringe, grain, ejecta } = fx.p as Record<'radius' | 'count' | 'patch' | 'cooling' | 'rays' | 'fringe' | 'grain' | 'ejecta', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const calm = fx.reduced;
    const turn = TAU * fx.rand.next();
    const quench = { size: (u: number) => Math.max(0, 1 - u * 5) ** 2 };
    fx.shape(stellarDisc, {
      name: 'star', size: R * 1.4, dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { grain, fringe, phase: turn * 4, drift: calm ? 0.04 : 0.23 }, glow: 0.14,
      close: { size: u => Math.max(0, 1 - 1.65 * u * u) ** 2 },
    });
    // A spiral on the front hemisphere. The local tangent plane projects to an ellipse
    // with a radial short axis proportional to the normal's depth component.
    for (let i = 0; i < n; i++) {
      const angle = turn + i * 2.39996 + 0.22 * fx.rand.next();
      const rho = Math.sqrt((i + 0.45) / n) * 0.83;
      const z = Math.sqrt(1 - rho * rho);
      const x = rho * Math.cos(angle), y = rho * Math.sin(angle);
      const pos: [number, number] = [R * x, R * y];
      const peak = 0.13 + (i * 3) / n;
      const weight = 0.88 + 0.22 * fx.rand.next();
      const heat = (u: number) => calm ? 0.32 + 0.17 * Math.cos(TAU * (u - peak / 3)) : pulse(3 * u, peak, cooling);
      fx.shape(stellarPlage, {
        name: 'hotSpots', pos, rot: angle, dur: fx.duration, size: R * patch * weight,
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.42,
        p: { depth: z, heat, phase: fx.rand.next() * 19 }, close: quench,
      });
      fx.shape(stellarGlint, {
        name: 'rays', pos, dur: fx.duration, rot: angle * 0.28, color: 'core', color2: 'accent', color3: 'primary', glow: 0.84,
        size: u => R * rays * weight * (calm ? heat(u) * 0.6 : pulse(u * 3, peak, cooling * 0.58)),
        close: quench,
      });
      if (!calm) {
        fx.field({
          name: 'ejecta', at: peak, count: Math.round(ejecta * fx.intensity), life: [0.15, 0.29],
          from3d: { shape: 'sphere', at: [R * x, R * y, R * z], r: R * patch * 0.19 },
          sprite: 'spark', size: [R * 0.021, R * 0.041], sizeOver: u => 1 - u * u,
          color: ['core', 'accent', 'primary'], alphaOver: u => 1 - u, glow: 0.9,
          speed: [R * 0.65, R * 1.95], drag: 3.2, close: quench,
        });
      }
    }
    fx.sound('hum', { loop: true, volume: 0.19 });
  },
});
