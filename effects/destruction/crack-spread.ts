import { clamp01, defineEffect, ease, keys, pulse, Rng } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { crackBranches, crackImpact, crackRings } from '../../shapes/crack-web.ts';

type Params = 'branches' | 'size' | 'damage' | 'width' | 'jagged' | 'forks' | 'rings' | 'chips';

/** Two seconds: a whole number of drawings at both 15 fps (toon) and 12 fps (pixel), so the standing cycle never stutters. */
const PERIOD = 2;
/** Seconds the initial star of cracks takes to race outward to the starting damage level. */
const OPEN = 0.55;
/** Seconds the cracks take to fade/thin away cleanly after stop(). */
const RELEASE = 0.6;
/** Crack radius as a share of the shape quad half-size, leaving clean margin so no fracture or glow clips the quad edge. */
const WEB_RADIUS = 0.84;

interface Chip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  aspect: number;
  age: number;
  life: number;
  tone: number;
  r: number;
}

interface ChipState {
  rng: Rng;
  chips: Chip[];
  stepStage: number;
  peakDamage: number;
  flakeTimer: number;
}

/** Shared by normal and reduced-motion builds so every part, parameter and sound stays aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const size = fx.p.size;
  const quad = size / WEB_RADIUS;
  const branches = Math.round(fx.p.branches);
  const jagged = fx.p.jagged;
  const forks = fx.p.forks;
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const onLight = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;
  // Flat themes need solid opaque lines and moderate glow so pixel premultiplied alpha never triggers ghost warnings.
  const lineGlow = flat ? 0.45 : 0.9;
  const lineScale = fx.look.theme.pixel > 0 ? 0.85 : 1 + 0.12 * (chunk - 1);
  const baseWidth = 0.02 * fx.p.width * lineScale;
  const ringWidth = 0.0155 * fx.p.width * fx.p.rings * lineScale;
  const impactCore: Role = onLight && flat ? 'accent' : 'core';

  /** Current live damage 0..1 from handle.set('damage', n), falling back to the declared `damage` parameter. */
  const liveDamage = (): number => clamp01(fx.input('damage', fx.p.damage));

  /** Stepped fracture progression during the opening `OPEN` window: initial star, then two rapid crack jumps. */
  const openDamage = (u: number): number => {
    const target = liveDamage();
    const prog = keys([0, 0.22], [0.24, 0.42], [0.42, 0.45], [0.58, 0.74], [0.74, 0.78], [0.92, 1], [1, 1])(u);
    return target * prog;
  };

  /** Critical stress glow 0..1 as damage approaches 1, pulsing gently when ready to give way. */
  const stressOf = (dmg: number, u: number): number => {
    const s = clamp01((dmg - 0.55) / 0.45);
    const wave = calm ? 0.85 : 0.72 + 0.28 * pulse(1)(u);
    return s * s * wave;
  };

  // On stop(), soft themes fade and thin gently; flat themes thin solidly to zero well before the release ends, then
  // collapse their empty quad size to 0 unseen so stepped themes never hold a live quad at the final frame.
  const flatQuadDrop = keys([0, 1], [0.6, 1], [0.82, 0]);
  const closeBranches = flat
    ? { size: flatQuadDrop, p: { width: keys([0, 1], [0.55, 0]), stress: keys([0, 1], [0.35, 0]) } }
    : { alpha: keys([0, 1], [0.82, 0]), p: { width: keys([0, 1], [0.9, 0.25]), stress: keys([0, 1], [0.5, 0]) } };
  const closeRings = flat
    ? { size: flatQuadDrop, p: { width: keys([0, 1], [0.48, 0]), stress: keys([0, 1], [0.3, 0]) } }
    : { alpha: keys([0, 1], [0.78, 0]), p: { width: keys([0, 1], [0.85, 0.25]), stress: keys([0, 1], [0.45, 0]) } };
  const closeImpact = flat
    ? { size: flatQuadDrop, p: { radius: keys([0, 1], [0.5, 0]) } }
    : { alpha: keys([0, 1], [0.75, 0]), p: { radius: keys([0, 1], [0.8, 0.3]) } };

  // ---- Critical fracture stress glow behind the web (soft themes) + reactive light (all themes).
  if (soft) {
    fx.shape(glow, {
      name: 'glow',
      size: size * 0.96,
      color: 'accent',
      color2: 'primary',
      glow: 0.9,
      alpha: (u) => {
        const d = liveDamage();
        const critical = stressOf(d, u);
        return (0.08 + 0.18 * critical) * (0.7 + 0.3 * d);
      },
      p: { radius: 1, power: 2.2 },
      close: { alpha: keys([0, 1], [0.7, 0]), size: keys([0, 1], [0.75, 0.6]) },
    });
  }
  fx.light({
    name: 'glow',
    color: 'accent',
    intensity: (u) => 0.35 + 0.9 * stressOf(liveDamage(), u),
    radius: size * 2.2,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  // ---- Opening spread (0..OPEN): the star cracks bloom and jump outward, handing off seamlessly to the standing web.
  const openParams = { radius: WEB_RADIUS, branches, jagged, phase, solid: flat ? 1 : 0 };
  if (fx.p.rings > 0) {
    fx.shape(crackRings, {
      name: 'rings',
      loop: false,
      dur: OPEN,
      size: quad,
      color: 'secondary',
      color2: 'core',
      color3: 'accent',
      glow: lineGlow,
      p: {
        ...openParams,
        damage: openDamage,
        width: ringWidth,
        stress: (u) => stressOf(openDamage(u), 0),
      },
      close: closeRings,
    });
  }
  fx.shape(crackBranches, {
    name: 'branches',
    loop: false,
    dur: OPEN,
    size: quad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: lineGlow,
    p: {
      ...openParams,
      forks,
      damage: openDamage,
      width: baseWidth,
      stress: (u) => stressOf(openDamage(u), 0),
    },
    close: closeBranches,
  });
  fx.shape(crackImpact, {
    name: 'impact',
    loop: false,
    dur: OPEN,
    size: quad,
    color: 'accent',
    color2: impactCore,
    color3: 'primary',
    glow: lineGlow,
    p: {
      radius: (u) => (0.1 + 0.08 * ease.outCubic(u)) * (0.85 + 0.15 * fx.p.width),
      branches,
      damage: openDamage,
      stress: (u) => stressOf(openDamage(u), 0),
      phase,
      solid: flat ? 1 : 0,
    },
    close: closeImpact,
  });

  // ---- Standing reactive web (at OPEN..stop): tracks live handle.set('damage', 0..1) and glows when near 1.
  if (fx.p.rings > 0) {
    fx.shape(crackRings, {
      name: 'rings',
      at: OPEN,
      size: quad,
      color: 'secondary',
      color2: 'core',
      color3: 'accent',
      glow: lineGlow,
      p: {
        ...openParams,
        damage: () => liveDamage(),
        width: ringWidth,
        stress: (u) => stressOf(liveDamage(), u),
      },
      close: closeRings,
    });
  }
  fx.shape(crackBranches, {
    name: 'branches',
    at: OPEN,
    size: quad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: lineGlow,
    p: {
      ...openParams,
      forks,
      damage: () => liveDamage(),
      width: baseWidth,
      stress: (u) => stressOf(liveDamage(), u),
    },
    close: closeBranches,
  });
  fx.shape(crackImpact, {
    name: 'impact',
    at: OPEN,
    size: quad,
    color: 'accent',
    color2: impactCore,
    color3: 'primary',
    glow: lineGlow,
    p: {
      radius: 0.18 * (0.85 + 0.15 * fx.p.width),
      branches,
      damage: () => liveDamage(),
      stress: (u) => stressOf(liveDamage(), u),
      phase,
      solid: flat ? 1 : 0,
    },
    close: closeImpact,
  });

  // ---- Reactive chip bursts & tension flakes: each crack jump throws off tiny chips that fall under gravity,
  // respond to wind and bounce on a floor.
  if (fx.p.chips > 0) {
    const simSeed = fx.rand.int(0x7fffffff);
    const chipScale = fx.p.chips;
    const chipGrav = 3.2;

    const spawnBurst = (s: ChipState, count: number, ringFrac: number, speedScale: number, io: SimIo): void => {
      const n = Math.max(1, Math.round(count * chipScale * io.intensity * io.density * (calm ? 0.55 : 1)));
      const floor = io.floor;
      for (let i = 0; i < n; i += 1) {
        if (s.chips.length < 140) {
          const ang = s.rng.angle();
          const rad = size * ringFrac * s.rng.range(0.65, 1.05);
          const x = Math.cos(ang) * rad;
          let y = Math.sin(ang) * rad;
          if (floor && y < floor.y) y = floor.y + 0.02;
          const spd = s.rng.range(0.55, 1.65) * speedScale * (calm ? 0.45 : 1);
          s.chips.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd + s.rng.range(0.25, 0.8) * speedScale,
            rot: s.rng.angle(),
            spin: calm ? 0 : s.rng.range(-9, 9),
            size: s.rng.range(0.055, 0.105) * (0.8 + 0.2 * fx.p.width),
            aspect: s.rng.range(1.1, 1.9),
            age: 0,
            life: s.rng.range(0.32, 0.58),
            tone: s.rng.next(),
            r: s.rng.next(),
          });
        }
      }
    };

    fx.sim<ChipState>({
      name: 'chips',
      init(): ChipState {
        return { rng: new Rng(simSeed), chips: [], stepStage: 0, peakDamage: 0, flakeTimer: 0 };
      },
      step(s: ChipState, dt: number, t: number, _rng, io: SimIo): void {
        const dmg = clamp01(io.input('damage', fx.p.damage));
        if (!io.stopped) {
          // Opening crack jumps: impact star at t=0, ring 1 jump at 0.18s, outer spread at 0.42s.
          if (s.stepStage === 0) {
            s.stepStage = 1;
            s.peakDamage = dmg * 0.35;
            spawnBurst(s, 7, 0.18, 1.05, io);
          }
          if (s.stepStage === 1 && t >= 0.18) {
            s.stepStage = 2;
            s.peakDamage = Math.max(s.peakDamage, dmg * 0.7);
            spawnBurst(s, 6, 0.46, 0.9, io);
          }
          if (s.stepStage === 2 && t >= 0.42) {
            s.stepStage = 3;
            s.peakDamage = Math.max(s.peakDamage, dmg);
            spawnBurst(s, 7, 0.74, 0.85, io);
          }
          // Live reactive jumps: whenever the game pushes damage higher, shed a fresh ring chip burst!
          if (s.stepStage >= 3 && dmg > s.peakDamage + 0.08) {
            const ringFrac = clamp01(0.22 + 0.62 * dmg);
            spawnBurst(s, 8, ringFrac, 1.0, io);
            s.peakDamage = dmg;
          }
          // Subtle tension flakes shedding from the strained fracture web while active.
          const flakeRate = (1.6 + 4.2 * dmg) * chipScale * io.intensity * io.density * (calm ? 0.5 : 1);
          s.flakeTimer += flakeRate * dt;
          while (s.flakeTimer >= 1) {
            s.flakeTimer -= 1;
            spawnBurst(s, 1, 0.25 + 0.55 * dmg * s.rng.next(), 0.55, io);
          }
        }

        const floor = io.floor;
        const g = chipGrav * io.gravity;
        const w = io.wind;
        for (let i = s.chips.length - 1; i >= 0; i -= 1) {
          const p = s.chips[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            s.chips.splice(i, 1);
          } else {
            p.vx += w * dt;
            p.vy -= g * dt;
            const drag = Math.exp(-1.8 * dt);
            p.vx *= drag;
            p.vy *= drag;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.rot += p.spin * dt;
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              if (p.vy < 0) p.vy = -p.vy * floor.bounce;
              p.vx *= Math.max(0, 1 - floor.friction * 0.35);
            }
          }
        }
      },
      draw(s: ChipState, pen: Pen, _t: number, io: SimIo): void {
        // In flat themes shrink remaining chips cleanly to zero early in the release before alpha fades them.
        const stopShrink = io.stopped && flat ? clamp01(1 - io.sinceStop / (RELEASE * 0.35)) : 1;
        if (stopShrink <= 0.01) return;
        for (let i = 0; i < s.chips.length; i += 1) {
          const p = s.chips[i]!;
          const u = clamp01(p.age / p.life);
          const sz = p.size * keys([0, 0.5], [0.14, 1], [0.72, 0.85], [1, 0])(u) * stopShrink;
          if (sz > 0.002) {
            const role: Role = u < 0.16 && !flat ? 'core' : p.tone < 0.55 ? 'accent' : 'secondary';
            pen.mark({
              x: p.x,
              y: p.y,
              size: sz,
              aspect: p.aspect,
              rot: p.rot,
              sprite: 'shard',
              color: role,
              alpha: flat ? 1 : keys([0, 0.85], [0.15, 1], [0.75, 0.85], [1, 0])(u),
              glow: lineGlow,
              rand: p.r,
            });
          }
        }
      },
    });
  }

  // ---- Audio & subtle tactile crack feel.
  fx.sound('hit', { at: 0, volume: 0.55, pitch: 1.28 });
  fx.sound('pop', { at: 0.18, volume: 0.35, pitch: 1.55 });
  fx.sound('pop', { at: 0.42, volume: 0.4, pitch: 1.38 });
  if (!calm) {
    fx.feel({ at: 0, shake: 0.08, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'destruction.crack-spread',
  title: 'Spreading cracks',
  category: 'destruction',
  kind: 'branch',
  objects: [],
  use: 'Cracks spread and branch across a surface before it breaks: play it at the impact spot, raise the live "damage" input from 0 to 1 as hits accumulate, and stop it when the surface heals or shatters.',
  find: {
    en: ['cracks', 'spreading cracks', 'fracture', 'crack web', 'spiderweb crack', 'cracked glass', 'cracked ice', 'damage cracks', 'cracked screen'],
    zh: ['裂纹蔓延', '碎裂纹', '蛛网裂纹', '玻璃裂痕', '冰裂', '破损裂纹'],
  },
  events: [],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.04,
  extent: 2.3,
  // At size 3.6 the web quad spans 3.6 / 0.84 = 4.29 units, with flying chips inside 4.5.
  extentMax: 4.6,
  elemental: true,
  params: {
    branches: { default: 7, min: 4, max: 12, about: 'Primary radial cracks radiating from the impact point; rounded to a whole number.' },
    size: { default: 1.8, min: 0.7, max: 3.6, about: 'Radius of the cracked surface area in units; 1.8 covers a shield or pane, 3.6 a wide wall or screen.' },
    damage: { default: 0.85, min: 0.15, max: 1, about: 'Default fracture progression from 0 to 1 when the game does not drive handle.set("damage", n): low shows an impact star, 1 a full glowing web.' },
    width: { default: 1, min: 0.45, max: 2.2, about: 'Thickness of the crack lines: 0.45 hairline glass fractures, 2.2 deep stone fissures.' },
    jagged: { default: 1, min: 0.15, max: 2, about: 'How sharply each crack zigzags as it races outward: 0.15 nearly straight glass lines, 2 jagged stone breaks.' },
    forks: { default: 1, min: 0, max: 2, about: 'Length and prominence of side-branches splitting off the main cracks; 0 draws plain radial cracks.' },
    rings: { default: 1, min: 0, max: 2, about: 'Thickness and visibility of the concentric spiderweb rings joining the radial cracks; 0 for none.' },
    chips: { default: 1, min: 0, max: 2.5, about: 'Splinters and dust chips bursting off each fracture jump and flaking under strain; 0 for none.' },
  },
  variants: {
    glass: {
      about: 'Shattered safety glass: fine, crisp radial hairlines and dense icy spiderweb rings with sharp splinters.',
      colors: ['#c8f6ff', '#4ea8ff', '#ffffff'],
      params: { branches: 10, width: 0.55, jagged: 0.35, rings: 1.4, forks: 0.8, chips: 1.5 },
    },
    ice: {
      about: 'Cracking glacier ice: bold jagged pale-blue fractures, deep cobalt stress rings and heavy flying ice chips.',
      colors: ['#7ce8ff', '#2855d8', '#e6fbff'],
      params: { branches: 6, width: 1.4, jagged: 1.6, rings: 1.2, forks: 1.5, chips: 1.8 },
    },
    stone: {
      about: 'Cracking stone: thick, deeply jagged earth fissures with strong side-branches and no glowing aura.',
      colors: ['#c8b08a', '#6b5b4a', '#ffd27d'],
      params: { branches: 5, width: 1.9, jagged: 1.9, forks: 1.6, rings: 0.5, chips: 2 },
      parts: { glow: { off: true } },
    },
    critical: {
      about: 'Critical fracture overload: a wide crimson-amber web pulsing brightly at full damage, ready to give way.',
      colors: ['#ff5a2b', '#c4183c', '#ffe66d'],
      params: { damage: 1, branches: 9, size: 2.4, width: 1.3, rings: 1.6, forks: 1.5 },
      volume: 1.25,
    },
    hairline: {
      about: 'Early impact cracks: fine, crisp branching fractures radiating from the hit with no spiderweb rings.',
      colors: ['#5246e5', '#231d6b', '#12b8c9'],
      blend: 'normal',
      params: { damage: 0.62, size: 1.85, branches: 8, width: 0.85, jagged: 0.85, forks: 1.7, rings: 0, chips: 1 },
      volume: 0.65,
    },
    scoredSeams: {
      about: 'Straight scores across a surface narrow and seal when the effect stops.',
      colors: ['#b39e84', '#b0a593', '#645442', '#392e27'],
      blend: 'normal',
      glow: 0,
      speed: 0.75,
      volume: 0,
      params: { damage: 0.94, size: 2.2, branches: 6, width: 1.85, jagged: 0.15, forks: 0, rings: 0, chips: 0 },
      parts: { glow: { off: true }, impact: { off: true } },
    },
    threadPulse: {
      about: 'Fine cracks radiate from a single point and pulse with a soft violet glow.',
      colors: ['#492994', '#594293', '#ffabfc', '#fcf1ff'],
      glow: 1.25,
      speed: 1.2,
      params: { damage: 1, size: 1.95, branches: 10, width: 0.45, jagged: 0.9, forks: 0.52, rings: 0, chips: 0 },
      parts: { impact: { off: true } },
    },
    chimneySoot: {
      about: 'A charcoal soot stain spreads in thick forks from the mouth of a chimney.',
      colors: ['#494443', '#79736e', '#262320', '#181717'],
      blend: 'normal',
      glow: 0,
      speed: 0.32,
      volume: 0,
      params: { damage: 0.85, size: 2.3, branches: 6, width: 2.2, jagged: 1.95, forks: 1.3, rings: 0, chips: 1.9 },
      parts: { glow: { size: 1.4 }, impact: { size: 1.8 }, chips: { size: 0.72 } },
    },
    flintWaves: {
      about: 'Jagged rings crack outward through flint in successive waves, scattering small stone flakes.',
      colors: ['#57585b', '#696961', '#a29885', '#a6a39b'],
      blend: 'normal',
      glow: 0,
      speed: 0.52,
      params: { damage: 0.96, size: 2.45, branches: 12, width: 0.75, jagged: 1.85, forks: 0, rings: 1.12, chips: 1.4 },
      parts: { branches: { size: 0.34 }, glow: { off: true }, impact: { off: true } },
    },
    skyRift: {
      about: 'Dark fissures fork slowly across a bright sky without a flash or falling debris.',
      colors: ['#30294e', '#262041', '#211d37', '#0b0916'],
      blend: 'normal',
      glow: 0,
      speed: 0.46,
      params: { damage: 1, size: 3.2, branches: 5, width: 1.05, jagged: 1.85, forks: 1.65, rings: 0, chips: 0 },
      parts: { glow: { off: true }, impact: { off: true } },
    },
    searedCrust: {
      about: 'Fine branching sear cracks spread slowly across a browned steak crust in a thin crazed network with no glow.',
      colors: ['#933d17', '#30130a', '#f2b55a'],
      blend: 'normal',
      glow: 0,
      speed: 0.6,
      volume: 0.7,
      params: { damage: 1, size: 2.1, branches: 12, width: 0.48, jagged: 1.8, forks: 2, rings: 0.5, chips: 0 },
      parts: { glow: { off: true }, impact: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
