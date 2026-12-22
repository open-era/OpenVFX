import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { choirGhost, choirNote, floorMist, mistBank } from '../../shapes/singing-ghosts-rise-from-mist.ts';

type P = 'choir' | 'spread' | 'rise' | 'mist' | 'puffs' | 'puffSize' | 'voice';

const UP = Math.PI / 2;
const DURATION = 3.6;

/** Shared builder for the full-motion and reduced-motion plays; `calm` quietens drift, sway and puff rate. */
function singing(calm: boolean) {
  return function build(fx: Fx<P>): void {
    const { choir, spread, rise, mist, puffs, puffSize, voice } = fx.p as Record<P, number>;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const motion = calm ? 0.35 : 1;
    const phase = fx.rand.next();
    const phaseF = fx.rand.next();

    const n = Math.max(1, Math.round(choir));

    // 1. The mist bank: a ray-marched upright box of steam heaped where the ghosts emerge, with the billowing
    //    bank as its ordinary fallback for 2D hosts.
    const mistW = 1.68 * (0.82 + 0.16 * mist) * k;
    const mistH = 1.08 * (0.82 + 0.22 * mist) * k;
    fx.volume({
      name: 'mist', material: 'steam', fallback: mistBank,
      at: 0, dur: D,
      pos: u => [0, 0.70 + 0.10 * mist + 0.12 * ease.outCubic(clamp01(u / 0.7)) * motion, -0.35],
      size: [mistW, mistH],
      thickness: 1.0 * (0.8 + 0.2 * mist),
      density: u => keys([0, 0.15], [0.14, 1], [0.72, 0.92], [1, 0])(u) * (0.75 + 0.5 * mist),
      turbulence: (0.75 + 0.30 * mist) * (calm ? 0.65 : 1),
      flow: 0.42 * motion,
      color: 'accent', color2: 'core', color3: 'core',
      glow: soft ? 0.12 : 0,
      alpha: keys([0, 0], [0.16, 1], [0.70, 0.95], [1, 0]),
      p: { phase, thin: keys([0, 1], [0.66, 1], [1, 0.15]), density: mist, scroll: motion },
    });

    // 2. Floor mist and the choir's expanding song ripple on the ground under the ghosts.
    fx.shape(floorMist, {
      name: 'groundMist', space: 'ground', at: 0, dur: D,
      pos: [0, 0], size: [1.95 * (0.86 + 0.14 * spread) * k, 1.05 * (0.86 + 0.14 * spread) * k],
      color: 'accent', color2: 'core', color3: 'primary',
      glow: soft ? 0.06 : 0,
      alpha: keys([0, 0], [0.12, soft ? 0.85 : 1], [0.72, soft ? 0.85 : 0.98], [1, 0]),
      p: {
        phase, scroll: 0.6 * motion, density: mist,
        thin: keys([0, 1], [0.70, 1], [1, 0.25]),
        ring: u => 0.06 + 0.86 * ease.outCubic(clamp01(u / 0.90)),
        ringAmp: u => keys([0, 0], [0.08, 0], [0.20, 1], [0.62, 0.8], [0.88, 0], [1, 0])(u) * (0.25 + 0.45 * voice) * (calm ? 0.75 : 1),
      },
    });

    // 3. Mist puffs boiling up from the floor in three dimensions, spreading front to back.
    const lifeMax = 1.7;
    fx.field({
      name: 'mist', sprite: 'puff',
      at: 0, dur: Math.max(0.8, D - lifeMax),
      rate: puffs * fx.intensity * (calm ? 0.55 : 1),
      life: [0.9, lifeMax],
      from3d: { shape: 'box', w: 2.0 * k, h: 0.30 * k, d: 1.25 * k, at: [0, 0.26, 0] },
      dir: UP, spread: 0.70,
      speed: [0.12, 0.38],
      gravity: [0, -0.32 * (0.6 + 0.4 * mist) * motion],
      drag: 0.8, dragZ: 0.9,
      flow: { strength: 0.13 * motion, z: 0.15 * motion, scale: 0.62, scroll: 0.55 * motion },
      size: [puffSize * 0.80 * k, puffSize * 1.30 * k],
      sizeOver: keys([0, 0.24], [0.28, 0.86], [0.66, 1.06], [1, 1.14]),
      alpha: soft ? 0.6 : 1,
      alphaOver: keys([0, 0], [0.12, 1], [0.66, 0.8], [1, 0]),
      color: ['secondary', 'primary', 'core'],
      glow: soft ? 0.12 : 0,
    });

    // 4. The choir: upright spirits standing in a depth arc, the centre slightly behind and tallest, each
    //    rising out of the mist with a staggered beat and singing in two phrases.
    for (let i = 0; i < n; i++) {
      const p = n > 1 ? i / (n - 1) - 0.5 : 0;
      const x = p * 3.1 * spread;
      const z = (-0.40 + 0.66 * (2 * p) * (2 * p)) * spread;
      const dly = 0.06 + 0.28 * Math.abs(2 * p) + 0.03 * i;
      const dur = Math.max(0.4, D - dly);
      const hh = 1.04 * (1 - 0.07 * (2 * p) * (2 * p)) * k;
      const y0 = 0.42;
      const y1 = 0.58 + 0.60 * rise;
      const phaseG = fx.rand.next();
      const singPhase = fx.rand.next() * TAU;
      const singEnv = keys([0, 0], [0.38, 0], [0.48, 1], [0.70, 1], [0.82, 0]);
      const phrase = (u: number) => 0.5 + 0.5 * Math.sin(TAU * 2.6 * u + singPhase);
      fx.shape(choirGhost, {
        name: 'ghosts', at: dly, dur,
        pos: u => {
          const r = ease.outCubic(clamp01(u / 0.42));
          const hover = (calm ? 0.02 : 0.045) * Math.sin(TAU * (u * 0.9 + phaseG));
          return [x, y0 + (y1 - y0) * r + hover, z];
        },
        size: [hh * 0.60, hh],
        color: 'primary', color2: 'core', color3: 'secondary',
        alpha: keys([0, 0], [0.08, 1], [0.78, 1], [0.92, 0.5], [1, 0]),
        glow: soft ? 0.45 : 0,
        p: {
          open: u => clamp01(singEnv(u) * (0.45 + 0.55 * phrase(u)) * (0.5 + 0.6 * voice)),
          sway: (calm ? 0.32 : 0.85) * (0.65 + 0.35 * voice),
          phase: phaseG,
          glow: 0.55 + 0.22 * voice,
        },
      });

      // 5. Each ghost's voice: a glowing note drifting up from its open mouth.
      const noteAt = dly + 0.46 * dur;
      const noteDur = Math.max(0.5, D - noteAt - 0.06);
      const ns = 0.26 * (0.78 + 0.26 * voice) * k;
      const phaseN = fx.rand.next();
      const yNote = y1 + 0.78 * hh + 0.08;
      const noteSize = keys([0, 0.5], [0.25, 1], [0.70, 1.04], [1, 0.72]);
      fx.shape(choirNote, {
        name: 'song', at: noteAt, dur: noteDur,
        pos: u => [
          x + 0.16 * Math.sin(TAU * (u * 0.8 + phaseN)) * u * motion,
          yNote + 0.55 * ease.out(clamp01(u / 0.86)) * (calm ? 0.7 : 1),
          z + 0.18,
        ],
        size: u => ns * noteSize(u),
        color: 'accent', color2: 'core', color3: 'primary',
        alpha: keys([0, 0], [0.16, 1], [0.58, 0.88], [0.86, 0.4], [1, 0]),
        glow: soft ? 0.8 : 0,
        p: { glow: 0.6 + 0.4 * voice },
      });
    }

    // 6. A low bank of foreground mist rolling across the ghosts' hems so they rise out of the fog.
    const frontW = 1.92 * (0.86 + 0.14 * spread) * k;
    const frontH = 0.62 * (0.78 + 0.22 * mist) * k;
    fx.volume({
      name: 'mist', material: 'steam', fallback: mistBank,
      at: 0, dur: D,
      pos: u => [0, 0.30 + 0.08 * mist + 0.08 * ease.outCubic(clamp01(u / 0.7)) * motion, 0.85],
      size: [frontW, frontH],
      thickness: 0.55 * (0.8 + 0.2 * mist),
      density: u => keys([0, 0.12], [0.16, 1], [0.66, 0.95], [1, 0])(u) * (0.65 + 0.4 * mist),
      turbulence: (0.8 + 0.3 * mist) * (calm ? 0.7 : 1),
      flow: 0.5 * motion,
      color: 'accent', color2: 'core', color3: 'core',
      glow: soft ? 0.10 : 0,
      alpha: keys([0, 0], [0.14, 0.9], [0.66, 0.88], [1, 0]),
      p: { phase: phaseF, thin: keys([0, 1], [0.64, 1], [1, 0.15]), density: mist, scroll: motion * 1.15 },
    });

    // 7. The ghostly light the choir casts on the mist and ground.
    fx.light({
      name: 'ghosts', color: 'accent', pos: [0, 0.7, 0], radius: 2.3,
      intensity: u => keys([0, 0], [0.16, 0.6], [0.62, 1], [0.90, 0.45], [1, 0])(u) * (0.6 + 0.4 * voice),
    });

    // A cold breath as the mist opens and a chime as the choir starts to sing.
    fx.sound('rise', { at: 0.02, volume: 0.22, pitch: 0.72 });
    fx.sound('chime', { at: 1.5, volume: 0.3, pitch: 0.64 });
  };
}

export default defineEffect({
  id: 'smoke.singing-ghosts-rise-from-mist',
  title: 'Singing ghosts rise from mist',
  category: 'smoke',
  use: 'Place on the ground where a choir of pale spirits should rise out of low mist, sing and dissolve back into fog.',
  find: {
    en: ['singing ghosts rise from mist', 'choir of ghosts emerging from fog', 'spectral choir rising from mist', 'ghosts singing out of low mist', 'haunted choir in the fog'],
    zh: ['歌唱的幽灵从雾中升起', '幽灵合唱从雾里浮现', '雾中升起的鬼魂合唱', '低雾中吟唱的幽灵', '雾里幽灵合唱'],
  },
  events: ['spawn'],
  timing: 'once', duration: DURATION,
  extent: 2.6, extentMax: 3.2, center: [0, 1.05],
  kind: 'fog', objects: ['ghosts'], elemental: true,
  params: {
    choir: { default: 5, min: 3, max: 5, about: 'Number of singing ghosts rising in the arc.' },
    spread: { default: 1.15, min: 0.8, max: 1.5, about: 'Width and depth of the arc the choir stands in.' },
    rise: { default: 0.95, min: 0.72, max: 1.15, about: 'How high the ghosts rise out of the mist.' },
    mist: { default: 1, min: 0.55, max: 1.5, about: 'Thickness and density of the mist bank and floor fog.' },
    puffs: { default: 30, min: 14, max: 54, about: 'Mist puffs boiling up from the fog per second.' },
    puffSize: { default: 0.36, min: 0.24, max: 0.48, about: 'Half-size of the largest mist puffs.' },
    voice: { default: 1, min: 0.45, max: 1.45, about: 'How wide the ghosts sing: open mouths, glowing notes and floor ripples.' },
  },
  variants: {
    requiem: {
      about: 'A slow, cold blue requiem sung by six tall ghosts over a heavy mist.',
      colors: ['#a8d8ff', '#314a8c', '#e8fbff'],
      params: { choir: 5, rise: 1.12, spread: 1.32, voice: 1.25, mist: 1.3 }, speed: 0.7,
    },
    bellChoir: {
      about: 'A bright golden quartet singing high and quick in a light veil of mist.',
      colors: ['#ffd76a', '#c86a1e', '#fff6c8'],
      params: { choir: 4, spread: 0.9, rise: 0.85, voice: 1.35, mist: 0.8, puffs: 22 }, speed: 1.25,
    },
    thinVeil: {
      about: 'Three small quiet ghosts in a whisper of thin ground mist.',
      colors: ['#d7c6ff', '#5b4aa8', '#f4ecff'],
      params: { choir: 3, spread: 0.82, rise: 0.78, mist: 0.6, puffs: 16, puffSize: 0.24, voice: 0.7 }, speed: 0.85,
    },
    seance: {
      about: 'A dense violet séance: six ghosts rising high out of thick rolling fog.',
      colors: ['#c08bff', '#3a1f6e', '#ffd9ff'],
      params: { choir: 5, spread: 1.45, rise: 1.05, mist: 1.45, puffs: 50, puffSize: 0.43, voice: 1.1 },
    },
  },
  build: singing(false),
  reduced: singing(true),
});
