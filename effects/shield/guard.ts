import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { guardShield } from '../../shapes/shield-guard.ts';

type Params = 'size' | 'curvature' | 'thickness' | 'rim' | 'offset' | 'sheen' | 'stress' | 'motes';

// Horizontal pivot (in quad half-size units) left of the quad centre that the fold scales the shield toward. It
// matches the `pivot` input of shapes/shield-guard.ts so the solid body and its drawn faces fold together.
const PIVOT = 0.28;
// Depth of the solid shield body in quad half-size units, extruded behind the drawn faces.
const DEPTH = 0.42;

// Closed crescent outline of the shield body in quad coordinates (shifted right by PIVOT to match the pivot).
// It traces the shader's outer arc, rounded tip caps and inner arc so the solid matches the drawn silhouette.
function guardOutline(height: number, thick: number, curve: number): readonly (readonly [number, number])[] {
  const th = 0.18 + (1.24 - 0.18) * curve;
  const rArc = Math.max(height / Math.max(Math.sin(th), 0.05), 0.1);
  const bow = rArc * (1 - Math.cos(th));
  const cx = -rArc * Math.cos(th);
  const C = cx - 0.42 * bow + PIVOT;
  const taper = (a: number): number => 0.26 + 0.74 * Math.cos(Math.min(Math.abs(a) / Math.max(th, 0.01), 1) * 1.5707963);
  const pts: [number, number][] = [];
  const N = 14, K = 5;
  for (let i = 0; i <= N; i++) {
    const a = -th + (2 * th * i) / N;
    const r = rArc + thick * taper(a);
    pts.push([C + r * Math.cos(a), r * Math.sin(a)]);
  }
  const tipT = thick * 0.26;
  // Rounded top tip cap (+theta), from the outer edge round to the inner edge.
  const tx = C + rArc * Math.cos(th), ty = rArc * Math.sin(th);
  const rx = Math.cos(th), ry = Math.sin(th), ax = -Math.sin(th), ay = Math.cos(th);
  for (let j = 1; j < K; j++) {
    const phi = (Math.PI * j) / K, c = Math.cos(phi), s = Math.sin(phi);
    pts.push([tx + tipT * (c * rx + s * ax), ty + tipT * (c * ry + s * ay)]);
  }
  for (let i = N; i >= 0; i--) {
    const a = -th + (2 * th * i) / N;
    const r = rArc - thick * taper(a);
    pts.push([C + r * Math.cos(a), r * Math.sin(a)]);
  }
  // Rounded bottom tip cap (-theta), from the inner edge round to the outer edge.
  const bx = C + rArc * Math.cos(th), by = -rArc * Math.sin(th);
  const brx = Math.cos(th), bry = -Math.sin(th), bax = -Math.sin(th), bay = -Math.cos(th);
  for (let j = 1; j < K; j++) {
    const phi = Math.PI * (1 - j / K), c = Math.cos(phi), s = Math.sin(phi);
    pts.push([bx + tipT * (c * brx + s * bax), by + tipT * (c * bry + s * bay)]);
  }
  return pts;
}

type ShieldSolid = { kind: 'extrude'; outline: readonly (readonly [number, number])[]; depth: number; bevel: number };
const solidOf = new Map<string, ShieldSolid>();

// Two seconds per slow drifting inner sheen: whole number of frames in toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
// Brief raise when the character puts their guard up.
const OPEN = 0.18;
// Seconds for the half-shield to fold back toward the character and fade on stop().
const RELEASE = 0.38;

/** Shared builder for normal and reduced-motion (`calm`) modes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const curve = fx.p.curvature;
  const offX = fx.p.offset * (0.55 + 0.45 * S);

  // Live reactive stress 0..1: games call handle.set('stress', n) as hits weaken the guard.
  const stressNow = (): number => clamp01(fx.input('stress', fx.p.stress));

  // Shield world-space dimensions inside a generously margined square quad so halos never clip.
  const heightW = 1.04 * S * k;
  const thickW = 0.29 * S * k * fx.p.thickness;
  const rimW = 0.048 * S * k * fx.p.rim * (flat ? Math.sqrt(chunk) * 1.4 : 1);
  const theta = 0.18 + (1.24 - 0.18) * curve;
  const bowW = heightW * Math.tan(theta * 0.5);
  // Extra room for the inward fold shift (0.38 of quad) and outer rim halo.
  const quad = Math.max(heightW * 1.22, (bowW * 0.78 + thickW) * 1.42) + 0.18 * S;

  const baseP = {
    height: heightW / quad,
    curve,
    thick: thickW / quad,
    rim: rimW / quad,
    pivot: PIVOT,
    sheen: calm ? -fx.p.sheen : fx.p.sheen,
    stress: stressNow,
    solid: flat ? 1 : 0,
  };

  // Solid shield body: an extruded crescent with the drawn face layers standing on its front face.
  const key = `${baseP.height.toFixed(5)}|${baseP.thick.toFixed(5)}|${curve.toFixed(5)}`;
  let solid = solidOf.get(key);
  if (!solid) {
    const tipT = baseP.thick * 0.26;
    solid = { kind: 'extrude', outline: guardOutline(baseP.height, baseP.thick, curve), depth: DEPTH,
      bevel: Math.min(0.03, tipT * 0.35) };
    solidOf.set(key, solid);
  }
  const pivotX = offX - PIVOT * quad;
  const halfDepth = 0.5 * DEPTH * quad;
  // Height of the shield's centre above the floor the solid body stands over (its lower tip rests just above it).
  const baseY = S * k * (1.04 + 0.0754 * fx.p.thickness) + 0.03 * S * k;
  const front = (offset: number): readonly [number, number, number] => [pivotX, baseY, halfDepth + offset];

  // Close curve: folds back in toward the character (-x), then collapses quad size to 0 well before RELEASE ends
  // so neither flat nor soft themes leave a ghost or a pop on the last frame.
  const foldOut = flat ? keys([0, 1], [0.68, 0], [1, 0]) : keys([0, 1], [0.82, 0], [1, 0]);
  const sizeOut = flat ? keys([0, 1], [0.7, 1], [0.8, 0], [1, 0]) : keys([0, 1], [0.8, 1], [0.9, 0], [1, 0]);
  const fadeOut = flat ? 1 : keys([0, 1], [0.82, 0], [1, 0]);
  const closeFold = { size: sizeOut, alpha: fadeOut, p: { fold: foldOut } };
  const closeShell = { size: (end: number): number => sizeOut(end) * (0.08 + 0.92 * foldOut(end)), alpha: fadeOut };

  // ---- Solid shield body: extruded crescent behind the drawn faces, folding and closing with them.
  fx.mesh({
    name: 'shell', geometry: solid, at: OPEN, dur: PERIOD, pos: [pivotX, 0, baseY],
    size: quad, count: 1, variation: 0, rot: 0, tilt: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: flat ? 0.05 : 0.24,
    alpha: flat ? 1 : 0.58, close: closeShell, fallback: 'none',
  });

  // ---- Opening (0..0.18 s): the half-shield unfolds quickly out in front of the character.
  const unfold = (u: number): number => 0.15 + 0.85 * ease.outBack(u);
  fx.shape(guardShield, {
    name: 'shield', loop: false, dur: OPEN, pos: front(0.012), facing: 'upright', size: quad,
    color: 'primary', color2: 'core', color3: 'secondary', glow: flat ? 0.15 : 0.55,
    p: { ...baseP, fold: unfold, pass: 0 },
    close: closeFold,
  });
  fx.shape(guardShield, {
    name: 'rim', loop: false, dur: OPEN, pos: front(0.014), facing: 'upright', size: quad,
    color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0.25 : 0.95,
    p: { ...baseP, fold: unfold, pass: 1 },
    close: closeFold,
  });

  // ---- Standing (0.18 s onward, 2 s seamless cycle): quiet translucent curved barrier with bright leading rim,
  // slow drifting inner sheen, and reactive stress cracks. On stop, folds back toward the character.
  fx.shape(guardShield, {
    name: 'shield', at: OPEN, dur: PERIOD, pos: front(0.012), facing: 'upright', size: quad,
    color: 'primary', color2: 'core', color3: 'secondary', glow: flat ? 0.15 : 0.55,
    p: { ...baseP, fold: 1, pass: 0 },
    close: closeFold,
  });
  fx.shape(guardShield, {
    name: 'rim', at: OPEN, dur: PERIOD, pos: front(0.014), facing: 'upright', size: quad,
    color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0.25 : 0.95,
    p: { ...baseP, fold: 1, pass: 1 },
    close: closeFold,
  });
  fx.shape(guardShield, {
    name: 'sheen', at: OPEN, dur: PERIOD, pos: front(0.016), facing: 'upright', size: quad,
    color: 'accent', color2: 'core', color3: 'primary', glow: flat ? 0.35 : 0.9,
    p: { ...baseP, fold: 1, pass: 2 },
    close: closeFold,
  });

  // Quiet shimmer motes drifting gently up along the curved front rim (longest life 1 s divides 2 s period).
  // Real negative buoyancy (`gravity: -0.75`) so Styling.gravity and Styling.wind act naturally on them.
  const arcSpan = theta * 0.9;
  const arcR = heightW / Math.max(Math.sin(theta), 0.1);
  const arcCenterX = offX - bowW * 0.42 - arcR * Math.cos(theta);
  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: fx.p.motes * fx.intensity, life: [0.55, 1],
      from: { shape: 'arc', r: arcR + thickW * 0.6, a0: -arcSpan, a1: arcSpan, at: [arcCenterX, baseY] },
      dir: Math.PI / 2, spread: 0.4, speed: [0.15, 0.45], drag: 1.8, gravity: -0.75,
      size: [0.045, 0.08], sizeOver: bump(0.35), alphaOver: fade(0.15, 0.35),
      color: ['accent', 'core', 'primary'], glow: 1,
      depthOffset: (p) => halfDepth + (p.r[3] - 0.5) * 0.8 * (0.5 + 0.5 * S),
      close: { size: keys([0, 1], [0.22, 0]) },
    });
  }

  // Opening lock-in rim sparks (crisp, staggered along +x as the shield unfolds).
  fx.sprites({
    name: 'motes', loop: false, at: 0.08, emit: 0.05, sprite: 'spark', count: Math.round(7 * k), life: [0.14, 0.24],
    from: { shape: 'arc', r: arcR + thickW * 0.5, a0: -arcSpan * 0.85, a1: arcSpan * 0.85, at: [arcCenterX, baseY] },
    speed: calm ? [0.6, 1.3] : [1.3, 2.6], drag: 5, gravity: 2.2,
    size: [0.05, 0.062], aspect: [2, 3], sizeOver: fall(0.3), alphaOver: fade(0.1, 0.45),
    color: ['core', 'primary'], glow: 1,
    depthOffset: (p) => halfDepth + (p.r[3] - 0.5) * 0.5 * (0.5 + 0.5 * S),
  });

  // Dynamic guard light: opens smoothly with the shield, breathes gently in sync with the 2 s sheen, and
  // brightens noticeably as reactive stress approaches 1.
  fx.light({
    name: 'light', loop: false, dur: OPEN, pos: [offX + bowW * 0.25, baseY], color: 'primary',
    intensity: (u) => (0.1 + 0.32 * ease.outCubic(u)) + 0.95 * stressNow() * ease.outCubic(u),
    radius: 2.6 * S * k,
    close: { alpha: ramp(1, 0, ease.out) },
  });
  fx.light({
    name: 'light', at: OPEN, dur: PERIOD, pos: [offX + bowW * 0.25, baseY], color: 'primary',
    intensity: (u) => 0.42 + (calm ? 0.14 * (0.5 - 0.5 * Math.cos(u * TAU)) : 0.18 * Math.sin(u * Math.PI)) + 0.95 * stressNow(),
    radius: 2.6 * S * k,
    close: { alpha: ramp(1, 0, ease.out) },
  });

  fx.sound('shield', { volume: 0.65, pitch: 1.08 });
  fx.sound('whoosh', { when: 'stop', volume: 0.42, pitch: 0.92 });
  if (!calm) {
    fx.feel({ shake: 0.04, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'shield.guard',
  kind: 'rim',
  title: 'Guard stance',
  category: 'shield',
  objects: ['shield'],
  use: 'A character holds up a directional guard facing +x: a curved translucent half-shield with a bright rim and drifting sheen hangs in front, brightens with fracture cracks under live "stress" input (0..1), and folds back on stop.',
  find: {
    en: ['guard', 'guard stance', 'block stance', 'directional shield', 'energy buckler', 'front shield', 'defend', 'half shield'],
    zh: ['格挡姿态', '防御盾', '举盾', '单向护盾', '半弧护盾', '防反架势'],
  },
  events: ['shield.on'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.16,
  extent: 2,
  center: [0.45, 1.1454],
  // At size 2, curvature 1, thickness 1.8, offset 1.1 the quad reaches ~4.65 units from center [0.45, 0].
  extentMax: 4.8,
  elemental: true,
  params: {
    size: { default: 1, min: 0.55, max: 2, about: 'Height and scale of the curved half-shield in units; 1 is about as tall as a character.' },
    curvature: { default: 0.55, min: 0.05, max: 1, about: 'How deeply the shield bows forward along +x: 0.05 is a nearly flat wall, 1 is a deep half-dome.' },
    thickness: { default: 1, min: 0.45, max: 1.8, about: 'Breadth of the translucent barrier face behind the leading rim.' },
    rim: { default: 1, min: 0.45, max: 2.2, about: 'Thickness and prominence of the bright leading rim.' },
    offset: { default: 0.55, min: 0.25, max: 1.1, about: 'How far in front of the character (+x) the guard hangs, in units.' },
    sheen: { default: 1, min: 0.2, max: 2.2, about: 'Strength of the faint inner sheen drifting slowly across the shield every 2 s.' },
    stress: { default: 0, min: 0, max: 1, about: 'Guard strain 0..1: brightens the shield and adds glowing cracks of light; drive live via handle.set("stress", n).' },
    motes: { default: 4, min: 0, max: 16, about: 'Quiet shimmer motes drifting up along the guard rim per second.' },
  },
  variants: {
    strained: {
      about: 'A guard near breaking: a brightened amber barrier laced with glowing stress cracks and lively rim motes.',
      colors: ['#ffb84d', '#ff5938', '#fff4d1'],
      params: { stress: 0.85, rim: 1.5, motes: 12 },
      pitch: 1.15,
    },
    tower: {
      about: 'A tall, nearly flat bastion wall held well forward with a thick body and bold rim, for a heavy tank stance.',
      colors: ['#6bb8ff', '#2759a8', '#e6f4ff'],
      params: { size: 1.55, curvature: 0.15, thickness: 1.45, rim: 1.5, offset: 0.75 },
      pitch: 0.8,
    },
    buckler: {
      about: 'A compact, deeply curved parrying ward tucked close to the body with a crisp rim.',
      colors: ['#5cf0c8', '#157a73', '#e0fff6'],
      params: { size: 0.65, curvature: 0.9, rim: 1.35, offset: 0.38, motes: 2 },
      pitch: 1.25,
    },
    aegis: {
      about: 'A radiant golden sanctuary guard with a strong drifting sheen and star-shaped rim motes.',
      colors: ['#ffd94a', '#b86c14', '#fff8d6'],
      shapes: { mote: 'star' },
      params: { size: 1.25, curvature: 0.65, sheen: 2, motes: 10 },
      pitch: 1.1,
    },
    stealth: {
      about: 'A quiet, low-profile ward: thin rim, muted sheen and no drifting motes for an unobtrusive block.',
      colors: ['#7c96b8', '#2c3d59', '#d6e6ff'],
      opacity: 0.78,
      params: { rim: 0.6, thickness: 0.65, sheen: 0.4, motes: 0 },
      parts: { motes: { off: true } },
      volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
