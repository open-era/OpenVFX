import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { frostCap, sealRing, ventMouth } from '../../shapes/ice-gas-vent-seal.ts';

type Params =
  | 'ringCount'
  | 'ringReach'
  | 'sealRadius'
  | 'gasCount'
  | 'gasRise'
  | 'gasSpread'
  | 'frostArms'
  | 'glintCount';

const DUR = 1.85;
const SEAL = 0.92;
const RING_LIFE = 0.6;
// Ground-view ellipse: every ring, the vent collar and the ice cap share this ratio.
const EW = 1.28;
const EH = 0.82;

function make(fx: Fx<Params>, calm: boolean): void {
  const { ringCount, ringReach, sealRadius, gasCount, gasRise, gasSpread, frostArms, glintCount } = fx.p as Record<
    'ringCount' | 'ringReach' | 'sealRadius' | 'gasCount' | 'gasRise' | 'gasSpread' | 'frostArms' | 'glintCount', number>;
  const k = Math.sqrt(fx.intensity);
  const sealR = sealRadius * (0.9 + 0.1 * k);
  const reach = ringReach * k;
  const arms = Math.max(4, Math.round(frostArms));
  const nRings = Math.max(2, Math.round(ringCount));
  const puffs = Math.max(3, Math.round(gasCount * k * (calm ? 0.6 : 1)));
  const glints = Math.max(2, Math.round(glintCount * k * (calm ? 0.55 : 1)));
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Opening at the vent mouth, then both whole effect and collar retire over the last third of a second.
  const mouthScale = (u: number): number => {
    const t = u * DUR;
    if (t < 0.14) return 0.5 + 0.5 * ease.out(t / 0.14);
    if (t > DUR - 0.32) return Math.max(0, 1 - ease.in((t - (DUR - 0.32)) / 0.28));
    return 1;
  };

  // ---- 1. Stone collar around the vent throat, stacked flat on the floor ----
  const mouthPhase = fx.rand.next() * TAU;
  for (let i = 0; i < 4; i++) {
    const top = i === 3;
    fx.shape(ventMouth, {
      name: 'ventMouth', space: 'ground', pos: u => [0, 0, (0.02 + i * 0.036) * mouthScale(u)], dur: DUR,
      size: [(u) => sealR * EW * mouthScale(u), (u) => sealR * EH * mouthScale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: top ? 0.16 : 0,
      p: { hole: 0.6, rim: 0.88, bolts: 10, phase: mouthPhase },
    });
  }

  // ---- 2. Gas venting upward from the open throat until the seal snaps shut ----
  const emitT = calm ? SEAL - 0.26 : SEAL - 0.16;
  fx.sprites({
    name: 'gasPlume', sprite: 'puff', at: 0, emit: emitT, count: puffs,
    life: [0.45, 0.82],
    from: { shape: 'box', w: sealR * 0.62, h: sealR * 0.12, at: [0, 0.06] },
    depthOffset: p => (p.r[2] * 2 - 1) * sealR * 0.62 * (0.35 + 0.65 * p.u),
    dir: Math.PI / 2, spread: Math.max(0.14, gasSpread * 0.85),
    speed: [0.75 * gasRise * (calm ? 0.6 : 1), 1.5 * gasRise * (calm ? 0.6 : 1)],
    gravity: -1.15, drag: 0.85,
    wobble: calm ? undefined : { amp: 0.06, freq: 2.6 },
    size: [0.11, 0.22],
    sizeOver: keys([0, 0.5], [0.32, 1], [1, 0]),
    alphaOver: flat ? undefined : fade(0.1, 0.45),
    color: ['core', 'primary', 'secondary'], glow: 0.5,
  });

  // ---- 3. Concentric crystal ice rings closing inward over the vent ----
  const stagger = nRings > 1 ? (SEAL - RING_LIFE) / (nRings - 1) : 0;
  const calmScale = (u: number, dur: number): number => {
    const t = u * dur;
    if (t < 0.16) return 0.25 + 0.75 * ease.out(t / 0.16);
    if (t > dur - 0.26) return Math.max(0, 1 - ease.in((t - (dur - 0.26)) / 0.24));
    return 1;
  };
  for (let i = 0; i < nRings; i++) {
    const at = i * stagger;
    const phase = fx.rand.next() * TAU;
    const odd = i % 2 === 1;
    const ringZ = 0.14 + 0.06 * (i / Math.max(1, nRings - 1));
    if (calm) {
      // Calm version: rings sit as frozen concentric bands, appear and withdraw without sweeping in.
      const midR = 0.80 - 0.56 * (i / Math.max(1, nRings - 1));
      const atC = at * 0.4;
      const durC = SEAL - atC;
      fx.shape(sealRing, {
        name: 'sealRings', space: 'ground', pos: [0, 0, ringZ], at: atC, dur: durC,
        size: [(u) => reach * EW * calmScale(u, durC), (u) => reach * EH * calmScale(u, durC)],
        color: odd ? 'accent' : 'primary', color2: 'secondary', color3: odd ? 'core' : 'accent', glow: 0.36,
        p: {
          radius: midR,
          width: 0.085,
          arms,
          jag: 0.55,
          phase,
        },
      });
    } else {
      const startR = 0.80 - 0.03 * i;
      fx.shape(sealRing, {
        name: 'sealRings', space: 'ground', pos: [0, 0, ringZ], at, dur: RING_LIFE,
        size: [reach * EW, reach * EH],
        color: odd ? 'accent' : 'primary', color2: 'secondary', color3: odd ? 'core' : 'accent', glow: 0.36,
        p: {
          radius: (u) => startR - (startR - 0.16) * ease.inOut(u),
          width: (u) => 0.075 + 0.18 * ease.in(u),
          arms,
          jag: 1,
          phase,
        },
      });
    }
  }

  // ---- 4. Solid frosted ice cap snapping over the throat ----
  const capDur = DUR - SEAL;
  const capScale = (u: number): number => {
    const t = u * capDur;
    let s = 1;
    if (t < 0.2) s = ease.outBack(t / 0.2);
    else if (t > capDur - 0.3) s = Math.max(0, 1 - ease.in((t - (capDur - 0.3)) / 0.28));
    if (flat && s < 0.22) return 0;
    return s;
  };
  const capPhase = fx.rand.next() * TAU;
  for (let i = 0; i < 3; i++) {
    const top = i === 2;
    fx.shape(frostCap, {
      name: 'frostCap', space: 'ground', pos: u => [0, 0, (0.14 + i * 0.045) * capScale(u)], at: SEAL, dur: capDur,
      size: [(u) => sealR * EW * capScale(u), (u) => sealR * EH * capScale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: top ? 0.3 : 0,
      p: { radius: 0.88, arms, facet: 1, phase: capPhase },
    });
  }
  fx.light({
    name: 'frostCap', at: SEAL, dur: 0.44,
    color: 'accent', radius: sealR * 2.6,
    intensity: keys([0, 0], [0.14, 1], [1, 0]),
  });

  // ---- 5. Frost shards flicked off the rim as the cap clamps shut ----
  fx.sprites({
    name: 'iceGlints', sprite: 'shard', at: SEAL, count: glints,
    life: [0.28, 0.56],
    from: { shape: 'disc', r: sealR * 0.72 },
    depthOffset: p => (p.r[2] * 2 - 1) * sealR * 1.15 * (0.2 + 0.8 * p.u),
    speed: [sealR * (calm ? 0.55 : 0.8), sealR * (calm ? 1.2 : 1.9)],
    gravity: 0.5, drag: 1.6,
    size: [0.055, 0.105], aspect: [1.7, 3.0], rot: 'velocity',
    sizeOver: pix ? keys([0, 0.5], [0.3, 1], [1, 0]) : keys([0, 0.45], [0.28, 1], [1, 0]),
    alphaOver: flat ? undefined : fade(0.08, 0.35),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.85,
  });

  fx.feel({ at: SEAL, shake: calm ? 0.02 : 0.08 });
  fx.sound('hiss', { volume: 0.5, pitch: 1.15 });
  fx.sound('sweep', { at: 0.06, volume: 0.42, pitch: 1.35 });
  fx.sound('pop', { at: SEAL, volume: 0.7, pitch: 0.92 });
  fx.sound('chime', { at: SEAL, volume: 0.32, pitch: 1.5 });
}

export default defineEffect({
  id: 'ice.gas-vent-seal',
  title: 'Gas Vent Ice Seal',
  category: 'ice',
  use: 'Place on a leaking gas vent or fissure when concentric ice rings close over it and an ice cap freezes the jet shut.',
  find: {
    en: ['ice rings seal gas vent', 'seal a gas vent with ice', 'freeze a gas leak shut', 'rings close over a vent', 'ice seal gas vent'],
    zh: ['冰环封住喷气口', '冰封排气口', '冰环密封气体喷口', '用冰封堵喷气口'],
  },
  events: ['spell.cast', 'hit.blocked'],
  timing: 'once',
  duration: DUR,
  attack: 0.1,
  extent: 1.6,
  extentMax: 2.2,
  center: [0, 0.45],
  elemental: true,
  kind: 'rings',
  objects: ['ventMouth'],
  params: {
    ringCount: {
      default: 4, min: 2, max: 6,
      about: 'Number of concentric crystal ice rings that sweep inward and close over the vent; rounded to a whole number.',
    },
    ringReach: {
      default: 1, min: 0.72, max: 1.36,
      about: 'Starting radius of the widest ice ring around the vent, in world units.',
    },
    sealRadius: {
      default: 0.62, min: 0.42, max: 0.82,
      about: 'Half-width of the vent throat and the ice cap that freezes over it, in world units.',
    },
    gasCount: {
      default: 22, min: 8, max: 36,
      about: 'Number of gas puffs vented upward before the seal closes.',
    },
    gasRise: {
      default: 1.55, min: 0.9, max: 2.2,
      about: 'Height the rising gas column climbs during the vent phase.',
    },
    gasSpread: {
      default: 0.42, min: 0.18, max: 0.85,
      about: 'Fan width of the escaping gas jet, in radians.',
    },
    frostArms: {
      default: 8, min: 5, max: 12,
      about: 'Number of crystal facets around the ice rings and the cap; rounded to a whole number.',
    },
    glintCount: {
      default: 14, min: 4, max: 28,
      about: 'Frost shards flicked off the rim when the ice cap snaps shut.',
    },
  },
  variants: {
    pressureBlow: {
      about: 'A hard, wide gas jet blasts upward before thick ice slams it shut with a wide frost fan.',
      speed: 1.12, glow: 0.12,
      colors: ['#5fe6ff', '#124a8c', '#e9ffff'],
      params: { gasCount: 34, gasRise: 2, gasSpread: 0.72, ringReach: 1.22, sealRadius: 0.76, frostArms: 10, glintCount: 24 },
    },
    miniSeal: {
      about: 'A small, quick seal for a narrow pipe valve: two tight rings and a short puff of gas.',
      scale: 0.62, speed: 1.25,
      colors: ['#8ad8ff', '#1d4d80', '#ffffff'],
      params: { ringCount: 2, ringReach: 0.76, sealRadius: 0.44, gasCount: 8, gasRise: 1.1, gasSpread: 0.24, glintCount: 6, frostArms: 6 },
    },
    deepFrost: {
      about: 'A slow, cold seal: many thin frost rings fan across the vent while almost no gas escapes.',
      speed: 0.68,
      colors: ['#c9f4ff', '#2360b8', '#ffffff'],
      params: { ringCount: 6, ringReach: 1.3, sealRadius: 0.8, gasCount: 8, gasRise: 1, gasSpread: 0.2, frostArms: 12, glintCount: 28 },
    },
    sparkSnap: {
      about: 'A bright, fast snap with many ice splinters and a strong burst of venting gas.',
      speed: 1.32, glow: 0.95, density: 2,
      colors: ['#7ff6ff', '#2a5cc4', '#fff36b'],
      params: { ringCount: 2, ringReach: 0.86, sealRadius: 0.56, gasCount: 20, gasRise: 1.9, gasSpread: 0.68, glintCount: 26, frostArms: 5 },
    },
    frozenSeam: {
      about: 'A long narrow seam freezes shut as stretched crystal ice rings sweep along it and a thin frost cap clamps over the crack.',
      speed: 0.88, glow: 0.26, stretch: [1.9, 0.42],
      colors: ['#dcf4ff', '#2f74b0', '#ffffff'],
      parts: { ventMouth: { off: true }, gasPlume: { off: true } },
      params: { ringCount: 3, ringReach: 0.8, sealRadius: 0.68, frostArms: 12, glintCount: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
