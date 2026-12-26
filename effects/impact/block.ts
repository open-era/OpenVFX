import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { guardPlate, guardWave } from '../../shapes/guard.ts';

type Params = 'plateSize' | 'sparks' | 'plateCurve' | 'plateThick' | 'hold' | 'sparkSpeed' | 'dust' | 'push';

// Plate half-height inside its quad, leaving room for thickness and soft glow without clipping the quad border.
const SPAN = 0.74;
const HALF_PI = Math.PI / 2;

/** Both normal and reduced-motion builds share one function; `calm` removes recoil/shake and slows the sparks. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.plateSize;
  const curve = fx.p.plateCurve;
  const thickScale = fx.p.plateThick;
  const hold = fx.p.hold;
  const push = fx.p.push;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  // Quad sizing and exact arc apex/tip x coordinates in effect units (matching guardArc in shapes/guard.ts).
  const plateQuad = S / SPAN;
  const sagittaUv = SPAN * 0.65 * curve;
  const apexX = -0.45 * sagittaUv * plateQuad;
  const tipX = 0.55 * sagittaUv * plateQuad;
  const floorY = -0.76 * S;

  // Broad curved plate thickness in uv units so it reads unmistakably as a flat curved shield wall, not a thin line.
  const baseThick = (soft ? 0.125 : 0.135 * Math.sqrt(chunk)) * thickScale;

  // ---- 1. Curved guard plate facing back toward the attacker (-x): snaps on, holds for `hold` s, then thins shut.
  // Recoils slightly along +x as it absorbs the blow, without ever breaking open.
  const plateDur = Math.min(0.28, hold + 0.14);
  const uSnap = Math.min(0.14, 0.025 / plateDur);
  const uHold = Math.min(0.76, (hold + 0.02) / plateDur);
  const recoil = calm ? 0 : 0.16 * push;

  for (const [zf, af] of [[-0.24, 0.45], [-0.12, 0.65], [0, 1], [0.12, 0.65], [0.24, 0.45]] as const) {
    const bowX = 0.08 * curve * S * (zf / 0.24) * (zf / 0.24);
    fx.shape(guardPlate, {
      name: 'plate', dur: plateDur, facing: 'upright',
      pos: (u) => [recoil * ease.outCubic(Math.min(1, u / Math.max(uHold, 0.1))) + bowX, 0, zf * S],
      // Drop quad to 0 after thickness hits 0 so flat/pixel themes leave zero ghost and zero pop.
      size: (u) => (u > 0.94 ? 0 : plateQuad * (u < uSnap ? 0.84 + 0.16 * ease.outCubic(u / uSnap) : 1)),
      color: 'primary', color2: 'core', color3: 'secondary',
      // Dimmer than a clean hit: restrained glow and opacity on soft themes; crisp 3-band cel slab on flat themes.
      glow: soft ? 0.55 : 0.1,
      alpha: flat ? 1 : keys([0, 0.85 * af], [uHold, 0.74 * af], [0.95, 0]),
      p: {
        span: keys([0, SPAN * 0.88], [uSnap, SPAN], [uHold, SPAN], [0.93, SPAN * 0.62]),
        curve,
        thick: keys([0, baseThick * 1.08], [uSnap, baseThick], [uHold, baseThick * 0.94], [0.92, 0]),
        ripple: ramp(0.05, 1.08, ease.outCubic),
        heat: keys([0, 0.86], [uSnap, 0.72], [uHold, 0.56], [0.93, 0.14]),
      },
    });
  }

  // ---- 2. Surface deflection wave: force spreads sideways up and down along the curved wall instead of bursting.
  const waveW = (soft ? 0.036 : 0.042 * Math.sqrt(chunk)) * Math.sqrt(thickScale);
  for (const [zf, af] of [[-0.22, 0.55], [0, 1], [0.22, 0.55]] as const) {
    const bowX = 0.08 * curve * S * (zf / 0.24) * (zf / 0.24);
    fx.shape(guardWave, {
      name: 'wave', at: 0.01, dur: 0.24, facing: 'upright',
      pos: (u) => [recoil * ease.outCubic(u) + bowX, 0, zf * S],
      size: (u) => (u > 0.96 ? 0 : plateQuad * 1.04),
      color: 'primary', color2: 'core', glow: soft ? 0.75 : 0.15,
      alpha: flat ? 1 : keys([0, af], [0.3, af * 0.7], [1, 0]),
      p: {
        span: SPAN * 0.98,
        curve,
        travel: ramp(0.05, 1.02, ease.outCubic),
        width: keys([0, waveW], [0.38, waveW * 0.85], [0.94, 0]),
        segLen: keys([0, 0.16], [0.42, 0.2], [0.94, 0.02]),
        offset: baseThick * 0.65,
      },
    });
  }

  // ---- 3. Muted contact glint on the attacker-facing (-x) apex: dimmer and calmer than a clean hit burst.
  const frontX = apexX - baseThick * 0.32 * plateQuad;
  if (soft) {
    fx.shape(glow, {
      name: 'contact', dur: 0.13, facing: 'upright',
      pos: (u) => [frontX + recoil * 0.4 * ease.out(u), 0, 0],
      size: [0.24 * S, 0.58 * S],
      color: 'primary', color2: 'core', glow: 0.72,
      alpha: keys([0, 0.66], [0.32, 0.5], [1, 0]),
      p: { power: 1.85 },
    });
  } else {
    fx.shape(disc, {
      name: 'contact', dur: 0.1, facing: 'upright',
      pos: [frontX, 0, 0],
      size: [(u) => 0.08 * S * (1 - ease.in(u)), (u) => 0.42 * S * (1 - ease.in(u))],
      color: 'core', color2: 'core', glow: 0, alpha: 1,
      p: { radius: 0.76, bloom: 0 },
    });
  }

  // ---- 4. Sparks scraping off the upper and lower rim sideways along the plate (never passing through into +x).
  const sparkTotal = Math.round(fx.p.sparks * fx.intensity);
  if (sparkTotal > 0) {
    const half = Math.max(1, Math.round(sparkTotal / 2));
    const topSpeed = (calm ? 0.55 : 1) * fx.p.sparkSpeed;
    // Deflect slightly into -x along the curved rim tangent so sparks scrape off the front face rather than passing through.
    const deflect = 0.2 + 0.38 * curve;
    const sparkCommon = {
      name: 'sparks', at: 0.015, sprite: 'spark' as const, count: half, emit: 0.03,
      life: [0.14, 0.23] as const, spread: 0.4, speed: [topSpeed * 0.58, topSpeed * 1.12] as const,
      drag: 5.2, gravity: 5.0,
      size: [0.058, 0.09] as const, aspect: soft ? ([2.5, 4.5] as const) : ([1.9, 3.1] as const),
      sizeOver: keys([0, 0.55], [0.14, 1], [0.7, 0.74], [0.95, 0]),
      alphaOver: flat ? 1 : fade(0.05, 0.35),
      color: ['core', 'primary', 'secondary'] as const, glow: soft ? 0.92 : 0.2,
    };
    fx.sprites({
      ...sparkCommon,
      from: { shape: 'line', from: [frontX - 0.04 * S, 0.22 * S], to: [tipX * 0.65, 0.78 * S] },
      flight: { from3d: { shape: 'sphere', at: [frontX, 0.4 * S, 0], r: 0.32 * S }, tilt: 0.26, dragZ: 2.2, flowZ: 0.16 },
      dir: HALF_PI + deflect,
    });
    fx.sprites({
      ...sparkCommon,
      from: { shape: 'line', from: [frontX - 0.04 * S, -0.22 * S], to: [tipX * 0.65, -0.78 * S] },
      flight: { from3d: { shape: 'sphere', at: [frontX, -0.4 * S, 0], r: 0.32 * S }, tilt: 0.26, dragZ: 2.2, flowZ: 0.16 },
      dir: -HALF_PI - deflect,
    });
  }

  // ---- 5. Small puff of dust skidding backward along the floor (+x) as the defender is pushed.
  const dustCount = Math.round(fx.p.dust * fx.intensity);
  if (dustCount > 0) {
    const puffScale = Math.sqrt(S) / Math.sqrt(chunk);
    fx.sprites({
      name: 'dust', at: 0.025, sprite: 'puff', count: dustCount, emit: 0.055,
      life: [0.15, 0.23],
      from: { shape: 'line', from: [0.12 * S, floorY], to: [0.34 * S + 0.32 * push, floorY] },
      flight: { from3d: { shape: 'sphere', at: [0.24 * S + 0.16 * push, floorY, 0], r: 0.26 * S }, tilt: 0.14, dragZ: 2.6, flowZ: 0.1 },
      dir: 0.14, spread: 0.28,
      speed: [(calm ? 1.6 : 2.8) * push, (calm ? 3.0 : 5.4) * push],
      drag: 5.2, gravity: -1.1,
      size: [0.16 * puffScale, 0.26 * puffScale],
      // On flat/pixel themes shrink crisply to 0 at full alpha so puffs never turn into dithered checkerboards.
      sizeOver: keys([0, 0.45], [0.22, 1], [0.72, 0.85], [0.95, 0]),
      rot: [0, 6.28], spin: calm ? 0 : [-2.4, 2.4],
      alpha: soft ? 0.72 : 1,
      alphaOver: flat ? 1 : fade(0.08, 0.42),
      color: ['core', 'primary', 'secondary', 'dark'], glow: soft ? 0.18 : 0,
    });
  }

  // ---- 6. Restrained guard light, dull clang sound, 30 ms hit-stop, no screen flash.
  fx.light({
    name: 'light', dur: Math.min(0.24, hold + 0.08), color: 'primary',
    intensity: keys([0, 0.72 * k], [0.55, 0.58 * k], [1, 0]),
    radius: 2.2 * S,
  });

  fx.sound('shield', { volume: 0.72, pitch: 0.72 });
  fx.sound('hit', { volume: 0.45, pitch: 0.62 });
  fx.feel(calm ? { hitstop: 30 } : { shake: 0.07, hitstop: 30 });
}

export default defineEffect({
  id: 'impact.block',
  title: 'Block',
  category: 'impact',
  kind: 'rings',
  objects: [],
  use: 'A hit lands on a raised guard, shield or weapon and does no harm. Place it at the guard point and aim it along +x, the direction of the blow.',
  find: {
    en: ['block', 'guard', 'guard flash', 'blocked hit', 'shield block', 'deflect', 'clank', 'no damage'],
    zh: ['格挡', '防御', '格挡闪光', '盾挡', '挡住', '防御火花'],
  },
  events: ['hit.blocked', 'shield.hit'],
  timing: 'once',
  duration: 0.35,
  extent: 1.75,
  // At plateSize 1.8, sparkSpeed 14, push 1.4 and plateThick 2, scraping sparks reach ~3.7 units.
  extentMax: 3.9,
  elemental: true,
  source: 'fighting-games/guard-flash',
  params: {
    plateSize: { default: 0.95, min: 0.45, max: 1.8, about: 'Half-height of the curved guard plate in units; 0.95 covers a character\'s guard.' },
    sparks: { default: 12, min: 0, max: 32, about: 'How many sparks scrape sideways off the rim of the guard plate; 0 for none.' },
    plateCurve: { default: 0.42, min: 0.08, max: 0.85, about: 'How strongly the guard plate curves back toward the attacker: 0.08 is nearly a flat wall, 0.85 a deep buckler arc.' },
    plateThick: { default: 1, min: 0.45, max: 2, about: 'Thickness of the guard plate slab: 0.45 is a slender energy pane, 2 is a heavy tower-shield barrier.' },
    hold: { default: 0.1, min: 0.03, max: 0.18, about: 'Seconds the guard plate holds solid before thinning away.' },
    sparkSpeed: { default: 7.5, min: 3.5, max: 14, about: 'Top speed of the sparks scraping sideways off the plate rim, in units per second.' },
    dust: { default: 7, min: 0, max: 18, about: 'Small dust puffs skidding backward along the floor as the defender is pushed; 0 for none.' },
    push: { default: 0.65, min: 0.2, max: 1.4, about: 'How far backward along +x the floor dust skids as the defender braces, in units.' },
  },
  variants: {
    tower: {
      about: 'A heavy tower-shield block: a tall, thick, nearly flat iron-gold barrier with a long hold and heavy floor skid.',
      colors: ['#e8c468', '#7a5c2e', '#fff6d6'],
      params: { plateSize: 1.5, plateCurve: 0.14, plateThick: 1.75, hold: 0.16, dust: 14, push: 1.15 },
      shake: 1.6, pitch: 0.8,
    },
    buckler: {
      about: 'A tight curved buckler deflection: a compact, deeply curved steel-blue arc throwing fast bright sparks off its rim.',
      colors: ['#7ec8ff', '#2a5a99', '#eef8ff'],
      params: { plateSize: 0.62, plateCurve: 0.78, plateThick: 0.8, sparks: 22, sparkSpeed: 11.5, dust: 3 },
      pitch: 1.25,
    },
    blade: {
      about: 'A sword-cross guard: a slim, flat silver-white wall throwing a crisp spray of steel sparks with no floor dust.',
      colors: ['#d8e6f5', '#6e8299', '#ffffff'],
      params: { plateSize: 0.85, plateCurve: 0.1, plateThick: 0.5, hold: 0.06, sparks: 26, sparkSpeed: 12, dust: 0 },
      parts: { dust: { off: true } },
      pitch: 1.35,
    },
    aegis: {
      about: 'An arcane barrier ward: a glowing violet-cyan energy pane whose force waves flare across the rim without sparks.',
      colors: ['#8f6bff', '#3b2099', '#c8f4ff'],
      params: { plateSize: 1.25, plateCurve: 0.52, plateThick: 1.2, hold: 0.15, sparks: 0, dust: 5 },
      parts: { sparks: { off: true } },
      pitch: 0.9,
    },
    chip: {
      about: 'A light jab absorbed on guard: a small, dim flash with a few slow sparks and a short step back.',
      scale: 0.72,
      params: { sparks: 6, sparkSpeed: 5, hold: 0.06, dust: 4, push: 0.35 },
      shake: 0.5, hitstop: 0.5, volume: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
