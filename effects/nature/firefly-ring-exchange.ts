import { defineEffect, fall } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { ring } from '../../shapes/basic.ts';
import { lanternBeetle } from '../../shapes/lantern-beetle.ts';

const tau = 2 * Math.PI;
const close = { size: fall(0.03, t => 1 - (1 - t) ** 2) };

function build(fx: Fx) {
  const { spacing, insectSize, hover, arch, radius, width, echoes, flight, repel } = fx.p as
    Record<'spacing' | 'insectSize' | 'hover' | 'arch' | 'radius' | 'width' | 'echoes' | 'flight' | 'repel', number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const phase = fx.rand.angle();
  const tilt = fx.rand.range(-0.24, 0.24);
  const ward = repel > 0;
  const count = Math.round(echoes);
  const beat = fx.duration / 2;
  const reach = spacing + radius + 0.35;
  // Solve the expanding rim's radius for first contact with the hovering pair.
  const contact = flight * (1 - Math.sqrt(1 - 0.52 * spacing / (0.72 * reach)));
  const kick = (t: number) => {
    const v = Math.max(0, (t - contact) / (1 - contact));
    return (1 - (1 - Math.min(1, v * 3.8)) ** 3) * (1 - v * v * (3 - 2 * v));
  };
  const position = (side: number, t: number): Vec3 => {
    const a = Math.PI * t + phase + side * 1.3;
    const bob = hover * (calm ? 0.18 : 1);
    const recoil = repel * kick(t - Math.floor(t)) * (calm ? 0.23 : 1);
    const x = side * (spacing * (ward ? 0.52 : 1) + recoil) + 0.34 * bob * Math.sin(2 * a);
    const y = side * tilt + bob * Math.sin(a) + side * recoil * 0.34;
    const z = side * 0.44 + 0.26 * bob * Math.cos(a);
    return [k * x, k * y, k * z];
  };

  for (let turn = 0; turn < 2; turn++) {
    const side = turn === 0 ? -1 : 1;
    const color = turn === 0 ? 'primary' : 'accent';
    const delay = (0.96 - flight) / count;
    const arcPoint = (s: number, t: number): Vec3 => {
      const [ax, ay, az] = position(side, t);
      const [bx, by, bz] = position(-side, t);
      return [
        ax + (bx - ax) * s,
        ay + (by - ay) * s - side * k * arch * Math.sin(Math.PI * s),
        az + (bz - az) * s + side * k * 0.42 * Math.sin(Math.PI * s),
      ];
    };
    const leadProgress = (u: number) => Math.min(1, Math.max(0, (2 * u - turn) / flight));
    if (!ward) {
      fx.ribbon({
        name: 'signal', dur: fx.duration, segments: 24,
        path: (s, u) => {
          const easeS = calm ? 0.5 + (s - 0.5) * 0.26 : s * s * (3 - 2 * s);
          return arcPoint(easeS, turn + Math.min(1, Math.max(0, (2 * u - turn) / flight)) * flight);
        },
        head: leadProgress,
        tail: u => Math.max(0, leadProgress(u) - 0.36),
        width: () => k * width * 0.34 * (1 + fx.look.solid * 0.35),
        taper: s => Math.sin(Math.PI * s) ** 0.7,
        color: [color, 'core', 'secondary'],
        alpha: u => {
          const p = leadProgress(u);
          return p > 0 && p < 1 ? 0.55 * Math.min(1, p * 8, (1 - p) * 5) : 0;
        },
        glow: 0.72,
      });
    }
    for (let i = count; i >= 0; i--) {
      const offset = i * delay;
      const ratio = 1 / (1 + i * 0.58);
      // Reserve room beyond the rim for the soft halo, keeping its world radius unchanged.
      const padding = ward ? 1.1 : 1.55;
      const rim = width * (1 + fx.look.solid * (0.24 + 0.22 * i)) / padding;
      // Each layer loops on its own duration. Keep both throws on the pair's clock.
      const progress = (u: number) => Math.min(1, Math.max(0, (2 * u - turn - offset) / flight));
      const path = (u: number): Vec3 => {
        if (ward) {
          const center: [number, number] = [0, 0];
          return [center[0], center[1], 0];
        }
        const t = turn + offset + u * flight;
        const s = calm ? 0.5 + (u - 0.5) * 0.26 : u * u * (3 - 2 * u);
        return arcPoint(s, t);
      };
      fx.shape(ring, {
        name: i === 0 ? 'signal' : 'echoes', dur: fx.duration,
        facing: ward ? 'floor' : ([-side * 0.52, 0, 0.854] as Vec3),
        pos: u => path(progress(u)), close, color: i === 0 ? color : 'secondary', color2: i === 0 ? 'core' : color,
        size: age => {
          const u = progress(age);
          if (u <= 0 || u >= 1) return 0;
          return k * padding * (ward ? reach * (calm ? 0.55 + 0.22 * u : 1 - (1 - u) ** 2)
            : radius * ratio * (0.46 + 0.84 * Math.sin(Math.PI * u)));
        },
        alpha: age => {
          const u = progress(age);
          return Math.min(1, u * 8, (1 - u) * 5) * (i === 0 ? 1 : 0.82);
        },
        p: { radius: 0.72 / padding, width: rim * (ward ? 0.46 * ratio : 1), bloom: 1.15 }, glow: 0.8,
      });
    }
    fx.sound('pop', { at: turn * beat, volume: 0.24, pitch: turn === 0 ? 1.25 : 1.6 });
  }

  for (const side of [-1, 1]) {
    const wingPhase = fx.rand.angle();
    fx.shape(lanternBeetle, {
      name: 'fireflies', dur: fx.duration, close, facing: 'upright', pos: u => position(side, 2 * u),
      size: k * insectSize, rot: u => ((side < 0) !== ward ? 0 : Math.PI) + tilt / spacing
        + (calm ? 0.04 : 0.22) * Math.cos(tau * u + phase + side * 1.3),
      color: side < 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'core', glow: 0.16,
      p: {
        flap: u => 0.59 + (calm ? 0.08 : 0.4) * Math.sin(tau * u * (calm ? 2 : 9) + wingPhase),
        charge: u => (0.5 - side * 0.5 * Math.cos(tau * u)) ** 4,
      },
    });
  }
}

export default defineEffect({
  id: 'nature.firefly-ring-exchange', title: 'Two insects trading light rings', category: 'nature',
  use: 'Place midway between two hovering fireflies to show them sending luminous rings back and forth.',
  find: {
    en: ['two insects trading light rings', 'firefly ring exchange', 'glow bugs passing halos', 'firefly courtship signals'],
    zh: ['两只萤火虫互传光环', '昆虫交换光圈', '萤火虫求偶信号'],
  },
  events: ['ambient.fireflies'], elemental: true, kind: 'rings', objects: ['fireflies'],
  timing: 'loop', duration: 2, release: 0.36, extent: 2.55, extentMax: 3.55,
  params: {
    spacing: { default: 1.54, min: 1.1, max: 2, about: 'Distance from the midpoint to each hovering firefly.' },
    insectSize: { default: 0.82, min: 0.56, max: 1.02, about: 'Wing and body scale of each insect.' },
    hover: { default: 0.32, min: 0.08, max: 0.62, about: 'Height of the bobbing flight path.' },
    arch: { default: 0.48, min: 0.08, max: 0.94, about: 'Bend above and below the line between insects.' },
    radius: { default: 0.63, min: 0.4, max: 0.88, about: 'Size of the travelling hoop at mid-flight.' },
    width: { default: 0.18, min: 0.11, max: 0.28, about: 'Thickness of the luminous rim.' },
    echoes: { default: 2, min: 1, max: 3, about: 'Number of smaller rings following a signal.' },
    flight: { default: 0.71, min: 0.54, max: 0.85, about: 'Fraction of each beat needed for the ring to cross.' },
    repel: { default: 0, min: 0, max: 1.36, about: 'Outward dart distance for a central pulse; 0 sends rings between the insects instead.' },
  },
  variants: {
    repellent: { about: 'A central light ring pulses and drives the insects apart each time it reaches them.',
      params: { repel: 1.3, insectSize: 0.65, echoes: 1, width: 0.22, flight: 0.78 }, colors: ['#baff60', '#307c93', '#42ffcd'] },
    courtship: { about: 'Close companions trade broad rose and amber hoops in a slow courtship dance.',
      params: { spacing: 1.15, radius: 0.78, arch: 0.88, hover: 0.46, echoes: 1 }, speed: 0.72, colors: ['#ff709b', '#a64091', '#ffc953'] },
    rapidRelay: { about: 'A fast chain of small blue rings runs almost straight between distant fireflies.',
      params: { spacing: 1.95, radius: 0.47, arch: 0.1, echoes: 3, flight: 0.56 }, speed: 1.3, colors: ['#4de6ff', '#5765ce', '#70ffb9'] },
    sharedHalo: { about: 'Two close fireflies hover inside one broad golden halo that pulses around them both.',
      params: { spacing: 1.85, repel: 0.12, radius: 0.84, width: 0.24, hover: 0.46, flight: 0.84, echoes: 1, insectSize: 0.76 },
      speed: 0.85, colors: ['#ffd166', '#ff6f91', '#74e0ff'] },
  },
  build, reduced: build,
});
