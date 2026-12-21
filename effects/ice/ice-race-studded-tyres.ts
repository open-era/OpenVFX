import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { carbideStud, iceCrater } from '../../shapes/ice-ice-race-studded-tyres.ts';

type Params =
  | 'biteDepth'
  | 'chipCount'
  | 'sprayHeight'
  | 'fanSpread'
  | 'craterSize'
  | 'crackRays'
  | 'studSize'
  | 'powderCount';

const DURATION = 0.8;
const BITE_AT = 0.13;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const depth = fx.p.biteDepth;
  const spray = fx.p.sprayHeight;
  const spread = fx.p.fanSpread;
  const cSize = fx.p.craterSize * (0.84 + 0.22 * depth) * k;
  const rays = Math.round(fx.p.crackRays);
  const sSize = fx.p.studSize * k;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  // Subtle seeded cant so each stud bite angles slightly differently along the tyre tread.
  const cant = calm ? 0 : (fx.rand.next() - 0.5) * 0.28;

  // ---- 1. Cracked packed-snow crater & long jagged fracture lines opening beneath the biting stud.
  const craterDur = 0.52;
  fx.shape(iceCrater, {
    name: 'crater',
    at: BITE_AT,
    dur: craterDur,
    pos: [0, -0.2],
    size: [
      (u) => {
        const out = u < 0.7 ? 1 : 1 - ease.in((u - 0.7) / 0.3);
        const s = flat && out < 0.22 ? 0 : out;
        return cSize * 1.2 * s;
      },
      (u) => {
        const out = u < 0.7 ? 1 : 1 - ease.in((u - 0.7) / 0.3);
        const s = flat && out < 0.22 ? 0 : out;
        return cSize * 0.64 * s;
      },
    ],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: flat ? 1 : fall(0.68, ease.out),
    glow: 0.28,
    p: {
      open: (u) => ease.outExpo(clamp01(u / 0.24)),
      rays,
      depth,
    },
  });

  // ---- 2. Sharp ice-crack contact starburst flash & light at the carbide bite point.
  const flashMax = (0.78 + 0.44 * depth) * k;
  fx.shape(burst, {
    name: 'crackFlash',
    at: BITE_AT,
    dur: 0.19,
    pos: [0, -0.06],
    size: (u) => {
      if (u < 0.34) return lerp(flashMax * 0.35, flashMax, ease.outExpo(u / 0.34));
      return flashMax * (1 - ease.in((u - 0.34) / 0.66));
    },
    rot: fx.rand.angle(),
    color: 'accent',
    color2: 'core',
    alpha: flat ? 1 : (u) => 0.74 * fall(0.38, ease.out)(u),
    glow: 0.68,
    p: { spikes: rays + 2, sharp: 2.3, inner: ramp(0.3, 0.12), jitter: 0.4 },
  });
  fx.light({
    name: 'crackFlash',
    at: BITE_AT,
    dur: 0.22,
    pos: [0, 0.05],
    color: 'accent',
    intensity: ramp(1.7, 0, ease.out),
    radius: 3.0 * k,
  });

  // ---- 3. Sweeping frosted ice-shaving spray fan ribbons arcing up left & right off the bite.
  const fanDur = 0.36;
  const fanReachX = (0.82 + 0.64 * Math.sin(Math.min(1.3, spread * 0.52))) * k;
  const fanReachY = (0.95 + 0.9 * spray) * k;
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'roosterFan',
      at: BITE_AT + 0.01,
      dur: fanDur,
      segments: 14,
      path: (s, u): Vec2 => {
        const x = side * (0.14 + fanReachX * (s ** 0.88) * (0.72 + 0.28 * u));
        // Parabolic rally spray arc: shoots sharply upward then bends over under gravity.
        const y = -0.1 + fanReachY * (1.25 * s - 0.68 * s * s * (0.55 + 0.45 * u));
        return [x, y];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.42)),
      tail: (u) => (u < 0.26 ? 0 : ease.in(clamp01((u - 0.26) / 0.74))),
      width: (u) => (0.13 + 0.025 * fx.look.chunk) * k * (1 - ease.in(clamp01((u - 0.52) / 0.48))),
      taper: (s) => Math.sin(s * Math.PI) ** 0.75,
      color: ['core', 'accent', 'primary'],
      alpha: 1,
      glow: 0.72,
    });
  }

  // ---- 4. The tungsten carbide stud plunging sharply into the snow crust and lifting cleanly away.
  const studDur = 0.58;
  const startY = 1.05;
  const biteY = 0.28 - 0.22 * depth;
  fx.shape(carbideStud, {
    name: 'stud',
    dur: studDur,
    pos: (u): Vec2 => {
      const t = u * studDur;
      if (t < BITE_AT) {
        const p = clamp01(t / BITE_AT);
        const y = lerp(startY, biteY, ease.in(p));
        return [cant * (1 - p) * 0.35, y];
      }
      if (t < 0.43) {
        const settle = calm ? 0 : Math.sin(clamp01((t - BITE_AT) / 0.12) * Math.PI) * 0.03 * depth;
        return [0, biteY - settle];
      }
      const lift = clamp01((t - 0.43) / (studDur - 0.43));
      return [-cant * lift * 0.25, lerp(biteY, biteY + 0.48, ease.in(lift))];
    },
    size: (u) => {
      const t = u * studDur;
      if (t < 0.04) return sSize * (0.52 + 0.48 * ease.out(t / 0.04));
      if (t <= 0.43) return sSize;
      const out = clamp01((t - 0.43) / (studDur - 0.43));
      const s = 1 - ease.in(out);
      return sSize * (flat && s < 0.2 ? 0 : s);
    },
    rot: (u) => {
      const t = u * studDur;
      if (t < BITE_AT) return cant * (1 - clamp01(t / BITE_AT)) * 0.45;
      return 0;
    },
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: 1,
    glow: 0.22,
    p: {
      glint: (u) => {
        const t = u * studDur;
        if (t >= BITE_AT && t < BITE_AT + 0.18) {
          return 0.5 + 0.5 * fall(0.2)(clamp01((t - BITE_AT) / 0.18));
        }
        return 0.45;
      },
    },
  });

  // ---- 5. Packed-snow powder puffs kicked sideways off the crater rim, settling under real gravity.
  if (fx.p.powderCount >= 1) {
    const halfPow = fx.p.powderCount * 0.5 * fx.intensity;
    for (const dirAngle of [0.32, Math.PI - 0.32] as const) {
      const sideX = dirAngle < 1 ? cSize * 0.36 : -cSize * 0.36;
      fx.sprites({
        name: 'powder',
        at: BITE_AT,
        sprite: 'puff',
        count: halfPow,
        emit: 0.05,
        life: [0.24, 0.42],
        from: { shape: 'box', w: cSize * 0.38, h: 0.14, at: [sideX, -0.14] },
        dir: dirAngle,
        spread: 0.65,
        speed: [2.0 * spray * k, 4.0 * spray * k],
        gravity: 3.8,
        drag: 2.9,
        size: [0.14 * k, 0.24 * k],
        sizeOver: keys([0, 0.3], [0.18, 1], [0.7, 0.84], [1, 0]),
        rot: [0, TAU],
        spin: calm ? [-0.6, 0.6] : [-2.6, 2.6],
        alphaOver: pix ? undefined : fade(0.08, 0.32),
        color: ['core', 'primary', 'secondary'],
        glow: 0.16,
      });
    }
  }

  // ---- 6. Pale faceted ice chips flying up in a wide, separated fan and settling under strong gravity within 0.5 s.
  if (fx.p.chipCount >= 1) {
    fx.sprites({
      name: 'chips',
      at: BITE_AT,
      sprite: 'shard',
      count: fx.p.chipCount * fx.intensity,
      emit: 0.06,
      life: [0.28, 0.48],
      from: { shape: 'arc', r: cSize * 0.42, a0: 0.2, a1: Math.PI - 0.2, at: [0, -0.04] },
      dir: UP,
      spread,
      speed: [2.8 * spray * k, 6.8 * spray * k],
      gravity: 13.8,
      drag: 1.3,
      size: [0.09 * k, 0.16 * k],
      aspect: [1.3, 2.1],
      sizeOver: keys([0, 0.35], [0.12, 1], [0.74, 0.86], [1, 0]),
      rot: 'velocity',
      spin: calm ? [-1.0, 1.0] : [-7.5, 7.5],
      alphaOver: pix ? undefined : fade(0.05, 0.24),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });
  }

  // ---- Signals, crisp tactile camera punch and sharp carbide-on-ice sounds.
  fx.signal('bite', BITE_AT);
  fx.feel({ at: BITE_AT, shake: 0.2 * Math.min(1.5, depth), hitstop: 28, zoom: 0.025 });

  fx.sound('whoosh', { at: 0.01, pitch: 1.4, volume: 0.35 });
  fx.sound('hit', { at: BITE_AT, pitch: 1.35 + 0.15 * depth, volume: 0.9 });
  if (fx.p.chipCount >= 1) {
    fx.sound('sparkle', { at: BITE_AT + 0.03, pitch: 1.45, volume: 0.55 });
  }
}

export default defineEffect({
  id: 'ice.ice-race-studded-tyres',
  title: 'Ice Race Studded Tyres',
  category: 'ice',
  kind: 'spray',
  objects: ['stud'],
  source: 'ice-race-studded-tyres/carbide-stud-first-bite',
  use: 'A tungsten carbide tyre stud bites into packed snow, cracking open a jagged ice crater and throwing up a fan of pale ice chips and frost spray that settles within half a second. Place at the tyre contact point.',
  find: {
    en: ['studded tyre', 'carbide stud', 'ice bite', 'snow crater', 'ice chips', 'rally snow', 'frost spray', 'ice crack'],
    zh: ['钉胎咬冰', '冰面赛车', '雪壳裂坑', '冰屑飞溅', '雪地抓地', '碎冰喷溅'],
  },
  events: ['hit.light', 'footstep', 'break.stone'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  center: [0, 0.35],
  // At max params: sprayHeight 1.85 + craterSize 1.95 + biteDepth 1.3 + buoyant elemental lift.
  extentMax: 3.8,
  elemental: true,
  params: {
    biteDepth: {
      default: 0.72, min: 0.25, max: 1.3,
      about: 'How deeply the tungsten carbide stud drives into the snow crust, enlarging the crater and fracture cracks.',
    },
    chipCount: {
      default: 18, min: 0, max: 40,
      about: 'Number of pale ice chips flying up in a fan from the stud bite; 0 for none.',
    },
    sprayHeight: {
      default: 1.15, min: 0.55, max: 1.85,
      about: 'How high the fan of ice chips and frost spray arcs upward before settling.',
    },
    fanSpread: {
      default: 1.65, min: 0.65, max: 2.5,
      about: 'Angular width in radians of the flying ice chip fan.',
    },
    craterSize: {
      default: 1.35, min: 0.7, max: 1.95,
      about: 'Half-width in units of the cracked snow crater opening beneath the stud.',
    },
    crackRays: {
      default: 6, min: 4, max: 9,
      about: 'Number of jagged ice fracture rays splitting outward from the crater; rounded to a whole number.',
    },
    studSize: {
      default: 1.02, min: 0.55, max: 1.4,
      about: 'Scale of the plunging tungsten carbide tyre stud.',
    },
    powderCount: {
      default: 12, min: 0, max: 28,
      about: 'Number of fine packed-snow powder puffs kicked off the crater rim; 0 for none.',
    },
  },
  variants: {
    glacierSpike: {
      about: 'Deep blue glacial ice bite with deep carbide penetration, towering cyan chip spray and nine sharp fracture cracks.',
      colors: ['#4ce4ff', '#1b4a8c', '#c8f8ff', '#ffffff'],
      params: { biteDepth: 1.2, sprayHeight: 1.65, chipCount: 32, crackRays: 9, craterSize: 1.75 },
    },
    gravelSpark: {
      about: 'Bare tarmac-and-frost scrape: fiery amber carbide sparks and tight low chips with no snow powder or frost fan.',
      colors: ['#ff9c33', '#5c2c16', '#ffe45e', '#ffffff'],
      params: { biteDepth: 0.5, sprayHeight: 0.9, fanSpread: 1.0, powderCount: 0, chipCount: 24 },
      parts: { roosterFan: { off: true } },
    },
    powderSkim: {
      about: 'A light skim across fresh powder: shallow quick bite, wide airy snow cloud and compact crater.',
      speed: 1.25,
      shake: 0.4,
      params: { biteDepth: 0.32, craterSize: 0.85, powderCount: 24, chipCount: 8, sprayHeight: 0.8 },
    },
    metalChipFan: {
      about: 'A tight amber flash throws a wide fan of tumbling steel chips into the air.',
      colors: ['#465164', '#303943', '#a0aab4', '#fff6de'],
      glow: 0,
      params: { craterSize: 0.7, chipCount: 26, sprayHeight: 1.48, fanSpread: 2.4, powderCount: 0 },
      parts: {
        stud: { off: true }, crater: { off: true }, roosterFan: { off: true },
        crackFlash: { size: 0.62, colors: ['#bc7024', '#773d17', '#ffae38', '#fff6c4'] },
        chips: { size: 1.16 },
      },
    },
    rallyLaunch: {
      about: 'A full-throttle studded rally launch: oversized stud, wide high-speed ice fan and strong impact punch.',
      colors: ['#73c8ff', '#2a3c5e', '#ff6640', '#ffffff'],
      shake: 1.8,
      params: { studSize: 1.32, biteDepth: 1.1, sprayHeight: 1.75, chipCount: 36, fanSpread: 2.2, craterSize: 1.85 },
    },
    fissureSpikes: {
      about: 'Deep white fissures split the snow crust wide and carve a narrow burst of tall snow spikes.',
      colors: ['#c9e0f2', '#2c4d73', '#e6f5ff', '#ffffff'],
      params: {
        biteDepth: 1.3, craterSize: 1.95, crackRays: 9, sprayHeight: 1.85,
        fanSpread: 0.65, chipCount: 40, powderCount: 0, studSize: 1.0,
      },
      parts: {
        chips: { delay: 0.12, size: 1.45, stretch: [0.65, 1.3] },
        roosterFan: { off: true },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
