import { defineEffect } from '../../core/index.ts';
import type { Fx, Role } from '../../core/types.ts';

function loft(fx: Fx, calm: boolean) {
  const p = fx.p;
  const motion = calm ? 0.32 : 1;
  const pixel = fx.look.theme.pixel > 0;
  const flat = fx.look.solid > 0;
  const gauge = (pixel ? 0.043 : 0.034 + 0.03 * fx.look.edge) * Math.min(1, Math.sqrt(p.length!));
  const colours: Role[] = ['primary', 'secondary', 'accent', 'primary', 'core'];

  // A warm pocket lifts the roots together. As it opens out, each free tip
  // responds to the cross-current a little later than the body of its hair.
  function plume(name: string, count: number, length: number, delay: number, loftSpeed: number) {
    const dust = length === 0;
    fx.sim({
      name,
      facing: 'upright',
      init(rng) {
        return Array.from({ length: Math.ceil(count * p.amount! * fx.intensity) }, (_, i) => {
          const lane = rng.range(-1, 1);
          const phase = rng.angle();
          const x = lane * p.spread!;
          return {
            x, y: rng.range(-0.12, 0.12) - lane * lane * 0.14,
            vx: lane * 0.72 * motion, vy: 0, phase, lane,
            birth: delay + rng.next() * 0.58, life: rng.range(1.72, 2.46),
            windage: rng.range(0.73, 1.14) * loftSpeed,
            turn: rng.range(-1, 1), tilt: rng.range(-1.28, 1.28),
            long: length * p.length! * rng.range(0.68, 1.18),
            thick: p.width! * (dust ? rng.range(0.58, 1.36) : rng.range(0.78, 1.22)),
            colour: colours[i % colours.length]!,
          };
        });
      },
      step(hairs, dt, t, _rng, io) {
        const n = Math.round(hairs.length * io.density);
        for (let i = 0; i < n; i++) {
          const h = hairs[i]!;
          const a = t - h.birth;
          if (a >= 0 && a < h.life) {
            const eddy = Math.sin(3.4 * a + h.phase) + 0.48 * Math.sin(4.1 * t);
            const flow = 0.38 * h.lane + eddy * p.sway!;
            h.vx += (motion * flow * 2.8 + io.wind - 2.8 * h.vx) * dt;
            h.vy += (motion * p.rise! * h.windage * io.gravity * (1 + 0.16 * eddy) - 2.8 * h.vy) * dt;
            h.x += h.vx * dt;
            h.y += h.vy * dt;
            if (io.floor && h.y < io.floor.y) {
              h.y = io.floor.y;
              if (h.vy < 0) {
                h.vy *= -io.floor.bounce;
                h.vx *= 1 - io.floor.friction;
              }
            }
          }
        }
      },
      draw(hairs, pen, t, io) {
        const n = Math.round(hairs.length * io.density);
        hairs.forEach((h, i) => {
          const age = t - h.birth;
          const u = age / h.life;
          if (i >= n || u <= 0 || u >= 1) return;
          const fade = Math.min(1, u * 7, (1 - u) * 3.6);
          const size = fade * (2 - fade);
          const alpha = flat ? 1 : fade * (dust ? 0.74 : 0.91);
          const zLane = Math.sin(h.phase * 1.9 + h.turn * 2.7 + i * 2.399963);
          const z = zLane * p.spread! * 0.92 + age * (0.45 * motion * zLane)
            + Math.cos(2.8 * age + h.phase + 0.5) * 0.24 * (p.sway! * motion);
          if (dust) {
            pen.mark({ x: h.x, y: h.y, z, sprite: 'mote', color: h.colour, size: (flat ? 0.043 : 0.088) * h.thick * size, alpha });
            return;
          }
          const flutter = Math.sin(age * 3.6 + h.phase);
          const open = Math.min(1, age * 0.8);
          const angle = Math.PI / 2 - 0.5 * h.lane + h.tilt * (0.32 + 0.38 * open)
            + motion * (0.29 * flutter + 0.41 * age * h.turn - 0.27 * h.vx);
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const curl = p.curl! * (0.17 * h.turn + 0.07 * flutter * motion);
          const span = h.long * size;
          const zPitch = Math.sin(h.phase + h.tilt * 0.8 + age * 0.5 * h.turn) * 0.25;
          const zCurl = Math.cos(h.phase * 1.7 + flutter);
          const segments = length > 0.4 ? 7 : 5;
          for (let j = 0; j < segments; j++) {
            const s = (j + 0.5) / segments;
            const along = s - 0.5;
            const bow = curl * (1 - 4 * along * along);
            const slope = -8 * curl * along;
            const width = gauge * h.thick * size * (1.12 - 0.72 * s);
            const half = span * (flat ? 0.78 : 1.1) / segments * Math.sqrt(1 + slope * slope);
            pen.mark({
              sprite: 'disc', color: h.colour, alpha,
              x: h.x + span * (along * dx - bow * dy), y: h.y + span * (along * dy + bow * dx),
              z: z + span * (along * zPitch + curl * 0.14 * (1 - 4 * along * along) * zCurl),
              rot: angle + Math.atan(slope), size: width, aspect: Math.max(1, half / width),
            });
          }
        });
      },
    });
  }
  plume('down', 24, 0.31, 0.12, 0.89);
  plume('hairs', 19, 0.57, 0, 1);
  plume('dust', 26 * p.dust!, 0, 0.24, 1.08);
  fx.sound('sweep', { volume: 0.13, pitch: 1.32 });
}

export default defineEffect({
  id: 'ambient.rising-fur',
  title: 'Fine fur fibres drifting up',
  category: 'ambient',
  use: 'Play on a brushed coat or a disturbed pelt to lift loose hairs and soft underfur into a rising current.',
  find: {
    en: ['fine fur fibres drifting up', 'floating fur fibers', 'loose hairs rising', 'undercoat lifting', 'airborne fluff'],
    zh: ['细小绒毛向上飘', '浮起的毛发', '漂浮的绒毛', '动物换毛', '飞絮'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 3.35,
  extent: 2.15, extentMax: 3.65, center: [0, 1.42],
  kind: 'motes', objects: [],
  params: {
    amount: { default: 1, min: 0.55, max: 1.45, about: 'Number of loose fibres released by the brush.' },
    spread: { default: 0.68, min: 0.24, max: 1.05, about: 'Half-width of the patch where the fibres lift off.' },
    length: { default: 1, min: 0.55, max: 1.5, about: 'Length of both the guard hairs and the shorter down.' },
    width: { default: 1, min: 0.72, max: 1.45, about: 'Thickness of each strand and size of its flecks.' },
    curl: { default: 1, min: 0.18, max: 1.72, about: 'Bend of a hair from its root to its tapered tip.' },
    sway: { default: 0.67, min: 0.14, max: 1.14, about: 'Strength of the eddies that tease the hairs apart.' },
    rise: { default: 4.1, min: 2.2, max: 5.3, about: 'Buoyant acceleration of the loose fibres.' },
    dust: { default: 1, min: 0.4, max: 3.6, about: 'Quantity of fine dust that lifts behind the hairs.' },
  },
  variants: {
    paleDust: {
      about: 'Fine pale dust drifts off a surface after a light touch.',
      colors: ['#f6e7c2', '#b6a992', '#e6d7c2', '#fff8ee'],
      parts: { hairs: { off: true }, down: { off: true } },
      params: { dust: 3.6, width: 0.82, spread: 0.87, rise: 2.9, sway: 0.92 }, wind: 0.85,
    },
    angora: {
      about: 'Long ivory fibres curl in a slow, narrow column above a comb.',
      colors: ['#f4ddbd', '#c5896a', '#efe7db'], speed: 0.78,
      params: { length: 1.49, curl: 1.65, spread: 0.3, dust: 0.4, sway: 0.36 },
    },
    silverDown: {
      about: 'A broad veil of short silver underfur lifts quickly in a gust.',
      colors: ['#c2def3', '#7695ba', '#ebf4ff'], speed: 1.22,
      parts: { hairs: { off: true } }, params: { spread: 1, amount: 1.4, rise: 5, width: 1.26, curl: 0.46 },
    },
  },
  build(fx) { loft(fx, false); },
  reduced(fx) { loft(fx, true); },
});
