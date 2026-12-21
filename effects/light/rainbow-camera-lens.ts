import { defineEffect } from '../../core/index.ts';
import { lensCoating, lensIris, lensStar } from '../../shapes/rainbow-camera-lens.ts';

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Stepped cylindrical camera lens barrel facing toward the viewer (-y in mesh space = +z in view space). */
function lensBarrelMesh(length: number) {
  const segs = 20;
  // Profile runs front-to-back ([radius, y]) so one outward winding rule covers caps, hood bore and barrel steps.
  const prof: readonly (readonly [number, number])[] = [
    [0, -0.02],
    [0.75, -0.02],
    [0.75, -0.17],
    [0.93, -0.17],
    [0.93, -0.02],
    [0.88, 0.04],
    [0.92, 0.08],
    [0.92, length * 0.62],
    [0.85, length * 0.68],
    [0.78, length],
    [0, length],
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  const ringStart: number[] = [];
  for (const [r, y] of prof) {
    ringStart.push(positions.length / 3);
    if (r === 0) {
      positions.push(0, y, 0);
    } else {
      for (let i = 0; i < segs; i++) {
        const a = (2 * Math.PI * i) / segs;
        positions.push(r * Math.cos(a), y, r * Math.sin(a));
      }
    }
  }
  for (let p = 0; p < prof.length - 1; p++) {
    const r0 = prof[p]![0];
    const r1 = prof[p + 1]![0];
    const s0 = ringStart[p]!;
    const s1 = ringStart[p + 1]!;
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      if (r0 === 0) {
        indices.push(s0, s1 + i, s1 + n);
      } else if (r1 === 0) {
        indices.push(s0 + i, s1, s0 + n);
      } else {
        indices.push(s0 + i, s1 + i, s1 + n, s0 + i, s1 + n, s0 + n);
      }
    }
  }
  return { kind: 'custom' as const, positions, indices };
}

type LensBuilder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function expose(fx: LensBuilder, calm: boolean) {
  const p = fx.p;
  const strength = Math.sqrt(fx.intensity);
  const radius = p.radius! * strength;
  const liftY = 1.28 * strength;
  const flat = fx.look.solid > 0;
  const barrelLen = 0.72 + fx.rand.range(-0.05, 0.05);
  const rise = (u: number) => smooth(u / p.exposure!);
  const light = (u: number) => rise(u) * (1 - smooth((u - p.exposure!) / 0.2));
  const size = (u: number) => radius * (calm ? 1 : 0.72 + 0.28 * smooth(u / 0.2)) * (1 - smooth((u - 0.76) / 0.22));
  const barrel = lensBarrelMesh(barrelLen);
  fx.mesh({
    name: 'lens',
    geometry: barrel,
    dur: 1.4,
    pos: [0, 0, liftY],
    size: u => (size(u) < 0.52 * radius ? 0 : size(u)),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.72,
    emissive: 0.16,
    alpha: u => (flat ? (size(u) < 0.05 ? 0 : 1) : 1),
    fallback: 'none',
  });
  fx.shape(lensIris, {
    name: 'lens', dur: 1.4, pos: u => [0, liftY, 0.045 * size(u)], facing: 'upright', size,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { blades: Math.round(p.blades!), opening: u => 0.1 + (p.aperture! - 0.1) * (calm ? 0.72 : light(u)),
      turn: u => calm ? 0 : 0.48 * light(u), exposure: light },
  });
  fx.shape(lensCoating, {
    name: 'spectrum', dur: 1.4, pos: u => [0, liftY, 0.085 * size(u)], facing: 'upright', size,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.18,
    p: { radius: u => 0.56 + 0.06 * rise(u), band: p.band!, sweep: u => calm ? 0 : p.sweep! * rise(u),
      exposure: light, dispersion: fx.recoloured('spectrum') ? 0 : 0.94 },
  });
  fx.shape(lensStar, {
    name: 'flare', dur: 1.4, pos: u => [0, liftY, 0.24 * size(u)],
    size: u => size(u) * p.reach! * light(u) ** 2 * (calm ? 0.55 : 1),
    color: 'core', color2: 'accent', glow: 0.75,
    p: { bloom: u => (0.035 + 0.28 * p.aperture! * light(u)) / p.reach! },
  });
  fx.sound('click' as Parameters<typeof fx.sound>[0], { at: 1.4 * p.exposure! });
}

export default defineEffect({
  id: 'light.rainbow-camera-lens',
  title: 'Rainbow camera lens',
  category: 'light',
  use: 'Place on a camera lens or photo button as the aperture opens, the coating brightens and the exposure peaks.',
  find: {
    en: ['brightening rainbow camera lens', 'prismatic lens flare', 'iridescent glass', 'camera aperture glow', 'photo exposure', 'rainbow shutter'],
    zh: ['逐渐发亮的彩虹相机镜头', '光圈开启', '七彩镜头光晕', '镜头镀膜反光', '拍照曝光'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 1.4,
  center: [0, 1.28],
  extent: 1.86,
  extentMax: 2.78,
  kind: 'glow',
  objects: ['lens'],
  params: {
    radius: { default: 1.28, min: 0.9, max: 1.52, about: 'Half-size of the complete lens and its reflections.' },
    blades: { default: 7, min: 5, max: 11, about: 'Number of leaves forming the aperture.' },
    aperture: { default: 0.36, min: 0.22, max: 0.45, about: 'How far the aperture opens during exposure.' },
    band: { default: 0.15, min: 0.08, max: 0.19, about: 'Width of the spectral coating around the pupil.' },
    sweep: { default: 1.55, min: 0.35, max: 3.2, about: 'Angle in radians swept by the glass reflection.' },
    exposure: { default: 0.63, min: 0.42, max: 0.73, about: 'Fraction of the play spent building to full brightness.' },
    reach: { default: 1.4, min: 0.75, max: 1.8, about: 'Length of the horizontal diffraction spikes in lens radii.' },
  },
  variants: {
    snapshot: { about: 'A quick compact exposure with a small five-sided pupil for a photo button.', scale: 0.74, speed: 1.5, params: { blades: 5, aperture: 0.23, exposure: 0.45, reach: 0.9 } },
    cinema: { about: 'A slow wide flare stretches beyond a thin blue glass rim.', colors: ['#49bfff', '#4238ac', '#82ffe8'], speed: 0.78, params: { band: 0.09, blades: 10, reach: 1.8, aperture: 0.44 } },
    coating: { about: 'A broad spectral reflection and a short glint fit over an existing camera sprite.', parts: { lens: { off: true } }, params: { band: 0.19, sweep: 2.8, reach: 0.83 } },
  },
  build(fx) { expose(fx, false); },
  reduced(fx) { expose(fx, true); },
});
