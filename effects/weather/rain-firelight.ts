import { clamp01, defineEffect, ease, keys, parseColor, TAU } from '../../core/index.ts';
import type { Fx, Paint, Particle, Rgb, Role } from '../../core/index.ts';
import { firelitCurtain } from '../../shapes/firelit-curtain.ts';

type Param = 'width' | 'height' | 'density' | 'length' | 'slant' | 'fireReach' | 'flicker' | 'sway' | 'glowSize' | 'catch';

/**
 * Drag on the drops. Each raindrop is born falling at its slant speed and is pulled toward it by a gravity along
 * the rain's own direction, DRAG times that speed, as weather.rain does: the game's gravity scales the pull and
 * the born speed together, so gravity 0 lets the rain hang still, and wind blows the curtain sideways.
 */
const DRAG = 4;

/** The hue of water in degrees: the blue a theme's watery role sits nearest. */
const WATER_HUE = 205;

const smooth = (x: number): number => ease.smooth(clamp01(x));

/** How far a theme colour is from reading as water: its hue's distance from WATER_HUE in degrees, 180 for a grey. */
function dry(c: Rgb): number {
  const max = Math.max(c[0], c[1], c[2]);
  const chroma = max - Math.min(c[0], c[1], c[2]);
  if (chroma < 0.15) return 180;
  const h = max === c[0] ? (c[1] - c[2]) / chroma : max === c[1] ? (c[2] - c[0]) / chroma + 2 : (c[0] - c[1]) / chroma + 4;
  const d = Math.abs((((h * 60) % 360) + 360) % 360 - WATER_HUE);
  return Math.min(d, 360 - d);
}

/** The rain curtain and its firelight, shared by the full and the calm reduced-motion version. */
function firelit(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const W = p.width;
  const H = p.height;
  const half = W / 2;
  const halfH = H / 2;
  const onDark = fx.look.backdrop !== 'light';
  const coarse = fx.look.theme.pixel > 0;
  const inked = fx.look.outline > 0;
  const sprite = inked ? 'disc' as const : 'streak' as const;
  const up = fx.look.gravity < 0 ? -1 : 1;
  const pull = Math.abs(fx.look.gravity);
  const slant = p.slant;
  const dir = Math.atan2(-up, slant);
  const stretch = Math.hypot(1, slant);
  const cosD = Math.cos(dir);
  const sinD = Math.sin(dir);
  // Vertical fall over a drop's whole life: the curtain's height and a soft margin above and below it.
  const fall = H + 1.2;
  const still = pull < 0.15;
  const phase = fx.rand.range(0, TAU);

  // Default roles: rain takes the theme's most watery role (and its second when that is cool too), so the curtain
  // stays cold in neon, toon and pixel alike; firelight keeps the fixed warm 'gold' until a game recolours it.
  const own = (r: Role): Rgb => parseColor((onDark ? undefined : fx.look.theme.onLight?.[r]) ?? fx.look.theme.roles[r]) ?? fx.look.rgb[r];
  const wet = (['primary', 'secondary', 'accent'] as const).map((r) => ({ r, d: dry(own(r)) })).sort((a, b) => a.d - b.d);
  const cold: Role = wet[0] && wet[0].d <= 90 ? wet[0].r : onDark ? 'core' : 'dark';
  const deep: Role = cold === wet[0]?.r && wet[1] && wet[1].d <= 70 ? wet[1].r : cold;
  const rec = (name: string): boolean => fx.recoloured(name);
  const farColor: Paint = rec('farRain') ? 'secondary' : deep;
  // Recoloured, the three roles a list lands on are painted in turn: main on near rain, secondary on far rain,
  // accent on lit streaks and the firelight's outer lobes, core near white.
  const nearColor: Paint = rec('rain') ? ['primary', 'secondary', 'accent', 'secondary'] : onDark ? ['core', cold, cold] : [cold, cold, deep];
  const glintColor: Paint = rec('glints') ? ['gold', 'accent', 'core'] : onDark ? ['core', 'gold', 'gold'] : 'gold';

  // The warm spill behind the rain. Its shader gutters and sways on whole harmonics of the loop, so it closes
  // cleanly and is steady in reduced motion.
  const swing = calm ? 0.3 : 1;
  // Over a light backdrop the theme's 'core' is the deepened colour of its paper (deep blue in neon), which would
  // turn a warm highlight muddy: the hot centre stays warm 'gold' until a game recolours the part itself.
  const hotRole: Role = rec('firelight') ? 'core' : onDark ? 'core' : 'gold';
  fx.shape(firelitCurtain, {
    name: 'firelight', dur: fx.duration, pos: [0, 0], size: [half, halfH],
    color: 'gold', color2: hotRole, color3: rec('firelight') ? 'accent' : 'gold', glow: 0.55,
    p: { reach: p.fireReach, flicker: p.flicker * swing, sway: p.sway * swing, phase, scale: p.glowSize, light: onDark ? 0 : 1 },
    close: { size: keys([0, 1], [0.25, 0.85], [0.72, 0.14], [0.9, 0]) },
  });
  const flicker = p.flicker * swing;
  fx.light({
    name: 'firelight', color: 'gold', dur: fx.duration, pos: [half * 0.32, -halfH * 0.15], radius: half * 0.95,
    intensity: (u: number) => {
      const a = TAU * u;
      const gut = 0.62 + 0.38 * (0.46 * Math.sin(3 * a + phase) + 0.31 * Math.sin(7 * a + 2.3 * phase) + 0.23 * Math.sin(11 * a + 0.7 * phase));
      return Math.max(0.08, 0.88 + (gut - 0.88) * flicker) * fx.intensity;
    },
    close: { alpha: keys([0, 1], [0.35, 0.8], [0.9, 0]) },
  });

  // A streak enters beyond the edge it comes from, falls through the curtain and leaves beyond the far edge; its
  // alpha fades near the box edges and over the ends of its life, so no streak ever hangs hard in the air.
  const topEdge = halfH + 0.6;
  const botEdge = -halfH - 0.6;
  const span = 2 * p.fireReach;
  const bound = 1 - 2 * p.fireReach;
  const twinge = calm ? 6 : 17;
  const makeClip = (speed: number, lit: boolean) => {
    const fx0 = cosD * 0.05 * speed;
    const fy0 = sinD * 0.05 * speed;
    return (q: Particle): void => {
      const halfLen = q.size * q.aspect * 0.9;
      const moving = Math.hypot(q.vx, q.vy);
      if (moving < 0.25 * speed) q.rot = Math.atan2(q.vy + fy0, q.vx + fx0);
      const cx = Math.cos(q.rot);
      const sy = Math.sin(q.rot);
      const outer = Math.abs(q.x) + Math.abs(cx) * halfLen;
      const hiY = Math.max(q.y + sy * halfLen, q.y - sy * halfLen);
      const loY = Math.min(q.y + sy * halfLen, q.y - sy * halfLen);
      const side = smooth((half + 0.35 - outer) / 0.5);
      const along = up > 0
        ? smooth((topEdge - q.y) / 0.55) * smooth((loY - botEdge) / 0.5)
        : smooth((q.y - botEdge) / 0.55) * smooth((topEdge - hiY) / 0.5);
      const life = smooth(q.u / 0.08) * smooth((1 - q.u) / 0.1);
      let env = side * along * life;
      if (lit) {
        const xn = q.x / half;
        const reach = smooth((xn - bound + 0.18 * span) / (0.3 * span));
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(q.age * twinge + q.r[0] * TAU));
        env *= reach * tw;
      }
      if (env <= 0.04) q.alpha = 0;
      else q.alpha *= env;
    };
  };

  const lineAt = (y: number, shift: number) => ({
    shape: 'line' as const, from: [-half - shift * 0.5, up * y] as [number, number], to: [half - shift * 0.5, up * y] as [number, number],
  });
  const across = { shape: 'box' as const, w: W * 0.92, h: H * 0.86, at: [0, 0] as [number, number] };
  const ending = { size: keys([0, 1], [0.22, 0.8], [0.42, 0]) };

  // Drift of a drop over its life from the slant and from the game's wind (through the same drag), so the spawn
  // line can sit upwind of the curtain.
  const driftOf = (life: number): number => slant * fall + (still ? 0 : (fx.look.wind / DRAG) * (life - (1 - Math.exp(-DRAG * life)) / DRAG));

  // Far rain: slower, smaller, dimmer streaks behind the near curtain.
  const farLife = 1;
  const farV = (fall * 1.08) / farLife;
  fx.sprites({
    name: 'farRain', sprite, rate: 10 * W * p.density * fx.intensity, life: farLife,
    from: still ? across : lineAt(halfH + 0.6, driftOf(farLife)),
    dir, spread: 0, speed: [farV * stretch * pull * 0.86, farV * stretch * pull * 1.08],
    gravity: [cosD * farV * DRAG * up, sinD * farV * DRAG * up] as [number, number],
    drag: DRAG, size: [0.036, 0.05], aspect: [5.5 * p.length, 8.5 * p.length] as [number, number],
    rot: 'velocity' as const, color: farColor, alpha: coarse ? 1 : onDark ? 0.5 : 0.62,
    glow: onDark ? 0.26 : 0.1, close: ending, each: makeClip(farV, false),
  });

  // Near rain: the cool streaks of the curtain itself.
  const nearLife = 0.5;
  const nearV = (fall * 1.08) / nearLife;
  const nearRate = 11 * W * p.density;
  fx.sprites({
    name: 'rain', sprite, rate: nearRate * fx.intensity, life: nearLife,
    from: still ? across : lineAt(halfH + 0.6, driftOf(nearLife)),
    dir, spread: 0, speed: [nearV * stretch * pull * 0.88, nearV * stretch * pull * 1.08],
    gravity: [cosD * nearV * DRAG * up, sinD * nearV * DRAG * up] as [number, number],
    drag: DRAG, size: [0.05, 0.072], aspect: [8 * p.length, 12 * p.length] as [number, number],
    rot: 'velocity' as const, color: nearColor, alpha: coarse ? 1 : 0.92,
    glow: onDark ? 0.5 : 0.18, close: ending, each: makeClip(nearV, false),
  });

  // Warm highlights: streaks that catch the firelight, only in the lit part of the curtain, twinkling as they pass.
  fx.sprites({
    name: 'glints', sprite, rate: nearRate * p.catch * fx.intensity, life: nearLife,
    from: still ? across : lineAt(halfH + 0.6, driftOf(nearLife)),
    dir, spread: 0, speed: [nearV * stretch * pull * 0.88, nearV * stretch * pull * 1.08],
    gravity: [cosD * nearV * DRAG * up, sinD * nearV * DRAG * up] as [number, number],
    drag: DRAG, size: [0.056, 0.08], aspect: [7.5 * p.length, 11 * p.length] as [number, number],
    rot: 'velocity' as const, color: glintColor, alpha: coarse ? 1 : 0.96,
    glow: onDark ? 0.88 : 0.35, close: ending, each: makeClip(nearV, true),
  });

  fx.sound('rain', { loop: true, volume: Math.min(1, 0.34 + 0.28 * p.density) });
}

export default defineEffect({
  id: 'weather.rain-firelight',
  title: 'Rain curtain in firelight',
  category: 'weather',
  use: 'Play it over a stretch of falling rain beside a fire or torch, so warm light flickers through the cool streaks.',
  find: {
    en: ['rain curtain catching firelight', 'firelit rain', 'rain glowing in firelight', 'warm flickering rain', 'rain beside a fire', 'torchlight in the rain'],
    zh: ['火光中的雨幕', '雨幕映着火光', '火光闪烁的雨', '火把下的雨', '暖光里的雨帘'],
  },
  events: ['weather.rain', 'fire.burn'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 4.1, extentMax: 5.9,
  kind: 'drops', objects: [],
  params: {
    width: { default: 7, min: 3, max: 11, about: 'Width of the rain curtain in units.' },
    height: { default: 5.6, min: 3.5, max: 8, about: 'Height of the rain curtain in units.' },
    density: { default: 1, min: 0.4, max: 1.8, about: 'How thick the rain falls: 0.4 a light shower, 1 steady rain, 1.8 a downpour.' },
    length: { default: 1, min: 0.5, max: 2, about: 'Length of each rain streak.' },
    slant: { default: 0.12, min: -0.45, max: 0.45, about: 'Sideways drift of the rain per unit of fall; negative slants to the left.' },
    fireReach: { default: 0.62, min: 0.15, max: 1, about: 'Share of the curtain width the warm firelight reaches from the right side.' },
    flicker: { default: 0.75, min: 0, max: 1, about: 'How much the firelight gutters and jumps; 0 for a steady warm glow.' },
    sway: { default: 0.07, min: 0, max: 0.25, about: 'How far the firelight sways across the curtain; 0 holds it still.' },
    glowSize: { default: 1, min: 0.5, max: 1.6, about: 'Size of the warm lobes of firelight inside the curtain.' },
    catch: { default: 0.6, min: 0, max: 1, about: 'How many streaks catch a warm highlight from the fire; 0 for none.' },
  },
  variants: {
    downpour: {
      about: 'A hard slanting downpour where most streaks catch the firelight.',
      params: { density: 1.7, length: 1.5, slant: 0.3, catch: 0.9, fireReach: 0.72 }, speed: 1.12,
    },
    hearth: {
      about: 'A sparse gentle drizzle beside a steady hearth, with few warm glints and little guttering.',
      params: { density: 0.5, length: 0.75, catch: 0.35, flicker: 0.3, sway: 0.025, fireReach: 0.5 }, speed: 0.85,
    },
    gale: {
      about: 'A wind-torn curtain driven hard sideways, its firelight flaring wide with wild flicker.',
      params: { slant: 0.42, flicker: 1, sway: 0.2, fireReach: 1, glowSize: 1.35, catch: 1, height: 6.6, width: 8.4 },
    },
    ember: {
      about: 'Warm ember-coloured rain lit almost entirely by a great fire.',
      colors: ['#ffcf7a', '#ff6a2a', '#ffe9b0', '#fff6dc'],
      params: { fireReach: 0.85, flicker: 0.9, catch: 0.8, glowSize: 1.15 },
    },
  },
  build(fx) { firelit(fx, false); },
  reduced(fx) { firelit(fx, true); },
});
