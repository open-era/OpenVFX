import { defineEffect } from '../../core/index.ts';

type Flight = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 2.8;

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function fly(fx: Flight, calm: boolean) {
  const { span, clearance, thickness, separation, rolls, aircraft, pass } = fx.p as Record<'span' | 'clearance' | 'thickness' | 'separation' | 'rolls' | 'aircraft' | 'pass', number>;
  const weight = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, Math.PI * 2);
  const appear = (u: number) => smooth(u / (calm ? 0.22 : 0.08));
  const travel = (u: number) => {
    const t = Math.min(1, u / pass);
    return calm ? 0.96 : t + 0.045 * Math.sin(Math.PI * t);
  };
  const release = Math.max(0.7, pass);
  const clear = (u: number) => calm ? 0 : smooth((u - release) / (0.955 - release));
  const fade = (u: number) => appear(u) * (1 - smooth((u - release) / (0.98 - release)));
  const jetEnd = calm ? 0.93 : pass;
  const jet = (u: number) => aircraft * weight * appear(u) *
    (1 - smooth((u - (calm ? 0.66 : pass - 0.1)) / (calm ? 0.27 : 0.1)));
  const wakeEnd = calm ? 0.98 : 0.955;

  // Half a turn apart: each aircraft paints one side of the opening.
  for (const side of [1, -1]) {
    function frame(t: number, along: number, across: number): [number, number, number] {
      const angle = 0.16 + (Math.PI - 0.32) * t;
      const c = Math.cos(angle), s = Math.sin(angle);
      const dx = span * s, dy = clearance * c;
      const length = Math.hypot(dx, dy);
      const x = side * (-span * c + (along * dx - across * dy) / length);
      const y = side * (clearance * s + (along * dy + across * dx) / length);
      const z = 0.22 * x + side * 0.28 * clearance * s + across * 0.36 * s;
      return [x, y, z];
    }
    const ripple = (t: number) => Math.sin(t * rolls * 2 * Math.PI + side * phase);
    for (const lane of [-1, 1]) {
      // Wakes grow wider and less regular as the wing vortices unwind.
      function wake(s: number, time: number, edge: number): [number, number, number] {
        const u = time * wakeEnd;
        const head = travel(u);
        const t = head * (clear(u) + s * (1 - clear(u)));
        const age = smooth((head - t) * 2.2);
        const drift = age * thickness * (0.19 * ripple(t) + 0.13 * Math.sin(31 * t + phase));
        return frame(t, -0.32 * jet(u) * s ** 8,
          lane * (separation * (0.66 + 0.34 * age) + drift + edge * thickness));
      }
      const width = (u: number) => thickness * weight * fade(u * wakeEnd);
      const taper = (s: number) => smooth(s / 0.13) * (1.24 - 0.87 * s ** 3);
      fx.ribbon({
        name: 'vapour', dur: duration * wakeEnd, segments: 36, path: (s, u) => wake(s, u, 0),
        width, taper: s => taper(s) * (1 + 0.16 * ripple(s) * (1 - s)),
        color: lane < 0 ? 'secondary' : 'primary', glow: 0.18,
      });
      fx.ribbon({
        name: 'wingLines', dur: duration * wakeEnd, segments: 36, path: (s, u) => wake(s, u, 0.34),
        width: u => 0.52 * width(u), taper: s => smooth(s / 0.2) * (1 - 0.42 * s),
        color: lane < 0 ? 'primary' : 'accent', glow: 0.45,
      });
    }

    // Draw in the local tangent frame so banking, resizing and turning stay connected.
    function plane(u: number, x: number, y: number) {
      return frame(travel(u), jet(u) * x, jet(u) * y);
    }
    for (const sign of [-1, 1]) {
      fx.ribbon({
        name: 'aircraft', dur: duration * jetEnd, segments: 4, path: (s, u) => plane(u * jetEnd, 0.14 - 0.31 * s, sign * 0.56 * s),
        width: u => 0.29 * jet(u * jetEnd), taper: s => 1 - 0.76 * s, color: 'accent',
      });
      fx.ribbon({
        name: 'aircraft', dur: duration * jetEnd, segments: 4, path: (s, u) => plane(u * jetEnd, -0.34 - 0.14 * s, sign * 0.29 * s),
        width: u => 0.18 * jet(u * jetEnd), taper: s => 1 - 0.52 * s, color: 'accent',
      });
    }
    fx.ribbon({
      name: 'aircraft', dur: duration * jetEnd, segments: 4, path: (s, u) => plane(u * jetEnd, s - 0.48, 0),
      width: u => 0.19 * jet(u * jetEnd), taper: s => (0.54 + 0.46 * smooth(s * 3)) * (1 - smooth((s - 0.65) / 0.35)),
      color: ['primary', 'core', 'core'],
    });
  }
  fx.sound('whoosh');
}

export default defineEffect({
  id: 'trail.contrail-frame',
  title: 'Contrail frame',
  category: 'trail',
  use: 'Place the opening over a title or objective so two jets bank around it and leave the center clear.',
  find: {
    en: ['aircraft trails frame empty space', 'airshow flyby', 'twin jet contrails', 'skywriting border', 'smoke trails around a title'],
    zh: ['飞机尾迹留白边框', '双机飞行表演', '喷气机凝结尾迹', '环绕标题的烟带'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 3.95, extentMax: 5,
  kind: 'trail', objects: ['aircraft'],
  params: {
    span: { default: 3.1, min: 2.4, max: 3.9, about: 'Half the horizontal span of the flight path.' },
    clearance: { default: 1.95, min: 1.45, max: 2.7, about: 'Height of each bank above or below the center.' },
    thickness: { default: 0.21, min: 0.12, max: 0.32, about: 'Width of each expanding vapour stream.' },
    separation: { default: 0.17, min: 0.1, max: 0.27, about: 'How far the two wakes fan out on either side of the flight path.' },
    rolls: { default: 9, min: 4, max: 15, about: 'Number of turbulent rolls along each wake.' },
    aircraft: { default: 0.98, min: 0.65, max: 1.35, about: 'Length of each plane from tail to nose.' },
    pass: { default: 0.69, min: 0.48, max: 0.82, about: 'Fraction of the play spent tracing the frame.' },
  },
  variants: {
    skyBanner: { about: 'Wide shallow arcs of blue and white smoke bracket a long title.', colors: ['#90d9ff', '#3985e6', '#f1feff'], params: { span: 3.9, clearance: 1.5, thickness: 0.17 } },
    victoryLap: { about: 'Big gold planes sweep a round, tightly spaced victory lap.', colors: ['#ffbb36', '#e56428', '#fff494'], params: { span: 2.7, clearance: 2.7, aircraft: 1.3, separation: 0.12, pass: 0.56 } },
    highAltitude: { about: 'Distant planes leave four fine, widely separated streaks during a slow pass.', speed: 0.78, params: { thickness: 0.12, separation: 0.25, aircraft: 0.68, pass: 0.8, rolls: 5 } },
  },
  build(fx) { fly(fx, false); },
  reduced(fx) { fly(fx, true); },
});
