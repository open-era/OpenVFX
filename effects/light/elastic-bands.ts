import { defineEffect } from '../../core/index.ts';

const duration = 1.2;

function draw(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { span, width, spacing, bow, pull, flecks, grain, bands } = fx.p as Record<'span' | 'width' | 'spacing' | 'bow' | 'pull' | 'flecks' | 'grain' | 'bands', number>;
  const scale = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const count = Math.round(bands);
  const smooth = (x: number) => {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  };
  const strain = (u: number) => smooth(u / pull) * (1 - smooth((u - 0.61) / 0.24));
  const open = (u: number) => smooth(u / 0.12) * (1 - smooth((u - 0.69) / 0.2));
  const head = (u: number) => 1 - smooth((u - 0.8) / 0.09);
  const reach = (u: number) => calm ? 0.78 + 0.08 * strain(u) : 0.27 + 0.73 * strain(u);

  for (let i = 0; i < count; i++) {
    const lane = i - (count - 1) / 2;
    const side = i % 2 === 0 ? 1 : -1;
    const half = span * scale * (1 - Math.abs(lane) * 0.08);
    const breadth = width * scale * (1 - Math.abs(lane) * 0.16);
    const thick = (u: number) => breadth * open(u) * (1.28 - 0.4 * strain(u));
    // The strip pinches in the middle while the ends retain their full thickness.
    const profile = (s: number) => 0.68 + 0.53 * Math.pow(2 * s - 1, 4);
    const surface = (edge: number) => (s: number, u: number): [number, number] => {
      const v = 2 * s - 1;
      const t = strain(u);
      const x = half * v * reach(u) * (0.45 + 0.55 * open(u));
      const slack = bow * (calm ? 0.16 : 1.04 - t) * (1 - v * v);
      const arc = slack * (side * 0.7 + v) + lane * spacing * (0.75 + 0.25 * t);
      return [x, scale * arc + x * (0.16 + 0.035 * lane) + edge * thick(u) * profile(s)];
    };
    if (!flat) {
      fx.ribbon({
        name: 'aura', dur: duration, path: surface(0), tail: 0, head,
        width: u => thick(u) * (1.4 + 1.2 * strain(u)), taper: profile,
        color: ['secondary', 'primary', 'accent'], alpha: u => 0.32 * strain(u), glow: 1,
      });
    }
    fx.ribbon({
      name: 'film', dur: duration, path: surface(0), tail: 0, head,
      width: thick, taper: profile, color: ['secondary', 'primary', 'accent', 'secondary'],
      alpha: flat ? 1 : u => 0.32 + 0.33 * strain(u), glow: 0.24,
    });
    for (const edge of [-1, 1]) {
      fx.ribbon({
        name: 'selvedge', dur: duration, path: surface(edge * 0.46), tail: 0, head,
        width: u => thick(u) * (0.1 + 0.11 * strain(u)), taper: profile,
        color: edge === side ? ['accent', 'core', 'primary'] : ['primary', 'secondary', 'accent'],
        alpha: flat ? 1 : u => 0.42 + 0.56 * strain(u), glow: 0.8,
      });
    }
    fx.ribbon({
      name: 'shine', dur: duration, path: surface(0.18 * side),
      tail: u => 0.06 + 0.53 * (calm ? 0.4 : smooth((u - 0.16) / 0.55)),
      head: u => 0.06 + 0.35 * head(u) + 0.53 * (calm ? 0.4 : smooth((u - 0.16) / 0.55)),
      width: u => thick(u) * 0.24 * strain(u), taper: s => Math.sin(Math.PI * s),
      color: ['primary', 'core', 'accent'], alpha: 1, glow: 0.9,
    });
  }

  // The flecks travel down the two halves of the strip and peel off under drag.
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'flecks', sprite: 'shard', at: duration * (pull - 0.17), emit: 0.26,
      count: Math.round(flecks * fx.intensity / 2), life: [0.3, 0.53],
      dir: 0.16 + (side < 0 ? Math.PI : 0), spread: 1.28,
      speed: [span * (calm ? 0.9 : 2.3), span * (calm ? 2.5 : 4.55)], drag: 3.9, gravity: 1.2,
      size: [grain * 0.72, grain * 1.4], aspect: [1.1, 2.1], sizeOver: u => smooth(u * 5) * (1 - u * u),
      color: ['core', 'accent', 'primary'], glow: 0.72,
    });
  }
  fx.sound('charge');
  fx.sound('hit', { at: duration * 0.62 });
}

export default defineEffect({
  id: 'light.elastic-bands',
  title: 'Stretched glowing bands with flecks',
  category: 'light',
  use: 'Play at the midpoint of a charged elastic pull to stretch luminous bands along the aim axis and release a shower of flecks.',
  find: {
    en: ['stretched glowing bands with flecks', 'elastic light strips', 'translucent band glowing when stretched', 'tension shimmer', 'rubber band recoil'],
    zh: ['拉伸发光带', '弹性光带碎屑', '半透明拉伸发光', '蓄力回弹'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.75, extentMax: 3.55,
  kind: 'cord', objects: [], elemental: true,
  params: {
    span: { default: 2.25, min: 1.55, max: 3, about: 'Half the length of the longest strip at full tension.' },
    width: { default: 0.34, min: 0.23, max: 0.46, about: 'Thickness of the elastic film at its ends.' },
    bands: { default: 3, min: 1, max: 4, about: 'Number of separately stretched bands.' },
    spacing: { default: 0.51, min: 0.39, max: 0.68, about: 'Gap between the center lines of neighboring bands.' },
    bow: { default: 0.36, min: 0.15, max: 0.55, about: 'Bend in the resting strips before they pull straight.' },
    pull: { default: 0.37, min: 0.23, max: 0.46, about: 'Fraction of the play spent pulling the ends apart.' },
    flecks: { default: 42, min: 16, max: 76, about: 'Number of chips shed by the tightening edges.' },
    grain: { default: 0.073, min: 0.05, max: 0.12, about: 'Size of the loose flecks of light.' },
  },
  variants: {
    translucent: {
      about: 'A single see-through band glows as it stretches, with no loose chips.',
      params: { bands: 1, width: 0.46, pull: 0.46 }, parts: { film: { opacity: 0.55 }, flecks: { off: true } },
      colors: ['#30eed7', '#3584cc', '#8bffef'],
    },
    ember: {
      about: 'A tight pair of hot strands scatters a thick spray of gold as it snaps taut.',
      params: { bands: 2, pull: 0.23, flecks: 72, grain: 0.1 }, colors: ['#ff7621', '#df2848', '#ffcd37'],
    },
    harp: {
      about: 'Four fine violet strings draw apart slowly with a sparse dusting of light.',
      params: { bands: 4, width: 0.23, spacing: 0.63, flecks: 18 }, speed: 0.74, colors: ['#af74ff', '#543bd6', '#f778dc'],
    },
    reflective: {
      about: 'Two broad silver-white hi-vis bands glow like reflective jacket strips and stretch straight without shedding chips.',
      params: { bands: 2, width: 0.46, spacing: 0.68, bow: 0.15, pull: 0.46 }, glow: 1.25,
      parts: { flecks: { off: true } }, colors: ['#f7fbff', '#b9cbd8', '#e6ff33', '#ffffff'],
    },
    caramel: {
      about: 'One thick amber strand stretches like molten caramel and snaps back taut, shedding a few bright drips.',
      params: { bands: 1, width: 0.42, bow: 0.55, pull: 0.46, flecks: 16, grain: 0.11 },
      speed: 0.85, glow: 1.4, colors: ['#ff7300', '#8a2f06', '#ffb347', '#fff0cf'],
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
