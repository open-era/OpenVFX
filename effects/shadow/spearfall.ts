import { defineEffect } from '../../core/index.ts';

// Width along the weapon, measured from its point: leaf blade, socket, haft and butt cap.
function profile(s: number) {
  if (s < 0.18) return s / 0.18;
  if (s < 0.25) return 1 - 0.77 * (s - 0.18) / 0.07;
  if (s < 0.31) return 0.49;
  if (s > 0.93) return 0.48 - 0.18 * (s - 0.93) / 0.07;
  return 0.32;
}

export default defineEffect({
  id: 'shadow.spearfall', title: 'Falling spears with long shadows', category: 'shadow',
  kind: 'shadow', objects: ['shafts', 'blades', 'bindings'],
  use: 'Place at the centre of a spear volley to cast long low-sun shadows as the points bite into the ground.',
  find: {
    en: ['spears dropping with long shadows', 'falling javelins', 'spear rain casting shadows', 'lances striking the ground', 'low sun spear volley'],
    zh: ['长矛落下拖出长影', '投枪雨', '长矛插地', '斜阳下的矛影'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.9, extent: 4.12, extentMax: 7.2, center: [1, 0.38],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of spears in the volley.' },
    span: { default: 3.4, min: 2.5, max: 4.5, about: 'Distance between the outer landing points.' },
    length: { default: 2.3, min: 1.8, max: 2.9, about: 'Length from the blade tip to the butt cap.' },
    breadth: { default: 0.48, min: 0.36, max: 0.62, about: 'Width of the leaf blade and its cast silhouette.' },
    reach: { default: 1.52, min: 1.1, max: 1.85, about: 'Length of a grounded shadow per unit of spear height.' },
    angle: { default: 0.83, min: 0.57, max: 1.13, about: 'Direction of the shadow below the rightward ground axis in radians.' },
    stagger: { default: 0.49, min: 0.2, max: 0.69, about: 'Seconds between the first and last releases.' },
    drop: { default: 1.88, min: 1.1, max: 2.45, about: 'Height of the points when the volley enters view.' },
  },
  variants: {
    dusk: { about: 'Two tall copper lances leave extra long shadows at sunset.', colors: ['#e68843', '#643964', '#ffdd83'], params: { count: 2, reach: 1.85, length: 2.8, span: 2.5, breadth: 0.61 } },
    barrage: { about: 'A dense line of short spears strikes almost in unison.', params: { count: 6, span: 4.4, length: 1.85, breadth: 0.39, stagger: 0.21 }, speed: 1.25 },
    frost: { about: 'A slow volley of ice blue pikes casts steep shadows toward the foreground.', colors: ['#6cdbee', '#375ab2', '#cdeaff'], params: { angle: 1.13, stagger: 0.68, count: 3, reach: 1.3 }, speed: 0.8 },
  },
  build(fx) {
    const { count, span, length, breadth, reach, angle, stagger, drop } = fx.p as Record<
      'count' | 'span' | 'length' | 'breadth' | 'reach' | 'angle' | 'stagger' | 'drop', number>;
    const n = Math.round(count);
    const weight = Math.sqrt(fx.intensity);
    const dx = Math.cos(angle) * reach, dz = -Math.sin(angle) * reach;
    const calm = fx.reduced;
    const shade = fx.recoloured('shadows') ? 'secondary' : 'dark';
    const volley = Array.from({ length: n }, (_, i) => {
      const lane = i / (n - 1);
      const x = (lane - 0.5) * span + fx.rand.range(-0.075, 0.075);
      const height = length * fx.rand.range(0.89, 1.04);
      const w = breadth * weight * fx.rand.range(0.91, 1.06);
      const lean = (lane - 0.5) * 0.4 + fx.rand.range(-0.16, 0.09);
      const at = (i % 2 === 0 ? i / 2 : n - 1 - (i - 1) / 2) * stagger / (n - 1);
      const flight = fx.rand.range(0.29, 0.36);
      const dur = 1.68 + lane * 0.14 - at;
      const opening = drop * (calm ? 0.23 : 1) * fx.rand.range(0.89, 1.02);
      const scale = (u: number) => {
        const t = Math.min(1, (1 - u) * dur / 0.42);
        const entry = Math.min(1, u * dur / flight);
        const visible = calm ? 1 : 0.45 + 0.55 * entry * entry;
        return visible * t * t * (3 - 2 * t);
      };
      const gap = (u: number) => {
        const f = Math.min(1, u * dur / flight);
        return opening * (1 - f * (0.28 + 0.72 * f));
      };
      const tilt = (u: number) => {
        const t = Math.max(0, u * dur - flight);
        return lean + (calm ? 0 : 0.105 * Math.sin(42 * t) * Math.exp(-11 * t));
      };
      const width = (u: number) => w * Math.sqrt(scale(u)) * Math.min(1, u * dur / 0.09);
      return { x, height, at, dur, flight, scale, gap, tilt, width };
    });

    // Project the same centreline along the low sun onto the floor. The detached
    // shadow slides in to meet the blade and carries its last flex after impact.
    for (const { x, height, at, dur, scale, gap, tilt, width } of volley) {
      const path = (s: number, u: number): [number, number] => {
        const h = height * scale(u) * s;
        const y = h + gap(u) * 0.58;
        return [x + h * tilt(u) + y * dx, y * dz];
      };
      fx.ribbon({ name: 'shadows', space: 'ground', at, dur, path, segments: 12,
        width: u => width(u) * 1.34, taper: s => profile(s) + 0.1 * s,
        color: ['secondary', 'secondary', 'primary'], alpha: 0.72, glow: 0 });
      fx.ribbon({ name: 'shadows', space: 'ground', at, dur, path, segments: 12,
        width: u => width(u) * 1.1, taper: s => profile(s) + 0.08 * s,
        color: shade, alpha: 0.85, glow: 0 });
    }
    for (const { x, height, at, dur, flight, scale, gap, tilt, width } of volley) {
      // A short, split lip of earth anchors the tip without a flash or shock ring.
      fx.ribbon({ name: 'shadows', space: 'ground', at: at + flight, dur: dur - flight,
        path: (s, u) => {
          const t = (flight + u * (dur - flight)) / dur;
          return [x + (s - 0.5) * width(t) * 1.65, width(t) * (0.07 * Math.sin(s * 14) + 0.15 * (s - 0.5))];
        }, segments: 6, taper: s => Math.sin(s * Math.PI),
        width: u => width((flight + u * (dur - flight)) / dur) * (0.34 + 0.3 * Math.exp(-15 * u)),
        color: ['secondary', shade, 'secondary'], glow: 0 });
      const point = (s: number, u: number, offset = 0): [number, number] => {
        const h = height * scale(u) * s;
        return [x + tilt(u) * h + width(u) * offset, gap(u) + h];
      };
      fx.ribbon({ name: 'shafts', at, dur, segments: 12, path: point,
        width, taper: profile, color: ['secondary', 'secondary', 'primary', 'secondary'], glow: 0 });
      fx.ribbon({ name: 'shafts', at, dur, segments: 3, path: (s, u) => point(0.29 + 0.68 * s, u, -0.074),
        width: u => width(u) * 0.145, taper: () => 1, color: ['accent', 'accent', 'primary'], glow: 0.08 });
      for (const side of [-1, 1]) {
        fx.ribbon({ name: 'blades', at, dur, segments: 4,
          path: (s, u) => point(0.25 * s, u, side * 0.228 * profile(s * 0.25)),
          width: u => width(u) * 0.54, taper: s => profile(s * 0.25),
          color: side < 0 ? ['core', 'accent', 'core'] : ['primary', 'primary', 'secondary'], glow: 0.09 });
      }
      for (const start of [0.26, 0.935]) {
        fx.ribbon({ name: 'bindings', at, dur, segments: 4, path: (s, u) => point(start + 0.058 * s, u),
          width: u => width(u) * 0.43, taper: s => 0.8 + 0.2 * Math.cos(s * Math.PI * 2),
          color: ['accent', 'accent', 'core'], glow: 0.05 });
      }
      fx.field({ name: 'chips', at: at + flight, from3d: { shape: 'sphere', at: [x, 0.035, 0], r: 0.065 },
        count: Math.round(11 * fx.intensity), sprite: 'shard', life: [0.2, 0.37], dir: Math.PI / 2, spread: 2.6,
        speed: [1.65, 3.35], gravity: 12, drag: 1.5, spin: [-9, 9], size: [0.065, 0.12],
        sizeOver: u => 1 - u * u, color: ['accent', 'primary', 'secondary'], glow: 0.1 });
      fx.sound('hit', { at: at + flight, pitch: 0.72 + height * 0.12, volume: 0.7 / Math.sqrt(n) });
    }
  },
});
