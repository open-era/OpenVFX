import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';

const tau = 2 * Math.PI;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

function polar(r: number, a: number): [number, number] {
  return [r * Math.cos(a), r * Math.sin(a)];
}

// Each tooth has a land, two sloping flanks and a flat crown.
// Give the flanks half the travel time so the probe crosses them smoothly.
function contour(turn: number, teeth: number, depth: number, radius: number): [number, number] {
  const tooth = turn * teeth;
  const index = Math.floor(tooth);
  const station = (tooth - index) * 8;
  const side = Math.min(station, 8 - station);
  const rise = clamp((side - 1) / 2);
  const phase = side < 1 ? side * 0.21 : side < 3 ? 0.21 + rise * 0.115 : 0.325 + (side - 3) * 0.175;
  const angle = Math.PI / 2 - tau * (index + (station > 4 ? 1 - phase : phase)) / teeth;
  return polar(radius * (1 - depth * (1 - rise)), angle);
}

function scan(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { radius, count, depth, width, trail, sweep, bore } = fx.p as Record<
      'radius' | 'count' | 'depth' | 'width' | 'trail' | 'sweep' | 'bore', number>;
    const teeth = Math.round(count);
    const r = radius * Math.sqrt(fx.intensity);
    const w = r * width * Math.min(1, 14 / teeth);
    const dur = 1.5;
    const done = 0.1 + sweep;
    const size = (u: number) => smooth(u / 0.12) * (1 - smooth((u - 0.79) / 0.2));
    const progress = (u: number) => {
      const t = clamp((u - 0.1) / sweep);
      return calm ? 0.66 + t * 0.08 : t * 0.8 + smooth(t) * 0.2;
    };
    const travel = (u: number) => smooth((u - 0.05) / 0.09) * (1 - smooth((u - done) / 0.125));
    const edge = (s: number): [number, number] => contour(s, teeth, depth, r);
    const edgeAt = (z: number) => (s: number): Vec3 => {
      const [x, y] = edge(s);
      return [x, y, z * r];
    };
    const polarAt = (rad: number, a: number, z: number): Vec3 => {
      const [x, y] = polar(rad, a);
      return [x, y, z * r];
    };
    const green = (part: string): 'primary' | 'good' => fx.recoloured(part) ? 'primary' : 'good';
    const amber = (part: string): 'secondary' | 'gold' => fx.recoloured(part) ? 'secondary' : 'gold';
    const full = () => 1;
    const spokeAngle = Math.PI / teeth;

    // A hollow machined wheel extruded in z: recessed back rim and raised front teeth.
    fx.ribbon({ name: 'gear', dur, taper: full, segments: 24, path: s => polarAt(r * (1 - depth * 0.2), tau * s, -0.14),
      width: u => w * 0.9 * size(u), alpha: 0.65, color: fx.recoloured('gear') ? 'accent' : 'good', glow: 0.08 });
    fx.ribbon({ name: 'gear', dur, taper: full, path: edgeAt(0.1), segments: teeth * 8,
      width: u => w * 1.55 * size(u), color: fx.recoloured('gear') ? 'accent' : 'good', glow: 0.12 });
    fx.ribbon({ name: 'gear', dur, taper: full, segments: 30, path: s => polarAt(r * (0.91 - depth), tau * s, -0.12),
      width: u => w * 0.56 * size(u), color: green('gear'), glow: 0.18 });
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6 + spokeAngle;
      fx.ribbon({ name: 'hub', dur, segments: 4,
        path: s => polarAt(r * (bore + s * (0.91 - depth - bore)), a + 0.12 * s, 0.12 - 0.22 * s),
        width: u => w * 1.38 * size(u), taper: s => 1 - 0.45 * s,
        color: green('hub'), glow: 0.14 });
    }
    fx.ribbon({ name: 'hub', dur, taper: full, segments: 24, path: s => polarAt(r * bore, tau * s, 0.14),
      width: u => w * 1.65 * size(u), color: amber('hub'), glow: 0.2 });
    fx.ribbon({ name: 'hub', dur, taper: full, segments: 24, path: s => polarAt(r * bore * 0.63, tau * s, -0.12),
      width: u => w * 0.57 * size(u), color: green('hub'), glow: 0.3 });

    // One registration tick per crown, switching from amber to green behind the reader.
    for (let i = 0; i < teeth; i++) {
      const turn = (i + 0.5) / teeth;
      const angle = Math.PI / 2 - tau * turn;
      const tickAt = (z: number) => (s: number): Vec3 => polarAt(r * (1.08 + s * (i % 2 ? 0.07 : 0.125)), angle, z);
      fx.ribbon({ name: 'ticks', dur, taper: full, segments: 1, path: tickAt(0),
        width: u => w * size(u) * (0.72 + 0.7 * smooth((progress(u) - turn) * teeth + 1)),
        color: amber('ticks'), glow: 0.25 });
      fx.ribbon({ name: 'ticks', dur, taper: full, segments: 1, path: tickAt(0.05),
        width: u => w * 1.44 * size(u) * smooth((progress(u) - turn) * teeth),
        color: green('ticks'), glow: 0.32 });
    }

    // Keep both ends of the travelling band on the same profile as the wheel.
    fx.sprites({ name: 'reader', at: 0.08 * dur, sprite: 'spark', count: Math.round(teeth * fx.intensity),
      from: { shape: 'ring', r: r * bore }, depthOffset: p => (p.r[3] - 0.5) * 0.48 * r,
      emit: sweep * dur, life: [0.15, 0.27], speed: [r, r * 2], drag: 3,
      size: [w * 0.48, w * 0.85], aspect: [1.4, 2.2], sizeOver: u => 1 - u,
      color: [amber('reader'), green('reader')], glow: 0.35 });
    fx.ribbon({ name: 'trace', dur, segments: Math.ceil(teeth * trail * 10),
      path: (s, u): Vec3 => {
        const head = progress(u);
        return edgeAt(0.13)(head - Math.min(head, trail) * (1 - s));
      },
      width: u => w * 2.15 * travel(u), taper: s => Math.sqrt(s),
      color: [green('trace'), amber('trace'), amber('trace'), 'core'], glow: 0.48 });
    fx.ribbon({ name: 'reader', dur, segments: 8,
      path: (s, u): Vec3 => {
        const [x, y] = edge(progress(u));
        const start = r * bore / Math.hypot(x, y);
        const f = start + (1 - start) * s;
        return [x * f, y * f, (0.2 + 0.04 * s) * r];
      }, width: u => w * travel(u), taper: s => 0.4 + 0.85 * s,
      color: [amber('reader'), amber('reader'), 'core'], glow: 0.5 });
    fx.ribbon({ name: 'reader', dur, taper: full, segments: 20,
      path: (s, u): Vec3 => {
        const [x, y] = edge(progress(u));
        const [dx, dy] = polar(w * 1.7, tau * s);
        return [x + dx, y + dy, 0.24 * r];
      }, width: u => w * 0.85 * travel(u), color: amber('reader'), glow: 0.4 });

    // A short confirmation pulse travels out of the bearing after the last tooth.
    fx.ribbon({ name: 'lock', dur, taper: full, segments: 32,
      path: (s, u): Vec3 => polarAt(r * (bore + (calm ? 0.06 : 0.5) * smooth((u - done) / 0.24)), s * tau, 0.18 + 0.16 * smooth((u - done) / 0.24)),
      width: u => w * 1.2 * smooth((u - done) / 0.04) * (1 - smooth((u - done - 0.05) / 0.19)),
      color: green('lock'), glow: 0.55 });
    fx.sprites({ name: 'lock', at: done * dur, sprite: 'spark', count: Math.round(teeth * fx.intensity * 0.65),
      from: { shape: 'ring', r: r * bore }, depthOffset: p => (p.r[3] - 0.5) * 0.52 * r,
      life: [0.14, 0.26], speed: [r * 0.8, r * 1.9], drag: 4,
      size: [w * 0.65, w * 1.25], aspect: [1.2, 2.3], sizeOver: u => (1 - u) ** 2,
      color: ['core', amber('lock'), green('lock')], glow: 0.42 });
    fx.sound('hit', { at: done * dur });
  };
}

export default defineEffect({
  id: 'tech.gear-edge-scan',
  title: 'Gear edge scan',
  category: 'tech',
  use: 'Center on a machine shaft to trace the gear teeth with an amber probe and mark inspected teeth green.',
  find: {
    en: ['green amber gear edge scan', 'cogwheel inspection', 'gear tooth outline scanner', 'mechanical diagnostic sweep'],
    zh: ['绿金齿轮边缘扫描', '齿轮轮廓检测', '机械诊断扫描', '逐齿检查'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: 1.65,
  extent: 1.83,
  extentMax: 2.55,
  kind: 'pathpulse',
  objects: ['gear', 'hub'],
  params: {
    radius: { default: 1.4, min: 0.85, max: 1.95, about: 'Distance from the shaft to each tooth tip.' },
    count: { default: 12, min: 8, max: 18, about: 'Number of gear teeth and matching inspection ticks.' },
    depth: { default: 0.2, min: 0.12, max: 0.29, about: 'Tooth height as a fraction of the outside radius.' },
    width: { default: 0.047, min: 0.032, max: 0.064, about: 'Line weight of the gear and reader relative to the radius.' },
    trail: { default: 0.29, min: 0.13, max: 0.52, about: 'Fraction of a turn illuminated behind the probe.' },
    sweep: { default: 0.63, min: 0.42, max: 0.68, about: 'Share of the play spent inspecting one full turn.' },
    bore: { default: 0.27, min: 0.18, max: 0.39, about: 'Radius of the central bearing relative to the gear.' },
  },
  variants: {
    pinion: { about: 'Check a small eight-tooth pinion with a quick short trace.', speed: 1.3, params: { count: 8, radius: 1, depth: 0.27, trail: 0.16 } },
    precision: { about: 'Use a thin cyan and violet trace to inspect fine teeth on a large wheel.', colors: ['#32ddff', '#e989ff', '#438acc'], params: { count: 18, depth: 0.13, width: 0.034, radius: 1.8, bore: 0.35 } },
    warning: { about: 'Show a broad red and gold fault trace without a central bearing.', colors: ['#ff643b', '#ffce45', '#c53734'], parts: { hub: { off: true } }, params: { trail: 0.5, width: 0.062, count: 10 } },
    bronzeTeeth: { about: 'Crusher teeth take on a warm bronze finish tooth by tooth as the probe sweeps around.', colors: ['#e0a050', '#7d4e28', '#b8742f'], speed: 0.9, parts: { ticks: { size: 1.3, glow: 1.2 } }, params: { count: 8, depth: 0.29, radius: 1.55, width: 0.058, trail: 0.42, sweep: 0.65 } },
  },
  build: scan(false),
  reduced: scan(true),
});
