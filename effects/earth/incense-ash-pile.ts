import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { ashCap, ashMound, incenseStick } from '../../shapes/incense-ash.ts';

const DURATION = 2.8;
/** Standing things shrink into the ground over the last part of the play so the one-shot ends empty. */
const leave = fall(0.86, ease.smooth);

export default defineEffect({
  id: 'earth.incense-ash-pile',
  title: 'Incense ash pile',
  category: 'earth',
  kind: 'grains',
  objects: ['stick'],
  use: 'Place on a standing incense stick when its fragile burnt tip crumbles into a mound of powder at the foot.',
  find: {
    en: [
      'incense ash crumbling into pile',
      'fragile incense tip breaks off',
      'ash falling into a powder mound',
      'burnt incense tip crumble',
      'powder ash heap from stick',
    ],
    zh: ['香灰簌簌落下堆成灰堆', '香头脆断成灰', '香灰落堆', '焚香灰烬堆'],
  },
  events: ['break.stone'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  extentMax: 2.0,
  center: [0, 1.35],
  elemental: true,
  params: {
    height: { default: 1.95, min: 1.55, max: 2.45, about: 'Height of the incense stick tip above its base.' },
    crumbleTime: { default: 1.1, min: 0.65, max: 1.45, about: 'Seconds the fragile ash tip takes to break apart.' },
    count: { default: 60, min: 20, max: 100, about: 'Number of ash flakes that crumble off the tip.' },
    crumbSize: { default: 0.085, min: 0.05, max: 0.12, about: 'Half-size of the falling ash flakes.' },
    spread: { default: 0.3, min: 0.05, max: 0.65, about: 'How far the falling ash scatters across the pile.' },
    moundRadius: { default: 0.62, min: 0.4, max: 0.95, about: 'Half-width of the powder mound once it has piled up.' },
    moundHeight: { default: 0.38, min: 0.24, max: 0.55, about: 'Height of the finished mound of ash.' },
    dust: { default: 16, min: 6, max: 30, about: 'Dust puffs kicked out where the ash lands.' },
    smoke: { default: 22, min: 8, max: 32, about: 'Wisps of smoke curling off the ember.' },
    emberSize: { default: 0.08, min: 0.045, max: 0.11, about: 'Radius of the glowing ember at the tip.' },
  },
  variants: {
    fineAsh: {
      about: 'Pale fine powder crumbles in a wide dusty stream and settles into a low broad mound.',
      colors: ['#d8d2c6', '#8f8678', '#fff4dc'],
      params: {
        count: 100, crumbSize: 0.05, spread: 0.52, moundRadius: 0.82, moundHeight: 0.27,
        crumbleTime: 1.32, dust: 28, smoke: 24, emberSize: 0.065,
      },
    },
    heavyChar: {
      about: 'Coarse brown chunks break off fast and pile into a steep narrow heap with little dust.',
      colors: ['#a88367', '#5c4538', '#e0c9a8'],
      params: {
        count: 26, crumbSize: 0.115, spread: 0.12, moundRadius: 0.46, moundHeight: 0.54,
        crumbleTime: 0.72, dust: 7, smoke: 8, emberSize: 0.1, height: 1.75,
      },
    },
    slowSmoke: {
      about: 'A tall stick sheds its ash slowly while long curls of smoke rise from the ember.',
      colors: ['#9a8f7a', '#5d5248', '#e8d9b8'],
      speed: 0.72,
      params: {
        height: 2.38, crumbleTime: 1.42, count: 64, crumbSize: 0.072, spread: 0.26,
        moundRadius: 0.66, moundHeight: 0.44, dust: 12, smoke: 32, emberSize: 0.085,
      },
    },
    suddenCollapse: {
      about: 'The whole fragile tip gives way at once in a quick shower of ash that heaps up in a burst.',
      colors: ['#e2d6c2', '#9a7d63', '#fff0d0'],
      speed: 1.35,
      params: {
        crumbleTime: 0.65, count: 48, crumbSize: 0.095, spread: 0.44, moundRadius: 0.72,
        moundHeight: 0.42, dust: 22, smoke: 10, height: 2.05,
      },
    },
  },
  build(fx) {
    const { height: H, crumbleTime, count, crumbSize, spread, moundRadius, moundHeight, dust, smoke, emberSize } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const crumble = (t: number) => Math.min(1, Math.max(0, (t - 0.03) / crumbleTime));
    const fallLife = 0.47 * Math.sqrt(H);
    const emitStart = 0.04;
    const emitEnd = 0.03 + crumbleTime * 0.82;
    const growStart = emitStart + fallLife * 0.86;
    const growEnd = emitEnd + fallLife * 1.02;
    const growRaw = (t: number) => Math.min(1, Math.max(0, (t - growStart) / Math.max(0.08, growEnd - growStart)));
    const growW = (t: number) => Math.pow(growRaw(t), 0.74);
    const growH = (t: number) => Math.pow(growRaw(t), 1.02);
    const flicker = (u: number) => 0.9 + 0.1 * Math.cos(u * DURATION * 6.3);

    // 1. A thin wisp of smoke curls off the tip, drawn behind the stick.
    fx.sprites({
      name: 'smoke',
      sprite: 'puff',
      at: 0.02,
      emit: DURATION - 1.15,
      count: Math.max(1, Math.round(smoke * fx.intensity)),
      life: [0.35, 0.55],
      from: { shape: 'box', w: 0.05 * k, h: 0.05 * k, at: [0, H + 0.16 * k] },
      dir: Math.PI / 2,
      spread: 0.8,
      speed: [0.3, 0.6],
      gravity: -0.15,
      drag: 1,
      size: [0.045 * k, 0.095 * k],
      sizeOver: keys([0, 0.3], [0.35, 0.82], [0.75, 1], [1, 0]),
      rot: [-0.6, 0.6],
      spin: [-0.9, 0.9],
      wobble: { amp: 0.07, freq: 3 },
      color: ['core', 'primary', 'secondary'],
      alpha: soft ? 0.6 : 0.7,
      alphaOver: fade(0.12, 0.55),
      glow: soft ? 0.3 : 0,
    });

    // 2. The stick prop, standing on its base at the origin.
    fx.shape(incenseStick, {
      name: 'stick',
      dur: DURATION,
      pos: u => [0, (H / 2) * leave(u)],
      size: [u => 0.13 * k * leave(u), u => (H / 1.84) * leave(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { char: 0.15, light: 0.8 },
    });

    // 3. The fragile ash cap at the tip; it erodes away from the top as the tip crumbles.
    fx.shape(ashCap, {
      name: 'tip',
      dur: DURATION,
      pos: [0, H - 0.02 * k],
      size: 0.23 * k,
      color: 'core',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { crumble: u => crumble(u * DURATION), rough: 0.22 },
    });

    // 4. The ember at the tip: a soft halo in soft styles and a hot disc in every theme.
    if (soft) {
      fx.shape(glow, {
        name: 'tip',
        dur: DURATION,
        pos: u => [0, (H + emberSize * 0.85 * k) * leave(u)],
        size: u => emberSize * 3.4 * k * leave(u) * flicker(u),
        color: 'primary',
        color2: 'core',
        glow: 0.55,
      });
    }
    fx.shape(disc, {
      name: 'tip',
      dur: DURATION,
      pos: u => [0, (H + emberSize * 0.85 * k) * leave(u)],
      size: u => emberSize * k * leave(u) * flicker(u),
      color: 'primary',
      color2: 'core',
      glow: 0.5,
      p: { radius: 0.66, hole: -0.1 },
    });

    // 5. The mound of powder that piles up where the ash lands.
    const moundHalfW = (moundRadius * k * 1.1) / 0.94;
    const moundHalfH = (moundHeight * k * 1.1) / 1.86;
    const lean = fx.rand.range(-0.14, 0.14);
    fx.shape(ashMound, {
      name: 'mound',
      dur: DURATION,
      pos: u => [0, (0.94 / 1.1) * moundHalfH * growH(u * DURATION) * leave(u)],
      size: [
        u => moundHalfW * growW(u * DURATION) * leave(u),
        u => moundHalfH * growH(u * DURATION) * leave(u),
      ],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { rough: 0.11, lean },
    });

    // 6. Fine powder and packets of fragile flakes break off the tip and fall under real gravity to the foot.
    const packets = 7;
    const total = Math.max(packets, Math.round(count * fx.intensity));
    const base = Math.floor(total / packets);
    const extra = total - base * packets;
    const vMax = Math.min(0.3 + spread * 1.5, (1.05 * moundRadius) / fallLife);
    const boxW = (0.12 + 0.5 * spread) * k;
    const pLife = fallLife * 1.04;
    const pSpeed = vMax * 0.8;
    const targetY = 0.2;
    const pGrav = Math.max(1.4, (2 * (H + 0.05 - targetY - pSpeed * pLife)) / (pLife * pLife));
    fx.sprites({
      name: 'crumbs',
      sprite: 'mote',
      at: emitStart,
      emit: emitEnd - emitStart,
      count: Math.max(6, Math.round(count * 0.9 * fx.intensity)),
      life: pLife,
      from: { shape: 'box', w: boxW * 1.1, h: 0.18 * k, at: [0, H - 0.03] },
      dir: -Math.PI / 2,
      spread: 1.4,
      speed: [0.05, pSpeed],
      gravity: pGrav,
      size: [0.028 * k, 0.05 * k],
      sizeOver: keys([0, 0.5], [0.2, 1], [0.82, 1], [1, 0]),
      color: ['core', 'accent', 'primary'],
      alpha: soft ? 0.85 : 0.9,
      glow: soft ? 0.45 : 0,
    });
    for (let i = 0; i < packets; i++) {
      const f = i / (packets - 1);
      const at = emitStart + (emitEnd - emitStart) * f;
      const life = fallLife * (0.92 + 0.1 * ((i * 0.37) % 1));
      const g = Math.max(1.4, (2 * (H + 0.05 - targetY - vMax * life)) / (life * life));
      const n = base + (i < extra ? 1 : 0);
      fx.sprites({
        name: 'crumbs',
        sprite: i % 3 === 0 ? 'shard' : 'disc',
        at,
        count: n,
        life,
        from: { shape: 'box', w: boxW, h: 0.16 * k, at: [0, H - 0.04] },
        dir: -Math.PI / 2,
        spread: 1.5,
        speed: [0.08, vMax],
        gravity: g,
        size: [crumbSize * 0.55 * k, crumbSize * k],
        aspect: [0.72, 1.35],
        rot: [0, Math.PI * 2],
        spin: [-6, 6],
        sizeOver: keys([0, 0.7], [0.12, 1], [0.85, 1], [1, 0]),
        color: ['core', 'accent', 'primary', 'secondary'],
        glow: soft ? 0.35 : 0,
      });
    }

    // 7. Dust puffs rise from the foot of the pile as each layer of ash lands.
    const dustStart = growStart + 0.02;
    const dustEnd = growEnd - 0.08;
    const dustSpan = Math.max(0.2, dustEnd - dustStart);
    for (let pass = 0; pass < 2; pass++) {
      const n = Math.max(1, Math.round(dust * fx.intensity * (pass === 0 ? 0.42 : 0.58)));
      const w = (pass === 0 ? 0.5 : 1.35) * moundRadius * k;
      fx.sprites({
        name: 'dust',
        sprite: 'puff',
        at: dustStart + dustSpan * (pass === 0 ? 0 : 0.38),
        emit: Math.max(0.05, dustSpan * (pass === 0 ? 0.42 : 0.62)),
        count: n,
        from: { shape: 'box', w, h: 0.07 * k, at: [0, 0.06 * k] },
        dir: Math.PI / 2,
        spread: 2,
        speed: [0.12, 0.38 + 0.2 * moundRadius],
        gravity: -0.14,
        drag: 1.9,
        life: [0.45, 0.68],
        size: [0.08 * k, 0.18 * k],
        sizeOver: keys([0, 0.3], [0.3, 0.85], [0.68, 1], [1, 0]),
        rot: [-0.9, 0.9],
        spin: [-0.8, 0.8],
        color: ['core', 'primary', 'secondary'],
        alpha: soft ? 0.55 : 0.65,
        alphaOver: fade(0.12, 0.52),
        glow: soft ? 0.2 : 0,
      });
    }

    fx.sound('tick', { at: 0.04, pitch: 1.05, volume: 0.35 });
    fx.sound('hiss', { at: 0.1, pitch: 0.8, volume: 0.28 });
    fx.sound('sweep', { at: growStart + 0.1, pitch: 0.7, volume: 0.22 });
  },
});
