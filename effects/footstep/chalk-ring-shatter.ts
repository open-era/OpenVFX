import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { bootPrint, chalkCircle } from '../../shapes/footstep-chalk-ring-shatter.ts';

export default defineEffect({
  id: 'footstep.chalk-ring-shatter',
  title: 'Chalk circle shatters underfoot',
  category: 'footstep',
  use: 'Play at the centre of a chalk circle on the ground when a boot stomps it and the ring bursts into chalk fragments and dust.',
  find: {
    en: ['footstep shatters chalk circle', 'stomp shatters chalk ring', 'boot step breaks chalk ward', 'chalk circle bursts into fragments', 'footprint breaks chalk circle'],
    zh: ['脚步踩碎粉笔圈', '踩碎粉笔圆环', '粉笔法阵碎裂', '脚印震碎粉笔圈', '地面粉笔圈碎成粉'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: 1.45,
  extent: 2.6,
  extentMax: 4.2,
  kind: 'debris',
  objects: [],
  params: {
    radius: { default: 1.5, min: 1, max: 2.15, about: 'Radius of the chalk circle in ground units.' },
    width: { default: 0.15, min: 0.085, max: 0.23, about: 'Thickness of the chalk stroke as a share of the radius.' },
    pieces: { default: 14, min: 8, max: 24, about: 'Number of arc pieces the circle breaks into.' },
    speed: { default: 2.2, min: 1.2, max: 3.2, about: 'Outward speed of the flying chalk fragments in units per second.' },
    pieceSize: { default: 0.105, min: 0.06, max: 0.14, about: 'Half-width of each chalk fragment in units.' },
    dust: { default: 24, min: 8, max: 42, about: 'Number of chalk dust puffs kicked up.' },
    powder: { default: 46, min: 18, max: 90, about: 'Number of fine chalk grains thrown out.' },
    hold: { default: 0.06, min: 0.02, max: 0.14, about: 'Seconds the circle stays whole under the boot before it breaks apart.' },
  },
  variants: {
    lightStep: { about: 'A small, gentle circle breaks into a few slow fragments with hardly any dust.', speed: 0.86, params: { radius: 1.05, width: 0.11, pieces: 9, speed: 1.45, pieceSize: 0.075, dust: 8, powder: 18, hold: 0.04 } },
    dustBurst: { about: 'A wide, pale circle erupts into a heavy cloud of fragments and powder.', colors: ['#fff4d6', '#d9b07a', '#ffcf5c'], params: { radius: 1.85, width: 0.21, pieces: 22, speed: 3.1, pieceSize: 0.13, dust: 40, powder: 86, hold: 0.02 } },
    gildedWard: { about: 'A golden ward holds for a beat, then cracks into bright glinting pieces.', colors: ['#ffd76a', '#b0762a', '#fff6c8'], speed: 1.05, params: { radius: 1.65, width: 0.18, pieces: 18, speed: 2.0, pieceSize: 0.115, dust: 16, powder: 40, hold: 0.12 } },
  },
  build(fx) {
    const { radius, width, pieces, speed, pieceSize, dust, powder, hold } = fx.p as Record<
      'radius' | 'width' | 'pieces' | 'speed' | 'pieceSize' | 'dust' | 'powder' | 'hold', number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const soft = fx.look.edge > 0.2;
    const boost = soft ? 1.9 : 1;
    const seed = fx.rand.range(0.2, 5.8);
    const piecesN = Math.max(6, Math.round(pieces));
    const breakDur = 0.44;
    const ringDur = hold + breakDur;
    const openOf = (u: number) => clamp01((u * ringDur - hold) / breakDur);
    const shatterAt = hold + 0.012;

    // 1. The chalk circle itself: whole under the boot, then its arcs open, slide apart and crumble.
    fx.shape(chalkCircle, {
      name: 'chalkRing', space: 'ground', dur: ringDur, size: 1.38 * R,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { width, grain: 1, seed, break: openOf, pieces: piecesN, slide: 0.2 },
    });

    // 2. The boot impression pressed into the chalk at the centre, eroding from the heel to nothing.
    const ta = fx.rand.range(0, TAU);
    const tr = R * 0.12;
    const treadSize = 0.42 * Math.sqrt(R / 1.5);
    fx.shape(bootPrint, {
      name: 'tread', space: 'ground', pos: [Math.cos(ta) * tr, Math.sin(ta) * tr], rot: ta + Math.PI / 2, dur: 0.66,
      size: (u) => treadSize * (0.82 + 0.18 * ease.outCubic(clamp01(u * 0.66 / 0.07))),
      color: 'core', color2: 'accent', color3: 'secondary', glow: soft ? 0.14 : 0,
      p: { seed, grain: 1, wear: (u) => ease.in(clamp01((u - 0.2) / 0.8)) },
    });

    // 3. Stomp: a quick low shock ring and soft flash at the point the foot lands.
    fx.shape(ring, {
      name: 'stomp', space: 'ground', dur: 0.3, size: 1.02 * R,
      color: 'primary', color2: 'secondary', glow: soft ? 0.75 : 0.15,
      alpha: keys([0, 1], [0.5, 1], [1, 0]),
      p: { radius: ramp(0.1, 0.82, ease.outCubic), width: ramp(0.16, 0.02, ease.out) },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'stomp', space: 'ground', dur: 0.16, size: 0.45 * R,
        color: 'core', color2: 'primary', glow: 0.9, alpha: ramp(0.6, 0, ease.out), p: { power: 2.2 },
      });
    }

    // 4. Chalk dust billowing off the broken line and a small puff under the sole.
    fx.sprites({
      name: 'dust', space: 'ground', at: hold * 0.4, emit: hold * 0.6 + 0.12,
      sprite: 'puff', count: Math.max(4, Math.round(dust * fx.intensity)),
      from: { shape: 'ring', r: R },
      speed: [0.5, 1.35], drag: 2.4, gravity: -0.28,
      life: [0.46, 1.1], size: [0.14 * k, 0.3 * k], sizeOver: (u) => 0.5 + 0.9 * u,
      alpha: 1, alphaOver: keys([0, 0.85], [0.25, 1], [0.72, 0.9], [1, 0]),
      color: ['core', 'secondary', 'accent'], glow: soft ? 0.75 : 0,
    });
    fx.sprites({
      name: 'dust', space: 'ground', at: 0, emit: 0.05,
      sprite: 'puff', count: Math.max(2, Math.round(dust * 0.28 * fx.intensity)),
      from: { shape: 'disc', r: 0.14 * R },
      speed: [0.4, 1.15], drag: 2.8, gravity: -0.2,
      life: [0.4, 0.9], size: [0.11 * k, 0.22 * k], sizeOver: (u) => 0.5 + 0.85 * u,
      alpha: 1, alphaOver: keys([0, 0.85], [0.25, 1], [0.7, 0.9], [1, 0]),
      color: ['core', 'secondary', 'accent'], glow: soft ? 0.75 : 0,
    });

    // 5. Fine chalk grains thrown out from the ring.
    fx.sprites({
      name: 'powder', space: 'ground', at: 0, emit: hold * 0.5 + 0.06,
      sprite: 'mote', count: Math.max(6, Math.round(powder * fx.intensity)),
      from: { shape: 'ring', r: R },
      speed: [0.75, speed * 1.05], drag: 3.4, gravity: 1.7,
      life: [0.28, 0.76], size: [0.045 * boost * k, 0.095 * boost * k], sizeOver: (u) => 1 - 0.5 * u,
      alphaOver: keys([0, 1], [0.5, 1], [1, 0]), color: ['core', 'accent', 'secondary', 'primary'], glow: soft ? 0.45 : 0,
    });

    // 6. The broken arc fragments bursting outward and tumbling away.
    fx.sprites({
      name: 'fragments', space: 'ground', at: shatterAt, emit: 0.06,
      sprite: 'shard', count: Math.max(4, Math.round(piecesN * 1.5 * fx.intensity)),
      from: { shape: 'ring', r: R },
      speed: [speed * 0.42, speed * 1.05], drag: 3.4, gravity: 2.3,
      life: [0.42, 0.9], size: [pieceSize * 0.55 * boost * k, pieceSize * 1.3 * boost * k],
      aspect: [1.6, 2.8], rot: [0, TAU], spin: [-7, 7],
      sizeOver: (u) => 1 - 0.6 * u * u, alphaOver: keys([0, 1], [0.58, 1], [1, 0]),
      color: ['core', 'secondary', 'primary', 'accent'], glow: soft ? 0.7 : 0,
    });

    fx.feel({ at: hold, shake: 0.18, zoom: 0.025 });
    fx.sound('step', { at: 0, pitch: 0.82, volume: 0.42 });
    fx.sound('hit', { at: hold + 0.02, pitch: 1.42, volume: 0.2 });
    fx.sound('sweep', { at: hold + 0.03, pitch: 1.5, volume: 0.16 });
  },
});
