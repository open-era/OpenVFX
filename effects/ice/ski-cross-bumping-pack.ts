import { bump, defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { skiCrossPack, skiStartGate } from '../../shapes/ice-ski-cross-bumping-pack.ts';

type Params =
  | 'jostleAmount'
  | 'packDensity'
  | 'skierCount'
  | 'gateWidth'
  | 'poleTilt'
  | 'shoveWaves'
  | 'powderPuffs'
  | 'iceSpray';

/** 5/3 s is an exact whole number of frames at 12 fps (pixel) and 15 fps (toon), so stepped themes loop seamlessly. */
const PERIOD = 5 / 3;
const GROW = 0.24;
const RELEASE = 0.56;
const UP = Math.PI / 2;

/** Crisp shrink-out over release (0..1) so flat/pixel themes never leave faint full-size ghosts on stop(). */
function closeOut(e: number): number {
  if (e < 0.14) return 1 + 0.05 * ease.out(e / 0.14);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.62)));
}

/** Shared builder for full and reduced-motion versions (`calm` reduces shove vigour, shake, and particle rate). */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.gateWidth;
  const halfW = W * 0.5;
  const count = Math.round(fx.p.skierCount);
  const density = fx.p.packDensity;
  const jostle = calm ? fx.p.jostleAmount * 0.45 : fx.p.jostleAmount;
  const poleTilt = calm ? fx.p.poleTilt * 0.55 : fx.p.poleTilt;
  const waves = Math.max(1, Math.round(fx.p.shoveWaves));
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const packHalfW = Math.min(halfW * 0.94, (halfW * 0.94) / density);
  const gateQuadW = halfW / 0.72;
  const gateQuadH = 1.12;
  const packQuadW = halfW / 0.68;
  const packQuadH = 1.24;
  const packCenterY = 0.2;
  const gateCenterY = -0.02;
  const snowY = -0.52;

  const waveDur = PERIOD / waves;
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const closeFlat = flat ? { size: (e: number) => (closeOut(e) < 0.26 ? 0 : closeOut(e)) } : { size: closeOut };

  const phaseOf = (u: number): number => {
    const p = (u * waves) % 1;
    return p < 0 ? p + 1 : p;
  };

  // ---- 1. Opening settle (0 -> GROW) handing off cleanly into the seamless standing loop
  fx.shape(skiCrossPack, {
    name: 'skierPack',
    loop: false,
    dur: GROW,
    pos: [0, packCenterY],
    size: [packQuadW, packQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.34 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: {
      span: 0.68,
      count,
      phase: 0,
      jostle,
      density,
      poleTilt,
      scale: (u) => 0.42 + 0.58 * ease.outBack(u),
    },
  });

  fx.shape(skiStartGate, {
    name: 'startGate',
    loop: false,
    dur: GROW,
    pos: [0, gateCenterY],
    size: [gateQuadW, gateQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.38 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: {
      span: 0.72,
      slots: count,
      phase: 0,
      jostle,
      scale: (u) => 0.44 + 0.56 * ease.outCubic(u),
    },
  });

  // ---- 2. Standing bunched skier pack jostling shoulder-to-shoulder behind the gate (`skierPack`)
  fx.shape(skiCrossPack, {
    name: 'skierPack',
    at: GROW,
    dur: PERIOD,
    loop: true,
    pos: [0, packCenterY],
    size: [packQuadW, packQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.34 : 0,
    p: {
      span: 0.68,
      count,
      phase: phaseOf,
      jostle,
      density,
      poleTilt,
      scale: 1,
    },
    close: closeFlat,
  });

  // ---- 3. Standing steel start gate & corduroy snow launch pad (`startGate`)
  fx.shape(skiStartGate, {
    name: 'startGate',
    at: GROW,
    dur: PERIOD,
    loop: true,
    pos: [0, gateCenterY],
    size: [gateQuadW, gateQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.38 : 0,
    p: {
      span: 0.72,
      slots: count,
      phase: phaseOf,
      jostle,
      scale: 1,
    },
    close: closeFlat,
  });

  // ---- 4. Travelling shoulder-shove impulse ribbon rippling down the packed line (`shoveWave`)
  const waveW = (0.092 + 0.042 * jostle) * (flat ? Math.min(chunk, 1.25) : 1);
  fx.ribbon({
    name: 'shoveWave',
    at: GROW,
    dur: waveDur,
    loop: true,
    segments: 20,
    path: (s, u): Vec2 => {
      const x = (-packHalfW + 2 * packHalfW * s) * 1.04;
      const arch = Math.sin(s * Math.PI) * 0.16 * jostle;
      const ripple = Math.sin(u * Math.PI * 2 - s * 4.6) * 0.085 * jostle;
      return [x, 0.26 + arch + ripple];
    },
    head: keys([0, 0.06], [0.66, 1], [1, 1]),
    tail: keys([0, 0], [0.22, 0.04], [0.84, 0.94], [1, 1]),
    width: keys([0, 0], [0.12, waveW], [0.68, waveW * 0.85], [0.92, 0], [1, 0]),
    taper: (s) => Math.sin(s * Math.PI) * 0.7 + 0.3,
    color: ['core', 'accent'],
    alpha: flat ? 1 : keys([0, 0.9], [0.7, 0.92], [1, 0]),
    glow: soft ? 0.92 : 0,
    close: { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.4, 1], [0.42, 0]) },
  });

  // ---- 5. Pole-clash & shoulder-knock impact bursts firing between adjacent skiers (`poleClash`)
  const clashStops = [
    { frac: 0.24, xNorm: -0.34, y: 0.16, rot: 0.3 },
    { frac: 0.62, xNorm: 0.34, y: 0.12, rot: 1.1 },
  ];
  for (const cs of clashStops) {
    const cx = cs.xNorm * packHalfW;
    const clashAt = GROW + cs.frac * waveDur;
    const clashSize = (0.21 + 0.09 * jostle) * Math.sqrt(poleTilt);

    fx.shape(burst, {
      name: 'poleClash',
      at: clashAt,
      dur: waveDur,
      loop: true,
      pos: [cx, cs.y],
      size: (u) => {
        if (u > 0.38) return 0;
        return clashSize * ease.outExpo(u / 0.38);
      },
      rot: cs.rot,
      color: 'accent',
      color2: 'core',
      glow: soft ? 0.95 : 0,
      alpha: flat
        ? (u) => (u < 0.32 ? 1 : 0)
        : (u) => (u < 0.38 ? 1 - ease.out(u / 0.38) : 0),
      p: {
        radius: flat ? (u) => (u < 0.32 ? 0.9 * (1 - 0.6 * (u / 0.32)) : 0) : 0.92,
        spikes: 5,
        sharp: 2.3,
        inner: 0.2,
        jitter: calm ? 0.05 : 0.2,
      },
      close: closeFlat,
    });

    if (flat) {
      fx.shape(solidRing, {
        name: 'poleClash',
        at: clashAt,
        dur: waveDur,
        loop: true,
        pos: [cx, cs.y],
        size: clashSize * 1.45,
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: (u) => (u < 0.42 ? 0.18 + 0.72 * ease.outCubic(u / 0.42) : 0),
          width: (u) => (u < 0.42 ? 0.15 * Math.min(chunk, 1.35) * (1 - u / 0.42) : 0),
        },
        close: closeFlat,
      });
    } else {
      fx.shape(ring, {
        name: 'poleClash',
        at: clashAt,
        dur: waveDur,
        loop: true,
        pos: [cx, cs.y],
        size: clashSize * 1.6,
        color: 'accent',
        color2: 'core',
        glow: 0.9,
        alpha: (u) => (u < 0.44 ? 0.95 * (1 - ease.out(u / 0.44)) : 0),
        p: {
          radius: (u) => (u < 0.44 ? 0.2 + 0.68 * ease.outCubic(u / 0.44) : 0),
          width: (u) => (u < 0.44 ? 0.14 * (1 - 0.75 * (u / 0.44)) : 0.01),
          bloom: 0.8,
        },
        close: closeFlat,
      });
    }
  }

  // ---- 6. Kicked snow powder puffs lifted from shifting ski bases (`powderPuffs`)
  const rawPuff = fx.p.powderPuffs * n;
  const puffRate = calm && rawPuff > 0 ? Math.max(2, rawPuff * 0.45) : rawPuff;
  if (puffRate >= 0.5) {
    fx.sprites({
      name: 'powderPuffs',
      at: 0.06,
      sprite: 'puff',
      rate: puffRate,
      life: [0.3, 0.48],
      from: { shape: 'line', from: [-packHalfW * 0.94, snowY], to: [packHalfW * 0.94, snowY] },
      dir: UP,
      spread: 1.5,
      speed: [0.85 + 0.35 * jostle, 1.55 + 0.55 * jostle],
      gravity: 2.2,
      drag: 2.0,
      size: [0.12, 0.21],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.72, 0.82], [1, 0]) : bump(0.26),
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.55 : 0,
      close: shrinkOut,
    });

    // Crisp final snow kick when stop() drops the gate and the pack lunges clear
    fx.sprites({
      name: 'powderPuffs',
      when: 'stop',
      loop: false,
      sprite: 'puff',
      count: Math.max(3, Math.round(puffRate * 0.45)),
      emit: 0.08,
      life: [0.22, 0.4],
      from: { shape: 'line', from: [-packHalfW * 0.9, snowY], to: [packHalfW * 0.9, snowY] },
      dir: UP,
      spread: 1.65,
      speed: [0.9, 1.7],
      gravity: 2.5,
      drag: 2.3,
      size: [0.115, 0.2],
      sizeOver: pix ? keys([0, 0.5], [0.22, 1], [0.7, 0.78], [1, 0]) : bump(0.24),
      alphaOver: pix ? undefined : fade(0.08, 0.38),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.6 : 0,
    });
  }

  // ---- 7. Glinting ice chips & pole-knock frost sparks (`iceSpray`)
  const rawIce = fx.p.iceSpray * n;
  const iceRate = calm && rawIce > 0 ? Math.max(2, rawIce * 0.45) : rawIce;
  if (iceRate >= 0.5) {
    fx.sprites({
      name: 'iceSpray',
      at: 0.08,
      sprite: 'spark',
      rate: iceRate,
      life: [0.22, 0.4],
      from: { shape: 'box', w: packHalfW * 1.75, h: 0.5, at: [0, -0.08] },
      dir: UP,
      spread: 2.2,
      speed: [0.7 + 0.3 * jostle, 1.35 + 0.55 * jostle],
      gravity: 3.4,
      drag: 2.3,
      rot: 'velocity',
      size: [0.048, 0.082],
      aspect: [1.4, 2.6],
      sizeOver: pix ? keys([0, 0.45], [0.18, 1], [0.72, 0.75], [1, 0]) : bump(0.2),
      alphaOver: pix ? undefined : fade(0.08, 0.34),
      color: ['core', 'accent'],
      glow: soft ? 0.92 : 0,
      close: shrinkOut,
    });
  }

  // ---- 8. Crisp alpine start-gate light, subtle shove feel, and pole-knock / snow audio
  fx.light({
    name: 'gateLight',
    at: GROW,
    dur: PERIOD,
    loop: true,
    pos: [0, 0.1],
    color: 'accent',
    intensity: (u) => 0.55 + 0.32 * jostle * pulse(waves)(u),
    radius: W * 1.15 + 1,
  });

  if (!calm) {
    fx.feel({
      at: GROW + 0.24 * waveDur,
      shake: Math.min(0.12, 0.05 * jostle * k),
      zoom: 0.006,
    });
    fx.feel({
      when: 'stop',
      shake: Math.min(0.14, 0.06 * k),
      zoom: 0.008,
    });
  }

  fx.sound('charge', { at: 0, loop: true, pitch: 1.05, volume: 0.34 });
  fx.sound('hit', { at: GROW + 0.24 * waveDur, pitch: 1.32, volume: 0.36 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.15, volume: 0.46 });
}

export default defineEffect({
  id: 'ice.ski-cross-bumping-pack',
  title: 'Ski Cross Bumping Pack',
  category: 'ice',
  kind: 'flock',
  objects: ['skierPack', 'startGate'],
  source: 'ski-cross-bumping-pack/pack-start-shoulder-jostle',
  use: 'A tight pack of ski-cross racers crouched shoulder to shoulder behind a steel start gate, jostling as shoves ripple down the line, poles clashing and kicking puffs of snow powder until stop() drops the gate.',
  find: {
    en: [
      'ski cross',
      'bumping pack',
      'start gate',
      'skiers',
      'shoulder jostle',
      'snow puffs',
      'ski poles',
      'winter race',
      'frost pack',
    ],
    zh: ['障碍追逐滑雪', '滑雪起跑门', '推挤', '雪粉', '滑雪杖', '冰雪竞赛'],
  },
  events: ['charge.gather', 'weather.snow'],
  timing: 'sustained',
  duration: PERIOD,
  attack: GROW,
  release: RELEASE,
  extent: 2.2,
  extentMax: 3.3,
  elemental: true,
  params: {
    jostleAmount: {
      default: 1,
      min: 0.25,
      max: 1.85,
      about: 'Strength of the shoulder-to-shoulder shoves rippling down the packed ski line.',
    },
    packDensity: {
      default: 1,
      min: 0.65,
      max: 1.45,
      about: 'How tightly the skiers crowd shoulder to shoulder behind the steel start gate.',
    },
    skierCount: {
      default: 6,
      min: 3,
      max: 6,
      about: 'Number of bunched skiers lined up behind the steel start gate; rounded to a whole number.',
    },
    gateWidth: {
      default: 2.35,
      min: 1.45,
      max: 3.1,
      about: 'Width of the steel start gate and packed snow launch pad in units.',
    },
    poleTilt: {
      default: 1,
      min: 0.25,
      max: 1.85,
      about: 'How sharply the skiers tilt and knock their ski poles together during each shove.',
    },
    shoveWaves: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of shoulder-shove ripples travelling down the pack per cycle; rounded to a whole number.',
    },
    powderPuffs: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Puffs of packed snow kicked up from shifting skis per second; 0 for none.',
    },
    iceSpray: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Glinting ice chips and pole-clash frost sparks thrown off per second; 0 for none.',
    },
  },
  variants: {
    alpineQualifier: {
      about: 'A crisp glacier morning heat: ice-blue suits, frothy powder puffs, bright yellow visor glints and brisk jostling.',
      colors: ['#8ce8ff', '#1b4a7a', '#fff07c', '#ffffff'],
      params: { jostleAmount: 1.2, packDensity: 1.15, powderPuffs: 24, iceSpray: 20 },
    },
    stormStart: {
      about: 'A heavy blizzard start gate: wider six-skier pack shoving hard through dense windblown powder plumes and driving ice spray.',
      colors: ['#c9dfff', '#2c3d63', '#52c7ff', '#f2f9ff'],
      wind: 2.2,
      params: { gateWidth: 2.8, jostleAmount: 1.65, shoveWaves: 3, powderPuffs: 34, iceSpray: 30 },
    },
    redGateHeat: {
      about: 'A fiery championship finals heat: crimson-and-gold race bibs tightly bunched behind a compact gate with fierce pole clashes.',
      colors: ['#ff5c4d', '#6e1925', '#ffd24d', '#fff8e1'],
      speed: 1.2,
      params: { packDensity: 1.35, poleTilt: 1.6, jostleAmount: 1.5, gateWidth: 1.95 },
    },
    quietHold: {
      about: 'Tense pre-drop stillness: four skiers crouched tight on hard-packed crust with subtle boot shifts and no loose powder.',
      colors: ['#a8c7e0', '#314259', '#99f3ff', '#edf7ff'],
      scale: 0.88,
      params: { skierCount: 4, jostleAmount: 0.45, shoveWaves: 1, powderPuffs: 0 },
      parts: { powderPuffs: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
