import { defineEffect } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { laundryBasket, tumbleSock } from '../../shapes/laundry-basket.ts';

type Controls = 'count' | 'size' | 'toss' | 'spread' | 'spill' | 'spin' | 'bounce' | 'curl' | 'weave' | 'basket';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const sample = (a: Float32Array, u: number) => {
  const f = clamp01(u) * (a.length - 1);
  const i = Math.min(a.length - 2, Math.floor(f));
  const lo = a[i] as number;
  const hi = a[i + 1] as number;
  return lo + (hi - lo) * (f - i);
};

const PALS: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'secondary', 'accent'],
  ['accent', 'secondary', 'primary'],
  ['secondary', 'primary', 'accent'],
];

function build(fx: Fx<Controls>) {
  const { count, size, toss, spread, spill, spin, bounce, curl, weave, basket } = fx.p as Record<Controls, number>;
  const D = fx.duration;
  const calm = fx.reduced ? 0.42 : 1;
  const n = Math.max(2, Math.round(count * fx.intensity));
  const bs = basket;
  const BX = -0.56;
  const BY = 0.72;
  const BH = 0.78 * bs;
  const mouthY = BY + 0.56 * BH;
  const slats = Math.round(weave);
  const vanish = (t: number) => 1 - smooth((t - (D - 0.34)) / 0.32);
  const display = (t: number) => smooth(t / 0.15) * vanish(t);
  const rock = (t: number) => 0.05 * calm * Math.exp(-1.7 * t) * Math.sin(8.6 * t);
  const carrier = {
    at: 0,
    dur: D,
    pos: [BX, BY] as [number, number],
    size: (u: number) => bs * display(u * D),
    rot: (u: number) => rock(u * D),
    color: 'primary' as const,
    color2: 'secondary' as const,
    color3: 'accent' as const,
    glow: 0,
  };
  fx.shape(laundryBasket, { ...carrier, name: 'basket', p: { front: 0, slats, bands: 6 } });

  // Each sock is launched in space (x, y, z) from inside the mouth, tumbles on its own spin, bounces on the floor
  // and lies at rest. The 2D picture is an oblique projection of that flight; depth also shifts and scales it.
  const grav = 9.2 * fx.look.gravity;
  const wind = fx.look.wind;
  const rest = fx.look.floor ? fx.look.floor.bounce : bounce;
  const fric = fx.look.floor ? fx.look.floor.friction : 0.32;
  const floorY = fx.look.floor ? fx.look.floor.y : 0;
  const drawOrder: { z: number; add: () => void }[] = [];
  const landings: number[] = [];
  for (let i = 0; i < n; i++) {
    const at = 0.15 + spill * (n === 1 ? 0 : i / (n - 1)) * 0.96 + fx.rand.range(-0.015, 0.015);
    const sz = size * fx.rand.range(0.86, 1.12);
    const sockCurl = curl * fx.rand.range(0.82, 1.15);
    const x0 = BX + fx.rand.range(-0.30, 0.30) * bs * 0.92;
    const y0 = mouthY - fx.rand.range(0.03, 0.20) * bs;
    const z0 = fx.rand.range(-0.24, 0.24);
    const vx0 = toss * (0.45 + 0.75 * spread) * fx.rand.range(0.85, 1.15) * (calm < 1 ? 0.72 : 1);
    const vy0 = 1.55 * toss * fx.rand.range(0.9, 1.14) * (calm < 1 ? 0.68 : 1);
    const vz0 = toss * spread * fx.rand.range(0.35, 0.8);
    let x = x0;
    let y = y0;
    let z = z0;
    let vx = vx0;
    let vy = vy0;
    let vz = vz0;
    let rot = fx.rand.range(0, Math.PI * 2);
    let w = fx.rand.sign() * spin * fx.rand.range(0.7, 1.25) * calm;
    const restY = 0.56 * sz;
    const groundH = floorY + restY;
    const restRot = fx.rand.sign() * (Math.PI / 2) + fx.rand.range(-0.5, 0.5);
    const flapPhase = fx.rand.range(0, Math.PI * 2);
    const flapRate = fx.rand.range(7.0, 9.5) * (calm < 1 ? 0.6 : 1);
    const baseBend = 0.26 + sockCurl * 0.42;
    const dur = Math.max(0.1, D - at);
    const N = Math.ceil(dur * 60) + 2;
    const px = new Float32Array(N);
    const py = new Float32Array(N);
    const pz = new Float32Array(N);
    const pr = new Float32Array(N);
    const pb = new Float32Array(N);
    const dt = 1 / 60;
    let resting = false;
    let landedAt = -1;
    for (let k = 0; k < N; k++) {
      const t = k * dt;
      px[k] = x + z * 0.18;
      py[k] = y - z * 0.10;
      pz[k] = z;
      pr[k] = rot;
      pb[k] = resting ? 0.24 + sockCurl * 0.36 : baseBend + sockCurl * 0.34 * Math.sin(flapPhase + flapRate * t);
      if (resting) {
        vx *= Math.exp(-fric * 3.4 * dt);
        x += vx * dt;
        vz *= Math.exp(-5 * dt);
        z += vz * dt;
        w *= Math.exp(-7 * dt);
        rot += w * dt + (restRot - rot) * (1 - Math.exp(-7 * dt));
        y = groundH;
      } else {
        vy -= grav * dt;
        vx += wind * dt;
        const ad = Math.exp(-0.28 * dt);
        vx *= ad;
        vy *= ad;
        vz *= Math.exp(-1.1 * dt);
        x += vx * dt;
        y += vy * dt;
        z += vz * dt;
        rot += w * dt;
        w *= Math.exp(-0.5 * dt);
        if (y <= groundH && vy < 0) {
          y = groundH;
          if (landedAt < 0) landedAt = at + t;
          if (-vy > 0.55 * calm) {
            vy = -vy * rest * calm;
            vx *= 0.7;
            vz *= 0.55;
            w *= 0.45;
          } else {
            vy = 0;
            resting = true;
            vx *= 0.65;
            w *= 0.35;
          }
        }
      }
    }
    if (landedAt > 0) landings.push(landedAt);
    const [c0, c1, c2] = PALS[i % PALS.length] as readonly [Role, Role, Role];
    const sockAt = at;
    drawOrder.push({
      z: z0,
      add: () => {
        fx.shape(tumbleSock, {
          name: 'socks',
          at: sockAt,
          dur,
          pos: (u: number) => [sample(px, u), sample(py, u)],
          size: (u: number) => sz * smooth((u * dur) / 0.08) * vanish(sockAt + u * dur) * (1 + 0.12 * sample(pz, u)),
          rot: (u: number) => sample(pr, u),
          color: c0,
          color2: c1,
          color3: c2,
          glow: 0.05,
          p: { bend: (u: number) => sample(pb, u) },
        });
      },
    });
  }
  drawOrder.sort((a, b) => a.z - b.z);
  for (const layer of drawOrder) layer.add();

  fx.shape(laundryBasket, { ...carrier, name: 'basket', p: { front: 1, slats, bands: 6 } });

  // Soft lint puffs on the floor where the tumble lands.
  fx.sprites({
    name: 'dust',
    space: 'ground',
    at: 1.0,
    emit: 0.85,
    count: 9 * fx.intensity,
    life: [0.3, 0.55],
    sprite: 'mote',
    from: { shape: 'line', from: [1.1, 0], to: [1.1 + 2.4 * spread, 0] },
    speed: [0.3, 0.85],
    drag: 2.4,
    gravity: -0.18,
    size: [0.13, 0.24],
    aspect: [1.1, 1.7],
    rot: [0, Math.PI * 2],
    sizeOver: (u: number) => (0.55 + 0.95 * u) * (1 - u * u),
    alphaOver: (u: number) => Math.min(1, u * 9),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.3,
  });

  // Lint motes tossed up with the load, launched from a 3D volume at the rim so a floor-view host gives them depth.
  fx.sprites({
    name: 'fluff',
    sprite: 'mote',
    at: 0.14,
    emit: 0.55,
    count: 16 * fx.intensity,
    life: [0.45, 1.1],
    size: [0.05, 0.1],
    aspect: [1.1, 1.9],
    spin: [-4.5, 4.5],
    from: { shape: 'box', w: 0.5 * bs, h: 0.16 * bs, at: [BX, mouthY - 0.03] },
    flight: { from3d: { shape: 'sphere', at: [BX, mouthY - 0.03, 0], r: 0.24 * bs }, tilt: 0.26, dragZ: 1.0, flowZ: 0.35 },
    dir: 0.42,
    spread: 0.95,
    speed: [0.8, 2.4],
    gravity: 1.9,
    drag: 0.85,
    sizeOver: (u: number) => 1 - u,
    alphaOver: (u: number) => 1 - u,
    color: ['accent', 'primary', 'secondary'],
    glow: 0.4,
  });

  fx.sound('pop', { at: 0.03, pitch: 0.72, volume: 0.22 });
  fx.sound('whoosh', { at: 0.16, pitch: 0.92, volume: 0.3 });
  landings.sort((a, b) => a - b).slice(0, 3).forEach((t, i) => {
    if (t < D - 0.35) fx.sound('hit', { at: t, pitch: 0.72 + 0.1 * i, volume: 0.17 });
  });
}

export default defineEffect({
  id: 'ambient.socks-tumble-from-basket',
  title: 'Socks tumbling from a laundry basket',
  category: 'ambient',
  use: 'Place at a laundry basket on the floor when its load tips and individual socks tumble out over the rim.',
  find: {
    en: ['socks tumble from laundry basket', 'socks spilling over basket rim', 'laundry basket tipped over', 'socks falling out of hamper', 'tumbling socks from wash basket'],
    zh: ['袜子从洗衣篮滚落', '袜子翻出篮子', '洗衣篮倒出袜子', '袜子洒落'],
  },
  events: ['item.drop', 'chest.open'],
  timing: 'once',
  duration: 2.6,
  center: [0.85, 1.0],
  extent: 2.9,
  extentMax: 5.2,
  kind: 'debris',
  objects: ['basket'],
  params: {
    count: { default: 6, min: 3, max: 10, about: 'Socks tumbling out of the basket.' },
    size: { default: 0.4, min: 0.32, max: 0.45, about: 'Half-height of each sock.' },
    toss: { default: 2.75, min: 1.7, max: 3.0, about: 'Speed the socks leave the rim in units per second.' },
    spread: { default: 0.55, min: 0.22, max: 0.8, about: 'How far the socks fan out across the floor.' },
    spill: { default: 0.72, min: 0.3, max: 1.05, about: 'Seconds over which the socks leave the basket.' },
    spin: { default: 7, min: 2, max: 11, about: 'Tumble rate of a sock in radians per second.' },
    bounce: { default: 0.4, min: 0.12, max: 0.55, about: 'Fraction of falling speed kept on each rebound.' },
    curl: { default: 0.5, min: 0.12, max: 0.8, about: 'How much each sock bends at the ankle as it tumbles.' },
    weave: { default: 8, min: 4, max: 13, about: 'Upright woven ribs across the basket.' },
    basket: { default: 1, min: 0.8, max: 1.12, about: 'Size of the laundry basket.' },
  },
  variants: {
    overflow: {
      about: 'A brimming basket tips out a long run of socks across the floor.',
      params: { count: 10, spill: 0.95, spread: 0.78, toss: 2.9, bounce: 0.5 },
    },
    gentle: {
      about: 'A few soft socks slip out and settle close beside the basket.',
      params: { count: 4, toss: 1.8, spread: 0.26, spin: 2.6, bounce: 0.16, spill: 0.85, curl: 0.22 },
      speed: 0.9,
    },
    stripes: {
      about: 'Bright odd socks in a stout ribbed basket tumble out in a lively spin.',
      colors: ['#ff5d73', '#2f6fed', '#ffd166'],
      params: { spin: 10, curl: 0.72, weave: 12, size: 0.42, bounce: 0.52 },
    },
    slowLoad: {
      about: 'A slow heavy tumble of big socks for a quiet room drop.',
      params: { count: 5, size: 0.44, toss: 2.2, spin: 3.6, spill: 1.0, bounce: 0.3 },
      speed: 0.8,
    },
  },
  build,
  reduced: build,
});
