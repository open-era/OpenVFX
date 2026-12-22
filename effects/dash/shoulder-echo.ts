import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { shoulderEcho } from '../../shapes/shoulder-echo.ts';

export default defineEffect({
  id: 'dash.shoulder-echo', title: 'Shoulder echo', category: 'dash',
  use: 'Place at chest height facing the attack to project a shoulder-first double ahead of a body check.',
  find: {
    en: ['shoulder afterimage lunges ahead', 'ghost shoulder tackle', 'projected body check', 'phantom shoulder bash', 'forward dash double'],
    zh: ['肩撞残影前冲', '幻影铁山靠', '肩部突进', '分身冲撞'],
  },
  events: ['hit.heavy'], elemental: true, timing: 'once', duration: 0.62,
  extent: 1.95, extentMax: 2.85, center: [0.77, 0], kind: 'echo', objects: [],
  params: {
    reach: { default: 1.6, min: 0.92, max: 2.3, about: 'How far the double lunges in front of the chest, in units.' },
    size: { default: 1, min: 0.72, max: 1.25, about: 'Size of the projected upper body.' },
    shoulder: { default: 1, min: 0.79, max: 1.22, about: 'Breadth of the raised shoulder guard.' },
    drive: { default: 0.23, min: 0.15, max: 0.31, about: 'Seconds from windup to full extension.' },
    echoes: { default: 2, min: 1, max: 3, about: 'Number of hollow impressions between the body and its double.' },
    streaks: { default: 6, min: 3, max: 10, about: 'Number of streaks pulled out behind the charge.' },
    thickness: { default: 0.068, min: 0.032, max: 0.12, about: 'Thickness of the torn speed streaks in units.' },
  },
  variants: {
    feint: { about: 'A short, quick fake with one pale outline.', params: { reach: 0.97, size: 0.78, drive: 0.16, echoes: 1, streaks: 3 }, speed: 1.25 },
    bulwark: { about: 'A heavy brass shoulder plate drives through a broad wake.', colors: ['#ff9b39','#a23816','#ffed8a'], params: { size: 1.23, shoulder: 1.21, drive: 0.3, thickness: 0.107 } },
    mirage: { about: 'Three blue outlines bridge a long lunge with no speed streaks.', colors: ['#87edff','#5252d7','#c7fff3'], params: { reach: 2.25, echoes: 3 }, parts: { wake: { off: true } } },
  },
  build(fx) {
    const { reach, size, shoulder, drive, echoes, streaks, thickness } = fx.p as Record<'reach' | 'size' | 'shoulder' | 'drive' | 'echoes' | 'streaks' | 'thickness', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const r = size * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * 6.28;
    const dip = r * (0.055 + 0.06 * fx.rand.next());
    const travel = (t: number) => calm ? 0.48 + 0.1 * t : ease.outCubic(Math.min(1, Math.max(0, (t / drive - 0.12) / 0.88)));
    const count = calm ? 1 : Math.round(echoes);
    const flight = drive + 0.17;
    for (let i = 0; i < Math.round(streaks * fx.intensity); i++) {
      const y = (fx.rand.next() - 0.5) * 1.15;
      const z = (i % 2 === 0 ? 1 : -1) * (0.16 + 0.42 * fx.rand.next()) * r;
      const len = (0.46 + fx.rand.next() * 0.48) * r;
      const breadth = thickness * (0.55 + fx.rand.next() * 0.8);
      fx.ribbon({
        name: 'wake', dur: flight, segments: 10,
        path: (s,u): [number, number, number] => {
          const f = travel(u * flight);
          return [s * reach * f - len * (1-s), y * r - dip * f * s, z * (1 - 0.35 * s)];
        },
        width: u => breadth * Math.sin(Math.PI * u), taper: s => Math.sqrt(s),
        color: ['secondary', i % 2 ? 'accent' : 'primary'], glow: 0.47,
      });
    }
    // Each impression travels only partway and tears apart from the back, oldest first, receding in depth.
    for (let i = 0; i < count; i++) {
      const step = i / count;
      const life = drive + 0.1 + 0.14 * step;
      fx.shape(shoulderEcho, {
        name: 'echoes', dur: life, facing: 'upright',
        size: u => r * (0.69 + (0.2 + 0.1 * step) * travel(u * life)),
        pos: u => [step * reach * travel(u * life), -dip * step * travel(u * life), -(1 - step) * 0.45 * r * travel(u * life)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.52,
        alpha: flat ? 1 : keys([0,0.23], [0.22,0.89], [0.64,0.73], [1,0]),
        p: { pad: shoulder, hollow: 1, phase, fray: u => u ** 3 },
      });
    }
    const life = drive + 0.255;
    fx.shape(shoulderEcho, {
      name: 'double', dur: life, facing: 'upright',
      size: u => r * (0.85 + 0.15 * travel(life*u)),
      pos: u => [reach * travel(life*u), -dip * travel(life*u), 0.16 * r * travel(life*u)],
      rot: u => 0.14 * (1 - travel(life*u)),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.22,
      alpha: flat ? 1 : fall(0.6),
      p: { pad: shoulder, hollow: 0, phase, fray: u => Math.max(0,(u*life - drive)/0.255) ** 1.65 },
    });
    // The thin compression bow crests just beyond the guard, wrapping in 3D around the shoulder heading.
    const front = reach * travel(drive) + (0.36 + 0.4 * shoulder) * r;
    const frontZ = 0.16 * r * travel(drive);
    fx.ribbon({
      name: 'bow', at: drive * 0.81, dur: 0.28, segments: 24,
      path: (s,u): [number, number, number] => {
        const a = (s - 0.5) * 2.35;
        return [
          front + r * (0.24 * ease.out(u) - 0.46 * (1 - Math.cos(a))),
          -dip + r * (0.44 + 0.34 * u) * Math.sin(a),
          frontZ + r * (0.38 + 0.24 * u) * Math.sin(a),
        ];
      },
      width: u => 0.126 * r * Math.sin(Math.PI*Math.sqrt(u)), taper: s => Math.sin(Math.PI*s),
      color: ['primary','accent','core','accent'], glow: 0.7,
    });
    fx.feel({ at: drive, shake: 0.11 });
    fx.sound('hit', { at: drive, volume: 0.58 });
  },
});
