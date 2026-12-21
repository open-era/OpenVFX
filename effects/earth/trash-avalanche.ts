import { defineEffect, keys, type Role } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { refuseBank } from '../../shapes/trash-avalanche.ts';

const end = 2.55;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

export default defineEffect({
  id: 'earth.trash-avalanche', title: 'Dusty landfill trash avalanche', category: 'earth',
  use: 'Place at the foot of a dump when the heap gives way and loose sacks, bottles, cans and tires roll downhill to the right.',
  find: {
    en: ['dusty landfill trash avalanche', 'garbage heap collapse', 'rubbish sliding downhill', 'dump landslide', 'rolling tires and bottles', 'trash bags spilling', 'waste pile dust cloud'],
    zh: ['垃圾填埋场滑坡', '垃圾山崩塌', '垃圾袋滚落', '废品堆倾泻', '轮胎和瓶罐滚下山坡', '扬尘'],
  },
  events: ['hit.heavy', 'item.drop'], kind: 'debris', objects: ['bank'],
  timing: 'once', duration: end, center: [0, 1.1], extent: 3.05, extentMax: 3.85,
  params: {
    count: { default: 22, min: 12, max: 34, about: 'Number of loose items piled on the bank.' },
    radius: { default: 0.21, min: 0.15, max: 0.27, about: 'Typical radius of a tied sack in units.' },
    slope: { default: 0.83, min: 0.52, max: 1.08, about: 'Vertical drop for each unit of the slide.' },
    speed: { default: 1, min: 0.76, max: 1.25, about: 'Rate at which the trash breaks loose and accelerates.' },
    bounce: { default: 0.34, min: 0.12, max: 0.57, about: 'Fraction of impact speed returned by the hard ground.' },
    dust: { default: 0.75, min: 0.37, max: 1.08, about: 'Radius of the dust bank kicked up at the toe.' },
    scraps: { default: 26, min: 9, max: 49, about: 'Loose shreds of packaging shaken free during the slide.' },
  },
  variants: {
    scrapyard: { about: 'A quick spill of small springy scrap across a shallow bank.', params: { radius: 0.155, slope: 0.56, speed: 1.2, bounce: 0.54, scraps: 46 }, colors: ['#94b8bc', '#37485e', '#ea763b'] },
    toxic: { about: 'A steep chemical dump with a thick green dust cloud.', params: { slope: 1.07, dust: 1.05, count: 30 }, colors: ['#92b646', '#343051', '#eddd62'] },
    bulkWaste: { about: 'A few heavy bags slump slowly into a compact pile.', params: { count: 13, radius: 0.27, bounce: 0.14, speed: 0.8, scraps: 10 }, speed: 0.84 },
  },
  build(fx) {
    const { count, radius, slope, speed, bounce, dust, scraps } = fx.p as Record<'count' | 'radius' | 'slope' | 'speed' | 'bounce' | 'dust' | 'scraps', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.42 : 1;
    const height = 1.55 * slope / 1.035;
    const bankLife = keys([0, 0], [0.06, 1], [0.67, 1], [0.91, 0]);
    fx.shape(refuseBank, {
      name: 'bank', dur: end, pos: u => [-1.054 * bankLife(u), 0.64 * height * bankLife(u)],
      size: [u => 1.55 * bankLife(u), u => height * bankLife(u)],
      color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
    });
    const hit = 0.2 + 0.6 / speed;
    for (let i = 0; i < 3; i++) {
      const x = -1.65 + i * 0.81;
      const cloud = dust * (0.72 + i * 0.28) * k;
      for (const side of [-1, 1]) {
        const offset = side * cloud * 0.24;
        fx.shape(billow, {
          name: 'slideDust', at: 0.16 + i * (hit - 0.16) / 2 + (side + 1) * 0.056,
          dur: 1.1 + i * 0.09, material: 'smoke', color: 'core', color2: 'primary', color3: 'secondary',
          pos: u => [x + offset + u * cloud * 0.52 * calm, -(x + offset) * slope + 0.21 + u * cloud * calm],
          size: u => cloud * (0.32 + 0.94 * u), p: { age: u => u, light: u => 1.6 * (1 - u) },
          alpha: keys([0, 0], [0.21, 0.76], [0.53, 0.61], [1, 0]), glow: 0,
        });
      }
      fx.sprites({
        name: 'wrappers', sprite: 'square', count: scraps * fx.intensity / 3, at: 0.19 + 0.22 * i / speed,
        emit: 0.39, life: [0.31, 0.67], from: { shape: 'point', at: [x, -x * slope + 0.32] },
        speed: [1.3 * calm, 3.6 * calm], dir: 0.67, spread: 1.7, gravity: 6.4, drag: 1.5,
        size: [0.035, 0.083], aspect: [1.3, 2.2], spin: [-10 * calm, 10 * calm],
        color: ['accent', 'core', 'primary'], glow: 0, sizeOver: keys([0, 0], [0.12, 1], [0.62, 0.86], [1, 0]),
      });
    }

    // Unpin the lower courses first. Released pieces ricochet along the face,
    // then lose traction and pack against the ones already at the foot.
    const n = Math.round(count * k);
    const load = Array.from({ length: n }, (_, i) => {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const x = -0.42 - 0.287 * col + fx.rand.range(-0.09, 0.09);
      const r = radius * fx.rand.range(0.81, 1.16) * Math.sqrt(k);
      const type = (col + 3 * row) % 5;
      const y = -x * slope + r + radius * (row * 1.25 + fx.rand.range(0, 0.6));
      return { x, y, r, type, vx: 0, vy: 0, angle: fx.rand.range(-0.7, 0.7),
        spin: fx.rand.range(0.7, 1.4), release: 0.16 + (row * 0.098 + col * 0.027 + fx.rand.range(0, 0.08)) / speed,
        roll: fx.rand.range(0.6, 1.12), settled: false, vanish: fx.rand.range(1.62, 2.01) };
    });
    fx.sim({
      name: 'rubbish',
      init: () => load.map(item => ({ ...item })),
      step(items, dt, t, _rng, io) {
        const visible = Math.round(n * io.density);
        items.forEach((b, i) => {
          if (i >= visible || t < b.release || b.settled) return;
          const g = 12 * speed * speed * io.gravity;
          b.vy -= g * dt;
          b.vx += io.wind * dt;
          const prev = b.y;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          const ramp = Math.max(0, -b.x * slope);
          let ground = ramp + b.r * 0.77;
          // Spread the volume of each lodged piece over a short run of fill.
          // A single point contact must not support an entire vertical stack.
          if (b.x >= 0) {
            let fill = 0;
            for (let j = 0; j < visible; j++) {
              const other = items[j]!;
              if (other.settled) {
                const span = other.r * 4;
                fill += other.r * 0.34 * clamp(1 - Math.abs(b.x - other.x) / span);
              }
            }
            ground += fill * clamp(b.x / 0.3);
          }
          const floor = io.floor;
          if (floor && prev >= floor.y && b.y < floor.y && floor.y >= ground) {
            b.y = floor.y;
            b.vy = -b.vy * floor.bounce;
            b.vx *= 1 - floor.friction;
          } else if (b.y <= ground && b.vy <= 0) {
            b.y = ground;
            if (b.x < 0) {
              const normal = (b.vy + slope * b.vx) / (1 + slope * slope);
              b.vx -= Math.min(0, normal) * slope * (1 + bounce * 0.6) * b.roll;
              b.vy -= Math.min(0, normal) * (1 + bounce * calm);
            } else {
              b.vy *= -bounce * b.roll * calm;
              b.vx *= 0.91 * b.roll / (1 + b.x * 0.48);
              if (Math.abs(b.vy) < 0.38 && Math.abs(b.vx) < 0.45) b.settled = true;
            }
          }
          b.angle -= b.vx * dt * b.spin * calm / (b.r * 1.5);
        });
      },
      draw(items, pen, t, io) {
        items.forEach((b, i) => {
          if (i >= Math.round(n * io.density)) return;
          const s = b.r * clamp((t - 0.013 * (i % 6)) / 0.12) * clamp((b.vanish + 0.37 - t) / 0.37);
          if (s <= 0) return;
          const cos = Math.cos(b.angle), sin = Math.sin(b.angle);
          const piece = (sprite: 'square' | 'disc' | 'triangle' | 'ring' | 'diamond', color: Role,
            x: number, y: number, size: number, aspect = 1, turn = 0) => {
            pen.mark({ sprite, color, x: b.x + s * (x * cos - y * sin), y: b.y + s * (y * cos + x * sin),
              size: size * s, aspect, rot: b.angle + turn, glow: 0 });
          };
          if (b.type === 0 || b.type === 3) {
            // Puckered sack with two corners caught in the tie.
            const sack = b.type === 0 ? 'secondary' : 'primary';
            piece('disc', sack, 0, -0.1, 0.91, 1.06);
            piece('disc', sack, 0, 0.32, 0.74);
            piece('diamond', sack, -0.23, 1.1, 0.23, 1.65, -0.7);
            piece('diamond', sack, 0.23, 1.1, 0.23, 1.65, 0.7);
            piece('square', 'accent', 0, 0.87, 0.12, 2.1);
            piece('disc', 'accent', -0.42, 0.22, 0.12, 2.1, 1.12);
          } else if (b.type === 1) {
            piece('square', 'accent', 0, -0.25, 0.45, 1.64, Math.PI / 2);
            piece('disc', 'accent', 0, 0.42, 0.44);
            piece('square', 'accent', 0, 0.82, 0.18, 2.14, Math.PI / 2);
            piece('square', 'secondary', 0, 1.19, 0.12, 1.93);
            piece('square', 'primary', 0, -0.26, 0.31, 1.5);
          } else if (b.type === 2) {
            piece('disc', 'secondary', 0, 0, 1.03);
            piece('ring', 'primary', 0, 0, 0.74);
            piece('ring', 'accent', 0, 0, 0.47);
            piece('square', 'primary', 0, 0.79, 0.075, 1.66, -0.4);
          } else {
            piece('square', 'primary', 0, 0, 0.53, 1.38, Math.PI / 2);
            piece('square', 'accent', 0, 0, 0.25, 2.14, -0.22);
            for (const sign of [-1, 1]) piece('square', 'core', 0, 0.69 * sign, 0.09, 6);
          }
        });
      },
    });
    fx.sprites({ name: 'dust', at: hit - 0.26, emit: 0.57, life: [0.46, 0.98], sprite: 'puff',
      count: 19 * k, from: { shape: 'point', at: [0.19, 0.09] }, speed: [0.71 * calm, 2.7 * calm],
      dir: 0.41, spread: 0.88, gravity: -0.72, drag: 1.4, size: [dust * 0.18, dust * 0.52],
      sizeOver: keys([0, 0.1], [0.38, 1], [0.72, 0.9], [1, 0]), alphaOver: keys([0, 0], [0.16, 0.65], [1, 0]),
      color: ['secondary', 'primary', 'accent'], glow: 0 });
    fx.feel({ at: hit, shake: 0.16 * k });
    fx.sound('heavy', { at: hit, volume: 0.69, pitch: 0.78 });
    fx.sound('hit', { at: hit + 0.26, volume: 0.41, pitch: 1.25 });
  },
});
