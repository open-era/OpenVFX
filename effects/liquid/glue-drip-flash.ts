import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { glueFlash, glueSplat } from '../../shapes/glue-drip-flash.ts';

type Params = 'drips' | 'dropSize' | 'fallHeight' | 'fallSpeed' | 'flashSize' | 'splatSize' | 'spread' | 'splash';

/** Seconds the whole play lasts. */
const D = 1.5;
/** Downward acceleration of the drips in units per second squared. */
const G = 16;
/** Seconds between one drip's release and the next. */
const RELEASE_GAP = 0.12;
const UP = Math.PI / 2;

/** Shared builder for the normal and reduced-motion versions; `calm` softens the spilled splash droplets. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { drips, dropSize, fallHeight, fallSpeed, flashSize, splatSize, spread, splash } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.min(6, Math.round(drips)));
  const soft = fx.look.edge > 0.2;

  // How strongly the game's gravity setting pulls the drops and the wind pushes them, so each impact stays timed
  // and placed where its own drop lands.
  const gm = fx.look.gravity > 0.02 ? fx.look.gravity : 1;
  const gEff = G * gm;
  const wind = fx.look.wind;

  const dropAspect = 1.25 + 0.38 * fallSpeed;
  const visK = soft ? 1.55 : 1;
  const dropAspect3 = dropAspect * (soft ? 1.2 : 1);
  const dropLife = (h: number, v0: number): number => (-v0 + Math.sqrt(v0 * v0 + 2 * gEff * Math.max(0.12, h))) / gEff;
  const splashCount = Math.round(splash * fx.intensity);
  const hop = calm ? 0.72 : 1;

  // Where each drip leaves from, scattered in a seeded spiral over the ground plane (z is real depth in 3D).
  const baseAngle = fx.rand.angle();
  const dropCount = Math.max(1, Math.round(2 * fx.intensity));

  for (let i = 0; i < n; i++) {
    const angle = baseAngle + i * 2.39996 + (fx.rand.next() - 0.5) * 0.5;
    const reach = spread * Math.sqrt((i + 0.5) / n) * (0.78 + 0.22 * fx.rand.next());
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach;
    const releaseAt = i * RELEASE_GAP;
    const H = fallHeight * (1 - 0.07 * i);
    const v0 = fallSpeed;
    const tFall = dropLife(H, v0);
    const landAt = releaseAt + tFall;
    const ix = x + 0.5 * wind * tFall * tFall;
    const iz = z;
    const splatDur = Math.max(0.14, Math.min(0.7, D - landAt - 0.02));
    const fk = flashSize * k;
    const flatAlpha = (curve: (u: number) => number): (u: number) => number => (soft ? curve : () => 1);

    // ---- 1. The viscous drip itself: released from a point in space at height H and falling under gravity.
    // Its life is exactly the fall time, so the first frame of the landing flash is the frame it reaches the floor.
    fx.field({
      name: 'drops',
      at: releaseAt,
      sprite: 'mote',
      count: dropCount,
      emit: 0,
      life: tFall,
      from3d: { shape: 'sphere', at: [x, H, z], r: Math.max(0.015, dropSize * 0.16) },
      dir: -UP,
      spread: 0.05,
      speed: [v0, v0],
      gravity: G,
      drag: 0,
      size: [dropSize * 0.76 * visK, dropSize * 1.08 * visK],
      aspect: [dropAspect3, dropAspect3 * 1.25],
      rot: 'velocity',
      sizeOver: keys([0, 0.28], [0.12, 1], [0.86, 1.04], [0.97, 0.88], [1, 0]),
      alphaOver: soft ? keys([0, 1], [0.86, 1], [1, 0]) : 1,
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.8 : 0.14,
    });

    // ---- 2. The landing flash: a sharp starburst, a soft halo and a short light, all timed to the drop's arrival.
    fx.shape(glueFlash, {
      name: 'flash',
      at: landAt,
      dur: 0.17,
      pos: [ix, 0.08],
      size: (u) => fk * 1.12 * (0.42 + 0.58 * ease.outExpo(clamp01(u / 0.5))) * (1 - ease.in(clamp01((u - 0.6) / 0.4))),
      rot: fx.rand.angle(),
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      alpha: flatAlpha(fall(0.3, ease.out)),
      glow: soft ? 0.95 : 0.2,
      p: { spikes: 7, sharp: 1.7, inner: 0.22, jitter: 0.45, reach: 0.88, halo: 1.1 },
    });
    fx.light({
      name: 'flash',
      at: landAt,
      dur: 0.22,
      pos: [ix, 0.15],
      color: 'core',
      intensity: keys([0, 0], [0.07, 1.4 + 0.4 * k], [1, 0]),
      radius: 2.6 * fk,
    });

    // ---- 3. The sticky shock ring racing out across the floor around the landing point.
    fx.shape(ring, {
      name: 'ring',
      space: 'ground',
      at: landAt,
      dur: Math.min(0.3, splatDur),
      pos: [ix, 0],
      size: (u) =>
        (splatSize * 1.05 + 0.05) * k * (0.45 + 0.55 * ease.outCubic(u)) * (1 - ease.in(clamp01((u - 0.6) / 0.4))),
      color: 'accent',
      color2: 'core',
      alpha: flatAlpha(fall(0.3, ease.out)),
      glow: soft ? 0.7 : 0.12,
      p: {
        radius: ramp(0.15, 0.9, ease.outCubic),
        width: ramp(0.18, 0.08, ease.out),
        bloom: soft ? 1 : 0.4,
      },
    });

    // ---- 4. The glue splat: a lobed sticky pool that spreads out fast, creeps, then sinks away before the end.
    const lobes = 4 + Math.round(fx.rand.next() * 3);
    const lump = 0.1 + 0.08 * fx.rand.next();
    const spike = 0.18 + 0.16 * fx.rand.next();
    const splatScale = (u: number): number => {
      const t = u * splatDur;
      const growDur = Math.max(0.035, Math.min(0.18, splatDur * 0.42));
      const endDur = Math.max(0.05, Math.min(0.16, splatDur * 0.36));
      const grow = ease.outCubic(clamp01(t / growDur));
      const creep = 0.08 * ease.out(clamp01(t / splatDur));
      const base = 0.16 + 0.84 * grow + creep;
      const end = 1 - ease.in(clamp01((t - (splatDur - endDur)) / endDur));
      return base * end;
    };
    fx.shape(glueSplat, {
      name: 'splat',
      space: 'ground',
      at: landAt,
      dur: splatDur,
      pos: [ix, 0],
      size: (u) => splatSize * k * splatScale(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.2 : 0,
      p: { radius: 0.6, lobes, lump, spike, gloss: 0.72 },
    });

    // ---- 5. Small glue droplets flung up off the landing and falling back under gravity.
    if (splashCount > 0) {
      const ds = dropSize / 0.22;
      fx.field({
        name: 'splash',
        at: landAt,
        sprite: 'mote',
        count: splashCount,
        emit: 0.02,
        life: [0.24, 0.42],
        from3d: { shape: 'box', w: 0.14 * ds, h: 0.04, d: 0.14 * ds, at: [ix, 0.05, iz] },
        dir: UP,
        spread: 2.1,
        speed: [(1.1 + 0.4 * dropSize) * hop, (2.4 + 0.6 * dropSize) * hop],
        gravity: 12,
        drag: 1.6,
        size: [0.045 * ds, 0.085 * ds],
        aspect: [1.0, 1.5],
        rot: 'velocity',
        sizeOver: keys([0, 0.45], [0.18, 1], [0.7, 0.86], [1, 0]),
        alphaOver: soft ? keys([0, 1], [0.7, 1], [1, 0]) : 1,
        color: ['core', 'primary', 'accent'],
        glow: soft ? 0.75 : 0.14,
      });
    }

    if (i === 0) {
      fx.feel({ at: landAt, shake: 0.1, hitstop: 15 });
      fx.sound('drip', { at: landAt, volume: 0.9 });
      fx.sound('splash', { at: landAt + 0.015, volume: 0.6 });
    }
  }
}

export default defineEffect({
  id: 'liquid.glue-drip-flash',
  title: 'Glue drip flash',
  category: 'liquid',
  use: 'Thick glue drips fall from above onto the floor and each landing pops a bright flash and a sticky splat. Place the origin on the floor where the drips land.',
  find: {
    en: ['glue drip flash', 'glue drips', 'viscous drip impact', 'sticky drop flash', 'glue splat', 'drip landing flash'],
    zh: ['胶水滴落闪光', '黏稠滴落', '胶水飞溅', '滴落闪光', '落地闪光'],
  },
  events: ['hit.light', 'water.splash'],
  timing: 'once',
  duration: D,
  extent: 2.2,
  extentMax: 3.8,
  center: [0, 1],
  kind: 'drops',
  objects: [],
  params: {
    drips: { default: 4, min: 2, max: 5, about: 'How many glue drips fall and land in the burst.' },
    dropSize: { default: 0.22, min: 0.12, max: 0.32, about: 'Half-width of each falling glue drop in units.' },
    fallHeight: { default: 2.1, min: 1.3, max: 2.9, about: 'Height above the floor that the drips are released from.' },
    fallSpeed: { default: 0.6, min: 0, max: 2.4, about: 'Initial downward speed of each drip in units per second.' },
    flashSize: { default: 1.15, min: 0.55, max: 1.8, about: 'Radius of the bright flash and shock ring at each landing.' },
    splatSize: { default: 0.8, min: 0.45, max: 1.35, about: 'Spread of the sticky glue splat left where each drip lands.' },
    spread: { default: 0.8, min: 0.15, max: 1.1, about: 'How far apart across the floor the drips land.' },
    splash: { default: 12, min: 0, max: 26, about: 'Small glue droplets thrown off each landing; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A heavy pour: more, bigger drops falling from higher with wide sticky splats and big flashes.',
      params: { drips: 5, dropSize: 0.22, fallHeight: 2.6, fallSpeed: 1.6, flashSize: 1.4, splatSize: 1.25, spread: 0.85, splash: 20 },
      shake: 0.18,
    },
    quick: {
      about: 'A quick light patter: six small fast drops close together with tiny flashes and splats.',
      params: { drips: 5, dropSize: 0.13, fallHeight: 1.5, fallSpeed: 2.2, flashSize: 0.75, splatSize: 0.55, spread: 0.4, splash: 6 },
      colors: ['#ffd23f', '#ff8a1f', '#fff7d6', '#ffffff'],
    },
    mini: {
      about: 'A compact version for small hits: two tiny drops close together with small flashes.',
      params: { drips: 2, dropSize: 0.13, fallHeight: 1.5, fallSpeed: 0.8, flashSize: 0.7, splatSize: 0.5, spread: 0.25, splash: 6 },
      scale: 0.9,
    },
    acid: {
      about: 'A sickly acid-green glue that lands in fewer, fatter splats with extra splash droplets.',
      colors: ['#7cff6b', '#2bd16a', '#eaff6b', '#ffffff'],
      params: { drips: 3, splash: 18, splatSize: 1.1, flashSize: 1.05 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
