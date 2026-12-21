import { defineEffect, ease } from '../../core/index.ts';
import { toggleRail, toggleCap, toggleCheck } from '../../shapes/toggle-slide-click.ts';

const phase = (t: number, start: number, end: number) => ease.smooth(Math.max(0, Math.min(1, (t - start) / (end - start))));

export default defineEffect({
  id: 'ui.toggle-slide-click',
  title: 'Toggle glides then clicks over',
  category: 'ui',
  use: 'Play at the centre of a settings toggle when its thumb slides to the on position and locks there.',
  find: {
    en: ['toggle glides then clicks over', 'switch slides on', 'settings toggle click', 'thumb snaps into place', 'slider latches with a check mark'],
    zh: ['开关滑动后咔哒锁定', '滑动开启', '拨动设置开关', '滑块到位打勾'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once', duration: 1.08, extent: 1.95, extentMax: 2.57,
  kind: 'hud', objects: ['rail', 'thumb'],
  params: {
    travel: { default: 1.64, min: 1.3, max: 2.14, about: 'Full distance between the two thumb positions.' },
    radius: { default: 0.72, min: 0.56, max: 0.88, about: 'Half height of the switch in units.' },
    knob: { default: 0.78, min: 0.62, max: 0.83, about: 'Radius of the thumb relative to the track.' },
    rim: { default: 0.115, min: 0.065, max: 0.17, about: 'Width of the raised border in track radii.' },
    glide: { default: 0.38, min: 0.22, max: 0.5, about: 'Seconds of smooth sliding before the final snap.' },
    snap: { default: 0.19, min: 0.08, max: 0.32, about: 'Share of the throw reserved for the latch.' },
    weight: { default: 0.16, min: 0.11, max: 0.22, about: 'Thickness of the confirmation check.' },
    ticks: { default: 3, min: 2, max: 5, about: 'Number of short strokes radiating from the stop.' },
    reach: { default: 0.5, min: 0.26, max: 0.64, about: 'Length of the click strokes in track radii.' },
  },
  variants: {
    quick: { about: 'A compact switch with a short throw for frequent menu changes.', speed: 1.34, params: { travel: 1.31, radius: 0.58, glide: 0.25, ticks: 2 } },
    soft: { about: 'A slow lavender slide with a fine check and no click strokes.', colors: ['#826fad', '#312353', '#bfaafa', '#fff2fc'], params: { glide: 0.5, snap: 0.09, weight: 0.12, rim: 0.07 }, parts: { ticks: { off: true } } },
    power: { about: 'A broad mint switch with a firm snap and five strokes for a power control.', colors: ['#22d597', '#103753', '#94ffe2', '#edfffa'], params: { travel: 2.04, radius: 0.86, snap: 0.3, ticks: 5, reach: 0.62, weight: 0.2 } },
  },
  build(fx) {
    const { travel, radius, knob, rim, glide, snap, weight, ticks, reach } = fx.p as Record<'travel' | 'radius' | 'knob' | 'rim' | 'glide' | 'snap' | 'weight' | 'ticks' | 'reach', number>;
    const dur = fx.duration, calm = fx.reduced;
    const scale = Math.sqrt(fx.intensity), r = radius * scale, stop = travel * scale / 2;
    const catchAt = 0.105 + glide, latch = catchAt + 0.082;
    const reflection = fx.rand.range(-0.83, -0.26);
    const frame = (u: number) => (0.85 + 0.15 * phase(u, 0, 0.09)) * (1 - phase(u, 0.775, 0.966));
    const progress = (u: number) => {
      const t = u * dur;
      if (calm) return phase(t, 0.055, latch);
      // Ease up to the detent, then accelerate through the last few millimetres.
      const catchUp = Math.max(0, Math.min(1, (t - catchAt) / (latch - catchAt)));
      return (1 - snap) * phase(t, 0.105, catchAt) + snap * catchUp * catchUp;
    };
    const x = (u: number) => stop * (2 * progress(u) - 1);
    const press = (u: number) => calm ? 0 : phase(u * dur, latch - 0.032, latch + 0.022) * (1 - phase(u * dur, latch + 0.022, latch + 0.14));
    const cap = (u: number) => r * knob * frame(u);
    fx.shape(toggleRail, {
      name: 'rail', dur, size: [u => (stop + 1.18 * r) * frame(u), u => 1.18 * r * frame(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { span: travel / (2 * radius), slide: u => (progress(u) - 0.5) * travel / radius,
        cap: knob * 0.95, rim, lit: u => phase(u * dur, latch - 0.045, latch + 0.032), shadow: fx.partOff('thumb') ? 0 : 1 },
    });
    fx.shape(toggleCap, {
      name: 'thumb', dur, pos: u => [x(u) * frame(u), 0],
      size: [u => cap(u) * (1 - 0.15 * press(u)), u => cap(u) * (1 + 0.06 * press(u))],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { shine: u => reflection + 0.65 * progress(u), press },
    });
    const write = (u: number) => phase(u * dur, latch, latch + (calm ? 0.06 : 0.155));
    fx.shape(toggleCheck, {
      name: 'check', dur, pos: u => [-stop * frame(u), 0],
      size: u => r * 0.73 * frame(u) * Math.min(1, 5 * write(u)),
      color: 'core', color2: 'secondary', color3: 'primary', glow: 0.06, p: { draw: write, weight },
    });
    if (!calm) {
      const count = Math.round(ticks);
      for (let i = 0; i < count; i++) {
        const angle = 1.86 * (i / (count - 1) - 0.5) + fx.rand.range(-0.045, 0.045);
        const length = reach * fx.rand.range(0.76, 1);
        fx.ribbon({
          name: 'ticks', at: latch, dur: 0.22, segments: 4,
          path: (s, u) => {
            const distance = r * (1.01 + length * (0.8 * ease.out(u) + s * (1 - u)));
            return [stop + Math.cos(angle) * distance, Math.sin(angle) * distance];
          },
          width: u => r * 0.23 * (1 - u * u), taper: s => 1 - 0.42 * s,
          color: ['accent', 'primary', 'primary'], glow: 0.16,
        });
      }
    }
    fx.signal('latched', latch);
    fx.sound('click', { at: latch, volume: 0.56, pitch: 1.1 });
  },
});
