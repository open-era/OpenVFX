import { defineEffect, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

type Control = 'reach' | 'angle' | 'stance' | 'bend' | 'width' | 'glide' | 'delay' | 'flakes' | 'glint';

export default defineEffect({
  id: 'ice.crisscrossing-skate-marks',
  title: 'Crisscrossing silver skate marks',
  category: 'ice',
  use: 'Place on the rink where two skaters cross to leave intersecting pairs of silver blade grooves in the ice.',
  find: {
    en: ['crisscrossing silver skate marks', 'crossed ice skate tracks', 'intersecting blade scratches', 'skating crossover', 'rink ice grooves', 'hockey skate cuts'],
    zh: ['交错的银色冰刀痕', '冰面交叉滑痕', '滑冰轨迹', '冰球场冰刀划痕'],
  },
  events: ['dash'],
  timing: 'once', duration: 1.85, extent: 2.65, extentMax: 4.4,
  kind: 'trace', objects: [],
  params: {
    reach: { default: 2.28, min: 1.65, max: 3.1, about: 'Horizontal reach on either side of the crossing.' },
    angle: { default: 0.69, min: 0.42, max: 0.94, about: 'Rise per unit of horizontal travel at the crossing.' },
    stance: { default: 0.52, min: 0.35, max: 0.84, about: 'Distance between blade cuts at the centre.' },
    bend: { default: 0.48, min: 0.14, max: 0.76, about: 'Bow of each pair as the skater leans into the turn.' },
    width: { default: 0.135, min: 0.09, max: 0.19, about: 'Width of the furrow under full blade pressure.' },
    glide: { default: 0.54, min: 0.36, max: 0.72, about: 'Seconds to carve one pass.' },
    delay: { default: 0.27, min: 0.1, max: 0.42, about: 'Seconds between the two skaters entering the crossing.' },
    flakes: { default: 5, min: 2, max: 9, about: 'Ice shavings thrown out at each push.' },
    glint: { default: 0.34, min: 0.17, max: 0.49, about: 'Radius of the glints where a blade cuts an older track.' },
  },
  variants: {
    silver: { about: 'Polished silver edges leave clean, fine cuts on freshly resurfaced ice.', colors: ['#c4cfdb', '#627288', '#e4edf6', '#ffffff'], params: { width: 0.105, bend: 0.26, flakes: 2, glint: 0.33 } },
    hockeyStop: { about: 'A close, hard crossing gouges deep blue ruts and scatters a fan of ice.', colors: ['#76ceff', '#304c92', '#c2f2ff', '#f4ffff'], params: { reach: 1.78, angle: 0.93, width: 0.185, flakes: 9, delay: 0.15, glide: 0.39 } },
    longSweep: { about: 'Two low sweeping turns cross slowly with a wide stance and no loose ice.', params: { reach: 3, angle: 0.44, stance: 0.78, bend: 0.74, glide: 0.71, delay: 0.39 }, parts: { shavings: { off: true } } },
  },
  build(fx) {
    const { reach, angle, stance, bend, width, glide, delay, flakes, glint } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const tilt = (fx.rand.next() - 0.5) * 0.12;
    // Limit the bow to leave room for both feet to pass the opposite track even on short, shallow turns.
    const bow = Math.min(bend * (0.9 + 0.18 * fx.rand.next()), (2 * reach * angle - 1.18 * stance) / 1.8);
    const pressure = fx.rand.angle();
    // Both passes share the same horizontal domain. One enters from each lower corner.
    const height = (x: number, pass: number, foot: number) =>
      reach * x * (tilt + pass * angle) + bow * (x * x - 0.12) * (pass === 1 ? 1 : -0.65)
      + foot * stance * (0.5 + 0.09 * Math.sin(3.9 * x * pass + pressure));
    const start = (pass: number, foot: number) => (pass === 1 ? 0 : delay) + (foot === 1 ? 0.09 * glide : 0);
    const ground = 'ground' as const;
    for (const pass of [1, -1]) {
      for (const foot of [-1, 1]) {
        const at = start(pass, foot);
        const dur = fx.duration - 0.14 - at - (pass === 1 ? 0.12 : 0);
        const path = (s: number): [number, number] => {
          const x = pass * (2 * s - 1);
          return [reach * x, height(x, pass, foot)];
        };
        const phase = pressure + fx.rand.next() * 3;
        const weight = width * k * (foot === pass ? 1.08 : 0.88);
        const hold = keys([0, 0], [calm ? 0.23 : 0.06, 1], [0.68, 1], [0.84, 0.79], [1, 0]);
        const cut = {
          space: ground, at, dur, path, segments: 24,
          head: (u: number) => calm ? 1 : Math.min(1, u * dur / glide),
          tail: (u: number) => calm ? 0 : Math.max(0, (u - 0.72) / 0.28) ** 1.6,
          taper: (s: number) => Math.sin(Math.PI * s) ** 0.42 * (0.88 + 0.12 * Math.sin(14 * s + phase)),
        };
        fx.ribbon({ ...cut, name: 'furrows', width: u => weight * hold(u) * 1.58,
          color: ['secondary', 'primary', 'secondary', 'primary', 'secondary'], glow: 0.04 });
        fx.ribbon({ ...cut, name: 'ridges', width: u => weight * hold(u) * 1.04,
          color: ['primary', 'accent', 'core', 'accent', 'primary'], glow: 0.15 });
        fx.ribbon({ ...cut, name: 'silverEdge', width: u => weight * hold(u) * 0.49,
          path: (s, u) => {
            const [x, y] = path(s);
            return [x, y + 0.33 * weight * hold(u) * cut.taper(s)];
          }, color: 'core', glow: 0.32 });
        if (!calm) {
          fx.ribbon({ name: 'silverEdge', space: ground, at, dur: glide, path, segments: 10,
            head: u => u, tail: u => Math.max(0, u - 0.14), width: u => weight * 1.54 * Math.sin(Math.PI * u),
            taper: s => 0.3 + s, color: 'core', glow: 0.8 });
        }
        for (let i = 0; i < 3; i++) {
          const s = 0.18 + i * 0.28 + 0.09 * fx.rand.next();
          fx.sprites({ name: 'shavings', sprite: 'shard', space: ground, from: { shape: 'point', at: path(s) },
            at: at + glide * s, count: flakes * fx.intensity, life: [0.19, 0.38],
            dir: Math.atan2(1, -pass * angle) + (foot === 1 ? 0 : Math.PI), spread: 1.3,
            speed: calm ? 0.24 : [1.1, 3.1], drag: 4.6, gravity: 1.6, spin: [-5, 5],
            size: [0.053, 0.097], aspect: [1.15, 2], sizeOver: u => 1 - u * u,
            color: ['core', 'accent', 'primary'], glow: 0.26 });
        }
      }
    }
    // Find the four cuts in the old tracks rather than pinning sparkles to a guessed centre.
    for (const first of [-1, 1]) {
      for (const second of [-1, 1]) {
        let lo = -1, hi = 1;
        for (let step = 0; step < 12; step++) {
          const mid = (lo + hi) * 0.5;
          if (height(mid, 1, first) < height(mid, -1, second)) lo = mid;
          else hi = mid;
        }
        const x = (lo + hi) * 0.5;
        const at = Math.max(start(1, first) + glide * (1 + x) * 0.5, start(-1, second) + glide * (1 - x) * 0.5);
        const r = glint * k * (calm ? 0.52 : 0.82 + 0.36 * fx.rand.next());
        fx.shape(burst, { name: 'crossings', space: ground, at, dur: 0.35, pos: [reach * x, height(x, 1, first)],
          size: u => r * Math.sin(Math.PI * u) ** 1.2, rot: tilt + 0.15 * first,
          p: { spikes: 4, sharp: 1.6, inner: 0.27, jitter: 0 }, color: 'core', glow: 0.72 });
      }
    }
    fx.sound('sparkle', { at: delay + glide * 0.43, volume: 0.22, pitch: 1.14 });
  },
});
