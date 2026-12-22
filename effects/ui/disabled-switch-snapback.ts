import { defineEffect, ease } from '../../core/index.ts';
import { switchBed, switchPulse, switchThumb } from '../../shapes/disabled-switch-snapback.ts';

const step = (t: number, start: number, end: number) => ease.smooth(Math.max(0, Math.min(1, (t - start) / (end - start))));

export default defineEffect({
  id: 'ui.disabled-switch-snapback',
  title: 'Disabled switch snapback',
  category: 'ui',
  use: 'Play at the centre of a locked setting when the player tries to enable it and the switch springs back to off.',
  find: {
    en: ['disabled switch flashes snaps back', 'locked toggle springs back to off', 'unavailable setting', 'toggle activation denied', 'switch rejects click'],
    zh: ['禁用开关闪烁回弹', '锁定的切换按钮', '开关自动弹回关闭状态', '设置不可用'],
  },
  events: ['ui.error'],
  timing: 'once', duration: 0.9, extent: 1.98, extentMax: 2.48,
  kind: 'hud', objects: ['track', 'thumb'],
  params: {
    span: { default: 0.75, min: 0.54, max: 1.05, about: 'Distance from the centre to either stop in units.' },
    radius: { default: 0.74, min: 0.59, max: 0.88, about: 'Half height of the switch housing before the bevel.' },
    thumb: { default: 0.73, min: 0.58, max: 0.79, about: 'Thumb radius as a share of the housing radius.' },
    lock: { default: 1, min: 0.74, max: 1.18, about: 'Size of the padlock stamped into the thumb.' },
    travel: { default: 0.92, min: 0.53, max: 1, about: 'Fraction of the throw attempted before the switch refuses.' },
    press: { default: 0.26, min: 0.18, max: 0.34, about: 'Seconds taken to reach the refusal point.' },
    rebound: { default: 0.13, min: 0.035, max: 0.23, about: 'Share of the throw bounced back from the off stop.' },
    rays: { default: 3, min: 2, max: 5, about: 'Number of short warning strokes at each end of the track.' },
    pulse: { default: 0.42, min: 0.2, max: 0.61, about: 'How far the flash expands in housing radii.' },
  },
  variants: {
    compact: { about: 'A small, quick nudge for a tightly spaced settings list.', scale: 0.8, speed: 1.28, params: { span: 0.57, travel: 0.57, rays: 2, pulse: 0.22 } },
    alarm: { about: 'A wide amber switch with a full throw and a sharp red warning fan.', colors: ['#ff593c', '#651635', '#ffca55', '#fff2bc'], params: { span: 0.98, travel: 1, rays: 5, rebound: 0.21, pulse: 0.55 } },
    muted: { about: 'A blue-grey switch with a restrained return and no warning strokes.', colors: ['#7b9bb6', '#314260', '#cbdeef'], parts: { rays: { off: true } }, params: { press: 0.32, rebound: 0.04, thumb: 0.64, lock: 1.16 } },
    springSlider: { about: 'A long glowing neon slider whose knob springs the full throw and snaps back with a bright green pulse.', colors: ['#3dffb0', '#0b5f5a', '#c8ff5e', '#f2fff8'], glow: 2.5, speed: 0.9, params: { span: 1.02, radius: 0.7, thumb: 0.68, lock: 0.8, travel: 1, press: 0.3, rebound: 0.23, rays: 4, pulse: 0.6 } },
  },
  build(fx) {
    const { span, radius, thumb, lock, travel, press, rebound, rays, pulse } = fx.p as Record<'span' | 'radius' | 'thumb' | 'lock' | 'travel' | 'press' | 'rebound' | 'rays' | 'pulse', number>;
    const calm = fx.reduced;
    const dur = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k, half = span * k;
    const glint = fx.rand.range(0.18, 0.79);
    const release = press + 0.065;
    const land = release + 0.126;
    const size = (u: number) => (0.82 + 0.18 * step(u, 0, 0.1)) * (1 - step(u, 0.76, 0.985));
    const slide = (u: number) => {
      const t = u * dur;
      const push = step(t, 0.048, press) * (1 - step(t, release, land));
      const bounce = step(t, land, land + 0.055) * (1 - step(t, land + 0.055, land + 0.158));
      return half * (2 * (calm ? 0.16 * push : travel * push + rebound * bounce) - 1);
    };
    const flash = (u: number) => (calm ? 0.26 : 1) * step(u * dur, press - 0.055, press + 0.008) * (1 - step(u * dur, press + 0.04, land));
    fx.shape(switchBed, {
      name: 'track', dur, size: [u => (half + r) * size(u), u => r * size(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.035,
      p: { span: half / r, slide: u => slide(u) / r, flare: flash, lip: 0.105 },
    });
    const cap = (u: number) => r * thumb * size(u) * (1 - 0.08 * flash(u));
    fx.shape(switchThumb, {
      name: 'thumb', dur, size: cap, pos: u => [slide(u) * size(u), 0],
      color: 'accent', color2: 'primary', color3: 'core', glow: 0,
      p: { stamp: lock, glint, flare: flash },
    });
    const ringRadius = r * (1 + (calm ? 0.12 : pulse));
    fx.shape(switchPulse, {
      name: 'flash', at: press - 0.03, dur: 0.26, size: [half + ringRadius, ringRadius],
      color: 'primary', color2: 'accent', glow: calm ? 0 : 0.52,
      p: { span: half / ringRadius, radius: u => 0.89 * r / ringRadius + (0.92 - 0.89 * r / ringRadius) * ease.outCubic(u),
        width: u => (calm ? 0.052 : 0.107) * (1 - u) ** 1.4 }, alpha: u => 1 - u * u,
    });
    if (!calm) {
      const count = Math.round(rays);
      for (const side of [-1, 1]) {
        for (let i = 0; i < count; i++) {
          const angle = (i / (count - 1) - 0.5) * 1.85 + fx.rand.range(-0.07, 0.07);
          const length = fx.rand.range(0.31, 0.43);
          fx.ribbon({
            name: 'rays', at: press + fx.rand.range(-0.012, 0.023), dur: 0.205, segments: 4,
            path: (s, u) => {
              const dist = r * (1.11 + 0.4 * ease.out(u) + length * s * (1 - u));
              return [side * (half + Math.cos(angle) * dist), Math.sin(angle) * dist];
            },
            width: u => r * 0.15 * (1 - u * u), taper: s => 0.32 + 0.68 * s,
            color: ['primary', 'core', 'accent'], glow: 0.55,
          });
        }
      }
    }
    fx.sound('hit', { at: press, pitch: 1.55, volume: 0.18 });
    fx.sound('hit', { at: land, pitch: 0.82, volume: 0.28 });
  },
});
