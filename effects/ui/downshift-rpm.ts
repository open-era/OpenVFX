import { defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

const duration = 1.5;
const unit = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

export default defineEffect({
  id: 'ui.downshift-rpm', title: 'Downshift RPM indicator', category: 'ui',
  use: 'Centre on the driving HUD when a lower gear engages to show the rev needle dropping in notches and the shift lights going out in banks.',
  find: {
    en: ['downshift rpm indicator stepping down', 'tachometer needle drops', 'rev counter stepping down', 'rpm shift lights going out', 'gear down dashboard gauge', 'engine revs falling'],
    zh: ['降挡转速表逐级下降', '转速表指针回落', '换挡灯逐段熄灭', '赛车降档提示', '发动机转速下降'],
  },
  events: ['ui.select'], timing: 'once', duration,
  extent: 1.95, extentMax: 2.55, kind: 'hud', objects: [],
  params: {
    radius: { default: 1.62, min: 1.12, max: 2.12, about: 'Outside radius of the shift lights in game units.' },
    lights: { default: 16, min: 10, max: 22, about: 'Number of lights along the rev scale.' },
    depth: { default: 0.23, min: 0.14, max: 0.32, about: 'Radial depth of a lit segment as a fraction of the dial radius.' },
    sweep: { default: 4.42, min: 3.68, max: 4.85, about: 'Arc of the rev scale in radians.' },
    steps: { default: 4, min: 2, max: 5, about: 'Number of distinct drops before the needle locks.' },
    landing: { default: 0.27, min: 0.12, max: 0.44, about: 'Fraction of the lights left on in the lower gear.' },
    travel: { default: 0.5, min: 0.36, max: 0.58, about: 'Fraction of the play spent stepping down the dial.' },
    needle: { default: 0.115, min: 0.07, max: 0.18, about: 'Width of the pointer at the pivot in dial radii.' },
  },
  variants: {
    redline: { about: 'A wide orange racing dial snaps out of the red zone in two big drops.', colors: ['#ff9a31', '#bd4229', '#ff385f', '#fff2ac'], params: { sweep: 4.8, depth: 0.3, steps: 2, travel: 0.36, landing: 0.16 } },
    compact: { about: 'A short ten-light dial fits a small corner of the dashboard.', scale: 0.78, params: { lights: 10, sweep: 3.7, needle: 0.16, steps: 3 }, parts: { bezel: { off: true } } },
    coast: { about: 'A fine ice-blue scale ticks down slowly to cruising revs.', colors: ['#56e1ff', '#395dac', '#92ffce'], params: { lights: 22, depth: 0.16, steps: 5, travel: 0.58, landing: 0.4, needle: 0.08 } },
    pressure: { about: 'A steel pressure dial whose needle climbs clockwise while the tick lights dim out behind it.', mirror: 'x', colors: ['#f0f5ff', '#5b6b85', '#ffd447', '#ffffff'], params: { lights: 18, steps: 5, landing: 0.12, travel: 0.56 }, parts: { downArrow: { off: true } } },
  },
  build(fx) {
    const { radius, lights, depth, sweep, steps, landing, travel, needle } = fx.p as Record<'radius' | 'lights' | 'depth' | 'sweep' | 'steps' | 'landing' | 'travel' | 'needle', number>;
    const n = Math.round(lights), clicks = Math.round(steps);
    const low = Math.round(n * landing);
    const pitch = sweep / n;
    const start = 0.135 + fx.rand.next() * 0.03;
    const beat = travel / clicks;
    const tremor = fx.rand.next() * Math.PI * 2;
    const close = (u: number) => smooth(unit((0.95 - u) / 0.2));
    const radiusAt = (u: number) => radius * Math.sqrt(fx.intensity) * ease.outCubic(unit(u / 0.115)) * close(u);
    const dial = { dur: duration, alpha: (u: number) => unit(2 * close(u)) };
    const position = (a: number, r: number, u: number, z = 0): [number, number, number] => {
      const size = radiusAt(u);
      return [size * Math.cos(a) * r, size * (Math.sin(a) * r - 0.14), size * z];
    };
    const angle = (index: number) => Math.PI / 2 + sweep / 2 - pitch * index;
    const level = (j: number) => n - Math.round((n - low) * j / clicks);
    // Each bank latches independently. Only the first part of a beat moves the needle.
    const phase = (u: number) => unit((u - start) / travel) * clicks;
    const pointer = (u: number) => {
      const t = phase(u), j = Math.min(clicks - 1, Math.floor(t));
      const v = unit((t - j) / (fx.reduced ? 0.65 : 0.37));
      const seat = fx.reduced ? smooth(v) : ease.outCubic(v) + 0.065 * Math.sin(Math.PI * v);
      const flutter = fx.reduced ? 0 : 0.014 * Math.sin(tremor + 49 * u) * (1 - t / clicks);
      return angle(level(j) + (level(j + 1) - level(j)) * seat - 0.5) + flutter;
    };
    fx.ribbon({ name: 'bezel', ...dial, color: 'secondary', glow: 0, segments: 60,
      path: (s, u) => position(angle(s * n), 1.075, u, -0.2), width: u => 0.042 * radiusAt(u), taper: () => 1 });
    fx.ribbon({ name: 'bezel', ...dial, color: 'accent', glow: 0.12, segments: 16,
      path: (s, u) => position(angle(n * (0.78 + s * 0.22)), 1.075, u, -0.16), width: u => 0.082 * radiusAt(u), taper: () => 1 });
    for (let i = 0; i < n; i++) {
      const a = angle(i + 0.5);
      let bank = 1;
      while (bank <= clicks && level(bank) > i) bank++;
      const on = (u: number) => 1 - smooth(unit((phase(u) - bank + 1) / 0.32));
      const lens = 0.93 + 0.07 * fx.rand.next();
      fx.ribbon({ name: 'lights', ...dial, color: i >= n * 0.75 ? 'accent' : 'primary', glow: 0.21, segments: 3,
        path: (s, u) => position(a, 1 - (1 - s) * depth * lens * (0.3 + 0.7 * on(u)), u, -0.07 + 0.14 * on(u) + 0.03 * s),
        width: u => pitch * radiusAt(u) * (0.43 + 0.28 * on(u)), taper: s => 1 - (1 - s) * depth });
    }
    fx.ribbon({ name: 'needle', ...dial, color: ['accent', 'accent', 'accent', 'core'], glow: 0.09, segments: 8,
      path: (s, u) => position(pointer(u), -0.26 + (1.195 - depth) * s, u, 0.16 - 0.04 * s),
      width: u => needle * radiusAt(u), taper: s => 1.36 - 0.94 * s });
    fx.shape(disc, { name: 'hub', dur: duration, facing: 'upright', pos: u => position(0, 0, u, 0.21), size: u => radiusAt(u) * (0.17 + needle * 0.5),
      color: 'secondary', color2: 'primary', glow: 0, p: { radius: 0.82, hole: -0.1, bloom: 0 } });
    fx.shape(disc, { name: 'hub', dur: duration, facing: 'upright', pos: u => position(0, 0, u, 0.27), size: u => radiusAt(u) * 0.105,
      color: 'accent', color2: 'core', glow: 0.12, p: { radius: 0.8, hole: -0.1 } });
    for (let row = 0; row < 2; row++) {
      fx.ribbon({ name: 'downArrow', ...dial, color: row ? 'accent' : 'primary', glow: 0.1, segments: 4,
        path: (s, u) => {
          const pulse = fx.reduced ? 0 : 0.055 * Math.sin(Math.PI * phase(u)) ** 2;
          const size = radiusAt(u);
          return [(s - 0.5) * 0.46 * size, size * (-0.66 - row * 0.18 + Math.abs(s - 0.5) * 0.26 - pulse), size * (0.14 + row * 0.08 + pulse * 0.8)];
        }, width: u => radiusAt(u) * 0.084, taper: () => 1 });
    }
    for (let j = 0; j < clicks; j++) {
      fx.sound('hit', { at: duration * (start + (j + 0.3) * beat), volume: 0.12, pitch: 1.35 - 0.6 * j / clicks });
    }
  },
});
