import { defineEffect } from '../../core/index.ts';
import { stridePrint } from '../../shapes/stride-print.ts';

export default defineEffect({
  id: 'dash.running-pose-lineup',
  title: 'Running pose lineup',
  category: 'dash',
  use: 'Center this strip on a dash to freeze the runner at successive stages of a stride.',
  find: {
    en: ['running poses line up stills', 'sprint freeze frames', 'run cycle silhouettes', 'runner afterimages', 'chronophotography', 'stride sequence'],
    zh: ['跑步姿势定格排列', '奔跑动作分解', '冲刺残影', '跑步剪影', '连续摄影'],
  },
  events: ['dash'],
  timing: 'once',
  duration: 1.65,
  extent: 3.35,
  extentMax: 5.3,
  kind: 'echo',
  objects: ['runners'],
  params: {
    copies: { default: 4, min: 3, max: 5, about: 'Number of distinct exposures in the row.' },
    spacing: { default: 1.55, min: 1.36, max: 1.85, about: 'Distance between successive exposures in runner units.' },
    height: { default: 1.1, min: 0.82, max: 1.22, about: 'Size of the runner and the track beneath the row.' },
    lean: { default: 0.14, min: 0.055, max: 0.25, about: 'Forward pitch of the shoulders over the hips.' },
    stride: { default: 1, min: 0.77, max: 1.12, about: 'Horizontal reach of the stride and arm swing.' },
    weight: { default: 1, min: 0.86, max: 1.24, about: 'Thickness of the printed silhouettes.' },
    interval: { default: 0.12, min: 0.06, max: 0.18, about: 'Seconds between successive freeze frames.' },
    track: { default: 0.48, min: 0.25, max: 0.62, about: 'Half-length of each exposure mark underfoot.' },
  },
  variants: {
    photoFinish: { about: 'Five closely timed exposures in gold and vermilion for a finish line replay.', colors: ['#ffb82e','#db4628','#fff4b4'], params: { copies: 5, interval: 0.07, lean: 0.23, spacing: 1.4 } },
    jog: { about: 'Three upright strides in violet and teal held longer for an easy jog.', speed: 0.8, colors: ['#7756ce','#148a95','#df537b'], params: { copies: 3, stride: 0.87, lean: 0.065, interval: 0.17, height: 1.2, weight: 1.16 } },
    sprint: { about: 'A fast, wide blue sprint with heavy silhouettes and no speed scratches.', speed: 1.32, colors: ['#26dcff','#4f67ed','#e195ff'], params: { weight: 1.19, spacing: 1.83, stride: 1.12, lean: 0.24 }, parts: { streaks: { off: true } } },
  },
  build(fx) {
    const { copies, spacing, height, lean, stride, weight, interval, track } = fx.p as Record<
      'copies' | 'spacing' | 'height' | 'lean' | 'stride' | 'weight' | 'interval' | 'track', number>;
    const n = Math.round(copies);
    const h = height * Math.sqrt(fx.intensity);
    const pitch = lean + (fx.rand.range(0, 1) - 0.5) * 0.036;
    for (let i = 0; i < n; i++) {
      const phase = i % 4;
      const x = (i - (n - 1) / 2) * spacing * h;
      const y = [0, -0.046, 0.045, 0.108][phase]! * h;
      // Successive exposures stand at distinct depths: the lineup recedes along the run in space.
      const z = (i - (n - 1) / 2) * 0.42 * h;
      const at = i * interval;
      const dur = 1.33 + 0.22 * i / (n - 1) - at;
      const print = (u: number) => {
        const t = u * dur;
        const open = Math.min(1, t / 0.13);
        const close = Math.min(1, Math.max(0, (dur - t - 0.05) / 0.27));
        return (1 - (1 - open) ** 3) * close * close * (3 - 2 * close);
      };
      fx.ribbon({
        name: 'track', at, dur, color: 'secondary', glow: 0.12,
        path: s => [x + (2*s-1)*track*h, -0.84*h, z - 0.02*h], width: u => 0.086*h*print(u),
        taper: s => 0.35 + 0.65*Math.sin(Math.PI*s),
      });
      for (let j = 0; j < 2; j++) {
        const length = (0.29 + fx.rand.range(0, 1)*0.29) * h;
        const top = y + (0.38 - 0.17*j + fx.rand.range(0, 1)*0.06)*h;
        fx.ribbon({
          name: 'streaks', at, dur: 0.33, color: j ? 'accent' : 'primary', glow: 0.45,
          path: (s,u) => [x - (0.12 + 0.21*u)*h - (1-s)*length, top, z - (0.05 + 0.06*j)*h - (1-s)*0.18*h],
          width: u => 0.054*h*Math.sin(Math.PI*u), taper: s => s,
        });
      }
      fx.shape(stridePrint, {
        name: 'runners', at, dur, pos: [x,y,z], facing: 'upright', size: u => h*print(u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
        p: { phase: i, stride, weight, lean: pitch },
      });
    }
    fx.sound('hit', { volume: 0.23, at: (n-1)*interval });
  },
});
