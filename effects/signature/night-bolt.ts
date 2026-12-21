import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { nightBand, nightSpear } from '../../shapes/night-bolt.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'bandWidth' | 'refillTime' | 'reach' | 'boltSpeed' | 'stars' | 'rimWidth' | 'wakeSparks' | 'jagged';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Both normal and reduced-motion versions share one builder so they stay in sync. */
function nightBolt(fx: Fx<Param>, calm: boolean): void {
  const { reach, bandWidth: bandW, refillTime: refill } = fx.p as Record<Param, number>;
  const height = 1.6;
  const slope = 0.19;
  const depth = (x: number) => -slope * x;
  const facing = [slope, 0, 1] as const;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const g = flat ? 0 : 1;

  // Bolt transit time across the view along +x; dark band stays open briefly then refills over `refillTime`.
  const flight = Math.min(0.45, (calm ? 0.36 : 0.22) / fx.p.boltSpeed);
  const bandDur = Math.min(fx.duration - 0.1, flight + refill);
  const cutFrac = flight / bandDur;
  const holdFrac = Math.min(0.9, cutFrac + 0.05);

  const bandRecol = fx.recoloured('band');
  const boltRecol = fx.recoloured('bolt');

  // 1. Erased band of darkness: unzips right behind the shooting bolt along +x, blanking the scene behind it
  //    (glow: 0) to the dark role, then slowly refills inward from its far edges with ragged starry erosion.
  //    Quad half-width = reach / (2 * 0.88) so uv.x = -0.88 lands on origin 0 and +0.88 lands on `reach`.
  const bandQuadW = reach / 1.76;
  const bandQuadH = Math.max(0.7, bandW * 1.4);
  const bandHFrac = Math.min(0.78, bandW / bandQuadH);
  const rimUV = (0.095 * fx.p.rimWidth) / Math.max(0.65, Math.sqrt(bandW));

  fx.shape(nightBand, {
    name: 'band', dur: bandDur, pos: [reach * 0.5, height, depth(reach * 0.5)], facing, size: [bandQuadW, bandQuadH],
    color: bandRecol ? 'secondary' : 'dark',
    color2: bandRecol ? 'primary' : 'secondary',
    color3: bandRecol ? 'accent' : 'primary',
    alpha: 1, glow: 0,
    p: {
      cut: (u) => ease.outCubic(Math.min(1, u / Math.max(0.02, cutFrac))),
      refill: (u) => (u <= holdFrac ? 0 : ease.inOut(Math.min(1, (u - holdFrac) / Math.max(0.05, 0.96 - holdFrac)))),
      bandH: bandHFrac,
      rim: rimUV,
      jagged: calm ? fx.p.jagged * 0.25 : fx.p.jagged,
      recol: bandRecol ? 1 : 0,
      bloom: soft ? 1 : 0,
    },
  });

  // 2. Luminous healing rift borders: two sleek ribbons hugging the exact spindle-tapered top and bottom
  //    edges of the void cut as it unzips and closes inward, ending cleanly by width (no alpha fade).
  if (fx.p.rimWidth > 0.05) {
    const edgeDur = bandDur * 0.95;
    const edgeCut = Math.min(0.5, flight / edgeDur);
    const edgeHold = Math.min(0.9, edgeCut + 0.05);
    for (let side = -1; side <= 1; side += 2) {
      fx.ribbon({
        name: 'edges', at: 0.01, dur: edgeDur,
        path: (s, u) => {
          const r = u <= edgeHold ? 0 : ease.inOut(Math.min(1, (u - edgeHold) / Math.max(0.05, 0.95 - edgeHold)));
          const rem = Math.max(0, 1 - r);
          const pull = 0.125 * reach * r * r;
          const x = pull + s * (reach - pull * 1.85);
          const spindle = Math.pow(Math.max(Math.sin(s * Math.PI), 0.0001), 0.38);
          const wave = calm ? 0 : Math.sin(s * 13 + u * 7 * side) * 0.04 * bandW * fx.p.jagged * rem * spindle;
          const y = side * bandW * 0.98 * rem * spindle + wave;
          return [x, height + y, depth(x) + 0.1 * rem * spindle * bandW];
        },
        head: (u) => ease.outCubic(Math.min(1, u / Math.max(0.02, edgeCut))),
        tail: keys([0, 0], [0.85, 0], [1, 0.35]),
        width: (u) => {
          const r = u <= edgeHold ? 0 : ease.inOut(Math.min(1, (u - edgeHold) / Math.max(0.05, 0.96 - edgeHold)));
          return Math.max(0, 0.1 * fx.p.rimWidth * (1 - r) * (u > 0.94 ? Math.max(0, (1 - u) / 0.06) : 1));
        },
        taper: (s) => Math.sin(s * Math.PI) * 0.82 + 0.18,
        color: ['accent', 'accent', 'primary'],
        alpha: 1, glow: flat ? 0 : 0.95, segments: 24,
      });
    }
  }

  // 3. Muzzle cast snap at origin [0, 0]: a crisp flash and shock ring where the bolt launches.
  if (!calm) {
    if (soft) {
      fx.shape(glow, {
        name: 'muzzle', dur: 0.18, pos: [0, height, 0], size: ramp(0.6 * k, 1.25 * k, ease.outExpo),
        color: 'accent', color2: 'core', alpha: fall(0.2, ease.out), glow: 1, p: { power: 1.8 },
      });
    }
    fx.shape(burst, {
      name: 'muzzle', dur: 0.16, pos: [0, height, 0], rot: fx.rand.angle(),
      size: flat ? keys([0, 0.3 * k], [0.25, 0.9 * k], [0.75, 0.45 * k], [1, 0]) : ramp(0.35 * k, 0.98 * k, ease.outExpo),
      color: 'accent', color2: 'core', alpha: flat ? 1 : fall(0.25, ease.out), glow: flat ? 0 : 0.95,
      p: { spikes: 6, sharp: 2.1, inner: 0.22, jitter: 0.35 },
    });
  }
  if (flat) {
    fx.shape(solidRing, {
      name: 'muzzle', dur: 0.24, pos: [0, height, 0], size: 1.0 * k,
      color: 'accent', color2: 'primary', alpha: 1, glow: 0,
      p: { radius: ramp(0.15, 0.92, ease.outCubic), width: ramp(0.18, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'muzzle', dur: 0.24, pos: [0, height, 0], size: 1.1 * k,
      color: 'accent', color2: 'core', alpha: fall(0.2, ease.out), glow: 0.9,
      p: { radius: ramp(0.15, 0.92, ease.outCubic), width: ramp(0.16, 0.02, ease.out) },
    });
  }

  // 4. The bolt itself: a razor-sharp dark streak + spearhead shooting from origin along +x across the view.
  const boltDur = flight + 0.08;
  fx.ribbon({
    name: 'bolt', dur: boltDur,
    path: (s) => [s * reach, height, depth(s * reach)],
    head: (u) => ease.outCubic(Math.min(1, u / (flight / boltDur))),
    tail: (u) => ease.in(Math.max(0, (u - 0.12) / 0.88)),
    width: keys([0, 0.3 * Math.sqrt(bandW)], [0.32, 0.38 * Math.sqrt(bandW)], [0.84, 0.11 * Math.sqrt(bandW)], [1, 0]),
    taper: (s) => 0.18 + 0.82 * Math.sin(s * Math.PI),
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: 1, glow: flat ? 0 : 0.95, segments: 20,
  });
  fx.shape(nightSpear, {
    name: 'bolt', dur: flight + 0.05,
    facing, pos: (u) => {
      const x = ease.outCubic(Math.min(1, u / (flight / (flight + 0.05)))) * reach;
      return [x, height, depth(x)];
    },
    size: [1.3 * Math.sqrt(bandW), 0.46 * Math.sqrt(bandW)],
    color: boltRecol ? 'secondary' : 'dark', color2: 'accent', color3: 'core',
    alpha: 1, glow: 0,
    p: {
      scale: keys([0, 0.72], [0.14, 1], [0.78, 1], [1, 0]),
      recol: boltRecol ? 1 : 0,
      bloom: soft ? 1 : 0,
    },
  });

  // 5. Sharp shearing sparks peeled off the bolt's cutting path, arcing under real gravity.
  if (fx.p.wakeSparks >= 1) {
    fx.sprites({
      name: 'wake', sprite: 'spark', at: 0.01, count: fx.p.wakeSparks * n, emit: flight,
      life: [0.24, 0.46], from: { shape: 'line', from: [0.25, height], to: [reach * 0.95, height] },
      depthOffset: p => depth(p.x) + (p.r[3] - 0.5) * bandW * p.u,
      dir: 0, spread: 2.3, speed: calm ? [0.9, 2.0] : [2.0, 4.4], drag: 3.2, gravity: calm ? 1.1 : 2.6,
      size: [0.075, 0.125], aspect: [2.5, 4.4],
      sizeOver: flat ? keys([0, 0.9], [0.2, 1], [0.7, 0.65], [1, 0]) : fall(0.3),
      alphaOver: flat ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'], glow: g,
    });
  }

  // 6. Returning starlight: crisp points of light drifting in from the far top and bottom edges of the erased
  //    gap as it refills, twinkling like stars returning to the night sky. Real gravity pulls top stars down
  //    and buoyant negative gravity lifts bottom stars up into the gap so Styling.gravity and wind act cleanly.
  if (fx.p.stars >= 1) {
    const starStart = flight * 0.9;
    const starSpan = Math.max(0.35, Math.min(refill * 0.76, fx.duration - starStart - 0.56));
    const starLifeMax = Math.max(0.38, Math.min(0.86, fx.duration - starStart - starSpan - 0.06));
    const starLifeMin = Math.max(0.26, starLifeMax * 0.58);
    const halfStars = fx.p.stars * 0.5 * n;
    const starSizeOver = keys([0, 0.2], [0.2, 1.05], [0.46, 0.65], [0.72, 1.12], [0.92, 0.38], [1, 0]);
    const starAlphaOver = flat ? undefined : fade(0.14, 0.32);
    const flareMin = soft ? 0.16 : 0.115;
    const flareMax = soft ? 0.27 : 0.195;
    const moteMin = soft ? 0.105 : 0.08;
    const moteMax = soft ? 0.17 : 0.135;

    for (let side = -1; side <= 1; side += 2) {
      // Bright twinkling star points pouring inward from the far edges across the healing swath.
      fx.sprites({
        name: 'stars', sprite: 'flare', at: starStart, count: halfStars * 0.58, emit: starSpan,
        life: [starLifeMin, starLifeMax],
        depthOffset: p => depth(p.x) + (p.r[3] - 0.5) * bandW * (1 - p.u),
        from: { shape: 'box', w: reach * 0.9, h: bandW * 0.44, at: [reach * 0.5, height + side * bandW * 0.88] },
        dir: side > 0 ? DOWN : UP, spread: 0.7,
        speed: calm ? [0.55 * bandW, 1.1 * bandW] : [0.9 * bandW, 1.85 * bandW],
        gravity: side * (calm ? 0.7 : 1.4) * bandW, drag: 1.55,
        size: [flareMin, flareMax], sizeOver: starSizeOver, alphaOver: starAlphaOver,
        rot: [0, 1.57], spin: calm ? 0 : [-1.1, 1.1],
        wobble: calm ? undefined : { amp: 0.08, freq: 2.5 },
        color: ['accent', 'accent', 'core'], glow: g,
      });
      // Finer starlight dust drifting inward alongside the star glints to refill the darkened band.
      fx.sprites({
        name: 'stars', sprite: 'mote', at: starStart + 0.05, count: halfStars * 0.42, emit: starSpan,
        life: [starLifeMin, starLifeMax],
        depthOffset: p => depth(p.x) + (p.r[3] - 0.5) * bandW * (1 - p.u),
        from: { shape: 'box', w: reach * 0.92, h: bandW * 0.4, at: [reach * 0.5, height + side * bandW * 0.82] },
        dir: side > 0 ? DOWN : UP, spread: 0.9,
        speed: calm ? [0.6 * bandW, 1.2 * bandW] : [1.0 * bandW, 2.0 * bandW],
        gravity: side * (calm ? 0.6 : 1.25) * bandW, drag: 1.45,
        size: [moteMin, moteMax], sizeOver: keys([0, 0.3], [0.2, 1], [0.75, 0.8], [1, 0]), alphaOver: starAlphaOver,
        color: ['accent', 'accent', 'primary'], glow: g,
      });
    }
  }

  // 7. Dynamic light: sharp cast flash at origin followed by returning starlight glow along the rift.
  fx.light({
    name: 'light', dur: Math.min(fx.duration - 0.06, bandDur), pos: [reach * 0.42, height], color: 'primary',
    intensity: calm
      ? keys([0, 0.4], [0.2, 1.1], [0.7, 0.7], [1, 0])
      : keys([0, 1.8], [0.12, 1.2], [0.55, 0.85], [0.88, 0.45], [1, 0]),
    radius: reach * 0.65,
  });

  if (!calm) {
    fx.feel({ shake: 0.22, zoom: 0.025 });
  }
  fx.sound('shoot', { pitch: 0.72, volume: 0.85 });
  fx.sound('sweep', { at: 0.04, pitch: 0.65, volume: 0.7 });
  fx.sound('sparkle', { at: Math.min(fx.duration - 0.25, flight + refill * 0.35), pitch: 1.25, volume: 0.45 });
}

export default defineEffect({
  id: 'signature.night-bolt',
  title: 'Bolt of night',
  category: 'signature',
  use: 'A bolt of darkness shoots along +x, blanking a band of the scene to night behind it before returning starlight slowly refills the gap from its far edges.',
  find: {
    en: ['bolt of night', 'night bolt', 'dark bolt', 'void cut', 'erase beam', 'starlight refill', 'shadow streak', 'eclipse bolt', 'darkness slash'],
    zh: ['暗夜箭', '黑夜光束', '虚空切割', '抹除弹', '星光归位', '暗影射束'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 2.3,
  extent: 4.5,
  kind: 'trace', objects: [],
  center: [3.5, 1.6],
  extentMax: 7.7,
  elemental: true,
  source: 'projectiles/bolt-made-of-night',
  params: {
    bandWidth: { default: 1.05, min: 0.45, max: 1.9, about: 'Half-width of the erased dark band cut behind the bolt, in units.' },
    refillTime: { default: 1.9, min: 0.75, max: 2.0, about: 'Seconds the erased dark gap takes to refill inward from its far edges with returning stars.' },
    reach: { default: 7.2, min: 5.0, max: 10.0, about: 'Distance along +x the bolt shoots across the view, in units.' },
    boltSpeed: { default: 1, min: 0.5, max: 2.0, about: 'Speed of the sharp dark streak: 0.5 is a heavy sweeping cut, 2 an instant lance.' },
    stars: { default: 64, min: 0, max: 110, about: 'Number of tiny starlight points drifting in from the far edges as the gap refills; 0 for none.' },
    rimWidth: { default: 1, min: 0, max: 2.2, about: 'Thickness of the glowing rift border framing the erased dark band; 0 for none.' },
    wakeSparks: { default: 18, min: 0, max: 44, about: 'Number of sharp sparks sheared off the bolt as it rips through the picture; 0 for none.' },
    jagged: { default: 1, min: 0.2, max: 2.0, about: 'How ragged and starry-eroded the healing edges of the dark band look as they close in.' },
  },
  variants: {
    eclipse: {
      about: 'A broad solar-eclipse cut: a wide band of night with a blazing gold corona rim and slow returning golden stars.',
      colors: ['#ffd24a', '#5c2b99', '#fff2a6'],
      params: { bandWidth: 1.65, refillTime: 2.0, rimWidth: 1.6, stars: 84 },
    },
    razor: {
      about: 'A narrow surgical void slice: a fast thin dark streak that cuts cleanly and heals quickly with few stars.',
      params: { bandWidth: 0.5, refillTime: 0.85, boltSpeed: 1.8, jagged: 0.35, stars: 26, rimWidth: 0.7 },
    },
    starfall: {
      about: 'A celestial rift: pale cyan and magenta starlight flooding back into a ragged indigo cut.',
      colors: ['#4be8ff', '#4b2cff', '#ff5ce1'],
      params: { stars: 105, jagged: 1.7, bandWidth: 1.35, wakeSparks: 30 },
    },
    abyss: {
      about: 'A silent void erasure: a thick, slow crimson-edged tear with no shear sparks and a wide eerie darkness.',
      colors: ['#ff3b6b', '#4d0a2a', '#ff9ec4'],
      speed: 0.8,
      params: { bandWidth: 1.55, wakeSparks: 0, rimWidth: 0.55, stars: 34 },
    },
    novaCut: {
      about: 'A bright emerald rift slice: wide luminous borders and a crisp spray of sparks shearing off a fast long cut.',
      colors: ['#3dff9c', '#0e6b5e', '#d9ff5c'],
      params: { rimWidth: 2.0, wakeSparks: 40, boltSpeed: 1.5, reach: 9.2 },
    },
  },
  build(fx) {
    nightBolt(fx, false);
  },
  reduced(fx) {
    nightBolt(fx, true);
  },
});
