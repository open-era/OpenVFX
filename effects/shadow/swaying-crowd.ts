import { defineEffect, keys, TAU } from '../../core/index.ts';
import { concertGoer, footlights } from '../../shapes/swaying-crowd.ts';

export default defineEffect({
  id: 'shadow.swaying-crowd',
  title: 'Swaying crowd silhouettes',
  category: 'shadow',
  use: 'Place at the middle of a concert crowd or victory scene to keep fans cheering together until stopped.',
  find: {
    en: ['swaying dark silhouettes cheering', 'cheering crowd', 'concert audience', 'fans waving hands', 'swaying silhouettes'],
    zh: ['欢呼的人群剪影', '演唱会观众', '观众挥手', '随节奏摇摆'],
  },
  events: ['victory'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 3.8, extentMax: 4.4,
  kind: 'figure', objects: ['frontRow', 'backRow'],
  params: {
    count: { default: 5, min: 4, max: 7, about: 'Fans in the front row, with one more in the gaps behind them.' },
    width: { default: 3.2, min: 2.7, max: 3.8, about: 'Half width of the audience and its bank of lights.' },
    sway: { default: 0.21, min: 0.06, max: 0.27, about: 'Sideways swing of each raised wrist relative to the shoulders.' },
    reach: { default: 0.68, min: 0.52, max: 0.78, about: 'How far the fans reach above their shoulders.' },
    bounce: { default: 0.062, min: 0.015, max: 0.09, about: 'Lift of the shoulders as the crowd cheers.' },
    beats: { default: 2, min: 1, max: 3, about: 'Whole sways in a three second loop.' },
    lights: { default: 0.62, min: 0.15, max: 1, about: 'Strength of the stage light behind the hands.' },
  },
  variants: {
    backlitHands: {
      about: 'Long reaching hands sway slowly in silhouette against a bright gold stage.',
      params: { count: 4, reach: 0.78, beats: 1, lights: 1, sway: 0.26 },
      parts: { stage: { colors: { primary: '#ffb741', secondary: '#da456a', accent: '#fffad7' } } },
    },
    encore: {
      about: 'A packed house pumps its fists to a fast encore under violet lights.',
      params: { count: 7, width: 3.8, bounce: 0.09, beats: 3, sway: 0.12 },
      parts: { stage: { colors: ['#ac64ff', '#4427ae', '#ffb9e3'] } },
    },
    quietClub: {
      about: 'A small front row sways gently under dim lights during a quiet song.',
      params: { width: 2.7, count: 4, lights: 0.22, beats: 1, reach: 0.54, bounce: 0.02 },
      parts: { backRow: { off: true } },
    },
  },
  build(fx) {
    const { count, width, sway, reach, bounce, beats, lights } = fx.p as Record<
      'count' | 'width' | 'sway' | 'reach' | 'bounce' | 'beats' | 'lights', number>;
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.18 : 1;
    const phase = fx.rand.angle();
    const beat = (u: number) => TAU * u * (fx.reduced ? 1 : Math.round(beats)) + phase;
    const close = {
      p: { curtain: keys([0, 1], [0.16, 0.96], [0.75, 0]) },
      size: keys([0, 1], [0.75, 1], [0.92, 0]),
    };
    fx.shape(footlights, {
      name: 'stage', pos: [0, 0, -0.66 * k], size: [width * 1.16 * k, 1.84 * k],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { focus: lights, height: 0.86 + 0.22 * lights, sweep: u => 0.087 * motion * Math.sin(beat(u) - 0.32) },
      close,
    });
    for (const rear of [true, false]) {
      const name = rear ? 'backRow' : 'frontRow';
      const n = Math.round(count) + (rear ? 1 : 0);
      const spacing = width * 1.46 / (n - 0.3);
      const height = rear ? 1.74 : 1.58;
      const span = Math.min(1.08, spacing / (height * 0.5));
      // Rows stand on curved arcs in depth: centre near the viewer, outer fans
      // falling back towards the stage, each card turned along the arc normal.
      const arcX = width * 0.66;
      const depthBase = rear ? 0.10 : 0.84;
      const depthArc = rear ? 0.45 : 0.54;
      for (let i = 0; i < n; ++i) {
        const x = (i - (n - 1) * 0.5 + fx.rand.range(-0.06, 0.06)) * spacing;
        const lag = fx.rand.range(-0.43, 0.43);
        const pitch = fx.rand.angle();
        const level = (rear ? -0.27 : -0.36) + fx.rand.range(-0.07, 0.05);
        const lift = reach * (rear ? 0.82 : 1) * fx.rand.range(0.91, 1.02);
        const t = x / arcX;
        const z = depthBase - depthArc * t * t + (((i * 7 + (rear ? 3 : 0)) % 5) - 2) * 0.05;
        const nx = 0.24 * t + (((i * 2 + (rear ? 1 : 0)) % 3) - 1) * 0.04;
        const nl = Math.hypot(nx, 1);
        fx.shape(concertGoer, {
          name, pos: [x * k, (height - 1.84) * 0.84 * k, z * k],
          facing: [nx / nl, 0, 1 / nl],
          size: [height * 1.36 * k, height * 1.14 * k],
          color: rear ? 'secondary' : 'primary', color2: 'secondary', color3: 'accent', glow: 0, close,
          p: {
            span, pose: fx.rand.range(0, 1), hair: fx.rand.range(0, 1), reach: lift,
            tone: fx.recoloured(name) ? 0.78 : rear ? 0.29 : 0.065,
            level: u => level + motion * bounce * Math.sin(2 * beat(u) + pitch),
            lean: u => motion * sway * Math.sin(beat(u) + lag),
            pump: u => motion * 0.098 * Math.sin(2 * beat(u) + lag + pitch),
          },
        });
      }
    }
    fx.sound('sweep', { volume: 0.18, pitch: 0.74 });
  },
});
