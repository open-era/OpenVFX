import { defineEffect, type Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.dimming-nodes',
  title: 'Nodes dimming one by one',
  category: 'light',
  use: 'Center on a relay route as its connected nodes lose power in order from left to right.',
  find: {
    en: ['nodes dimming one by one', 'sequential node shutdown', 'network lights going out', 'relay chain powering down'],
    zh: ['节点逐个变暗', '网络节点依次熄灭', '连线灯光逐个关闭', '中继链断电'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2.4,
  extent: 3.55,
  extentMax: 4.5,
  kind: 'lamprow',
  objects: ['links', 'sockets'],
  params: {
    sunrise: { default: 0, min: 0, max: 1, about: 'Size of a rising half sun behind the lights, 0 for none.' },
    count: { default: 6, min: 4, max: 8, about: 'Number of linked lights that shut down in sequence.' },
    span: { default: 2.7, min: 2.25, max: 3.45, about: 'Half the distance between the two end nodes.' },
    stagger: { default: 0.52, min: 0.15, max: 0.9, about: 'Height of alternating nodes above and below the route.' },
    radius: { default: 0.33, min: 0.22, max: 0.4, about: 'Radius of each relay socket and its illuminated lens.' },
    wire: { default: 0.115, min: 0.06, max: 0.18, about: 'Thickness of the connections between nodes.' },
    decay: { default: 0.85, min: 0.4, max: 1.25, about: 'Time a lens takes to dim as a fraction of the interval between nodes.' },
    sweep: { default: 1.6, min: 1.05, max: 1.85, about: 'Seconds for the power loss to pass down the entire chain.' },
  },
  variants: {
    dawn: {
      about: 'Warm gold lights fade along a shallow violet skyline at first light.',
      colors: ['#ffb750', '#63457e', '#ff7963', '#fff2be'],
      params: { sunrise: 1, count: 7, stagger: 0.2, span: 3.2, decay: 1.2, sweep: 1.8 }, speed: 0.8,
    },
    blackout: {
      about: 'A short row of heavy red relays cuts out in quick succession.',
      colors: ['#ff493e', '#812461', '#ff9930'], params: { count: 4, radius: 0.4, wire: 0.13, sweep: 1.1, decay: 0.5 },
    },
    constellation: {
      about: 'Eight small ice blue beacons go dark across a tall zigzag of fine links.',
      colors: ['#60deff', '#4558ba', '#b09aff'], params: { count: 8, radius: 0.24, stagger: 0.85, wire: 0.065 },
    },
  },
  build(fx) {
    const { span, stagger, radius, wire, decay, sweep } = fx.p;
    const n = Math.round(fx.p.count);
    const step = sweep / n;
    const flat = fx.look.solid > 0;
    const r = radius * Math.sqrt(fx.intensity);
    const dur = 2.4;
    const smooth = (v: number) => {
      const t = Math.max(0, Math.min(1, v));
      return t * t * (3 - 2 * t);
    };
    const close = (u: number) => 1 - smooth((u * dur - 2.02) / 0.31);
    const nodes = Array.from({ length: n }, (_, i) => {
      const x = span * (2 * i / (n - 1) - 1);
      const y = (i % 2 ? -1 : 1) * stagger * fx.rand.range(0.7, 1.2);
      const z = (i % 2 ? 1 : -1) * Math.min(0.88, 0.48 + 0.36 * stagger) * fx.rand.range(0.8, 1.15);
      const start = 0.14 + step * i;
      const power = (u: number) => 1 - smooth((u * dur - start) / (step * decay));
      return { x, y, z, start, power };
    });

    const sun = fx.p.sunrise;
    if (sun > 0) {
      const horizon = stagger * 1.2 + r + 0.22;
      const sunZ = -0.82;
      const rise = (u: number) => sun * smooth(u * dur / sweep) * close(u);
      fx.ribbon({
        name: 'sunrise', dur, alpha: close, color: ['accent', 'primary', 'accent'], segments: 12,
        path: (s): Vec3 => [(s - 0.5) * span * 1.4 * sun, horizon, sunZ],
        width: u => wire * sun * close(u), taper: s => Math.sin(s * Math.PI),
      });
      fx.ribbon({
        name: 'sunrise', dur, alpha: close, color: ['accent', 'primary', 'accent'], segments: 32,
        path: (s, u): Vec3 => [Math.cos(s * Math.PI) * rise(u), horizon + Math.sin(s * Math.PI) * rise(u), sunZ],
        width: u => 0.16 * rise(u), glow: 0.35,
      });
      for (let i = 1; i <= 7; i++) {
        const a = i * Math.PI / 8;
        fx.ribbon({
          name: 'sunrise', dur, alpha: close, color: ['primary', 'core'], segments: 3,
          path: (s, u): Vec3 => {
            const length = (1.19 + s * (i % 2 ? 0.22 : 0.43)) * rise(u);
            return [Math.cos(a) * length, horizon + Math.sin(a) * length, sunZ];
          },
          width: u => 0.11 * rise(u), taper: s => 1 - 0.8 * s,
        });
      }
    }

    for (let i = 0; i < n - 1; i++) {
      const a = nodes[i]!, b = nodes[i + 1]!;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      const inset = Math.min(0.45, 0.92 * r / Math.hypot(dx, dy));
      fx.ribbon({
        name: 'links', dur, color: ['secondary', 'accent'], segments: 4,
        path: (s): Vec3 => {
          const f = inset + (1 - 2 * inset) * s;
          return [a.x + dx * f, a.y + dy * f, a.z + dz * f];
        },
        width: u => wire * (flat ? 1.35 : 1) * (0.43 + 0.57 * a.power(u)) * (1 - smooth((u * dur - 1.97) / 0.15)),
        alpha: u => (flat ? 1 : 0.32 + 0.68 * a.power(u)) * close(u),
      });
    }
    for (const { x, y, z, power } of nodes) {
      fx.ribbon({
        name: 'sockets', dur, color: 'secondary', segments: 32,
        path: (s, u): Vec3 => {
          const a = 2 * Math.PI * s, radius = 0.94 * r * close(u);
          return [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z];
        },
        width: u => r * (flat ? 0.34 : 0.26) * close(u),
        alpha: u => (flat ? 1 : 0.46 + 0.54 * power(u)) * close(u),
      });
    }
    for (const { x, y, z, start, power } of nodes) {
      fx.shape(disc, {
        name: 'lenses', dur, facing: [0, 0, 1], pos: [x, y, z + 0.02 * r], color: 'primary', color2: 'accent',
        size: u => r * (0.19 + 0.98 * power(u)) * close(u), p: { radius: 0.58, hole: -0.2 },
        alpha: u => flat ? 1 : 0.16 + 0.84 * power(u), glow: 0.55,
      });
      fx.sound('tick' as Parameters<typeof fx.sound>[0], { at: start + step * decay * 0.5, pitch: 1.25 - (start / sweep) * 0.6, volume: 0.22 });
    }
    for (const { x, y, z, power } of nodes) {
      fx.ribbon({
        name: 'cores', dur, color: ['accent', 'core', 'accent'], segments: 16,
        path: (s, u): Vec3 => {
          const a = 2 * Math.PI * s, radius = 0.18 * r * power(u);
          return [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z + 0.04 * r];
        },
        width: u => r * 0.36 * power(u), alpha: power, glow: 0.8,
      });
    }
  },
});
