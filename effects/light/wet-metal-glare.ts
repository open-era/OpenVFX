import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, ShapeSpec } from '../../core/index.ts';
import { wetMetalGlare } from '../../shapes/wet-metal-glare.ts';

type Params = 'span' | 'angle' | 'band' | 'rows' | 'bead' | 'rays' | 'crossing';

function shine(fx: Fx<Params>, calm: boolean) {
  const { span, angle, band, rows, bead, rays, crossing } = fx.p;
  const radius = span * Math.sqrt(fx.intensity);
  const open = keys([0, 0], [0.09, 0.88], [0.17, 1], [0.67, 1], [0.82, 0.62], [0.95, 0]);
  const path = keys([0, -1], [crossing, 0], [0.93, 1.05]);
  const x = (u: number) => calm ? 0.12 * path(u) : path(u);
  const shared: ShapeSpec = {
    dur: fx.duration, color: 'primary', glow: 0, rot: angle, space: 'ground',
    size: u => radius * open(u),
  };
  // The wet metal plate and its reflection lie on the receiving floor: authored (x, y) is the 2D picture,
  // while the 3D floor view maps y to depth on the ground and z lifts each layer clear of the floor and each
  // other so the stacked passes never z-fight.
  const surface = { band, rows, bead, x, grain: fx.rand.range(1, 18) };
  fx.shape(wetMetalGlare, {
    ...shared, name: 'metal', color: 'secondary', color2: 'primary', color3: 'accent',
    pos: [0, 0, 0.01],
    p: { ...surface, pass: 0 },
  });
  fx.shape(wetMetalGlare, {
    ...shared, name: 'sheen', color2: 'accent', color3: 'core',
    pos: [0, 0, 0.018],
    p: { ...surface, pass: 1 }, glow: 0.35,
  });
  fx.shape(wetMetalGlare, {
    ...shared, name: 'droplets', color: 'secondary', color2: 'accent', color3: 'core',
    pos: [0, 0, 0.026],
    p: { ...surface, pass: 2 },
  });
  const peak = keys([0, 0], [crossing - 0.19, 0.1], [crossing, 1], [crossing + 0.14, 0.38], [0.89, 0]);
  fx.shape(wetMetalGlare, {
    ...shared, name: 'flare', color2: 'accent', color3: 'core',
    pos: [0, 0, 0.034],
    p: { pass: 3, x, rays: u => rays * peak(u) * (calm ? 0.55 : 1) }, glow: 0.8,
  });
  fx.sound('sparkle', { at: crossing * fx.duration, volume: 0.32 });
}

export default defineEffect({
  id: 'light.wet-metal-glare',
  title: 'Wet metal glare',
  category: 'light',
  use: 'Centre this passing reflection on rain-beaded metal when a dropped item catches the light.',
  find: {
    en: ['bright glare on wet metal', 'brushed steel reflection', 'water beads on chrome', 'specular highlight sweep'],
    zh: ['湿金属反光', '拉丝钢板高光', '镀铬表面水珠', '金属眩光扫过'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: 0.88,
  extent: 2.24,
  extentMax: 3.7,
  kind: 'sweep',
  objects: ['metal'],
  params: {
    span: { default: 1.95, min: 1.3, max: 2.65, about: 'Half the width of the reflection in units.' },
    angle: { default: 0.16, min: -0.52, max: 0.52, about: 'Tilt of the polished edge in radians.' },
    band: { default: 0.22, min: 0.1, max: 0.4, about: 'Width of the travelling strip of light.' },
    rows: { default: 3.2, min: 2, max: 5, about: 'Number of rows of scattered water beads.' },
    bead: { default: 0.36, min: 0.26, max: 0.45, about: 'Water bead radius as a share of spacing.' },
    rays: { default: 0.69, min: 0.45, max: 0.9, about: 'Reach of the flare at the brightest reflection.' },
    crossing: { default: 0.42, min: 0.29, max: 0.57, about: 'Fraction of the play when the light crosses centre.' },
  },
  variants: {
    copper: {
      about: 'A broad warm sunset reflection on hammered copper.',
      colors: ['#f49b4c', '#84382a', '#ffd98a'], params: { band: 0.38, rows: 2.4, angle: -0.24 },
    },
    mist: {
      about: 'Fine condensation and a soft diffuse sheen on cool steel.',
      colors: ['#9cceda', '#2e506d', '#d3f9ff'], params: { rows: 5, bead: 0.28, rays: 0.45 }, speed: 0.72,
    },
    glancing: {
      about: 'A quick narrow flash skims large drops at a steep angle.',
      params: { angle: 0.5, band: 0.1, crossing: 0.32, rays: 0.87, bead: 0.43 }, speed: 1.3,
    },
    carvedLacquer: {
      about: 'Lay this narrow amber sweep along a carved lacquer ridge to catch its raised edge.',
      colors: ['#dd4625', '#500916', '#ffcc73'],
      params: { span: 2, angle: -0.26, band: 0.12, rows: 3, bead: 0.34, crossing: 0.48 },
      speed: 0.7, glow: 1.15,
      parts: {
        metal: { off: true },
        sheen: { stretch: [1, 0.86], saturation: 0.8 },
        droplets: { off: true },
        flare: { off: true },
      },
    },
    moonlitPaper: {
      about: 'Layer a slow silver-blue reflection and fine drops over paper in moonlight.',
      colors: ['#afc5e5', '#656e98', '#ecfaff'],
      params: { span: 1.78, angle: 0.08, band: 0.39, rows: 5, bead: 0.27, crossing: 0.52 },
      speed: 0.48, glow: 0.35,
      parts: {
        metal: { off: true },
        sheen: { stretch: [1, 1.38], brightness: 0.78, saturation: 0.35 },
        droplets: { stretch: [1, 1.38], brightness: 0.85, saturation: 0.4 },
        flare: { off: true },
      },
    },
    stretchedCord: {
      about: 'A wet specular sheen and fine moisture glint sweep along a taut stretched cord.',
      colors: ['#e8d4b0', '#7a5c3a', '#f2fbff'],
      params: { span: 2.05, angle: 0, band: 0.15, rows: 2, bead: 0.3, rays: 0.5, crossing: 0.44 },
      speed: 1.1,
      glow: 0.85,
      parts: {
        metal: { stretch: [1.1, 0.11] },
        sheen: { stretch: [1.1, 0.12], brightness: 1.15 },
        droplets: { stretch: [1.1, 0.2], size: 0.92 },
        flare: { size: 0.48, stretch: [1.2, 0.65] },
      },
    },
    cardGlare: {
      about: 'A bright fluorescent glare and crisp specular glint slide smoothly across a card.',
      colors: ['#78c2ff', '#2b67a0', '#f4fbff'],
      params: { span: 1.78, angle: 0, band: 0.24, rays: 0.86, crossing: 0.45 },
      speed: 1.05,
      glow: 0.95,
      parts: {
        metal: { off: true },
        sheen: { stretch: [0.88, 1.36], brightness: 0.96, saturation: 0.72 },
        droplets: { off: true },
        flare: { size: 1.12, brightness: 1.05, saturation: 0.55 },
      },
    },
    metalBandPulse: {
      about: 'A thin brushed metal band swells with a bright silver pulse and sharp central flare.',
      colors: ['#c6dff7', '#3f5166', '#f7fbff'],
      params: { span: 2.15, angle: 0, band: 0.36, rays: 0.9, crossing: 0.46 },
      speed: 0.88,
      glow: 1.35,
      parts: {
        metal: { stretch: [1.12, 0.2], brightness: 1.1 },
        sheen: { stretch: [1.12, 0.22], brightness: 1.2 },
        droplets: { off: true },
        flare: { size: 0.95, stretch: [1.32, 0.68], brightness: 1.25 },
      },
    },
    coolJarSweep: {
      about: 'A slow cool teal-blue sheen glides gently across a row of jars with a soft rim glint.',
      colors: ['#72cde4', '#24506a', '#ddf9ff'],
      params: { span: 2.32, angle: 0, band: 0.28, rays: 0.46, crossing: 0.49 },
      speed: 0.54,
      glow: 0.52,
      parts: {
        metal: { off: true },
        sheen: { stretch: [1.18, 0.76], brightness: 0.82, saturation: 0.7 },
        droplets: { off: true },
        flare: { size: 0.42, stretch: [0.85, 1.12], brightness: 0.68, saturation: 0.5 },
      },
    },
    wetDropSparks: {
      about: 'Scattered water droplets catch a subtle light sweep and flash with crisp tiny star glints.',
      colors: ['#8edcff', '#2b678f', '#f4feff'],
      params: { span: 1.95, angle: 0.06, band: 0.12, rows: 5, bead: 0.4, rays: 0.76, crossing: 0.44 },
      speed: 1.15,
      glow: 0.95,
      parts: {
        metal: { off: true },
        sheen: { stretch: [0.95, 0.75], brightness: 0.42, saturation: 0.6 },
        droplets: { brightness: 1.15, saturation: 0.9 },
        flare: { size: 0.32, brightness: 1.18, saturation: 0.35 },
      },
    },
    crystalTopGlint: {
      about: 'A bright icy-white glint and crisp star flare sweep across the top edge of a crystal.',
      colors: ['#9ce8ff', '#6c84ee', '#ffffff'],
      params: { span: 2.2, angle: 0, band: 0.17, rays: 0.88, crossing: 0.45 },
      speed: 1.08,
      glow: 0.96,
      parts: {
        metal: { off: true },
        sheen: { stretch: [1.18, 0.24], brightness: 0.95, saturation: 0.72 },
        droplets: { off: true },
        flare: { size: 0.54, stretch: [1.06, 0.88], brightness: 1.12, saturation: 0.4 },
      },
    },
    wetSandFlash: {
      about: 'A quick white flash skims wet sand and lights up tiny grains along the waterline.',
      colors: ['#fff2d8', '#ab8057', '#ffffff'],
      params: { span: 2.15, angle: -0.03, band: 0.23, rows: 5, bead: 0.27, rays: 0.62, crossing: 0.4 },
      speed: 1.75, glow: 0.85,
      parts: {
        metal: { off: true },
        sheen: { stretch: [1.12, 0.3], brightness: 0.58, saturation: 0.36 },
        droplets: { stretch: [1.12, 0.45], brightness: 1.08 },
        flare: { stretch: [1.12, 0.29], saturation: 0.12 },
      },
    },
  },
  build: fx => shine(fx, false),
  reduced: fx => shine(fx, true),
});
