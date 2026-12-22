import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { seedValves } from '../../shapes/heated-seed-pod.ts';

const duration = 1.48;
type Controls = 'podSize' | 'heatTime' | 'opening' | 'tumble' | 'count' | 'spread' | 'speed' | 'seedSize' | 'cinders';

function grow(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const snap = p.heatTime;
  const size = p.podSize * (0.8 + 0.2*k);
  const drop = p.tumble * (calm ? 0.32 : 1);
  const tilt = fx.rand.range(-0.14, 0.14);
  const up = Math.PI/2 + tilt;
  const x = (t: number) => drop * fx.look.wind * t*t / 2;
  const y = (t: number) => drop * (1.6 - 1.88 * fx.look.gravity * t*t);
  const opening = (t: number) => ease.outCubic(Math.max(0, Math.min(1, (t-snap)/(calm ? 0.32 : 0.17))));
  const hot = (t: number) => t < snap ? (t/snap)**2 : Math.max(0, 1-(t-snap)/0.32);
  const podLife = duration - 0.06;
  const shrink = fall(0.73, ease.in);
  fx.shape(seedValves, {
    name: 'pod', dur: podLife,
    pos: u => [x(u*podLife), y(u*podLife)],
    size: u => 1.62 * size * shrink(u) * (1 + 0.13*p.opening*hot(u*podLife)),
    rot: u => tilt + (u*podLife-snap)*drop*8.8,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
    p: {
      open: u => p.opening * opening(u*podLife),
      heat: u => p.opening * hot(u*podLife),
    },
  });
  if (p.opening === 0) {
    fx.sound('whoosh', { at: 0.28 });
    return;
  }
  // Three tongues of hot air rise from the seam before the valves fly apart.
  for (const i of [-1, 0, 1]) {
    const life = snap + 0.12;
    fx.ribbon({
      name: 'heat', dur: life,
      path: (s, u) => {
        const t = u*life;
        const curl = Math.sin(6*s - (calm ? 2 : 6)*u + i)*0.08;
        return [x(t) + size*(0.31*i + curl - tilt*s), y(t) + size*(0.39 + 1.06*s - 0.24*Math.abs(i))];
      },
      width: keys([0, 0], [0.28, 0.105*size], [0.75, 0.17*size], [1, 0]),
      taper: s => Math.sin(Math.PI*s), color: ['accent', 'core', 'primary'], glow: 0.82,
    });
  }
  const mouth: [number, number] = [x(snap) + Math.sin(tilt)*0.32*size, y(snap) - 0.32*size];
  const power = p.speed * (calm ? 0.64 : 1) * (0.88 + 0.12*k);
  const flight = Math.min(0.94, duration - snap - 0.14);
  // Stratify the leading seeds across the cone so even a sparse spray keeps both edges.
  const kernel = p.seedSize * (1 - 0.16*fx.look.solid);
  const lanes = Math.max(3, Math.round(Math.sqrt(p.count*fx.intensity)*1.8));
  for (let i = 0; i < lanes; i++) {
    const f = i/(lanes-1) - 0.5;
    const dir = up + p.spread*f;
    const speed = power * fx.rand.range(0.85, 1.02);
    fx.sprites({
      name: 'seeds', sprite: 'drop', at: snap + fx.rand.range(0, 0.035),
      count: p.count*fx.intensity/lanes, emit: 0.085, from: { shape: 'point', at: mouth },
      dir, spread: p.spread/lanes, speed: [0.64*speed, speed], drag: 1.35,
      gravity: calm ? 5 : 9.2, life: [flight*0.72, flight],
      size: [kernel*0.94, kernel*1.34], aspect: [1.05, 1.38], rot: 'velocity', spin: [-5, 5],
      sizeOver: keys([0, 0.55], [0.14, 1], [0.68, 1], [1, 0]),
      color: i%2 ? ['core', 'accent', 'secondary'] : ['accent', 'primary', 'secondary'], glow: 0.18,
    });
  }
  fx.sprites({
    name: 'embers', sprite: 'spark', at: snap, count: p.cinders*fx.intensity,
    from: { shape: 'disc', r: 0.17*size, at: mouth }, dir: up, spread: p.spread*1.18,
    speed: [0.38*power, 0.95*power], gravity: -1.2, drag: 4, life: [0.19, 0.46],
    size: [0.038, 0.075], aspect: [2, 4.5], sizeOver: fall(0.12), color: ['core', 'accent', 'primary'], glow: 0.95,
  });
  fx.feel({ at: snap, shake: 0.08 });
  fx.sound('charge', {});
  fx.sound('pop', { at: snap });
}

export default defineEffect({
  id: 'nature.heated-seed-pod',
  title: 'Heated seed pod',
  category: 'nature',
  use: 'Place at the heart of a ripening pod as heat springs its valves open and flings the seeds upward in a fan.',
  find: {
    en: ['heated pod bursting seed fan', 'exploding seed pod', 'fire seed dispersal', 'bursting seed capsule', 'seed spray'],
    zh: ['受热果荚爆裂', '种子扇形喷射', '种荚炸开', '弹射种子'],
  },
  events: ['hit.heavy'], timing: 'once', duration, extent: 3.1, extentMax: 4.7,
  center: [0, 0.55], kind: 'spray', objects: ['pod'], elemental: true,
  params: {
    podSize: { default: 1.06, min: 0.73, max: 1.32, about: 'Size of the fluted case and its heat plumes.' },
    heatTime: { default: 0.32, min: 0.18, max: 0.48, about: 'Seconds the swelling pod spends heating before it snaps.' },
    opening: { default: 1.13, min: 0, max: 1.48, about: 'Angle each valve springs through in radians; 0 keeps the pod closed with no heat, seeds or embers.' },
    tumble: { default: 0, min: 0, max: 1, about: 'Strength of the falling spin; 0 holds the pod on its stalk.' },
    count: { default: 22, min: 8, max: 44, about: 'Number of seeds flung from the case.' },
    spread: { default: 2.15, min: 0.8, max: 2.8, about: 'Angle of the seed fan in radians.' },
    speed: { default: 6.8, min: 4.8, max: 8.3, about: 'Launch speed of the fastest seeds in units per second.' },
    seedSize: { default: 0.142, min: 0.095, max: 0.19, about: 'Half width of a typical kernel in units.' },
    cinders: { default: 17, min: 0, max: 35, about: 'Number of hot flecks at the split; 0 for none.' },
  },
  variants: {
    witheredHusk: {
      about: 'A dry ochre pod curls open and shrivels away in place.',
      colors: ['#ad7338', '#573522', '#e3bd77'], speed: 0.65, glow: 0,
      params: { podSize: 1.32, heatTime: 0.18, opening: 0.83, tumble: 0, cinders: 0 },
      parts: { pod: { size: 1.25 }, heat: { off: true }, seeds: { off: true }, embers: { off: true } },
    },
    fallingPod: {
      about: 'An intact golden seed pod spins as it falls from a branch.',
      colors: ['#e3a13c', '#7e4128', '#ffed90'], params: { opening: 0, tumble: 1, podSize: 1.27 },
    },
    firecracker: {
      about: 'A scarlet case snaps early and fires a tight column of bright seeds.',
      colors: ['#ff7022', '#a32417', '#ffd950'], params: { heatTime: 0.19, spread: 0.9, speed: 8, cinders: 33 },
    },
    broadBeans: {
      about: 'A slow green pod drops a wide spray of heavy beans without sparks.',
      colors: ['#91cd46', '#246344', '#ffe38c'], params: { speed: 5.3, spread: 2.7, count: 10, seedSize: 0.15, cinders: 0, heatTime: 0.45 },
    },
    milkweedDrift: {
      about: 'A pale pod springs open and looses a wide drift of white silky seeds on a light breeze.',
      colors: ['#f7f3e3', '#c4cec0', '#ffffff'], gravity: 0.08, wind: 7, lift: 0.15, speed: 0.9,
      glow: 1.25, particleSize: 1.3,
      params: { heatTime: 0.34, count: 34, spread: 2.8, speed: 4.8, seedSize: 0.135, podSize: 1.02, tumble: 0.08, cinders: 28 },
      parts: {
        pod: { colors: ['#e8e6cf', '#aeb9a8', '#ffffff'], size: 0.96 },
        heat: { colors: ['#ffffff', '#eaf2ee', '#d8e4dc'], glow: 0.5 },
        seeds: { glow: 0.28, size: 1.15 },
        embers: { colors: ['#ffffff', '#f2f6f8', '#e3ebf0'], size: 2.6, glow: 0.35, speed: 0.38, opacity: 0.9 },
      },
    },
  },
  build: fx => grow(fx, false),
  reduced: fx => grow(fx, true),
});
