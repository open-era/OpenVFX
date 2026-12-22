import { defineEffect, fall } from '../../core/index.ts';

type Brush = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type Point = [number, number];
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const duration = 0.84;

function paint(fx: Brush, calm: boolean) {
  const { reach, width, spread, fork, bend, travel, count, radius } = fx.p as Record<'reach' | 'width' | 'spread' | 'fork' | 'bend' | 'travel' | 'count' | 'radius', number>;
  const weight = Math.sqrt(fx.intensity) * (fx.look.theme.pixel > 0 ? 1.14 : 1);
  const stroke = width * weight;
  const lanes = Math.round(count);
  const progress = (u: number) => calm ? 0.9 : 1 - (1 - clamp(u / travel)) ** 1.55;
  const chase = (u: number) => calm ? 0 : smooth((u - 0.36) / 0.61);
  const envelope = (u: number) => smooth(u / (calm ? 0.25 : 0.07)) * (1 - smooth((u - 0.62) / 0.34));
  // Every colour leaves the same point on the undulating parent stroke.
  function point(x: number, lane: number): Point {
    const t = clamp((x - fork) / (1 - fork));
    const y = bend * Math.sin(2 * Math.PI * x) + lane * spread * (t + 0.14 * Math.sin(Math.PI * t));
    return [reach * x, y];
  }
  const splitAt = (1 - (1 - fork) ** (1 / 1.55)) * travel;
  fx.sound('whoosh');
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: duration * splitAt });

  // The trailing edge catches the head only after the colours have separated.
  function beam(lane: number, tone: 'primary' | 'secondary' | 'accent', stem: boolean) {
    const start = stem ? 0 : fork;
    const end = stem ? fork : 1 - 0.095 * Math.abs(lane) - 0.043 * lane;
    const head = (u: number) => Math.min(end, progress(u));
    const tail = (u: number) => Math.max(start, chase(u));
    const live = (u: number) => smooth((head(u) - tail(u)) / 0.065) * envelope(u);
    const path = (s: number, u: number) => point(tail(u) + s * (head(u) - tail(u)), lane);
    const thickness = stem ? 1.28 : 1.1 - 0.06 * Math.abs(lane);
    const taper = (s: number) => (stem ? Math.sqrt(s) : 0.63 + 0.37 * s) * (1 - 0.62 * smooth((s - 0.92) / 0.08));
    const name = stem ? 'wake' : 'branches';
    fx.ribbon({
      name, dur: duration, path, taper, width: u => stroke * thickness * live(u),
      color: stem ? ['secondary', 'primary', 'accent'] : tone, glow: 0.36,
    });
    fx.ribbon({
      name: 'filaments', dur: duration, path, taper: s => s * (1 - smooth((s - 0.86) / 0.14)),
      width: u => stroke * 0.23 * live(u), color: 'core', glow: 0.7,
    });
    // A short spindle travels on the curve itself, so wind cannot detach it.
    const nose = (s: number, u: number) => point(head(u) - (1 - s) * Math.min(0.108, Math.max(0, head(u) - tail(u))), lane);
    const tip = (u: number) => live(u) * (stem ? 1 - smooth((progress(u) - fork) / 0.08)
      : smooth((head(u) - fork) / (0.08 + 0.09 * Math.abs(lane))) * (1 - smooth((u - travel) / 0.23)));
    fx.ribbon({
      name: 'tips', path: nose, dur: duration, color: [tone, 'core'], glow: 0.75,
      width: u => stroke * 1.34 * tip(u), taper: s => Math.sin(Math.PI * s) ** 0.72,
    });
  }
  beam(0, 'primary', true);
  for (let i = 0; i < lanes; i++) {
    const lane = 2 * i / (lanes - 1) - 1;
    beam(lane, i === 0 ? 'secondary' : i === lanes - 1 ? 'accent' : i % 2 ? 'primary' : 'secondary', false);
  }

  // A thin travelling hoop threads the upper strand, just behind its point.
  const hoop = (u: number) => calm ? 0.56 : clamp((u - splitAt) / (travel - splitAt));
  fx.ribbon({
    name: 'ring', dur: duration, color: ['accent', 'core', 'primary', 'accent'], glow: 0.45,
    path: (s, u) => {
      const t = hoop(u);
      const along = fork + (0.76 - fork) * (1 - (1 - t) ** 1.25);
      const [x, y] = point(Math.max(along, chase(u)), 1);
      const angle = 2 * Math.PI * s - 0.48;
      const r = radius * (0.66 + 0.34 * t);
      return [x + r * 0.64 * Math.cos(angle), y + r * Math.sin(angle)];
    },
    width: u => stroke * 0.51 * envelope(u) * smooth(hoop(u) / 0.17) * (1 - smooth((hoop(u) - 0.64) / 0.36)),
    taper: s => 0.94 + 0.06 * Math.cos(2 * Math.PI * s),
  });
  if (!calm) fx.sprites({
    name: 'flecks', sprite: 'spark', count: 9 * fx.intensity, life: [0.13, 0.31],
    dir: 0.18, spread: 1.35, speed: [1.8, 5.6], drag: 4, size: [0.05, 0.085],
    aspect: [1.6, 3.1], sizeOver: fall(0.18), color: ['accent', 'primary', 'secondary'], glow: 0.6,
  });
}

export default defineEffect({
  id: 'trail.prism-fork',
  title: 'Splitting coloured motion trail',
  category: 'trail',
  use: 'Place at the start of a dash or split shot and aim along its travel to leave a fan of differently coloured trails.',
  find: {
    en: ['splitting colored motion trail branches', 'forked dash streak', 'prism split', 'branching speed ribbons', 'multicolor split shot trails'],
    zh: ['彩色运动轨迹分叉', '分裂拖尾', '多彩分支光带', '冲刺分流'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 0.92, elemental: true,
  extent: 2.35, extentMax: 3.05, center: [2, 0],
  kind: 'trail', objects: [],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of coloured branches emerging from the wake.' },
    reach: { default: 4, min: 3, max: 4.8, about: 'Distance in units along the centre line.' },
    width: { default: 0.19, min: 0.12, max: 0.29, about: 'Width of the ribbons and their leading points.' },
    spread: { default: 1.36, min: 0.85, max: 1.92, about: 'Distance from the middle to each outer path at full reach.' },
    fork: { default: 0.34, min: 0.21, max: 0.51, about: 'Fraction of the path before the colours split.' },
    bend: { default: 0.21, min: -0.32, max: 0.36, about: 'Signed depth of the wave shared by the strands.' },
    travel: { default: 0.69, min: 0.54, max: 0.8, about: 'Fraction of the play taken by the leading streak.' },
    radius: { default: 0.28, min: 0.16, max: 0.48, about: 'Radius of the hoop riding the upper branch.' },
  },
  variants: {
    faintRing: {
      about: 'A faint blue motion ring rides one of two fine branches for a quiet directional cue.',
      params: { count: 2, width: 0.135, radius: 0.44, travel: 0.8, bend: -0.18 },
      colors: ['#4e90be', '#6391ac', '#77bad0'], parts: { ring: { opacity: 0.52 }, flecks: { off: true }, tips: { off: true } },
    },
    fireFan: {
      about: 'Five broad amber and scarlet streaks spread early for a volley of fire.',
      colors: ['#ff922d', '#e74042', '#ffe569'], params: { count: 5, spread: 1.85, fork: 0.23, width: 0.25 },
    },
    twinNeedles: {
      about: 'Two narrow violet needles split late for a fast double shot.',
      colors: ['#8955e7', '#483bdc', '#dc35b5'], params: { count: 2, width: 0.195, travel: 0.55, fork: 0.46, spread: 1.14, reach: 4.44 },
      parts: { ring: { off: true } },
    },
    replyRibbons: {
      about: 'Four clean cyan, mint and lilac reply ribbons branch early from a short wake and fan out with bright ends.',
      colors: ['#2fd5ff', '#5cf2a8', '#b98cff'],
      params: { count: 4, spread: 1.62, fork: 0.3, bend: 0.12, width: 0.21, travel: 0.72 },
      parts: { ring: { off: true }, flecks: { off: true } },
    },
    rainbowBands: {
      about: 'Five tight, straight crimson, amber and azure bands fan out from the fork like moving parallel rainbow stripes.',
      colors: ['#ffb52e', '#ff3558', '#3f8bff'],
      params: { count: 5, spread: 0.85, fork: 0.21, bend: 0, reach: 4.75, width: 0.155, travel: 0.76 },
      parts: { ring: { off: true }, flecks: { off: true } },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
