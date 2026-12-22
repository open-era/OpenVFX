import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

function build(fx: Fx) {
  const { height, radius, turns, width, taper, lamp, reach, mast } = fx.p as Record<
    'height' | 'radius' | 'turns' | 'width' | 'taper' | 'lamp' | 'reach' | 'mast', number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const weight = Math.sqrt(fx.intensity);
  const n = Math.round(turns);
  const offset = fx.rand.range(0.04, 0.24);
  const phase = (u: number) => (u + offset) % 1;
  const lit = (u: number) => calm ? 0.45 : Math.pow(0.5 + 0.5 * Math.cos(TAU * (phase(u) - 0.82)), 5);
  const close = {
    size: keys([0, 1], [0.18, 0.88], [0.62, 0], [1, 0]),
    alpha: keys([0, 1], [0.48, 1], [0.68, 0], [1, 0]),
  };
  const amber = (name: string) => fx.recoloured(name) ? 'primary' : 'gold';
  const coil = (t: number): Vec3 => {
    const a = TAU * n * t;
    const joint = Math.min(1, Math.min(t, 1 - t) * 5 * n);
    const r = radius * (1 - taper * t) * (1 - (1 - joint) ** 2);
    const pitch = 0.73 * height / n;
    const tilt = pitch / TAU + Math.min(r * 0.24, pitch * 0.28);
    const tip = Math.max(0, 1 - (1 - t) * 5 * n);
    return [-r * Math.cos(a), height * (0.15 + 0.73 * t + 0.1 * tip) - tilt * Math.sin(a) * joint, r * Math.sin(a)];
  };

  // Split at the outside of each bend so the metal hides only the far side of the winding.
  function winding(side: number) {
    for (let i = 0; i < n; i++) {
      const start = (i + side * 0.5) / n;
      const path = (s: number) => coil(start + s / (2 * n));
      const cross = (s: number) => 0.72 + (side ? -0.18 : 0.37) * Math.sin(Math.PI * s);
      const w = width * weight;
      const band = { name: 'spiral', path, segments: 15, taper: cross, close };
      const charge = (u: number) => calm ? 1 : 1 + 0.28 * (0.5 + 0.5 * Math.cos(TAU * (phase(u) - 0.14 - start * 0.7))) ** 6;
      fx.ribbon({ ...band, width: w * (flat ? 1.4 : 1.95), color: 'secondary', alpha: flat ? 1 : 0.32, glow: 0.12 });
      fx.ribbon({ ...band, width: u => w * charge(u), color: amber('spiral'), glow: side ? 0.06 : 0.22 });
      if (!side) fx.ribbon({ ...band, width: 0.26 * w, color: [amber('spiral'), 'core', amber('spiral')], glow: 0.34 });

      // A short packet follows the same curve, crossing one half-turn at a time.
      const cursor = (u: number) => calm ? 0.65 : (phase(u) * 1.42 - 0.14 - start) * 2 * n;
      const limit = (s: number) => Math.min(1, Math.max(0, s));
      fx.ribbon({ name: 'pulse', path, segments: 12, close, width: w * 1.34,
        head: u => limit(cursor(u)), tail: u => limit(cursor(u) - 0.78), taper: cross,
        color: ['accent', 'core', 'accent'], glow: 0.85 });
    }
  }
  winding(1);
  const line = (x: number, base: number, top: number) => (s: number): Vec2 => [x, height * (base + (top - base) * s)];
  fx.ribbon({ name: 'antenna', path: line(0, 0.04, 1), width: mast, segments: 5,
    taper: s => 1.18 - 0.68 * s, color: ['secondary', 'primary', 'secondary'], glow: 0, close });
  fx.ribbon({ name: 'antenna', path: line(-0.12 * mast, 0.08, 1), width: u => mast * (0.22 + 0.25 * lit(u)), segments: 4,
    taper: s => 1 - 0.66 * s, color: ['accent', 'core', 'primary'], glow: 0.1, close });
  for (const [y, span, thick] of [[0.04, 3.3, 0.07], [0.096, 2.28, 0.052], [0.14, 1.64, 0.028], [0.95, 1.16, 0.036]] as const) {
    fx.ribbon({ name: 'antenna', path: s => {
      const a = s * TAU + 0.17;
      const hr = 0.5 * span * mast;
      return [Math.cos(a) * hr, y * height, Math.sin(a) * hr];
    }, width: thick * height,
      segments: 17, taper: () => 1, color: ['secondary', 'primary', 'accent', 'secondary'], glow: 0, close });
  }
  winding(0);

  const pos: Vec2 = [0, height];
  const bulb = (u: number) => lamp * weight * (1 + 0.28 * lit(u));
  if (!flat) fx.shape(glow, { name: 'beacon', pos, size: u => 2.5 * bulb(u), color: amber('beacon'), alpha: 0.66, glow: 1, close });
  fx.shape(disc, { name: 'beacon', pos, size: bulb, color: amber('beacon'), color2: 'accent',
    p: { radius: 0.78, hole: -0.1, bloom: 0.2 }, glow: 0.45, close });
  fx.shape(burst, { name: 'beacon', pos, size: u => bulb(u) * (0.86 + 0.9 * lit(u)), color: 'core', color2: amber('beacon'),
    p: { spikes: 4, sharp: 2.4, inner: 0.26, jitter: 0 }, glow: 0.9, close });
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const wave = (u: number) => calm ? 0.25 + i * 0.42 : (phase(u) + 0.26 + 0.5 * i) % 1;
      const yaw = i ? sign * 0.48 : 0;
      fx.ribbon({ name: 'signal', close, segments: 18, color: i ? amber('signal') : 'accent', glow: 0.58,
        width: u => weight * width * (calm ? 0.58 : 0.86 * Math.sin(Math.PI * wave(u)) ** 2),
        taper: s => 0.18 + 0.82 * Math.sin(Math.PI * s),
        path(s, u): Vec3 {
          const a = (s - 0.5) * 1.15;
          const r = 1.25 * lamp + reach * wave(u);
          const x = sign * r * Math.cos(a);
          return [x, height + r * Math.sin(a), Math.sin(yaw) * r * Math.cos(a)];
        } });
    }
  }
  fx.sound('chime', { volume: 0.18, pitch: 1.18 });
}

export default defineEffect({
  id: 'light.antenna-spiral', title: 'Amber spiral light on antenna', category: 'light',
  use: 'Place at the foot of a radio antenna while a relay is transmitting or a checkpoint is online.',
  find: {
    en: ['amber spiral light on antenna', 'spiralling radio beacon', 'glowing helix around a mast', 'transmitter coil', 'antenna signal pulse'],
    zh: ['天线上的琥珀色螺旋光', '环绕天线的金色光带', '无线电信标', '发射塔信号脉冲'],
  },
  events: ['objective'], timing: 'loop', duration: 2, release: 0.55,
  kind: 'pathpulse', objects: ['antenna'], extent: 2.55, extentMax: 3.45, center: [0, 2.35],
  params: {
    height: { default: 4, min: 3.4, max: 4.7, about: 'Height from the mount to the beacon in units.' },
    radius: { default: 1.04, min: 0.66, max: 1.38, about: 'Radius of the lowest turn of light.' },
    turns: { default: 3, min: 2, max: 4, about: 'Number of complete windings around the antenna.' },
    width: { default: 0.136, min: 0.095, max: 0.18, about: 'Thickness of the luminous conductor and its signal.' },
    taper: { default: 0.48, min: 0.12, max: 0.67, about: 'Fraction of the coil radius lost by the top turn.' },
    lamp: { default: 0.22, min: 0.15, max: 0.29, about: 'Radius of the terminal lamp before the pulse arrives.' },
    reach: { default: 0.96, min: 0.62, max: 1.42, about: 'Distance the paired broadcast arcs travel from the lamp.' },
    mast: { default: 0.26, min: 0.18, max: 0.35, about: 'Gauge of the antenna shaft and socket.' },
  },
  variants: {
    amber: { about: 'A warm amber helix lights a copper mast for a caution beacon.',
      colors: ['#ffaf16', '#873416', '#ffda5c', '#fff5c5'], params: { radius: 1.2, width: 0.16, lamp: 0.27 } },
    distress: { about: 'A fast red double winding sends wide pulses from a rescue transmitter.', speed: 1.55,
      colors: ['#ff4522', '#982044', '#ff9954', '#fff1cc'], params: { turns: 2, reach: 1.4, taper: 0.18, lamp: 0.29 } },
    receiver: { about: 'A fine blue coil hugs a compact receiver in standby.', speed: 0.66,
      colors: ['#30ccff', '#3052ac', '#87fdf1'], params: { height: 3.5, radius: 0.68, turns: 4, width: 0.1, reach: 0.65 } },
    lightningDown: { about: 'A pale electric shimmer races down the thin coil from the beacon to the base like lightning discharging along the mast.', reverse: true, speed: 1.45, intensity: 1.15,
      colors: ['#9fe8ff', '#2a4fc4', '#d6fbff', '#ffffff'], params: { height: 4.2, radius: 0.94, turns: 4, width: 0.1, taper: 0.56, lamp: 0.2, reach: 0.86, mast: 0.24 },
      parts: { spiral: { brightness: 0.9 }, pulse: { size: 1.6, brightness: 1.35, glow: 1.35 } } },
  },
  build, reduced: build,
});
