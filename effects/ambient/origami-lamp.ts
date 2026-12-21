import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { lampShine, paperCrane, readingLamp } from '../../shapes/origami-lamp.ts';

type Param = 'count' | 'radius' | 'depth' | 'span' | 'beats' | 'lampSize' | 'shade' | 'reach';

/** Flared pleated shade as a lathe profile [radius, height], standing on height 0. */
function shadeProfile(flare: number): readonly (readonly [number, number])[] {
  const width = (y: number): number => (0.565 - 0.34 * y) * flare;
  // Lowest point of the flared shade, where its curved hem meets the rim.
  let y0 = 0.015 - 0.045 * width(0) ** 2;
  for (let i = 0; i < 6; i++) y0 = 0.015 - 0.045 * width(y0) ** 2;
  const h = (y: number): number => y + 0.87;
  const dome = (y: number): number => Math.min(width(y), Math.sqrt(Math.max(0, (0.6 - y) / 0.15)));
  return [
    [width(y0), h(y0)],
    [width(0.08), h(0.08)], [width(0.2), h(0.2)], [width(0.35), h(0.35)], [width(0.5), h(0.5)],
    [dome(0.5795), h(0.5795)], [dome(0.585), h(0.585)], [dome(0.59), h(0.59)],
    [dome(0.595), h(0.595)], [dome(0.599), h(0.599)], [0, h(0.6)],
  ];
}

/** Wide foot, turned stem, neck bulge and finial above the shade as one lathe profile. */
function standProfile(): readonly (readonly [number, number])[] {
  const h = (y: number): number => y + 0.87;
  const ball = (y: number): number => Math.sqrt(Math.max(0, 0.066 ** 2 - (y - 0.63) ** 2));
  return [
    [0.385, 0], [0.385, h(-0.7848)], [0.057, h(-0.6274)], [0.057, h(-0.3282)],
    [0.078, h(-0.31)], [0.105, h(-0.24)], [0.078, h(-0.17)], [0.057, h(-0.1518)],
    [0.057, h(0.02)], [0.02, h(0.1)], [0.02, h(0.55)],
    [ball(0.58), h(0.58)], [ball(0.6), h(0.6)], [0.066, h(0.63)], [ball(0.66), h(0.66)],
    [ball(0.69), h(0.69)], [0, h(0.696)],
  ];
}

/** Round lit bulb as a lathe profile about its own middle. */
function bulbProfile(): readonly (readonly [number, number])[] {
  const R = 0.164;
  return Array.from({ length: 9 }, (_, i) => {
    const y = -R + (2 * R * i) / 8;
    return [i === 0 || i === 8 ? 0 : Math.sqrt(R * R - y * y), y] as const;
  });
}

function flight(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { count, radius, depth, span, beats, lampSize, shade, reach } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const start = fx.rand.range(0, TAU);
    const pulse = (u: number) => Math.cos(TAU * u * (calm ? 1 : 3) + start);
    const warmth = fx.recoloured('lamp') ? 'primary' : 'gold';
    fx.shape(lampShine, {
      name: 'light', space: 'ground', pos: [0, 0.18*k, 0.012], color: fx.recoloured('light') ? 'primary' : 'gold', color2: 'core',
      size: u => k * reach * (1 + (calm ? 0.012 : 0.045)*pulse(u)), glow: 0.65,
      p: { flat: fx.look.solid > 0 ? 1 : 0 }, close: { size: keys([0,1], [0.63,0]) },
    });
    // The lamp is three lathed solids standing on the floor: turned foot, stem, neck and finial; the
    // round lit bulb at the shade mouth; and the flared shade. The original drawing stays as the shade's
    // flat fallback so Canvas 2D draws every pleat and highlight.
    const lampClose = { size: keys([0,1], [0.28,1], [0.81,0]) };
    const lampSizeNow = k * lampSize;
    fx.mesh({
      name: 'lamp', geometry: { kind: 'lathe', profile: standProfile(), segments: 16 },
      size: lampSizeNow, color: 'secondary', color2: warmth, color3: 'core',
      rim: 0.5, emissive: 0.1, variation: 0, close: lampClose, fallback: 'none',
    });
    fx.mesh({
      name: 'lamp', geometry: { kind: 'lathe', profile: bulbProfile(), segments: 14 },
      size: lampSizeNow, pos: [0, 0, 0.89 * lampSizeNow],
      color: 'core', color2: warmth, color3: 'core',
      rim: 0.4, emissive: 0.7, variation: 0, close: lampClose, fallback: 'none',
    });
    fx.mesh({
      name: 'lamp', geometry: { kind: 'lathe', profile: shadeProfile(shade), segments: 18 },
      size: lampSizeNow, color: warmth, color2: 'secondary', color3: 'core',
      rim: 0.6 + 0.08 * (shade - 1) / 0.35, emissive: 0.3, variation: 0, close: lampClose,
      fallback: { shape: readingLamp, spec: {
        name: 'lamp', size: lampSizeNow, color: warmth, color2: 'secondary', color3: 'core',
        p: { width: shade, heat: u => 0.94 + 0.13*pulse(u) },
        close: lampClose,
      } },
    });

    const n = Math.max(2, Math.round(count * Math.pow(fx.intensity, 0.35)));
    for (let i = 0; i < n; i++) {
      const phase = start + TAU * (i + fx.rand.range(-0.07, 0.07)) / n;
      const fold = fx.rand.range(0, TAU);
      const lane = k * radius * fx.rand.range(0.95, 1.04);
      const angle = (u: number) => phase + (calm ? 0.04 * Math.sin(TAU*u) : TAU*u);
      const flap = (u: number) => Math.sin(fold + TAU * u * (calm ? 1 : Math.round(beats)));
      const size = k * span * fx.rand.range(0.94, 1.05);
      const altitude = k * 1.12;
      fx.shape(paperCrane, {
        name: 'cranes', color: 'accent', color2: 'secondary', color3: i % 2 ? 'primary' : 'core',
        space: 'ground', facing: 'camera',
        pos: u => [
          lane * Math.cos(angle(u)),
          k*0.13 + lane*depth*Math.sin(angle(u)) + size*0.09*flap(u),
          altitude + size*0.09*flap(u),
        ],
        size: u => size * (1 - 0.15*Math.sin(angle(u))),
        rot: u => -0.22*Math.sin(2*angle(u)) + (calm ? 0.018 : 0.075)*flap(u),
        p: {
          yaw: u => -Math.tanh(2.4*Math.sin(angle(u))),
          bank: u => Math.cos(angle(u)), beat: u => calm ? 0.3 + 0.1*flap(u) : flap(u),
        },
        close: { size: keys([0,1], [0.14,0.97], [0.55 + 0.18*i/n,0]) },
      });
    }
    fx.sound('sweep', { loop: true, volume: calm ? 0.035 : 0.07, pitch: 1.32 });
  };
}

export default defineEffect({
  id: 'ambient.origami-lamp', title: 'Origami birds circling a warm lamp', category: 'ambient',
  use: 'Place at the centre of a reading lamp to bring a flock of folded paper cranes to life around its shade.',
  find: {
    en: ['origami birds circling warm lamp', 'folded paper cranes', 'paper birds flying around a light', 'enchanted reading lamp'],
    zh: ['纸鹤环绕暖灯', '折纸鸟绕灯飞舞', '台灯暖光', '飞舞的千纸鹤'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: 6, release: 0.65,
  kind: 'flock', objects: ['lamp'], extent: 2.95, extentMax: 3.85,
  params: {
    count: { default: 5, min: 2, max: 7, about: 'Number of cranes sharing the orbit.' },
    radius: { default: 2.1, min: 1.65, max: 2.65, about: 'Horizontal radius of the flight path.' },
    depth: { default: 0.77, min: 0.57, max: 0.89, about: 'Height of the orbit relative to its width.' },
    span: { default: 0.73, min: 0.48, max: 0.83, about: 'Size of each folded paper bird.' },
    beats: { default: 7, min: 3, max: 12, about: 'Wing beats per circuit, rounded to whole beats.' },
    lampSize: { default: 1.16, min: 0.79, max: 1.42, about: 'Height of the lamp and pedestal together.' },
    shade: { default: 1, min: 0.7, max: 1.35, about: 'Flare of the pleated lampshade.' },
    reach: { default: 1.78, min: 1.24, max: 2.35, about: 'Distance the light spreads from the bulb.' },
  },
  variants: {
    duet: { about: 'Two broad-winged cranes glide slowly past a low bedside lamp.', speed: 0.73, params: { count: 2, span: 0.83, beats: 4, lampSize: 0.9 } },
    festival: { about: 'A quick flock in vermilion and pink wheels around a wide golden shade.', colors: ['#ffc452','#ba354b','#ff8291'], speed: 1.25, params: { count: 7, radius: 2.55, span: 0.52, shade: 1.3 } },
    moonlight: { about: 'A high orbit of blue cranes frames a narrow silver reading light.', colors: ['#98eaff','#414491','#a292ee'], params: { depth: 0.84, shade: 0.75, reach: 2.27, count: 4 } },
  },
  build: flight(false), reduced: flight(true),
});
