import { defineEffect, keys, TAU } from '../../core/index.ts';
import { flyaroundSky, flyaroundStone } from '../../shapes/asteroid-flyaround.ts';

export default defineEffect({
  id: 'ambient.asteroid-flyaround',
  title: 'Camera orbit around a spinning asteroid',
  category: 'ambient',
  use: 'Center this flyaround on a space encounter or an asteroid inspection view.',
  find: {
    en: ['camera orbit around spinning asteroid', 'asteroid flyaround', 'circling shot of a tumbling space rock', 'rotating cratered meteor in a star field'],
    zh: ['镜头环绕自转的小行星', '小行星环拍', '太空岩石翻滚', '星空中的陨石'],
  },
  events: ['ui.select', 'spawn'],
  timing: 'once', duration: 6, extent: 3, extentMax: 3.6,
  kind: 'orbit', objects: ['asteroid'], elemental: true,
  params: {
    radius: { default: 3, min: 1.8, max: 3.6, about: 'Half-width of the entire shot in world units.' },
    orbit: { default: 1, min: 0.4, max: 1.25, about: 'Camera revolutions during the shot.' },
    spin: { default: 0.76, min: 0.2, max: 1.5, about: 'Turns the rock makes around its own inclined axis.' },
    pitch: { default: 0.32, min: 0.06, max: 0.62, about: 'Maximum camera elevation above and below the equator in radians.' },
    approach: { default: 0.24, min: 0.04, max: 0.42, about: 'Extra magnification as the camera passes closest.' },
    length: { default: 1, min: 0.78, max: 1.1, about: 'Length of the rock along its major axis.' },
    pits: { default: 1, min: 0.55, max: 1.32, about: 'Diameter of the impact craters and their raised lips.' },
    stars: { default: 48, min: 30, max: 72, about: 'Star fields per revolution along the celestial equator.' },
  },
  variants: {
    polar: { about: 'Climb high over the poles of a pale, slow-turning rock.', params: { pitch: 0.62, spin: 0.26, length: 1.09 }, colors: ['#b7dae8', '#354162', '#ffeace'] },
    survey: { about: 'Take a wide, leisurely survey past a small, heavily pitted body.', params: { approach: 0.05, orbit: 0.48, length: 0.8, pits: 1.32, stars: 67 }, speed: 0.78 },
    iron: { about: 'Skim a fast-tumbling iron shard in copper light.', params: { spin: 1.45, pitch: 0.09, pits: 0.65, approach: 0.41 }, colors: ['#ce794e', '#49374e', '#ffdc94'] },
  },
  build(fx) {
    const { radius, orbit, spin, pitch, approach, length, pits, stars } = fx.p as Record<
      'radius' | 'orbit' | 'spin' | 'pitch' | 'approach' | 'length' | 'pits' | 'stars', number>;
    const start = fx.rand.angle();
    const phase = fx.rand.angle();
    const motion = fx.reduced ? 0.055 : 1;
    const size = radius * Math.sqrt(fx.intensity);
    const open = keys([0, 0], [0.025, 0.74], [0.065, 1], [0.88, 1], [0.95, 0.55], [0.99, 0]);
    const frame = (u: number) => size * open(u);
    const yaw = (u: number) => start + TAU * orbit * motion * u;
    const elevation = (u: number) => pitch * Math.sin(yaw(u) + 0.45);
    const camera = { yaw, elevation };
    fx.shape(flyaroundSky, {
      name: 'stars', pos: [0, 0, -0.36 * size], facing: 'upright', size: frame, color: 'primary', color2: 'secondary', glow: 0.3,
      p: { ...camera, cells: Math.round(stars), flare: 0 },
    });
    fx.shape(flyaroundSky, {
      name: 'beacons', pos: [0, 0, 0.2 * size], facing: 'upright', size: frame, color: 'accent', color2: 'core', glow: 0.55,
      p: { ...camera, cells: Math.round(stars * 0.38), flare: 1 },
    });
    fx.shape(flyaroundStone, {
      name: 'asteroid', pos: [0, 0, 0], facing: 'upright', size: frame, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...camera, turn: u => phase - TAU * spin * motion * u, major: length, pits,
        range: u => 3.45 / (1 + approach * motion * Math.sin(Math.PI * u) ** 2) },
    });
    fx.sound('sweep', { pitch: 0.48, volume: 0.28 });
  },
});
