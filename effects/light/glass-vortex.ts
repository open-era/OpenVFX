import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { glassBevel, glassImage, glassTorsion } from '../../shapes/glass-vortex.ts';

type Control = 'radius' | 'throat' | 'twist' | 'peak' | 'panes' | 'lean' | 'rim' | 'flecks';

function reflection(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, throat, twist, peak, panes, lean, rim, flecks } = fx.p as Record<Control, number>;
    const half = radius * Math.sqrt(fx.intensity);
    const offset = fx.rand.range(-0.14, 0.14);
    const tilt = lean + fx.rand.range(-0.055, 0.055);
    const size = keys([0, 0], [0.09, half * 0.86], [0.19, half], [0.78, half], [0.93, 0], [1, 0]);
    const winding = (u: number) => {
      const t = u < peak ? u / peak : (1 - u) / (1 - peak);
      const wave = t * t * (3 - 2 * t);
      return twist * (calm ? 0.48 + 0.04 * wave : wave);
    };
    const surface = {
      radius: throat, twist: winding, pitch: 1.42 / Math.round(panes), tilt,
      drift: (u: number) => offset + (u - 0.5) * (calm ? 0.03 : 0.25),
    };
    // The reflected window remains on hosts that cannot sample the scene.
    if (!calm) fx.post(glassTorsion, {
      name: 'reflection', anchored: true, fallback: 'none',
      p: { radius: u => throat * size(u), twist: winding },
    });
    fx.shape(glassBevel, {
      name: 'pane', size, color: 'secondary', color2: 'primary', color3: 'core', p: { rim }, glow: 0.05,
    });
    fx.shape(glassImage, {
      name: 'reflection', size, color: 'secondary', color2: 'primary', color3: 'accent', p: surface, glow: 0.07,
    });
    fx.shape(glassImage, {
      name: 'highlights', size, color: 'accent', color2: 'core', p: { ...surface, shine: 1 }, glow: 0.42,
    });
    fx.field({
      name: 'flecks', sprite: 'mote', count: flecks * fx.intensity, at: 0.26, emit: 0.55, life: [0.44, 0.78],
      from3d: { shape: 'sphere', r: half * 0.71 }, speed: 0, orbit: calm ? 0 : [2.4, 4.6],
      pull: { to: [0, 0], over: u => calm ? u * 0.04 : u * u }, gravityZ: calm ? 0 : -half * 1.8,
      color: ['accent', 'core', 'primary'], size: [half * 0.014, half * 0.033],
      sizeOver: u => Math.sin(Math.PI * u), glow: 0.62,
    });
    fx.sound('hit', { at: 0.12, volume: 0.09, pitch: 1.75 });
  };
}

export default defineEffect({
  id: 'light.glass-vortex', title: 'Vortex in tinted glass', category: 'light', kind: 'vortex', objects: ['pane'],
  use: 'Center on a mirror or visor when a vortex twists the reflected window lights into a funnel and lets them unwind.',
  find: {
    en: ['vortex warping tinted glass reflection', 'twisting window reflection', 'swirling mirror distortion', 'glass vortex', 'spiral refraction'],
    zh: ['漩涡扭曲有色玻璃倒影', '玻璃反光旋涡', '镜面扭曲', '螺旋折射', '扭转的窗影'],
  },
  timing: 'once', duration: 2.1, extent: 2.2, extentMax: 3.2, events: ['hit.heavy'], needs: ['scene-image'], elemental: true,
  params: {
    radius: { default: 2.2, min: 1.35, max: 3.2, about: 'Half-width of the glass in effect units.' },
    throat: { default: 0.84, min: 0.56, max: 0.87, about: 'Radius of the twisted area as a share of the glass half-width.' },
    twist: { default: 5.4, min: 2.7, max: 6.3, about: 'Peak rotation at the bottom of the funnel in radians.' },
    peak: { default: 0.57, min: 0.36, max: 0.68, about: 'Fraction of the play spent winding the reflection inward.' },
    panes: { default: 4, min: 2, max: 5, about: 'Number of reflected window divisions across the glass.' },
    lean: { default: 0.24, min: -0.47, max: 0.55, about: 'Sideways slope of the reflected uprights.' },
    rim: { default: 0.038, min: 0.017, max: 0.07, about: 'Width of the polished edge relative to the glass half-width.' },
    flecks: { default: 28, min: 8, max: 52, about: 'Number of tiny glints carried into the funnel.' },
  },
  variants: {
    portHole: { about: 'A small, thick piece of sea glass with a tightly wound center.',
      params: { radius: 1.48, rim: 0.068, twist: 6.3, panes: 2 }, colors: ['#45978f', '#123658', '#a6ffcd'] },
    smokedMirror: { about: 'A slow shallow twist spreads through a broad bronze mirror.', speed: 0.72,
      params: { radius: 2.8, twist: 3.2, lean: -0.36, flecks: 10 }, colors: ['#d68954', '#572947', '#ffcc83'] },
    visor: { about: 'A fast spiral of narrow reflection strips plays over an existing visor.', speed: 1.4,
      parts: { pane: { off: true } }, params: { peak: 0.39, panes: 5, lean: 0.5, throat: 0.67 } },
  },
  build: reflection(false), reduced: reflection(true),
});
