import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { runeBolt, runeGlyph } from '../../shapes/rune-bolt.ts';

export default defineEffect({
  id: 'projectile.rune-bolt',
  title: 'Rune-trail bolt',
  category: 'projectile',
  use: 'Play at the caster and aim it at a target: a glowing bolt flies across, lighting a chain of rune glyphs in the air behind it, then bursts on arrival and sends the "hit" signal.',
  find: {
    en: ['rune bolt', 'purple bolt', 'glowing rune trail', 'rune trail projectile', 'arcane bolt', 'magic rune shot', 'violet spell bolt', 'glyph trail'],
    zh: ['符文飞弹', '紫色能量弹', '发光符文拖尾', '符文轨迹法术', '魔法符文飞弹', '奥术飞弹'],
  },
  events: ['attack.shoot', 'spell.cast', 'projectile.fire'],
  timing: 'once',
  duration: 1.15,
  extent: 4.4,
  extentMax: 7.6,
  elemental: true,
  kind: 'trail',
  objects: [],
  params: {
    flight: { default: 0.42, min: 0.22, max: 0.55, about: 'Seconds the bolt takes to reach its target.' },
    reach: { default: 5.6, min: 3.2, max: 9, about: 'Distance flown along its direction when no target is given.' },
    bend: { default: 0, min: -1.4, max: 1.4, about: 'How far the flight bows sideways at its middle, in units: 0 flies straight, positive arcs up, negative down.' },
    size: { default: 0.26, min: 0.16, max: 0.42, about: 'Radius of the bolt head in units.' },
    trail: { default: 0.22, min: 0.1, max: 0.38, about: 'Length of the glowing wake, as the seconds of flight it keeps.' },
    runes: { default: 5, min: 3, max: 8, about: 'How many rune glyphs stay lit along the flight path.' },
    runeSize: { default: 0.54, min: 0.38, max: 0.64, about: 'Half-size of each rune glyph in units.' },
    linger: { default: 0.46, min: 0.28, max: 0.58, about: 'Seconds each rune stays lit behind the bolt.' },
    twist: { default: 0.45, min: 0, max: 1.2, about: 'Radians each rune turns as it cools; 0 holds it upright.' },
    sparks: { default: 28, min: 8, max: 60, about: 'Sparks shed per second of flight; a share also flies off where it lands.' },
    impact: { default: 1, min: 0.5, max: 1.7, about: 'Size of the landing burst, ring and flash against the head.' },
  },
  variants: {
    violet: {
      about: 'A deep violet lance with a longer-burning chain of larger runes.',
      colors: ['#d7a8ff', '#8a3dff', '#ffa6f2'],
      params: { runeSize: 0.6, linger: 0.54, twist: 0.8, trail: 0.3 },
    },
    swift: {
      about: 'A fast dart that dips in a low arc, leaving four small runes and a short streak.',
      params: { flight: 0.25, size: 0.24, trail: 0.18, runes: 4, runeSize: 0.46, linger: 0.34, sparks: 18, impact: 0.9, twist: 0.15, bend: -0.5 },
    },
    heavy: {
      about: 'A huge, slow shot leaving seven broad runes behind a heavy landing burst.',
      params: { flight: 0.55, size: 0.4, trail: 0.36, runes: 7, runeSize: 0.6, linger: 0.56, sparks: 48, impact: 1.55, twist: 0.3 },
    },
    hexed: {
      about: 'A sickly green curse that scatters many sparks and leaves no shock ring.',
      colors: ['#a6ff4a', '#2f9b2a', '#e9ffb4'],
      params: { runes: 8, runeSize: 0.46, linger: 0.5, twist: 1.1, sparks: 56, bend: 0.7 },
      parts: { ring: { off: true } },
    },
  },
  build(fx) {
    const flight = fx.p.flight;
    const reach = fx.p.reach;
    const bend = fx.p.bend;
    const size = fx.p.size;
    const trailLen = fx.p.trail;
    const runeCount = Math.max(1, Math.round(fx.p.runes));
    const runeSize = fx.p.runeSize;
    const linger = fx.p.linger;
    const twist = fx.p.twist;
    const sparkRate = fx.p.sparks;
    const impact = fx.p.impact;

    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const intensity = fx.intensity;

    // With a target the bolt flies from the origin to it; without one it flies `reach` across its own centre.
    const start: Vec2 = fx.target ? [0, 0] : [-reach / 2, 0];
    const goal: Vec2 = fx.target ?? [reach / 2, 0];
    const dx = goal[0] - start[0];
    const dy = goal[1] - start[1];
    // The bow shares a gentle seeded drift, so two plays of one effect are never the same straight line.
    const bow = bend * 4 + fx.rand.range(-0.05, 0.05);

    const progress = (age: number): number => {
      const raw = clamp01(age / flight);
      return raw * 0.84 + ease.outCubic(raw) * 0.16;
    };
    const pointAt = (age: number): Vec2 => {
      const t = progress(age);
      return [start[0] + dx * t, start[1] + dy * t + bow * t * (1 - t)];
    };
    const angleAt = (age: number): number => {
      const t = progress(age);
      return Math.atan2(dy + bow * (1 - 2 * t), dx || 1e-4);
    };
    fx.motion((age) => pointAt(age));

    const launchBack = angleAt(0) + Math.PI;
    const headHw = size * 4;
    const headHh = size * 3;
    const headDur = flight;
    const headOpen = (u: number): number => ease.outCubic(clamp01((u * headDur) / 0.06));
    const headAlpha = keys([0, 0], [0.08, 1], [0.82, 1], [1, 0]);

    // ---- 1. The wake: a wide two-tone ribbon and a hot inner core, both laid along the flight path.
    const trailDur = flight + trailLen + 0.16;
    const shutTime = 0.16;
    const trailW = size * 3.2;
    const wake = (w: number) => (u: number): number => {
      const open = clamp01((u * trailDur) / 0.04);
      const shut = clamp01(((1 - u) * trailDur) / shutTime);
      return w * open * shut;
    };
    fx.trail({
      name: 'trail', at: 0, dur: trailDur, length: trailLen, width: wake(trailW),
      color: ['secondary', 'accent', 'primary'], glow: 0.85, segments: 26,
    });
    fx.trail({
      name: 'trail', at: 0, dur: trailDur, length: trailLen * 0.82, width: wake(trailW * 0.42),
      color: ['primary', 'core'], glow: 1, segments: 26,
    });
    // Two thin forked wisps crackle along the wake, so the streak is more than one tapered band.
    const wispLen = trailLen * 0.72;
    const wispW = size * (soft ? 0.62 : 0.78);
    const wispOpen = keys([0, 0], [0.1, 1], [0.78, 1], [1, 0]);
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'trail', at: 0, dur: flight, segments: 16,
        path: (s: number, u: number): Vec2 => {
          const age = u * flight;
          const back = pointAt(Math.max(0, age - wispLen * (1 - s)));
          const now = pointAt(age);
          const nx = Math.cos(angleAt(age) + Math.PI / 2);
          const ny = Math.sin(angleAt(age) + Math.PI / 2);
          const wave = side * Math.sin((s * 2.2 + u * 2.4 + (side > 0 ? 0 : 0.5)) * Math.PI * 2)
            * (size * 0.85) * Math.sin(Math.PI * s);
          return [back[0] - now[0] + nx * wave, back[1] - now[1] + ny * wave];
        },
        width: (u: number) => wispW * wispOpen(u),
        taper: (s: number) => Math.sin(Math.PI * s) ** 1.1,
        color: side > 0 ? ['secondary', 'accent', 'secondary'] : ['accent', 'primary', 'accent'],
        glow: 0.9,
      });
    }

    // ---- 2. The runes: each lights the instant the bolt passes and stays fixed in the air, cooling and turning away.
    const symbolBase = fx.rand.int(8);
    const runeSpan = runeSize * 1.02;
    const popTime = 0.11;
    for (let i = 0; i < runeCount; i += 1) {
      const born = flight * ((i + 1) / runeCount);
      const spot = pointAt(born);
      const tilt = fx.rand.range(-0.2, 0.2);
      const turn = fx.rand.sign();
      const symbol = (symbolBase + i) % 8;
      fx.shape(runeGlyph, {
        name: 'runes', at: born, dur: linger,
        pos: (u: number): Vec2 => {
          const cur = pointAt(born + u * linger);
          return [spot[0] - cur[0], spot[1] - cur[1]];
        },
        size: (u: number) => runeSpan * (0.58 + 0.42 * ease.outCubic(clamp01((u * linger) / popTime))),
        rot: (u: number) => tilt + turn * twist * ease.outCubic(u),
        color: 'secondary', color2: 'core', color3: 'accent',
        alpha: keys([0, 0], [0.08, 1], [0.42, 1], [0.95, 0], [1, 0]),
        glow: 0.9,
        p: {
          symbol,
          weight: flat ? 0.14 : 0.112,
          heat: keys([0, 1], [0.16, 0.52], [0.5, 0.18], [1, 0]),
          halo: 1,
          ring: 0.65,
        },
      });
    }

    // ---- 3. The bolt head: an aura (in soft themes), then the elongated blade with its hot core, riding the flight.
    if (soft) {
      fx.shape(glow, {
        name: 'bolt', at: 0, dur: headDur,
        size: (u: number) => size * 3.1 * (0.86 + 0.14 * ease.outCubic(headOpen(u))) * (0.9 + 0.1 * Math.sin(u * 24)),
        color: 'secondary', color2: 'accent', alpha: keys([0, 0], [0.07, 0.62], [0.86, 0.62], [1, 0]), glow: 1,
        p: { power: 2.4, radius: 0.92 },
      });
    }
    fx.shape(runeBolt, {
      name: 'bolt', at: 0, dur: headDur,
      size: [
        (u: number) => headHw * (0.6 + 0.4 * ease.outCubic(headOpen(u))),
        (u: number) => headHh * (0.6 + 0.4 * ease.outCubic(headOpen(u))),
      ],
      rot: (u: number) => angleAt(u * headDur),
      color: 'secondary', color2: 'core', color3: 'accent',
      alpha: headAlpha, glow: 1,
      p: { glow: 1, heat: 0.72, pulse: 1 },
    });

    // ---- 4. Sparks shed along the flight, staying where they were born (world), buoyant under real gravity.
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0, dur: flight, rate: sparkRate * intensity,
      life: [0.18, 0.34], from: { shape: 'disc', r: size * 0.55 },
      dir: launchBack, spread: 0.9, speed: [0.9, 3.2], gravity: -0.8, drag: 2.6,
      size: [0.05, 0.1], aspect: [2.2, 3.6], sizeOver: keys([0, 0.1], [0.16, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 1, world: true,
    });

    // ---- 5. Landing at the target: a soft flash (soft themes), a star burst, a ring and flying sparks.
    const land = { at: flight };
    const big = (0.5 + size * 1.25) * impact;
    if (soft) {
      fx.shape(glow, {
        ...land, name: 'burst', dur: 0.2, size: (u: number) => big * (0.9 + 0.55 * ease.outExpo(u)),
        color: 'accent', color2: 'core', alpha: fall(0.12), glow: 1, p: { power: 2.2, radius: 0.95 },
      });
    }
    fx.shape(burst, {
      ...land, name: 'burst', dur: 0.18, size: (u: number) => big * (0.52 + 0.68 * ease.outExpo(u)),
      rot: fx.rand.angle(), color: 'primary', color2: 'core', alpha: fall(0.3), glow: 0.95,
      p: { spikes: 6, sharp: 1.8, radius: 0.88, inner: 0.2, jitter: 0.45 },
    });
    const ringR = (0.8 + size * 1.9) * impact;
    fx.shape(ring, {
      ...land, name: 'ring', dur: 0.34, size: (u: number) => ringR * (0.78 + 0.22 * ease.outCubic(u)),
      color: 'secondary', color2: 'accent', alpha: fall(0.15), glow: 0.85,
      p: { radius: ramp(0.1, 0.86, ease.outCubic), width: ramp(0.16, 0.025), bloom: 0.8 },
    });
    fx.sprites({
      ...land, name: 'sparks', sprite: 'spark', count: Math.max(3, Math.round(sparkRate * 0.35 * intensity)),
      life: [0.2, 0.42], speed: [2.4, 6], drag: 5.5, gravity: 1.2,
      size: [0.055, 0.1], aspect: [2, 3.8], sizeOver: fall(0.3),
      color: ['core', 'primary', 'accent'], glow: 1,
    });

    // ---- Light, sound, feel and the moment the game hears as the hit.
    const lit = flight + 0.26;
    fx.light({
      name: 'bolt', dur: lit, color: 'primary', radius: 2.8,
      intensity: keys([0, 1], [flight / lit, 1], [(flight + 0.05) / lit, 1.7], [1, 0]),
    });
    fx.sound('shoot');
    fx.sound('sparkle', { at: 0.02, volume: 0.3 });
    fx.sound('hit', { at: flight, volume: 0.75 });
    fx.feel({ at: flight, shake: 0.12 });
    fx.signal('hit', flight);
  },
});
