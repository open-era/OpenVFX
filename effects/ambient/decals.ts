import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { charRing, coinFace } from '../../shapes/ambient-brand.ts';

// Seconds the whole mark lasts. The coin comes down, presses, lifts away, the ring deepens and the mark goes.
const LENGTH = 2.7;
// The mark leaves over the last of the play: a shrink in every theme, solid, never a ghost.
const LEAVE = 0.55;
// The coin's own disc and the char ring are drawn as shares of one quad.
const COIN = 0.56;
const RING_IN = 0.5;

export default defineEffect({
  id: 'ambient.decals',
  title: 'Branded mark',
  category: 'ambient',
  kind: 'creep',
  objects: ['coin'],
  use: 'A hot object is pressed to a wooden surface and lifted: play it where the coin, iron or stamp lands, to leave a scorched ring along the grain and a faint copy of its face.',
  find: {
    en: ['brand', 'scorch mark', 'burn mark', 'hot coin', 'wood burn', 'stamp', 'decal', 'char ring', 'heat mark', 'branding iron'],
    zh: ['烙印', '焦痕', '烫痕', '木头烧焦', '印记', '贴花'],
  },
  events: ['item.drop', 'checkpoint'],
  timing: 'once',
  duration: LENGTH,
  extent: 1.9,
  extentMax: 4.2,
  source: 'decals/coin-brand-on-pine',
  params: {
    radius: { default: 1, min: 0.6, max: 1.8, about: 'Size of the coin and its mark, as a share of the usual size.' },
    charDepth: { default: 0.75, min: 0.25, max: 1, about: 'How deep the char bites: a light scorch at 0.25, black at 1. It also sets how far it creeps out.' },
    grain: { default: 0.7, min: 0, max: 1.5, about: 'How strongly the char follows the grain of the board: 0 is a clean round ring, more stretches it along x and frays its edge into fingers.' },
    ringWidth: { default: 1, min: 0.5, max: 1.4, about: 'Width of the char ring, as a share of the usual width.' },
    faceStrength: { default: 0.6, min: 0.25, max: 1, about: 'How strongly the coin face shows in the centre of the mark afterwards.' },
    pips: { default: 12, min: 6, max: 24, about: 'Dots round the coin face. Rounded to a whole number.' },
    points: { default: 5, min: 3, max: 9, about: 'Points on the star at the centre of the face. Rounded to a whole number.' },
    press: { default: 0.45, min: 0.15, max: 0.9, about: 'Seconds the coin stays pressed down before it lifts.' },
    smoke: { default: 1, min: 0, max: 2.5, about: 'How much smoke curls up from the mark; 0 for none.' },
    embers: { default: 1, min: 0.3, max: 3, about: 'How many sparks crackle off the coin as it lifts.' },
  },
  variants: {
    ember: {
      about: 'A glowing ember mark: a deep red scorch that stays hot, with extra sparks.',
      colors: ['#ff6a1f', '#ffb347', '#ffe8a0', '#7a1f0a'], params: { charDepth: 1, embers: 2.5, smoke: 1.4 },
    },
    frost: {
      about: 'A frost brand: a pale blue ring with no smoke, and a clean round edge.',
      colors: ['#7ad8ff', '#3a7bff', '#e8fbff', '#bfe9ff'], params: { grain: 0, smoke: 0, embers: 0.4, charDepth: 0.55 },
      parts: { smoke: { off: true } },
    },
    mini: {
      about: 'A small quick stamp: a tight coin pressed for a moment, a fine ring and few sparks.',
      scale: 0.6, speed: 1.4, params: { ringWidth: 0.7, press: 0.2, embers: 0.5, smoke: 0.4 },
    },
    toxic: {
      about: 'Acid etching: a sickly green ring with a heavily frayed edge and slow green smoke.',
      colors: ['#7cff3a', '#2e9a0c', '#d8ff7a', '#b6ff4a'], params: { grain: 1.5, charDepth: 0.9, smoke: 2, embers: 0.3 },
    },
    campfireRing: {
      about: 'A ragged circle of burnt grass surrounds an open fire pit, with a few lingering sparks.',
      colors: ['#be9e50', '#413021', '#e57a25', '#ffbf56'], glow: 0.22,
      params: { radius: 1.12, grain: 1, charDepth: 0.94, ringWidth: 0.98, press: 0.2, smoke: 0, embers: 0.45 },
      parts: { coin: { off: true }, face: { off: true }, heat: { off: true }, embers: { size: 0.55 } },
    },
    scorch: {
      about: 'A jagged burn mark spreading outward with rising smoke, crackling embers and a hot core, without the coin stamp.',
      colors: ['#9e350c', '#3a1205', '#ff6b14', '#ffd670'], glow: 1.1,
      params: { grain: 1.5, charDepth: 1, ringWidth: 1.4, smoke: 2.5, embers: 2.2, press: 0.65 },
      parts: { coin: { off: true }, face: { off: true }, heat: { delay: 0.2, speed: 0.85, size: 0.85 }, smoke: { size: 1.6 } },
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const { grain: g, radius: R, press, charDepth: depth, ringWidth, faceStrength, pips, points, smoke, embers } = fx.p as Record<
      'grain' | 'radius' | 'press' | 'charDepth' | 'ringWidth' | 'faceStrength' | 'pips' | 'points' | 'smoke' | 'embers', number>;
    const turn = fx.rand.range(0.2, 0.4);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;

    // The quad is a little wider than high, so the whole mark is an oval along the grain (x).
    const sh = 1.45 * R;
    const sw = sh * (1 + 0.3 * g);
    const area: [number, number] = [sw, sh];

    // Timeline, in seconds: the coin comes down, presses, lifts; the char deepens; the whole mark leaves at the end.
    const down = 0.28;
    const lift0 = down + press;
    const lift = 0.4;
    const gone = LENGTH - LEAVE;
    const coinLen = lift0 + lift;
    const reach = RING_IN + (0.09 + 0.17 * depth) * ringWidth;
    // 1 while the mark stands, then 0 by the end of the play.
    const stand = (t: number): number => 1 - ease.in(Math.min(1, Math.max(0, (t - gone) / (LEAVE - 0.1))));
    // How far the char has crept out at time t, 0..1, and how deep it is.
    const creep = (t: number): number => ease.outCubic(Math.min(1, Math.max(0, (t - down) / 1.3)));
    const bite = (t: number): number => depth * ease.outCubic(Math.min(1, Math.max(0, (t - down) / 1.4)));
    const hot = (t: number): number => (t < down ? 0 : Math.max(0, 1 - (t - down) / (press + 0.7)));

    // ---- the coin: a hot disc coming down, pressing, lifting away. It shrinks away in every theme.
    const coinScale = keys([0, 1.5], [down / coinLen, 1], [lift0 / coinLen, 1], [1, 1.45]);
    const coinAlpha = keys([0, 1], [0.8, 1], [1, 0]);
    const edge = COIN * 1.3;
    const height = (u: number) => sh * (0.105 + 1.6 * (coinScale(u) - 1));
    // The hot metal seats against the wood during the press. The artwork above
    // follows the stamp down to the raised rim, then away from the imprint.
    fx.mesh({ name: 'coin', at: down, dur: press, size: sh * 0.9, variation: 0,
      geometry: { kind: 'lathe', segments: 32, profile: [
        [edge - 0.04, 0], [edge, 0.022], [edge, 0.074], [edge - 0.025, 0.1],
      ] }, color: 'accent', color2: 'secondary', color3: 'core', emissive: 0.24, fallback: 'none' });
    fx.shape(disc, {
      name: 'coin', space: 'ground', pos: u => [0, 0, height(u) - 0.003 * sh],
      dur: coinLen, size: u => sh * coinScale(u), color: 'secondary', color2: 'primary', glow: 0,
      alpha: coinAlpha, p: { radius: edge, hole: -0.1, bloom: 0 },
    });
    fx.shape(disc, {
      name: 'coin', space: 'ground', pos: u => [0, 0, height(u)], dur: coinLen, size: (u) => sh * coinScale(u),
      color: 'accent', color2: 'core', glow: 0.6, alpha: u => 0.66 * coinAlpha(u),
      p: { radius: edge, hole: -0.1, bloom: 0.5 },
    });
    fx.shape(coinFace, {
      name: 'coin', space: 'ground', pos: u => [0, 0, height(u) + 0.005 * sh],
      dur: coinLen, size: (u) => sh * coinScale(u), color: 'secondary', color2: 'primary', alpha: coinAlpha,
      p: { radius: edge * 0.86, line: 0.03 * chunk, pips: Math.round(pips), points: Math.round(points), turn },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'heat', space: 'ground', dur: coinLen + 0.3, size: sh * 1.45, color: 'accent', color2: 'core', glow: 1,
        alpha: keys([0, 0], [0.18, 0.4], [0.7, 0.25], [1, 0]), p: { power: 1.8 },
      });
    }

    // ---- the char: a ring that darkens after the coin touches, creeping out along the grain, then draws in and goes.
    const charAt = down - 0.02;
    const charLen = LENGTH - charAt;
    const tc = (u: number): number => charAt + u * charLen;
    fx.shape(charRing, {
      name: 'char', space: 'ground', at: charAt, dur: charLen, size: area, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.5,
      alpha: (u) => (stand(tc(u)) > 0.02 ? 1 : 0),
      p: {
        inner: (u) => RING_IN + (RING_IN + (reach - RING_IN) * creep(tc(u)) - RING_IN) * (1 - stand(tc(u))) * 0.98,
        outer: (u) => RING_IN + (reach - RING_IN) * creep(tc(u)) * stand(tc(u)) + 0.0005,
        depth: (u) => bite(tc(u)), grain: g, heat: (u) => hot(tc(u)),
      },
    });

    // ---- the face: a faint copy of the coin that stays in the middle once it lifts, then goes with the rest.
    const faceAt = lift0;
    const faceLen = LENGTH - faceAt;
    const tf = (u: number): number => faceAt + u * faceLen;
    const faceLevel = 0.35 + 0.5 * faceStrength;
    fx.shape(coinFace, {
      name: 'face', space: 'ground', at: faceAt, dur: faceLen, size: area, color: 'primary', color2: 'accent',
      alpha: (u) => (flat ? 1 : faceLevel * Math.min(1, (tf(u) - faceAt) / 0.5)) * (stand(tf(u)) > 0.02 ? 1 : 0) * (flat && tf(u) < lift0 ? 0 : 1),
      p: {
        radius: 0.42, line: (u) => (flat ? 0.03 : 0.022) * chunk * (0.6 + 0.6 * faceStrength) * (0.25 + 0.75 * stand(tf(u))),
        pips: Math.round(pips), points: Math.round(points), turn,
      },
    });

    // ---- smoke curling up off the hot wood, and sparks as the coin lifts.
    fx.sprites({
      name: 'smoke', sprite: 'puff', at: down, dur: 1.1, loop: false, rate: 9 * smoke * k * (1 + 0.5 * R), life: [0.7, 1.2],
      depthOffset: p => (p.r[3] - 0.5) * sh * (0.7 + 0.4 * p.u),
      from: { shape: 'disc', r: 0.35 * sh }, dir: Math.PI / 2, spread: 0.7, speed: [0.25, 0.6], gravity: -0.5, drag: 0.5,
      size: [0.16 * R * (flat ? 0.6 : 1), 0.3 * R * (flat ? 0.6 : 1)], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0]), alphaOver: pix ? undefined : fade(0.2, 0.7),
      alpha: 0.8, color: ['primary', 'secondary'], glow: 0.3, wobble: { amp: 0.08, freq: 0.9 },
    });
    fx.sprites({
      name: 'embers', sprite: 'spark', at: lift0 - 0.05, count: 14 * embers * k, emit: 0.12, life: [0.3, 0.6],
      depthOffset: p => (p.r[3] - 0.5) * sh * (0.96 + p.u),
      from: { shape: 'ring', r: 0.6 * sh * 0.8 }, speed: [1.5, 3.5], gravity: 3, drag: 2.5,
      size: [0.05, 0.09], aspect: [1.5, 3], sizeOver: fall(0.3), color: ['core', 'accent', 'primary'], glow: 1,
    });
    fx.light({ name: 'heat', dur: coinLen, color: 'accent', intensity: keys([0, 0], [0.2, 1], [0.8, 0.6], [1, 0]), radius: 2.5 * R, pos: [0, 0] });

    fx.feel({ shake: 0.05, at: down });
    fx.sound('hit', { at: down, pitch: 0.7, volume: 0.7 });
    fx.sound('sweep', { at: lift0, volume: 0.4, pitch: 1.3 });
  },
});
