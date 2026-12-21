import { clamp01, defineEffect, ease, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { glowStar } from '../../shapes/cards-form-star.ts';

const life = 2.4;

const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

const gauss = (t: number, at: number, w: number) => {
  const z = (t - at) / w;
  return Math.exp(-z * z);
};

interface CardSeed { phase: number; jitter: number }

function build(fx: Fx) {
  const p = fx.p as Record<'count' | 'radius' | 'speed' | 'tilt' | 'cardSize' | 'spin' | 'lock' | 'flare' | 'sparks', number>;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(8, Math.round(p.count)));
  const R = p.radius * k;
  const Rr = R * (calm ? 0.78 : 0.48);
  const cardW = p.cardSize * k;
  const cardL = p.cardSize * 1.75 * k;
  const tipOffset = n % 2 === 0 ? Math.PI / n : 0;
  const maxDrop = Math.cos(Math.PI / n);
  const hubY = maxDrop * (R + cardL * 1.32) + 0.05 * R;
  const turns = calm ? p.speed * 0.14 : p.speed;
  const yawTurns = calm ? p.spin * 0.18 : p.spin;
  const rollTurns = calm ? 0.2 : 1;
  const tau = p.tilt * (calm ? 0.55 : 1);
  const lockT = p.lock;
  const outStart = Math.min(lockT + 0.66, life - 0.6);
  const outSpan = life - 0.04 - outStart;
  const starAt = Math.max(0, lockT - 0.24);
  const starDur = life - starAt;
  const tipR = R * (0.34 + 0.1 * p.flare);
  const starPeak = tipR / 0.72;
  const seeds: CardSeed[] = Array.from({ length: 8 }, () => {
    const phase = fx.rand.next() * TAU;
    const jitter = 0.9 + 0.2 * fx.rand.next();
    return { phase, jitter };
  });
  const tipAngle = (i: number) => Math.PI / 2 + tipOffset + TAU * i / n;

  // The carousel is designed in 3D: cards orbit on a tilted ring in space (x right, y height, z towards the viewer)
  // and fly to their star points. Its pinhole projection onto the effect plane is what every host draws; z is kept
  // tiny so flat 2D hosts (whose clip space has no depth) never cull the cards.
  const cameraD = 4.2;
  const depthK = 0.0012;
  const depthMax = Math.max(0.2, Rr * Math.sin(tau) + 0.001);
  interface Pose { x: number; y: number; z: number; depth: number; persp: number; roll: number; yaw: number; ep: number }
  const pose = (i: number, t: number): Pose => {
    const a = tipAngle(i);
    const sd = seeds[i]!;
    const u = clamp01(t / lockT);
    const e = ease.outCubic(u);
    const ang = a + TAU * turns * (1 - e);
    const ep = smooth(clamp01((t - lockT * (calm ? 0.08 : 0.34)) / (lockT * (calm ? 0.92 : 0.66))));
    const ox = Rr * Math.cos(ang);
    const oh = Rr * Math.sin(ang);
    const oy = oh * Math.cos(tau);
    const oz = oh * Math.sin(tau);
    const lx = R * Math.cos(a);
    const ly = R * Math.sin(a);
    const arc = Math.sin(Math.PI * ep) * R * 0.10;
    const bob = Math.sin(t * 2.3 + sd.phase) * R * 0.022 * (1 - ep);
    const wx = ox + (lx - ox) * ep;
    const wy = oy + (ly - oy) * ep + arc + bob;
    const wz = oz * (1 - ep);
    const persp = cameraD / (cameraD - wz);
    const x = wx * persp;
    const y = hubY + wy * persp;
    const z = wz * depthK;
    const depth = clamp01((wz / depthMax) * 0.5 + 0.5);
    const e3 = ease.outCubic(clamp01(t / (lockT * 0.93)));
    const yaw = (1 - e3) * (TAU * yawTurns + sd.phase * (calm ? 0.25 : 1));
    const roll = a + (1 - ep) * Math.PI / 2 + (1 - e) * TAU * 0.32 * p.spin * rollTurns;
    return { x, y, z, depth, persp, roll, yaw, ep };
  };

  // Floor ring first, so the star and cards glow above the floor.
  const ringAt = Math.max(0, lockT - 0.10);
  const ringDur = Math.max(0.4, Math.min(0.95, life - ringAt - 0.05));
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: ringAt, dur: ringDur,
    size: R, color: 'primary', color2: 'core', glow: 0.7,
    alpha: u => 1 - smooth(clamp01((u - 0.7) / 0.3)),
    p: { radius: ramp(0.14, 0.86, ease.outCubic), width: ramp(0.12, 0.02, ease.out), bloom: 0.55 },
  });

  const starT = (u: number) => starAt + u * starDur;
  const tipGrow = (t: number) => ease.outCubic(clamp01((t - starAt) / (lockT + 0.06 - starAt)));
  const settle = (t: number) => 1 - 0.10 * smooth(clamp01((t - lockT - 0.14) / 0.42));
  fx.shape(glowStar, {
    name: 'star', at: starAt, dur: starDur,
    pos: [0, hubY], color: 'primary', color2: 'accent', color3: 'core', glow: 0.85,
    size: u => {
      const t = starT(u);
      const g = tipGrow(t);
      const pulse = gauss(t, lockT + 0.04, 0.12);
      return starPeak * (0.86 + 0.14 * g) * (1 + 0.03 * p.flare * pulse) * settle(t);
    },
    alpha: u => {
      const t = starT(u);
      const rise = smooth(clamp01((t - starAt) / 0.22));
      const fall = 1 - smooth(clamp01((t - outStart) / (life - 0.06 - outStart)));
      return rise * fall;
    },
    p: {
      points: n, inner: 0.36, reach: 0.72, rayLen: 0.97,
      spin: u => {
        const t = starT(u);
        const s = smooth(clamp01((t - starAt) / (lockT + 0.14 - starAt)));
        return Math.PI / 2 + tipOffset - (calm ? 0.25 : 0.75) * (1 - s);
      },
      rays: u => {
        const t = starT(u);
        return 0.5 + (0.55 + 0.35 * p.flare) * gauss(t, lockT + 0.04, 0.22);
      },
      halo: 0.55 + 0.3 * Math.min(1, p.flare),
    },
  });

  const lightAt = Math.max(0, lockT - 0.06);
  const lightDur = life - lightAt;
  fx.light({
    name: 'star', at: lightAt, dur: lightDur, color: 'primary', radius: R * 1.9, pos: [0, hubY],
    intensity: u => {
      const t = lightAt + u * lightDur;
      const pulse = gauss(t, lockT + 0.05, 0.26);
      const fade = 1 - smooth(clamp01((t - outStart) / (life - outStart)));
      return (0.4 + (1.1 + 1.5 * p.flare) * pulse) * fade;
    },
  });

  const lockPulse = (t: number) => gauss(t, lockT, 0.115);
  const outQ = (t: number) => smooth(clamp01((t - outStart) / outSpan));

  fx.sim<Record<string, never>>({
    name: 'cards',
    init: () => ({}),
    step: () => {},
    draw: (_s, pen, t) => {
      if (t <= 0 || t >= life) return;
      const qOut = outQ(t);
      if (qOut >= 1) return;
      const pulse = lockPulse(t);
      const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => pose(a, t).z - pose(b, t).z);
      for (const i of order) {
        const a = tipAngle(i);
        const sd = seeds[i]!;
        const appear = ease.outCubic(clamp01((t - 0.02 - i * 0.024) / 0.16));
        if (appear > 0.001) {
          const ps = pose(i, t);
          const drift = R * 0.16 * qOut;
          const x = ps.x + Math.cos(a) * drift;
          const y = ps.y + Math.sin(a) * drift;
          const roll = ps.roll + qOut * 0.9;
          const cosY = Math.cos(ps.yaw);
          const widthF = 0.16 + 0.84 * Math.abs(cosY);
          const front = cosY >= 0;
          const scale = appear * (1 - qOut) * ps.persp * sd.jitter;
          const HL = cardL * (1 + 0.18 * pulse) * scale;
          const HW = cardW * widthF * scale;
          if (HL > 0.002 && HW > 0.002) {
            const aspect = HL / HW;
            const bodyCol = front ? 'accent' : 'secondary';
            const faceCol = front ? 'secondary' : 'accent';
            pen.mark({ x, y, z: ps.z, size: HW, aspect, rot: roll, sprite: 'square', color: bodyCol, glow: 0.32 + 0.3 * ps.depth + 0.3 * pulse });
            pen.mark({
              x, y, z: ps.z, size: HW * 0.76, aspect: (HL * 0.84) / (HW * 0.76), rot: roll,
              sprite: 'square', color: faceCol, glow: 0.2 + 0.22 * ps.depth + 0.2 * pulse,
            });
            if (front && HW > 0.02) {
              pen.mark({
                x, y, z: ps.z, size: Math.min(HW, HL) * 0.66, aspect: 1, rot: roll + (1 - ps.ep) * 0.5,
                sprite: 'star', color: 'core', glow: 0.55 + 0.3 * ps.depth + 0.26 * pulse,
              });
            }
          }
        }
      }
      for (let i = 0; i < n; i++) {
        const a = tipAngle(i);
        const sd = seeds[i]!;
        const dirx = Math.cos(a);
        const diry = Math.sin(a);
        for (let j = 0; j < 2; j++) {
          const tb = lockT * (0.12 + 0.42 * (((i * 0.37 + j * 0.5) % 1 + 1) % 1));
          const age = t - tb;
          const dustLife = 0.44;
          if (age > 0 && age < dustLife) {
            const q = age / dustLife;
            const b = pose(i, tb);
            const size = R * 0.052 * Math.sin(Math.PI * q) * sd.jitter;
            if (size > 0.002) {
              pen.mark({
                x: b.x + dirx * R * 0.34 * q, y: b.y + diry * R * 0.22 * q + R * 0.10 * q * q,
                z: b.z * (1 - 0.4 * q), size, aspect: 1.4, rot: a + age * 2.4, sprite: 'mote',
                color: q < 0.4 ? 'core' : 'accent', glow: 0.85,
              });
            }
          }
        }
        const ageL = t - lockT;
        const twLife = 0.52;
        if (ageL > 0 && ageL < twLife) {
          const q = ageL / twLife;
          const size = R * 0.07 * Math.sin(Math.PI * q) * sd.jitter;
          if (size > 0.002) {
            const rad = R * (1 + 0.42 * q);
            pen.mark({
              x: rad * dirx, y: hubY + rad * diry, z: 0, size, aspect: 1.5, rot: a,
              sprite: 'flare', color: q < 0.4 ? 'core' : 'accent', glow: 0.95,
            });
          }
        }
      }
    },
  });

  fx.field({
    name: 'sparks', sprite: 'flare', at: lockT, count: Math.max(6, Math.round(p.sparks * fx.intensity)),
    life: [0.34, 0.78],
    from3d: { shape: 'sphere', at: [0, hubY, 0], r: 0.34 * R },
    speed: [0.5 * R, 1.5 * R], drag: 2.6, gravity: 0.42 * R,
    size: [0.05 * R, 0.1 * R], sizeOver: u => Math.sin(Math.PI * Math.min(1, u * 1.04)),
    spin: [-5, 5], aspect: [1, 1.6], color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  fx.feel({ at: lockT, hitstop: 35, zoom: 0.025, shake: 0.1 });
  fx.sound('sweep', { at: 0.04, volume: 0.34 });
  fx.sound('chime', { at: lockT, volume: 0.42 });
  fx.sound('sparkle', { at: lockT + 0.04, volume: 0.3 });
}

export default defineEffect({
  id: 'arcane.cards-form-star',
  title: 'Rotating cards form glowing star',
  category: 'arcane',
  use: 'Play over a character or card table when a spell of spinning cards gathers into a luminous star.',
  find: {
    en: ['rotating cards form glowing star', 'cards spin into star', 'card star spell', 'spinning cards glowing star', 'tarot cards star formation'],
    zh: ['旋转卡牌组成发光星', '卡牌旋转成星', '旋转纸牌组成星星', '发光星卡牌'],
  },
  events: ['spell.cast', 'levelup', 'ui.ready'], elemental: true,
  timing: 'once', duration: life, extent: 2.6, extentMax: 4.35, center: [0, 1.22],
  kind: 'orbit', objects: [],
  params: {
    count: { default: 5, min: 3, max: 8, about: 'How many cards spin round and become the points of the star.' },
    radius: { default: 1.3, min: 1, max: 1.9, about: 'Distance from the hub to the middle of each locked card.' },
    speed: { default: 1.2, min: 0.5, max: 2, about: 'Turns the cards make around the hub before they lock.' },
    tilt: { default: 0.9, min: 0.35, max: 1.3, about: 'Tilt of the orbiting carousel ring, in radians.' },
    cardSize: { default: 0.32, min: 0.22, max: 0.4, about: 'Half-width of each card.' },
    spin: { default: 2.4, min: 0.8, max: 4, about: 'Times each card flips on its own axis while it orbits.' },
    lock: { default: 0.95, min: 0.7, max: 1.25, about: 'Seconds until the cards lock into the star and it ignites.' },
    flare: { default: 1, min: 0.4, max: 1.8, about: 'Size and brightness of the star bloom and its rays.' },
    sparks: { default: 28, min: 8, max: 60, about: 'Sparkles thrown off when the star ignites.' },
  },
  variants: {
    quick: {
      about: 'A tight quick ring of small cards snaps into a bright compact star.',
      params: { lock: 0.72, radius: 1.15, cardSize: 0.24, speed: 1.6, spin: 1.4, sparks: 18 },
    },
    grand: {
      about: 'A wide slow carousel of eight larger cards flares into a huge star.',
      params: { count: 8, radius: 1.88, cardSize: 0.38, speed: 1.9, lock: 1.18, flare: 1.5, sparks: 54 },
    },
    moonlit: {
      about: 'Six pale frost cards settle in a shallower ring without a floor shockwave.',
      colors: ['#9fe8ff', '#2450a8', '#f2ffff'],
      params: { count: 6, tilt: 0.42, spin: 3.4, lock: 1.05, speed: 1 },
      parts: { ring: { off: true } },
    },
  },
  build, reduced: build,
});
