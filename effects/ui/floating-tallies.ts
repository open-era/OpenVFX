import { clamp01, defineEffect, ease, fall, type Fx, type Vec3 } from '../../core/index.ts';

type Param = 'spacing' | 'height' | 'weight' | 'rise' | 'slide' | 'cadence' | 'vanish' | 'glints';

function writeRow(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const soft = fx.look.solid === 0;
  const motion = calm ? 0.15 : 1;
  const power = Math.sqrt(fx.intensity);
  const drift = (t: number) => motion * p.rise * ease.out(t / fx.duration);
  const zSlope = -0.52;

  for (let i = 0; i < 5; i++) {
    const crossing = i === 4;
    const name = crossing ? 'crossbar' : 'strokes';
    const tint = fx.recoloured(name);
    const at = p.cadence * i;
    const dur = fx.duration - at - 0.08 - (4 - i) * 0.014;
    const drawTime = crossing ? 0.19 : 0.13;
    const head = (u: number) => ease.out(clamp01(u * dur / drawTime));
    const end = (u: number) => ease.smooth(clamp01(((1 - u) * dur - (soft ? 0 : 0.045)) / p.vanish));
    const x = crossing ? 0 : (i - 1.5) * p.spacing;
    const dx = crossing ? p.spacing * 2.13 : fx.rand.range(-0.1, -0.035);
    const dy = p.height * (crossing ? 0.34 : fx.rand.range(-0.54, -0.46));
    const bow = fx.rand.range(-0.045, 0.045);
    const zBase = crossing ? 0.22 : x * zSlope;
    const dz = crossing ? dx * zSlope : fx.rand.range(-0.14, 0.14) * p.height * 0.5;
    const zBow = crossing ? 0.18 : fx.rand.range(0.09, 0.2);
    const path = (s: number, u: number): Vec3 => {
      const along = (2 * s - 1) * (soft ? 1 : end(u));
      const slide = p.slide * motion * (1 - ease.outCubic(clamp01(u * dur / 0.55)));
      return [
        x + along * dx + bow * (1 - along * along) - slide,
        drift(at + u * dur) + along * dy,
        zBase + along * dz + zBow * (1 - along * along),
      ];
    };
    const width = (u: number) => p.weight * (0.7 + 0.3 * power) * (crossing ? 1.12 : 1) *
      (soft ? Math.sqrt(end(u)) : end(u));
    const taper = (s: number) => Math.min(0.85 + 0.15 * Math.sin(6 * s), 0.42 + 6 * s, 0.16 + 4 * (1 - s));
    const line = { name, at, dur, path, head, taper, segments: 14, alpha: soft ? end : 1 };
    fx.ribbon({
      ...line, width: u => width(u) * 1.45,
      color: tint ? 'secondary' : 'gold', glow: soft ? 0.28 : 0,
    });
    fx.ribbon({
      ...line, width: u => width(u) * 0.9,
      color: tint ? ['accent', 'primary', 'primary', 'accent'] : ['core', 'gold', 'gold', 'core'],
      glow: soft ? 0.68 : 0,
    });

    // The pen lifts at each tip, leaving a short spray of loose gold flecks.
    const tip = path(1, drawTime / dur);
    fx.sprites({
      name: 'flecks', at: at + drawTime, sprite: 'spark',
      from: { shape: 'point', at: [tip[0], tip[1]] },
      depthOffset: (pt) => tip[2] + (pt.r[3] - 0.5) * 0.26 * pt.u,
      count: Math.round(p.glints * fx.intensity * (crossing ? 2 : 1)),
      life: [0.16, 0.35], speed: [0.6 * motion, 2.3 * motion], drag: 3,
      size: [0.045, 0.084], sizeOver: fall(0), aspect: [1.1, 2.1],
      color: fx.recoloured('flecks') ? ['accent', 'primary'] : ['core', 'gold'], glow: 0.85,
    });
    fx.sound(crossing ? 'sparkle' : 'pop', { at, pitch: 1 + i * 0.11, volume: crossing ? 0.42 : 0.19 });
  }
}

export default defineEffect({
  id: 'ui.floating-tallies',
  title: 'Floating gold tally marks',
  category: 'ui',
  use: 'Place over the score counter to draw four floating gold tally marks and cross them with a fifth.',
  find: {
    en: ['gold tally marks floating', 'five tally strokes', 'counting marks', 'score tally row'],
    zh: ['金色计数符号', '漂浮计数线', '五划计数'],
  },
  events: ['score.gain', 'ui.confirm'],
  timing: 'once',
  duration: 1.7,
  extent: 1.65,
  extentMax: 2.6,
  center: [0, 0.45],
  kind: 'glyph',
  objects: [],
  params: {
    spacing: { default: 0.52, min: 0.4, max: 0.68, about: 'Distance between neighbouring strokes.' },
    height: { default: 1.5, min: 1, max: 2, about: 'Height of the handwritten strokes.' },
    weight: { default: 0.18, min: 0.12, max: 0.23, about: 'Thickness of the golden strokes.' },
    rise: { default: 0.95, min: 0, max: 1.45, about: 'Upward travel of the row, with zero keeping it level.' },
    slide: { default: 0.14, min: 0, max: 0.85, about: 'Horizontal slide into place, with zero for no slide.' },
    cadence: { default: 0.115, min: 0.02, max: 0.2, about: 'Time between strokes in seconds.' },
    vanish: { default: 0.4, min: 0.22, max: 0.78, about: 'Seconds for each mark to fade away.' },
    glints: { default: 4, min: 1, max: 9, about: 'Flecks shed as each stroke ends.' },
  },
  variants: {
    slidingGlow: {
      about: 'Turquoise glowing strokes slide in from the left in quick succession.',
      colors: ['#54ffec', '#2663cc', '#e2fcff'], glow: 1.5,
      params: { slide: 0.85, rise: 0.12, cadence: 0.06, weight: 0.21 },
    },
    fadingRow: {
      about: 'A short violet tally row fades slowly in place.',
      colors: ['#bc8aff', '#692dd9', '#ffbded'],
      params: { rise: 0, slide: 0, cadence: 0.02, vanish: 0.78, height: 1.05, glints: 1 },
    },
    appearingRow: {
      about: 'Red counting strokes appear one by one across a wide row.',
      colors: ['#ff603e', '#941924', '#ffce72'],
      params: { rise: 0, slide: 0, cadence: 0.2, spacing: 0.62, weight: 0.15, vanish: 0.25 },
    },
    scaleTicks: {
      about: 'Four small blue scale marks appear one by one from left to right and fade in place.',
      colors: ['#69caff', '#174574', '#c2eeff'], scale: 0.68, glow: 0.55,
      params: { rise: 0, slide: 0, height: 1, spacing: 0.68, weight: 0.2, cadence: 0.19, vanish: 0.32 },
      parts: { crossbar: { off: true }, flecks: { off: true } },
    },
    chalkFive: {
      about: 'Four white chalk strokes appear in place before a fifth crosses them diagonally.',
      colors: ['#f8f8f8', '#929292', '#dcdcdc'], glow: 0,
      params: { rise: 0, slide: 0, height: 1.55, spacing: 0.52, weight: 0.19, cadence: 0.14, vanish: 0.28 },
      parts: { flecks: { off: true } },
    },
    erasingCombo: {
      about: 'Amber tally marks appear together, then erase one mark at a time from the crossbar back as a combo expires.',
      colors: ['#ffb347', '#b34a19', '#ffe7a8'], glow: 1.25, reverse: true,
      params: { rise: 0.55, slide: 0, cadence: 0.2, vanish: 0.3, weight: 0.2, glints: 1 },
    },
    sudsyBubbles: {
      about: 'Pale soap-blue tally strokes softly glow while clusters of round white bubbles froth around their lower halves like foam in suds.',
      colors: ['#dffaff', '#6ecdf0', '#ffffff'], glow: 0.8,
      shapes: { spark: 'disc' }, density: 2, particleSize: 1.5,
      params: { rise: 0.3, slide: 0, height: 1.5, spacing: 0.52, weight: 0.2, cadence: 0.13, vanish: 0.65, glints: 9 },
      parts: { flecks: { density: 2, size: 1.15, offset: [0, 0.3], colors: ['#b7efff', '#ffffff', '#e6fbff'] } },
    },
  },
  build(fx) { writeRow(fx, false); },
  reduced(fx) { writeRow(fx, true); },
});
