import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { scullPair } from '../../shapes/scull-pair.ts';

type Controls = 'copies' | 'run' | 'rise' | 'size' | 'driveTime' | 'linger' | 'lean' | 'reach' | 'blade';

export default defineEffect({
  id: 'trail.rower-afterimages', title: 'Fading rower afterimages', category: 'trail',
  use: 'Place at the middle of a rowing sprint to leave fading impressions of two rowers and their oar strokes behind them.',
  find: {
    en: ['fading afterimages behind rowers', 'rowing crew ghost trail', 'oar stroke echoes', 'double scull sprint', 'rowers motion copies'],
    zh: ['划船选手身后的渐隐残影', '双人赛艇拖影', '划桨动作残像', '赛艇冲刺', '船桨幻影'],
  },
  kind: 'echo', objects: ['crew', 'shell'], events: ['dash'], elemental: true,
  timing: 'once', duration: 1.65, extent: 3.45, extentMax: 4.15,
  params: {
    copies: { default: 3, min: 2, max: 5, about: 'Number of exposures along the stroke.' },
    run: { default: 3.8, min: 2.9, max: 4.8, about: 'Distance the shell travels to the right.' },
    rise: { default: 2.08, min: 0.55, max: 2.5, about: 'Vertical offset between the first catch and the finish.' },
    size: { default: 1.44, min: 1.12, max: 1.68, about: 'Half length of the racing shell in units.' },
    driveTime: { default: 0.84, min: 0.65, max: 0.95, about: 'Seconds from the catch to the end of the sprint.' },
    linger: { default: 0.81, min: 0.5, max: 0.91, about: 'Seconds a stroke stays visible after the crew moves on.' },
    lean: { default: 1, min: 0.5, max: 1.27, about: 'Forward reach and backward lean of both rowers.' },
    reach: { default: 0.9, min: 0.55, max: 0.95, about: 'Length of the sweep traced by each blade.' },
    blade: { default: 1, min: 0.72, max: 1.36, about: 'Width of the paddle ends relative to their shafts.' },
  },
  variants: {
    regatta: { about: 'Two large amber impressions mark a fast, nearly horizontal finish.', colors: ['#ff7726', '#ffbd37', '#fff6ce'], params: { copies: 2, size: 1.62, rise: 0.65, run: 4.6, driveTime: 0.66 } },
    slowShutter: { about: 'A long violet exposure catches five overlapping poses on a steep diagonal.', colors: ['#cb8dff', '#7354de', '#ffdbfc'], params: { copies: 5, rise: 2.5, linger: 0.91, run: 3.2, lean: 1.27 }, speed: 0.78 },
    training: { about: 'Compact turquoise figures take a short stroke with wide blades and a quick fade.', colors: ['#0aa9a8', '#2954c1', '#e95533'], params: { size: 1.38, reach: 0.56, blade: 1.35, lean: 0.54, linger: 0.64, driveTime: 0.94 } },
  },
  build(fx) {
    const { copies, run, rise, size, driveTime, linger, lean, reach, blade } = fx.p as Record<Controls, number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const n = calm ? 2 : Math.round(copies);
    const offset = fx.rand.range(-0.26, 0.26);
    const bend = fx.rand.range(-0.16, 0.16);
    const phase = (s: number) => TAU * s + offset;
    const position = (s: number): [number, number] => [k * run * (s - 0.5), k * (rise * (s - 0.5) + bend * Math.sin(Math.PI * s))];
    // Build in space: the shell knifes right and away as it climbs. The rowers stand upright on vertical
    // cards facing the start, each fading exposure sits at its own depth along the sprint, and the hull band
    // follows the receding heading. The 2D view ignores z and facing, so it projects as before.
    const depthRun = run * 0.26;
    const tanHeading = -depthRun / run;
    const fan = (s: number): [number, number, number] => {
      const yaw = -0.12 * (1 - s);
      return [Math.sin(yaw), 0, Math.cos(yaw)];
    };
    const place = (s: number): [number, number, number] => {
      const [x, y] = position(s);
      return [x, y, -k * depthRun * (s - 0.5)];
    };
    // Each ghost keeps the exact seat, arm and blade positions of the moment it was left behind.
    for (let i = 0; i < n; i++) {
      const s = (i / n) ** 1.18;
      const at = calm ? 0 : driveTime * (1 - Math.sqrt(1 - s));
      const fade = (u: number) => ease.smooth(clamp01(12 * u)) * (1 - u ** 2.15);
      const spacing = Math.min(1, 0.61 + 0.31 * Math.hypot(run, rise) / (n * size));
      const radius = (u: number) => k * size * spacing * (flat ? 0.95 * fade(u) : 1 - 0.09 * u);
      fx.shape(scullPair, {
        name: 'echoes', at, dur: linger, pos: place(s), facing: fan(s), size: [radius, u => 0.62 * radius(u)],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.24,
        alpha: flat ? 1 : u => 0.84 * fade(u) ** 1.28,
        p: { drive: -Math.cos(phase(s)), lift: -Math.sin(phase(s)), lean, reach, blade, weight: u => 1.18 - 0.22 * u },
      });
    }
    const dur = 1.48;
    const progress = (u: number) => calm ? 0.9 : ease.out(clamp01(u * dur / driveTime));
    const envelope = (u: number) => ease.outCubic(clamp01(13 * u)) * (1 - ease.smooth(clamp01((u * dur - driveTime) / (dur - driveTime))));
    const radius = (u: number) => k * size * (flat ? envelope(u) : 0.87 + 0.13 * envelope(u));
    const alpha = flat ? 1 : (u: number) => envelope(u) ** 1.5;
    fx.ribbon({
      name: 'shell', dur, segments: 28, color: ['secondary', 'primary', 'accent'], alpha, glow: 0.12,
      path(s, u) {
        const p = progress(u);
        const [x, y] = position(p);
        const t = 2 * s - 1;
        const rr = radius(u);
        return [
          x + rr * t,
          y + rr * (0.076 * t ** 4 - 0.053),
          -k * depthRun * (p - 0.5) + rr * (t * tanHeading + 0.12 * (t * t - 0.4)),
        ];
      },
      width: u => radius(u) * 0.136, taper: s => Math.sin(Math.PI * s) ** 0.52,
    });
    fx.shape(scullPair, {
      name: 'crew', dur, pos: u => place(progress(u)), facing: 'upright', size: [radius, u => 0.62 * radius(u)],
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.15, alpha,
      p: { drive: u => -Math.cos(phase(progress(u))), lift: u => -Math.sin(phase(progress(u))), lean, reach, blade, weight: 1 },
    });
    fx.sound('hit', { at: 0.08 * driveTime, volume: 0.17, pitch: 0.74 });
  },
});
