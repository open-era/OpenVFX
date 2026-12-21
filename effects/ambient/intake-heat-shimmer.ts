import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import { intakeFace, intakeRefraction } from '../../shapes/intake-heat-shimmer.ts';

const pinch = (s: number) => Math.sin(Math.PI * s) ** 0.72;
const envelope = (u: number) => Math.min(1, u * 6, Math.max(0, (1 - u) * 4.4));
const airTime = 1.23;

export default defineEffect({
  id: 'ambient.intake-heat-shimmer',
  title: 'Intake heat shimmer',
  category: 'ambient',
  use: 'Centre on an engine intake as the throttle opens to draw shimmering hot air into the impeller.',
  find: {
    en: ['heat shimmer ripples into intake', 'jet engine suction', 'air inlet heat distortion', 'turbine drawing in hot air', 'inward mirage waves'],
    zh: ['热浪涌入进气口', '引擎吸气', '涡轮进气热扭曲', '向内收缩的热涟漪'],
  },
  events: ['dash', 'charge.release'], timing: 'once', duration: 1.4,
  extent: 2.35, extentMax: 3.15, elemental: true,
  kind: 'shimmer', objects: ['impeller'], needs: ['scene-image'],
  params: {
    reach: { default: 2.05, min: 1.45, max: 2.8, about: 'Outer radius where the air starts to ripple.' },
    mouth: { default: 0.56, min: 0.34, max: 0.8, about: 'Radius of the inlet lip.' },
    waves: { default: 4, min: 2, max: 6, about: 'Number of pressure fronts across the hot air.' },
    draw: { default: 1.6, min: 0.8, max: 2.4, about: 'Inward crossings of the air column per throttle pulse.' },
    heat: { default: 0.1, min: 0.025, max: 0.18, about: 'Depth of the mirage and the waviness of its crests.' },
    width: { default: 0.145, min: 0.085, max: 0.21, about: 'Thickness of the curved shimmer bands.' },
    swirl: { default: 0.74, min: 0.18, max: 1.55, about: 'Sweep in radians of air pulled around the hub.' },
    vanes: { default: 9, min: 5, max: 13, about: 'Number of curved blades visible inside the intake.' },
  },
  variants: {
    ramjet: { about: 'A broad inlet gulps a dense train of ripples at high speed.', params: { waves: 6, mouth: 0.77, draw: 2.3, swirl: 0.26 }, speed: 1.2 },
    idle: { about: 'A small motor draws a few slow, shallow waves.', params: { reach: 1.5, waves: 2, heat: 0.045, draw: 0.85, vanes: 5 }, speed: 0.7 },
    furnace: { about: 'Heavy amber distortions curl into a hot furnace vent.', colors: ['#ff872c', '#9c3025', '#ffdc68'], params: { swirl: 1.48, width: 0.13, heat: 0.17, reach: 2.45 } },
    ventPulse: {
      about: 'Pale air distortion pulses outward from a vent mouth in wide, slow rings with no fan blades or streaking jets.',
      colors: ['#d8f1ff', '#74aac6', '#f2fbff'],
      reverse: true,
      speed: 0.85,
      params: { reach: 1.75, mouth: 0.5, waves: 3, draw: 1.1, heat: 0.075, width: 0.18, swirl: 0.18 },
      parts: { impeller: { off: true }, slipstreams: { off: true } },
    },
  },
  build(fx) {
    const { reach, mouth, waves, draw, heat, width, swirl, vanes } = fx.p as Record<
      'reach' | 'mouth' | 'waves' | 'draw' | 'heat' | 'width' | 'swirl' | 'vanes', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const count = Math.round(waves);
    const seed = fx.rand.range(0, TAU);
    const travel = (u: number) => (calm ? 0.15 : draw) * u * (0.63 + 0.37 * u);
    const weight = width * k * (fx.look.theme.pixel ? 1 : 1.14);
    const soft = fx.look.edge > 0.2;
    const wobble = heat * (calm ? 0.35 : 1);
    const radius = (t: number) => reach - (reach - mouth) * t * (0.6 + 0.4 * t);

    fx.shape(intakeFace, {
      name: 'impeller', size: u => mouth * 1.09 * Math.min(1, u * 10, Math.max(0, (0.95 - u) * 7)),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
      p: { turn: u => seed + travel(u) * swirl * 2, blades: Math.round(vanes) },
    });
    fx.post(intakeRefraction, {
      name: 'ripples', dur: airTime, anchored: true, fallback: 'none',
      p: { reach, mouth, waves: count, heat: u => envelope(u) * wobble * k, phase: u => count * travel(u) },
    });

    // Break each front into unequal arcs. The outer edge is ragged; suction smooths it out at the lip.
    for (let i = 0; i < count; i++) {
      const phase = (u: number) => (travel(u) + i / count) % 1;
      const offset = seed + i * 2.4;
      for (let j = 0; j < 3; j++) {
        const span = fx.rand.range(1.28, 1.96);
        const start = offset + j * TAU / 3;
        const thick = weight * fx.rand.range(0.8, 1.27);
        fx.ribbon({
          name: 'ripples', dur: airTime, segments: 16, head: 1, tail: 0,
          color: j === 1 ? ['primary', 'secondary', 'accent'] : ['secondary', 'primary', 'accent', 'primary'],
          width: u => thick * envelope(u) * Math.sqrt(pinch(phase(u))), taper: pinch,
          alpha: soft ? 0.93 : 1, glow: 0.38,
          path(s, u) {
            const t = phase(u);
            const a = start + span * s - swirl * t * t;
            const curl = Math.sin(6 * a + offset + t * 5) + 0.42 * Math.sin(15 * a - t * 7);
            const r = radius(t) + wobble * (1 - t) * curl;
            return [r * Math.cos(a), r * Math.sin(a)];
          },
        });
      }
    }

    // Longer streaks accelerate through the gaps and disappear into the opening, not past it.
    const streaks = Math.max(4, Math.round((count + 4) * k));
    for (let i = 0; i < streaks; i++) {
      const bearing = seed + TAU * i / streaks + fx.rand.range(-0.17, 0.17);
      const lag = fx.rand.next();
      const length = fx.rand.range(0.32, 0.56);
      const tip = (u: number) => ((travel(u) + lag) % 1) * (1 + length);
      fx.ribbon({
        name: 'slipstreams', dur: airTime, segments: 10, color: ['secondary', 'primary', 'accent', 'core'],
        width: u => weight * 0.86 * envelope(u) * pinch(tip(u) / (1 + length)),
        head: u => clamp01(tip(u)), tail: u => clamp01(tip(u) - length),
        taper: s => 0.35 + 0.65 * s, glow: 0.56,
        path(s, u) {
          const r = reach - (reach - mouth * 0.72) * s;
          const a = bearing - swirl * s * s + wobble * Math.sin(10 * s - travel(u) * 6 + lag * TAU);
          return [r * Math.cos(a), r * Math.sin(a)];
        },
      });
    }
    fx.sound('sweep', { volume: 0.52, pitch: 0.74 + draw * 0.14 });
  },
});
