import { defineEffect, TAU, type Fx } from '../../core/index.ts';
import { grooveSpectrum, opticalCatch, ruledDisc } from '../../shapes/disc-rainbow-spoke.ts';

export default defineEffect({
  id: 'light.disc-rainbow-spoke',
  title: 'Rainbow disc reflection',
  category: 'light',
  use: 'Centre on a grooved optical disc as it tips in the light to sweep a rainbow spoke across its surface.',
  find: {
    en: ['rainbow light spoke tilting grooves', 'compact disc diffraction', 'CD rainbow reflection', 'prismatic glint on a record', 'iridescent disc tilt'],
    zh: ['光盘倾斜彩虹反光', '光碟沟槽衍射', '唱片彩色光带', '旋转光盘高光'],
  },
  events: ['item.drop', 'pickup.item'],
  timing: 'loop', duration: 3, release: 0.42,
  kind: 'glints', objects: ['disc'], elemental: true,
  extent: 1.85, extentMax: 2.64,
  params: {
    radius: { default: 1.6, min: 0.95, max: 2.24, about: 'Radius of the optical disc in game units.' },
    grooves: { default: 14, min: 6, max: 24, about: 'Number of visible concentric tracks crossing the spectrum.' },
    hub: { default: 0.26, min: 0.18, max: 0.39, about: 'Fraction of the face left clear around the spindle.' },
    tilt: { default: 0.42, min: 0.12, max: 0.62, about: 'Foreshortening when the disc rocks away from the viewer.' },
    sweep: { default: 1.12, min: 0.4, max: 1.7, about: 'Angle in radians that the reflection travels to either side.' },
    spread: { default: 0.42, min: 0.19, max: 0.72, about: 'Separation of the spectral edges from the central highlight.' },
    echo: { default: 0.64, min: 0.25, max: 1, about: 'Brightness of the weaker reflection across the hub.' },
    glint: { default: 0.092, min: 0.055, max: 0.16, about: 'Reach of the four-point catch at the edge of the disc.' },
  },
  variants: {
    grazing: { about: 'A low sidelong view with a narrow, fast-moving reflection.', speed: 1.35, params: { tilt: 0.62, spread: 0.22, sweep: 1.55 } },
    opal: { about: 'A wide wash of pastel light rolls slowly over a nearly face-on disc.', speed: 0.65, colors: ['#54e7eb', '#ac62ff', '#ff9864', '#fff8dc'], params: { tilt: 0.15, spread: 0.68, grooves: 9, echo: 0.9 } },
    reflectionOnly: { about: 'Project the split beam and rim glint directly onto existing disc art.', parts: { disc: { off: true } }, params: { hub: 0.19, glint: 0.135, tilt: 0.13 } },
  },
  build, reduced: build,
});

function build(fx: Fx) {
    const { radius, grooves, hub, tilt, sweep, spread, echo, glint } = fx.p as Record<
      'radius' | 'grooves' | 'hub' | 'tilt' | 'sweep' | 'spread' | 'echo' | 'glint', number>;
    const phase = fx.rand.next() * TAU;
    const bearing = 0.28 + fx.rand.next() * 0.65;
    const motion = fx.reduced ? 0.08 : 1;
    const wave = (u: number) => Math.sin(TAU * u + phase);
    const angle = (u: number) => bearing + motion * sweep * wave(u);
    const depth = (u: number) => 1 - tilt * (0.72 + motion * 0.28 * Math.cos(TAU * u + phase));
    const discSize = radius * Math.sqrt(fx.intensity) / 0.91;
    const thick = 0.028 * discSize;
    const mount = {
      size: discSize,
      rot: (u: number) => -0.22 + motion * 0.12 * wave(u),
      close: { size: (u: number) => Math.max(0, 1 - 1.16 * u * u) ** 2 },
      facing: 'upright' as const,
    };
    const surface = { depth, angle, hub, grooves: Math.round(grooves) };
    // Layered polycarbonate back slices give the upright disc real thickness from side angles.
    for (const back of [-2, -1]) {
      fx.shape(ruledDisc, {
        ...mount, name: 'disc', pos: [0, 0, back * thick],
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: surface,
      });
    }
    fx.shape(ruledDisc, { ...mount, name: 'disc', pos: [0, 0, 0], color: 'secondary', color2: 'primary', color3: 'core', p: surface });
    for (const order of [-1, 1]) {
      const name = order < 0 ? 'innerSpectrum' : 'outerSpectrum';
      const split = !fx.recoloured(name) && fx.look.edge > 0.2;
      fx.shape(grooveSpectrum, {
        ...mount, name, pos: [0, 0, (order < 0 ? 0.35 : 0.65) * thick],
        color: split ? 'core' : 'accent', color2: order < 0 ? 'primary' : 'accent',
        color3: order < 0 ? (split ? 'accent' : 'secondary') : 'primary',
        glow: 0.18, p: { ...surface, order, spread, echo, split: split ? 1 : 0 },
      });
    }
    fx.shape(opticalCatch, {
      ...mount, name: 'glint', pos: [0, 0, 1.2 * thick], color: 'core', color2: 'accent', glow: 0.75,
      p: { depth, angle, hub, point: (u: number) => glint * (1 - motion * 0.56 * wave(u) ** 2) },
    });
    fx.sound('sparkle', { loop: true, volume: 0.23, pitch: 1.08 });
}
