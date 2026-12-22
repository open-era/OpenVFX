import { defineEffect } from '../../core/index.ts';
import { swanProfile, swanWake } from '../../shapes/rippling-bird-reflection.ts';

type Brush = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const turn = 2 * Math.PI;
const period = 4;

function pond(fx: Brush, calm: boolean) {
  const p = fx.p;
  const size = p.radius! * Math.sqrt(fx.intensity);
  const motion = calm ? 0.16 : 1;
  const start = fx.rand.range(0, turn);
  const phase = (u: number) => start + turn * u;
  const drift = (u: number) => p.glide! * motion * Math.sin(phase(u));
  const close = { size: (u: number) => Math.pow(Math.max(0, 1 - u * 1.2), 2) };
  const ribbonClose = {
    size: (u: number) => Math.pow(Math.max(0, 1 - u * 4.5), 2),
    alpha: (u: number) => Math.pow(Math.max(0, 1 - u * 4.5), 2),
  };
  const pose = {
    drift,
    bob: (u: number) => motion * 0.021 * Math.sin(2 * phase(u) + 0.7),
    bend: (u: number) => motion * 0.058 * Math.sin(phase(u) - 0.5),
  };
  fx.shape(swanProfile, {
    name: 'reflection', space: 'ground', dur: period, size, color: 'secondary', color2: 'primary', color3: 'accent', close,
    p: {
      ...pose, mirror: 1, depth: p.depth!, chop: p.chop! * (calm ? 0.44 : 1), waves: p.waves!,
      phase: (u: number) => calm ? start + motion * Math.sin(phase(u)) : phase(u),
    },
  });
  const count = Math.round(p.rings!);
  for (let i = 0; i < count; i++) {
    fx.shape(swanWake, {
      name: 'wake', space: 'ground', dur: period, size, color: 'primary', color2: 'accent', close,
      p: {
        progress: (u: number) => calm ? (i + 0.45 + 0.09 * Math.sin(phase(u))) / count : (u + i / count) % 1,
        drift: (u: number) => drift(u) * 0.52,
        spread: p.spread!, thickness: p.width! * 1.3 * Math.sqrt(4 / count), tilt: 0.56,
      },
    });
  }
  // Rounded hull flank and folded near/far wing depth ribbons behind the inked profile.
  fx.ribbon({
    name: 'swan', dur: period, segments: 16, color: ['core', 'secondary'], glow: 0, close: ribbonClose,
    taper: (s) => 0.45 + 0.55 * Math.sin(Math.PI * s) ** 0.7,
    width: 0.25 * size,
    path: (s, u) => {
      const dx = drift(u), by = pose.bob(u);
      const lx = -0.45 + 0.71 * s;
      const ly = 0.14 + 0.04 * Math.sin(Math.PI * s) + by;
      const lz = -0.09 * (0.4 + 0.6 * Math.sin(Math.PI * s));
      return [(lx + dx) * size, ly * size, lz * size];
    },
  });
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'swan', dur: period, segments: 14, color: ['primary', 'core'], glow: 0, close: ribbonClose,
      taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * s) ** 0.7,
      width: (side < 0 ? 0.19 : 0.15) * size,
      path: (s, u) => {
        const dx = drift(u), by = pose.bob(u);
        const reach = side < 0 ? 1 : 0.88;
        const lx = -0.09 - 0.44 * reach * s;
        const ly = 0.21 + 0.23 * reach * s + by;
        const lz = side * (0.04 + 0.1 * Math.sin(Math.PI * s));
        return [(lx + dx) * size, ly * size, lz * size];
      },
    });
  }
  fx.shape(swanProfile, {
    name: 'swan', facing: 'upright', dur: period, size, color: 'core', color2: 'secondary', color3: 'primary', close,
    p: pose,
  });
  fx.shape(swanWake, {
    name: 'waterline', space: 'ground', dur: period, size, color: 'accent', color2: 'core', close,
    p: {
      progress: (u: number) => 0.5 + motion * 0.16 * Math.sin(2 * phase(u)),
      drift, spread: 0.89, thickness: p.width! * 1.65, tilt: 0.18,
    },
  });
  fx.sound('rain', { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'water.rippling-bird-reflection',
  title: 'Rippling bird reflection',
  category: 'water',
  use: 'Place at the waterline of a quiet pond for a floating swan whose mirrored neck and folded wing break into ripples.',
  find: {
    en: ['rippling bird water reflection', 'swan on a pond', 'waterfowl mirror image', 'lake bird wake', 'floating swan reflection'],
    zh: ['水鸟倒影', '天鹅戏水', '湖面涟漪', '天鹅水中倒影', '水面波纹'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: period, release: 0.6,
  extent: 2, extentMax: 2.6, elemental: true,
  kind: 'reflect', objects: ['swan'],
  params: {
    radius: { default: 2, min: 1.35, max: 2.6, about: 'Half-width of the swan and its surrounding wake in units.' },
    depth: { default: 0.86, min: 0.54, max: 1.08, about: 'Vertical reach of the mirrored image relative to the swan.' },
    chop: { default: 0.052, min: 0.012, max: 0.095, about: 'Sideways slip of the image at each wave crest.' },
    waves: { default: 6, min: 3, max: 10, about: 'Number of wave cycles per bird radius in the reflection.' },
    glide: { default: 0.103, min: 0.024, max: 0.158, about: 'Sideways travel of the swimming bird as a fraction of the radius.' },
    rings: { default: 4, min: 2, max: 6, about: 'Number of bow waves spreading out from the body.' },
    spread: { default: 0.89, min: 0.68, max: 0.915, about: 'Outer reach of the wake as a fraction of the radius.' },
    width: { default: 0.016, min: 0.009, max: 0.026, about: 'Thickness of the bright ripples and the waterline.' },
  },
  variants: {
    stillPond: {
      about: 'A slow, almost complete reflection in clear water with just two thin ripples.',
      speed: 0.62, params: { depth: 1, waves: 3, chop: 0.012, rings: 2, width: 0.01, glide: 0.04 },
      colors: ['#83cbd2', '#387a9a', '#c4ede6', '#fffbe7'],
    },
    sunset: {
      about: 'A copper swan throws short streaks of rose and amber across choppy water.',
      colors: ['#ffad53', '#ac4263', '#ffdc85', '#ffeed6'],
      params: { depth: 0.66, chop: 0.084, waves: 9, rings: 6, width: 0.021 },
    },
    moonMirror: {
      about: 'Only a long silver and violet reflection for use beneath a bird already in the scene.',
      colors: ['#83bdff', '#6961c9', '#c0e0ff'], parts: { swan: { off: true } },
      params: { depth: 1.06, waves: 5, glide: 0.024, rings: 3 },
    },
  },
  build(fx) { pond(fx, false); },
  reduced(fx) { pond(fx, true); },
});
