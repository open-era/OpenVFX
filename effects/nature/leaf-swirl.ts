import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Rgb, Role, SpritesSpec, Vec2, Vec3 } from '../../core/index.ts';

type Params = 'radius' | 'leaves' | 'speed' | 'tilt' | 'wave' | 'leafSize' | 'windWidth' | 'strays';

/** Two-second whirl: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel), so stepped loops match cleanly. */
const PERIOD = 2;
/** Release over 0.6 s as the spinning ring flings outward and scatters cleanly away. */
const RELEASE = 0.6;
/** Gentle diagonal cant of the tilted ring around the caster, in radians. */
const BANK = -0.18;
const BANK_COS = Math.cos(BANK);
const BANK_SIN = Math.sin(BANK);

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Project a point on the tilted, smoothly undulating ring (angle theta, radius r) into 2D view coordinates. */
function ringPoint(theta: number, r: number, tilt: number, wave: number, wavePhase: number, yOff: number): Vec2 {
  const bx = Math.cos(theta) * r;
  // Gentle 1-cycle heave plus subtle 2-cycle ripple so the tilted ellipse rises and falls smoothly without pinching.
  const heave = wave * (0.65 * Math.sin(theta + wavePhase) + 0.35 * Math.sin(theta * 2 + wavePhase * 1.3));
  const by = Math.sin(theta) * r * tilt + heave + yOff;
  return [bx * BANK_COS - by * BANK_SIN, bx * BANK_SIN + by * BANK_COS];
}

/** The same ring point in space: the far half of the ring lies away from the viewer, the near half toward them. */
function ringPoint3(theta: number, r: number, tilt: number, wave: number, wavePhase: number, yOff: number): Vec3 {
  const [x, y] = ringPoint(theta, r, tilt, wave, wavePhase, yOff);
  return [x, y, ringDepth(theta, r, tilt)];
}

function ringDepth(theta: number, r: number, tilt: number): number {
  return -Math.sin(theta) * r * Math.sqrt(Math.max(0, 1 - tilt * tilt));
}

/** Shared builder for normal and reduced-motion (`calm`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const leafCount = Math.round(fx.p.leaves);
  const turns = Math.round(fx.p.speed);
  const tilt = fx.p.tilt;
  const wave = fx.p.wave;
  const lSize = fx.p.leafSize;
  const windW = fx.p.windWidth;
  const strayRate = fx.p.strays;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  // A lens needs enough width to catch a full art pixel as it turns edge-on.
  const sizeWeight = lSize * (soft ? 1.85 : fx.look.theme.pixel > 0 ? 1.56 : 1.3);

  // Angular velocity in radians per second: whole turns per 2 s period so loops join with zero seam.
  const spinTurns = calm ? Math.sign(turns) * Math.min(1, Math.abs(turns)) : turns;
  const dirSign = spinTurns < 0 ? -1 : 1;

  // Keep highlights crisp on both dark and light backgrounds (where neon turns 'core' deep blue).
  const hot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.primary) ? 'core' : 'primary';
  const leafHot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.good) ? 'core' : 'good';

  // The vortex is banked in view space. Keep its leaves on the same path as
  // the wind ribbons and let loose leaves inherit the game's full forces.
  const green: Role = fx.recoloured('leaves') ? 'primary' : 'good';
  const blossom: Role = fx.recoloured('petals') ? 'secondary' : 'accent';
  const air: Role = fx.recoloured('breeze') ? 'accent' : hot;

  // Standing ring particles hand off smoothly to the outward stop burst over the first 0.16 of release.
  const handoffClose = { size: keys([0, 1], [0.16, 0]), alpha: keys([0, 1], [0.16, 1], [0.2, 0]) };
  const strayClose = { size: keys([0, 1], [0.55, 0]) };
  const stopShrink = keys([0, 0.72], [0.16, 1], [0.76, 0.88], [1, 0]);

  // ---- 1. Streaks of wind winding between the leaves (3 smooth helical ribbons)

  if (windW > 0) {
    const basePhi = fx.rand.next() * TAU;
    const ribbonClose = {
      size: keys([0, 1], [0.18, 1.15], [0.48, 0]),
      alpha: keys([0, 1], [0.48, 1], [0.52, 0]),
    };
    const bands = [
      { rMul: 0.86, yOff: -0.22, phi: 0, arc: 2.5, wMul: 0.88, col: ['secondary', 'primary', hot] as readonly Role[] },
      { rMul: 1.0, yOff: 0.0, phi: 2.1, arc: 2.9, wMul: 1.1, col: ['primary', hot, 'good'] as readonly Role[] },
      { rMul: 1.14, yOff: 0.22, phi: 4.2, arc: 2.4, wMul: 0.84, col: ['good', 'primary', hot] as readonly Role[] },
    ];
    for (let i = 0; i < bands.length; i += 1) {
      const b = bands[i];
      if (b) {
        const w = (soft ? 0.125 : 0.105) * windW * b.wMul;
        fx.ribbon({
          name: 'wind',
          dur: PERIOD,
          segments: 34,
          path: (s, u) => {
            const headAngle = basePhi + b.phi + (u * spinTurns) * TAU;
            const theta = headAngle + (s - 0.5) * b.arc * dirSign;
            return ringPoint3(theta, R * b.rMul, tilt, wave * 0.78, basePhi + b.phi * 0.6, b.yOff);
          },
          width: w,
          taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.75,
          color: fx.recoloured('wind') ? ['secondary', 'accent', 'accent'] : b.col,
          alpha: flat ? 1 : 0.56,
          glow: soft ? 0.85 : 0.12,
          close: ribbonClose,
        });
      }
    }
  }

  // ---- 2. Each leaf is a curved, tapering strip. The broad face rolls
  // edge-on and opens again a whole number of times per turn of the clock.
  const leafTotal = Math.max(4, Math.round(leafCount * Math.sqrt(n) * (calm ? 0.72 : 1)));
  const breezeTotal = Math.round((6 + leafTotal * 0.32) * (calm ? 0.6 : 1));
  const crown = fx.rand.angle();
  const scatter: SpritesSpec[] = [];
  for (let i = 0; i < leafTotal + breezeTotal; i++) {
    const mote = i >= leafTotal;
    const petal = !mote && i % 3 === 1;
    const part = mote ? 'breeze' : petal ? 'petals' : 'leaves';
    const phase = crown + TAU * ((mote ? i - leafTotal : i) + fx.rand.range(-0.4, 0.4)) / (mote ? breezeTotal : leafTotal);
    const radius = R * fx.rand.range(0.84, 1.16);
    const heave = fx.rand.angle();
    const yOff = fx.rand.range(-0.18, 0.18);
    const flip = fx.rand.angle();
    const rolls = calm ? 1 : 2 + fx.rand.int(3);
    const length = mote ? (soft ? 0.2 : 0.13) : sizeWeight * fx.rand.range(0.29, 0.45) * (petal ? 0.82 : 1);
    const ink = mote ? air : petal ? blossom : green;
    const tip = fx.recoloured(part) ? ink : mote ? 'primary' : petal ? hot : leafHot;
    fx.ribbon({
      name: part, dur: PERIOD, segments: mote ? 2 : 4,
      path: (s, u) => {
        const angle = phase + TAU * spinTurns * u;
        const pos = ringPoint3(angle, radius, tilt, wave, heave, yOff);
        const turn = flip + u * TAU * rolls;
        const yaw = angle + (calm ? 0.16 : 0.88) * Math.sin(turn) + heave;
        const dx = Math.cos(yaw), dy = Math.sin(yaw);
        const along = (s - 0.5) * length;
        const bend = mote ? 0 : length * s * (1 - s) * 0.44 * Math.cos(turn);
        // Each leaf also lies along the ring's own tangent in depth as it rolls.
        return [pos[0] + dx * along - dy * bend, pos[1] + dy * along + dx * bend,
          pos[2] - Math.cos(angle) * along * 0.8 + bend * Math.sin(turn)];
      },
      width: u => length * (mote ? 0.94 : 0.52) * (calm ? 0.88 : 0.46 + 0.54 * Math.abs(Math.cos(flip + TAU * rolls * u))),
      taper: s => Math.sin(s * Math.PI) ** 0.72,
      color: [ink, ink, tip],
      alpha: soft ? 0.96 : 1,
      glow: soft ? (petal || mote ? 0.86 : 0.66) : 0.12,
      close: handoffClose,
    });

    // Release on the same ellipse as the standing band. Spread the launch
    // points around it so even a stop between turns has a continuous outline.
    if (!mote) {
      const start = ringPoint(phase, radius, tilt, wave, heave, yOff);
      const startZ = ringDepth(phase, radius, tilt);
      scatter.push({
        name: part, when: 'stop', sprite: 'petal', count: 1,
        life: [0.32, 0.46], from: { shape: 'point', at: start },
        depthOffset: p => startZ * (1 + 1.2 * p.u),
        dir: Math.atan2(start[1], start[0]), spread: 0.4,
        speed: calm ? [1.2, 2] : [2, 3.3], drag: 2.6, gravity: petal ? 1.35 : 1.5,
        size: 0.4 * length, aspect: [1.35, 1.9], rot: [0, TAU],
        spin: calm ? [-2, 2] : [-12, 12],
        sizeOver: stopShrink, alphaOver: fade(0.03, 0),
        wobble: calm ? undefined : { amp: 0.1, freq: 3.4 },
        color: [ink, ink, tip], glow: soft ? 0.76 : 0.12,
      });
    }
  }

  // Keep the airborne pass together above the bank of leaves.
  for (const burst of scatter) fx.sprites(burst);

  // ---- 3. Stray leaves detach at different times along the outer edge.
  if (strayRate > 0) {
    const streams = Math.max(1, Math.min(8, Math.round(strayRate * n)));
    for (let i = 0; i < streams; i++) {
      const theta = crown + TAU * i / streams;
      const start = ringPoint(theta, R * 1.04, tilt, wave, crown, 0);
      const startZ = ringDepth(theta, R * 1.04, tilt);
      fx.sprites({
        name: 'strays', sprite: 'petal', at: fx.rand.range(0, 0.6),
        rate: strayRate * n / streams, life: [0.65, 1],
        from: { shape: 'point', at: start },
        depthOffset: p => startZ * (1 + 0.8 * p.u) + (p.r[3] - 0.5) * 0.6 * R * p.u,
        dir: Math.atan2(start[1], start[0]) + dirSign * 0.62, spread: 0.72,
        speed: [1, 1.95], drag: 1.7, gravity: 1.35,
        size: [0.1 * sizeWeight, 0.155 * sizeWeight], aspect: [1.5, 2.15],
        rot: [0, TAU], spin: calm ? [-2, 2] : [-9.5, 9.5],
        sizeOver: keys([0, 0.3], [0.16, 1], [0.78, 0.9], [1, 0]),
        alphaOver: fade(0.08, 0.25),
        wobble: calm ? undefined : { amp: 0.14, freq: 2.6 },
        color: fx.recoloured('strays') ? ['primary', 'secondary', 'accent'] : ['good', 'primary', 'accent'],
        glow: soft ? 0.78 : 0.12, close: strayClose,
      });
    }
  }

  // ---- 4. Soft breeze light around the origin

  fx.light({
    name: 'light',
    pos: [0, 0],
    color: 'good',
    intensity: (u) => 0.48 + 0.14 * (calm ? 0 : Math.sin(u * TAU * 2)),
    radius: R * 1.9 + 0.8,
    close: { alpha: fall(0, ease.out) },
  });

  // ---- Sound & camera feel

  fx.sound('whoosh', { volume: 0.55, pitch: 1.05 });
  fx.sound('rain', { loop: true, volume: 0.28, pitch: 1.38 });
  fx.sound('whoosh', { when: 'stop', volume: 0.62, pitch: 1.24 });
  fx.sound('sparkle', { when: 'stop', at: 0.08, volume: 0.34, pitch: 1.15 });
  if (!calm) {
    fx.feel({ shake: 0.025 });
    fx.feel({ when: 'stop', shake: 0.04 });
  }
}

export default defineEffect({
  id: 'nature.leaf-swirl',
  title: 'Leaf storm',
  category: 'nature',
  use: 'A caster or target is ringed by a whirling storm of leaves, petals and wind streaks that flies apart outward when stopped. Play it centred on the character and stop it when the storm ends.',
  find: {
    en: ['leaf storm', 'leaf swirl', 'whirling leaves', 'petals', 'sakura', 'nature magic', 'wind leaves', 'druid', 'blossom swirl', 'leaf ring'],
    zh: ['落叶风暴', '飞叶漩涡', '花瓣旋风', '自然魔法', '落叶环绕', '樱花旋风'],
  },
  events: [],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.08,
  extent: 2.65,
  extentMax: 4.5,
  params: {
    radius: { default: 1.5, min: 0.75, max: 2.6, about: 'Radius of the tilted leaf ring around the origin, in units; 1.5 circles a character cleanly.' },
    leaves: { default: 24, min: 6, max: 56, about: 'Number of leaves and petals circling in the ring.' },
    speed: {
      default: 1, min: -2, max: 2,
      about: 'Full turns the ring spins every 2 s; negative spins the other way, 0 holds a calm hover. Rounded to a whole number so the loop has no seam.',
    },
    tilt: { default: 0.48, min: 0.24, max: 0.85, about: 'Perspective tilt of the ring: 0.24 is steep and edge-on, 0.85 nearly round.' },
    wave: { default: 0.32, min: 0, max: 0.75, about: 'How high and low the leaves and wind streaks rise and fall as they circle, in units.' },
    leafSize: { default: 1, min: 0.55, max: 1.8, about: 'Size of the swirling leaves, petals and stray leaves.' },
    windWidth: { default: 1, min: 0, max: 2.2, about: 'Thickness of the wind streaks weaving between the leaves; 0 leaves bare leaves.' },
    strays: { default: 8, min: 0, max: 24, about: 'Loose leaves per second breaking off the ring and blowing away. Use 0 for none.' },
  },
  variants: {
    sakura: {
      about: 'A cherry blossom flurry: soft pink and white petals spinning in a wider, gently undulating ring with delicate wind ribbons.',
      colors: ['#ff8ec4', '#d9488b', '#fff0f7'],
      params: { radius: 1.8, leaves: 36, wave: 0.45, windWidth: 0.6, strays: 16 },
    },
    autumn: {
      about: 'A blustery autumn gale: warm russet, amber and gold leaves whirling fast in a steeper ring with bold wind streaks and breeze.',
      colors: ['#ff7b1c', '#9e2a0b', '#ffd147'],
      params: { leaves: 30, speed: 2, tilt: 0.36, leafSize: 1.25, windWidth: 1.6, strays: 14 },
      wind: 2.5,
    },
    cyclone: {
      about: 'A tight razor-leaf vortex: fast reverse-spinning emerald blades with thick wind bands and stronger outward scatter.',
      colors: ['#45e87c', '#0f6b3a', '#d8ff9c'],
      params: { radius: 1.15, leaves: 44, speed: -2, tilt: 0.34, windWidth: 1.9, wave: 0.5 },
      speed: 1.25,
      shake: 1.6,
    },
    breeze: {
      about: 'A gentle woodland drift: wide, calm ring with sparse slow leaves, soft floating strays and no wind streaks.',
      params: { radius: 1.9, leaves: 12, tilt: 0.62, wave: 0.2, windWidth: 0, strays: 6 },
      parts: { wind: { off: true } },
      speed: 0.65,
      volume: 0.6,
      shake: 0,
    },
    wither: {
      about: 'A cursed dark bramble swirl: deep violet-crimson dead leaves in a steep, choppy ring with no bright petals.',
      colors: ['#8c3bff', '#330d59', '#ff4d88'],
      params: { leaves: 28, tilt: 0.32, leafSize: 1.35, wave: 0.55, windWidth: 1.3, strays: 10 },
      parts: { petals: { off: true } },
      pitch: 0.82,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
