// Shapes for ambient.ruling-pen-ink-lines: twin lancet spring-steel ruling pen nibs, serrated knurled brass thumbscrew,
// bevelled steel drafting rule blade, and tip-junction glint star. All GLSL converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

type V3 = [number, number, number];
type CustomSolid = { kind: 'custom'; positions: number[]; indices: number[] };
type LatheSolid = { kind: 'lathe'; segments: number; profile: readonly (readonly [number, number])[] };

function pushTri(pos: number[], idx: number[], a: number, b: number, c: number): void {
  idx.push(a, b, c);
  void pos;
}

function addClosedTubeX(
  pos: number[],
  idx: number[],
  xs: readonly number[],
  radii: readonly number[],
  segs: number,
  toothAmp = 0,
): void {
  const rings: number[][] = [];
  for (let r = 0; r < xs.length; r++) {
    const x = xs[r]!;
    const baseR = radii[r]!;
    const ring: number[] = [];
    for (let i = 0; i < segs; i++) {
      const ang = (i * Math.PI * 2) / segs;
      const rad = baseR + (toothAmp !== 0 ? (i % 2 === 0 ? toothAmp : -toothAmp) : 0);
      ring.push(pos.length / 3);
      pos.push(x, Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    rings.push(ring);
  }
  for (let r = 0; r < xs.length - 1; r++) {
    const L = rings[r]!;
    const R = rings[r + 1]!;
    for (let i = 0; i < segs; i++) {
      const k = (i + 1) % segs;
      pushTri(pos, idx, L[i]!, L[k]!, R[k]!);
      pushTri(pos, idx, L[i]!, R[k]!, R[i]!);
    }
  }
  const cL = pos.length / 3;
  pos.push(xs[0]!, 0, 0);
  const first = rings[0]!;
  for (let i = 0; i < segs; i++) {
    pushTri(pos, idx, cL, first[(i + 1) % segs]!, first[i]!);
  }
  const cR = pos.length / 3;
  pos.push(xs[xs.length - 1]!, 0, 0);
  const last = rings[rings.length - 1]!;
  for (let i = 0; i < segs; i++) {
    pushTri(pos, idx, cR, last[i]!, last[(i + 1) % segs]!);
  }
}

/** Chamfered steel drafting rule blade (origin at the top bevel edge z = 0) with raised millimeter tick ribs. */
export function makeRuleSolid(halfW: number): CustomSolid {
  const pos: number[] = [];
  const idx: number[] = [];
  // Cross-section in (away, height), CCW looking from +X toward -X.
  const sec: readonly [number, number][] = [
    [-0.08, 0.0],
    [0.34, -0.18],
    [0.38, -0.84],
    [-0.38, -0.84],
    [-0.34, -0.34],
    [-0.14, -0.06],
  ];
  const n = sec.length;
  const L: number[] = [];
  const R: number[] = [];
  for (let i = 0; i < n; i++) {
    const [y, z] = sec[i]!;
    L.push(pos.length / 3);
    pos.push(-halfW, y, z);
  }
  for (let i = 0; i < n; i++) {
    const [y, z] = sec[i]!;
    R.push(pos.length / 3);
    pos.push(halfW, y, z);
  }
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    pushTri(pos, idx, L[i]!, R[i]!, R[k]!);
    pushTri(pos, idx, L[i]!, R[k]!, L[k]!);
  }
  // End caps around the section centroid.
  const cy = 0;
  const cz = -0.45;
  const cL = pos.length / 3;
  pos.push(-halfW, cy, cz);
  const cR = pos.length / 3;
  pos.push(halfW, cy, cz);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    pushTri(pos, idx, cR, R[i]!, R[k]!);
    pushTri(pos, idx, cL, L[k]!, L[i]!);
  }

  // Raised millimeter tick ribs along the front face so light glints across the scale as the camera turns.
  const tickCount = 11;
  const usableW = Math.max(0.4, halfW - 0.14);
  for (let t = 0; t < tickCount; t++) {
    const f = t / (tickCount - 1);
    const tx = -usableW + f * usableW * 2;
    const major = t % 2 === 0;
    const tw = major ? 0.045 : 0.028;
    const zTop = -0.34;
    const zBot = major ? -0.78 : -0.58;
    const yBack = -0.34;
    const yPeak = major ? -0.44 : -0.40;
    // Closed triangular ridge facing forward (-Y).
    const b = pos.length / 3;
    const pts: readonly V3[] = [
      [tx - tw, yBack, zBot],
      [tx + tw, yBack, zBot],
      [tx, yPeak, zBot],
      [tx - tw, yBack, zTop],
      [tx + tw, yBack, zTop],
      [tx, yPeak, zTop],
    ];
    for (const p of pts) pos.push(p[0], p[1], p[2]);
    // Outward sides & caps.
    pushTri(pos, idx, b + 0, b + 2, b + 5);
    pushTri(pos, idx, b + 0, b + 5, b + 3);
    pushTri(pos, idx, b + 2, b + 1, b + 4);
    pushTri(pos, idx, b + 2, b + 4, b + 5);
    pushTri(pos, idx, b + 0, b + 1, b + 2);
    pushTri(pos, idx, b + 3, b + 5, b + 4);
  }
  return { kind: 'custom', positions: pos, indices: idx };
}

/** Tapered handle ferrule with twin turned collar rings revolving around the vertical pen axis (z = 0 at hinge). */
export const ferruleSolid: LatheSolid = {
  kind: 'lathe',
  segments: 10,
  profile: [
    [0, -0.06],
    [0.145, -0.06],
    [0.185, -0.042],
    [0.185, 0.008],
    [0.150, 0.020],
    [0.202, 0.032],
    [0.202, 0.088],
    [0.165, 0.100],
    [0.128, 0.440],
    [0.102, 0.458],
    [0, 0.458],
  ],
};

/** One curved hollow-ground spring-steel lancet nib blade, hinged at z = 0 down to z = -1.10. */
function makeNibBlade(side: -1 | 1): CustomSolid {
  const pos: number[] = [];
  const idx: number[] = [];
  const slices = 6;
  const rings: number[][] = [];
  for (let i = 0; i <= slices; i++) {
    const t = i / slices;
    const z = -1.1 * t;
    const innerX = 0.006;
    const bow = Math.sin(Math.min(t * 1.12, 1) * Math.PI);
    const rawThick = (0.15 + 0.05 * bow) * (1 - 0.72 * Math.pow(t, 1.55));
    const bladeThick = Math.max(0.048, rawThick);
    const outerX = innerX + bladeThick;
    const midX = 0.5 * (innerX + outerX);
    const halfDepth = 0.145 + (0.036 - 0.145) * Math.pow(t, 1.05);
    const ring: number[] = [];
    const pts: readonly V3[] = [
      [side * innerX, 0, z],
      [side * midX, -halfDepth, z],
      [side * outerX, 0, z],
      [side * midX, halfDepth, z],
    ];
    for (const p of pts) {
      ring.push(pos.length / 3);
      pos.push(p[0], p[1], p[2]);
    }
    rings.push(ring);
  }
  const emit = (a: number, b: number, c: number): void => {
    if (side < 0) pushTri(pos, idx, a, b, c);
    else pushTri(pos, idx, a, c, b);
  };
  for (let i = 0; i < slices; i++) {
    const top = rings[i]!;
    const bot = rings[i + 1]!;
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      emit(top[j]!, top[k]!, bot[k]!);
      emit(top[j]!, bot[k]!, bot[j]!);
    }
  }
  const top = rings[0]!;
  emit(top[0]!, top[3]!, top[2]!);
  emit(top[0]!, top[2]!, top[1]!);
  const bot = rings[slices]!;
  emit(bot[0]!, bot[1]!, bot[2]!);
  emit(bot[0]!, bot[2]!, bot[3]!);
  return { kind: 'custom', positions: pos, indices: idx };
}
export const leftNibBladeSolid: CustomSolid = makeNibBlade(-1);
export const rightNibBladeSolid: CustomSolid = makeNibBlade(1);

/** Horizontal brass keeper nut and threaded stud shaft with collars along X (separate from wheel to keep 2D hull tight). */
export const screwShaftSolid: CustomSolid = (() => {
  const pos: number[] = [];
  const idx: number[] = [];
  addClosedTubeX(pos, idx, [-0.54, -0.34], [0.18, 0.18], 8);
  addClosedTubeX(pos, idx, [-0.35, -0.14, -0.11, 0.08, 0.11, 0.33], [0.09, 0.09, 0.12, 0.12, 0.09, 0.09], 8);
  return { kind: 'custom', positions: pos, indices: idx };
})();

/** Serrated knurled cylindrical brass thumbscrew wheel (12 real radial teeth) and outer end-cap boss along X. */
export const screwWheelSolid: CustomSolid = (() => {
  const pos: number[] = [];
  const idx: number[] = [];
  addClosedTubeX(pos, idx, [0.31, 0.69], [0.415, 0.415], 24, 0.032);
  addClosedTubeX(pos, idx, [0.68, 0.755], [0.225, 0.195], 8);
  return { kind: 'custom', positions: pos, indices: idx };
})();

/** Twin lancet-tapered spring-steel nib blades of a brass ruling pen that start closed and part smoothly around their hinge. */
export const rulingPenNibs = defineShape({
  name: 'ruling-pen-nibs',
  about: 'A draughtsman ruling pen tapered ferrule and twin lancet spring-steel nib blades parting cleanly around their upper hinge.',
  params: { gap: 0.14, gleamY: 0.4, gleamOn: 0, reveal: 1 },
  thin: '',
  glsl: `float sdPenBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.03) return vec4(0.0);

  // Scale cleanly in and out around the tip-blade contact point (y = -0.76) inside generous quad margin.
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float s = 0.28 + 0.72 * rev;
  vec2 q = vec2(p.x / s, (p.y + 0.76) / s - 0.76);

  // Vertical coordinate t along the nibs: 0 at upper hinge (+0.34), 1 at sharp drafting point (-0.76).
  float hingeY = 0.34;
  float tipY = -0.76;
  float t = clamp((hingeY - q.y) / (hingeY - tipY), 0.0, 1.0);

  // Graceful tapered handle ferrule (narrows toward the nib hinge) with twin turned brass collar rings.
  float hT = clamp((q.y - 0.34) / 0.44, 0.0, 1.0);
  float handleW = mix(0.15, 0.115, hT);
  float dHandle = sdPenBox(vec2(q.x, q.y - 0.56), vec2(handleW, 0.22)) - 0.018;
  float dCollar1 = sdPenBox(vec2(q.x, q.y - 0.40), vec2(0.19, 0.032)) - 0.012;
  float dCollar2 = sdPenBox(vec2(q.x, q.y - 0.32), vec2(0.175, 0.028)) - 0.010;
  float dFerrule = min(dHandle, min(dCollar1, dCollar2));

  // Twin iconic lancet / leaf-shaped spring-steel nib blades:
  // Joined cleanly at the upper spring hinge (t = 0) and parting smoothly into a luminous V-opening as the thumbscrew turns.
  float openAmt = clamp(p_gap, 0.0, 0.36);
  float innerX = 0.005 + openAmt * 0.44 * pow(t, 0.78);
  // Outer edge: classic bowed lancet silhouette — widest around the waist (t ~ 0.36), tapering sharply to the precision tip!
  float bladeThick = mix(0.15, 0.20, sin(clamp(t * 1.12, 0.0, 1.0) * 3.14159)) * (1.0 - 0.72 * pow(t, 1.55));
  bladeThick = max(bladeThick, 0.048);
  float outerX = innerX + bladeThick;

  // Exact symmetric SDF to the left and right curved nib blades.
  float ax = abs(q.x);
  float midX = 0.5 * (innerX + outerX);
  float halfThick = 0.5 * bladeThick;
  float dxNib = abs(ax - midX) - halfThick;
  float dyNib = max(q.y - (hingeY + 0.02), tipY - q.y);
  float dNibs = length(max(vec2(dxNib, dyNib), 0.0)) + min(max(dxNib, dyNib), 0.0);

  float dPen = min(dNibs, dFerrule);

  // Travelling gleam illumination running down the parted inner edges toward the steel rule blade.
  float dGleamY = (q.y - p_gleamY) / 0.24;
  float gleamWave = exp(-dGleamY * dGleamY) * clamp(p_gleamOn, 0.0, 1.0);
  // Bright polished bevel along the inner slit edges of both nibs.
  float innerBevel = 1.0 - smoothstep(0.0, max(bladeThick * 0.48, 0.024), abs(ax - innerX));
  // Subtle hollow flute/ridge running down each blade's outer cheek.
  float cheekRidge = exp(-pow(abs(((ax - midX) / max(halfThick, 0.02) - 0.22) * 2.2), 2.0));
  float ferruleRidge = exp(-pow(abs((q.x + 0.05) * 9.0), 2.0));

  float onFerrule = step(0.32, q.y);
  float onCollar = fillw(min(dCollar1, dCollar2), 0.14);

  // c0: primary (polished spring-steel nib blades), c1: secondary (shaded steel flank & ferrule), c2: accent (brass collars & inner gleam catch).
  vec3 nibCol = mix(c1 * 0.80, c0 * 1.08, clamp(0.32 + 0.68 * cheekRidge, 0.0, 1.0));
  vec3 ferCol = mix(c1 * 0.86, c0 * 1.02, clamp(0.35 + 0.65 * ferruleRidge, 0.0, 1.0));
  vec3 steelCol = mix(nibCol, ferCol, onFerrule);
  steelCol = mix(steelCol, mix(c0, c2, 0.78), onCollar * 0.90);

  // Inner parted edges catch bright metallic light as the nibs open and the gleam descends.
  float slitCatch = innerBevel * (0.22 + 0.78 * gleamWave) * smoothstep(0.04, 0.22, t) * (1.0 - onFerrule);
  steelCol = mix(steelCol, c2 * 1.15, clamp(slitCatch, 0.0, 1.0));
  // Crisp highlight at the twin precision tips touching the blade.
  float tipSheen = smoothstep(0.76, 1.0, t) * (0.22 + 0.62 * gleamWave);
  steelCol = mix(steelCol, c2 * 1.18, tipSheen * 0.65);

  // Crisp luminous light sliver strictly inside the parted opening between the two steel nibs.
  float inSlit = step(ax, innerX + 0.012) * step(tipY, q.y) * step(q.y, hingeY - 0.06);
  float slitLine = exp(-pow(ax / max(innerX * 0.72 + 0.012, 0.012), 2.0)) * inSlit * gleamWave;

  float penFill = fillw(dPen, 0.14);
  float slitAlpha = EDGE > 0.2 ? slitLine * 0.90 * rev : step(0.38, slitLine) * rev;
  float haloA = EDGE > 0.2 ? EDGE * 0.34 * gleamWave * halo(max(dPen, 0.0), 0.10) * rev : 0.0;

  // Keep toon outline crisp and balanced on the sculpted lancet blades.
  float inkD = dPen * 1.35;
  vec3 outCol = penFill > 0.01 ? inked(steelCol, inkD) : c2;
  float a = max(max(penFill, slitAlpha), haloA);
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  return vec4(outCol, a * guard);
}`,
});

/** Prominent knurled brass adjusting thumbscrew mounted horizontally across the nibs with serrated scrolling teeth. */
export const brassThumbscrew = defineShape({
  name: 'brass-thumbscrew',
  about: 'A horizontal threaded brass stud and prominent serrated knurled thumbscrew wheel whose teeth scroll as it turns.',
  params: { turn: 0, open: 0, reveal: 1 },
  thin: '',
  glsl: `float sdScrewBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.03) return vec4(0.0);

  // Isotropic coords inside generous quad margin.
  float s = 0.30 + 0.70 * rev;
  vec2 p = vec2(uv.x * ASPECT, uv.y) / s;
  float shift = clamp(p_open, 0.0, 0.32) * 0.38;

  // Horizontal threaded brass pin passing cleanly through both steel nibs.
  float dShaft = sdScrewBox(p - vec2(0.06 + shift * 0.25, 0.0), vec2(0.54, 0.095)) - 0.015;
  // Machined brass keeper boss on the left flank of the left nib.
  float dNut = sdScrewBox(p - vec2(-0.44 - shift * 0.35, 0.0), vec2(0.115, 0.195)) - 0.025;

  // Bold knurled cylindrical brass thumbscrew wheel on the right side with serrated silhouette notches!
  vec2 wp = p - vec2(0.50 + shift, 0.0);
  float knurlPhase = wp.y * 16.0 - p_turn * 11.0;
  float knurl = 0.5 + 0.5 * sin(knurlPhase);
  float notch = (knurl - 0.5) * 0.036;
  float dWheel = sdScrewBox(wp, vec2(0.20 + notch, 0.44)) - 0.04;
  // Turned brass end-cap boss on the outer face of the wheel.
  float dCap = sdScrewBox(wp - vec2(0.20, 0.0), vec2(0.055, 0.24)) - 0.02;

  float dAll = min(min(dShaft, dNut), min(dWheel, dCap));

  float knurlStep = EDGE <= 0.2 ? step(0.46, knurl) : smoothstep(0.20, 0.80, knurl);
  float thread = 0.5 + 0.5 * sin(p.x * 38.0 - p_turn * 7.0);

  // Specular brass highlight sweeping across the rounded cylindrical face of the turning knurled wheel.
  float wheelHit = fillw(dWheel, 0.18);
  float cylLight = exp(-pow(abs((wp.y - 0.14) * 4.2), 2.0));
  float cylX = 0.74 + 0.26 * cos(clamp(wp.x / 0.22, -1.0, 1.0) * 1.57);
  float ridgeFlash = pow(knurl, 2.6) * cylLight;

  // c0: accent (warm machined brass), c1: secondary (deep knurl valleys & screw threads), c2: core (hot turning specular).
  vec3 wheelCol = mix(c1 * 0.70, c0 * 1.08, 0.26 + 0.74 * knurlStep) * cylX;
  wheelCol = mix(wheelCol, c2, clamp(0.20 * cylLight + 0.76 * ridgeFlash, 0.0, 1.0));

  vec3 shaftCol = mix(c1 * 0.70, c0, 0.45 + 0.42 * thread);
  shaftCol = mix(shaftCol, c2, 0.28 * exp(-pow(abs((p.y - 0.035) * 14.0), 2.0)));

  vec3 col = mix(shaftCol, wheelCol, wheelHit);
  float body = fillw(dAll, 0.15);
  float haloA = EDGE > 0.2 ? EDGE * 0.34 * halo(max(dWheel, 0.0), 0.16) * rev : 0.0;

  float guard = (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  vec3 finalRgb = body > 0.01 ? inked(col, dAll * 1.25) : c0;
  return vec4(finalRgb, max(body, haloA) * guard);
}`,
});

/** Bevelled steel drafting rule blade resting across the bottom where the parted nib tips meet the edge. */
export const steelRuleBlade = defineShape({
  name: 'steel-rule-blade',
  about: 'A horizontal bevelled steel drafting rule blade with engraved scale ticks catching the glint where the nibs meet.',
  params: { glint: 0, reveal: 1 },
  thin: '',
  glsl: `float sdRuleBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.03) return vec4(0.0);

  // Anchor along the top bevel edge (y = +0.48) with generous quad margins on all four sides.
  float halfW = 0.78 * (0.38 + 0.62 * rev);
  float halfH = 0.46 * rev;
  float yShift = uv.y - (0.48 - halfH);
  float dRule = sdRuleBox(vec2(uv.x, yShift), vec2(halfW - 0.02, max(halfH - 0.05, 0.02))) - 0.025;

  // Angled upper bevel plane along the top edge of the steel rule.
  float bevelBand = smoothstep(0.05 * rev, 0.24 * rev, yShift);
  float bevelSeam = stroke(yShift - 0.11 * rev, max(0.04 * rev, PIXEL * 0.6));

  // Crisp engraved drafting millimeter ticks along the rule face.
  float tx = uv.x * 16.0;
  float fracT = abs(fract(tx + 0.5) - 0.5);
  float major = step(abs(fract(tx * 0.25 + 0.5) - 0.5), 0.12);
  float tickTop = 0.09 * rev;
  float tickBot = (major > 0.5 ? -0.25 : -0.10) * rev;
  float inTickY = step(tickBot, yShift) * step(yShift, tickTop);
  float tickMask = step(fracT, max(0.075, PIXEL * 2.5)) * inTickY * step(abs(uv.x), halfW - 0.07);

  // Reflected light pool centered right where the parted ruling-pen nibs meet the steel blade (uv.x = 0).
  float pool = exp(-pow(abs(uv.x / 0.28), 2.0)) * clamp(p_glint, 0.0, 1.0);
  float rimSheen = exp(-pow(abs(uv.x / 0.15), 2.0)) * bevelBand * clamp(p_glint, 0.0, 1.0);

  // Brushed horizontal steel texture across the drafting rule body.
  float brush = 0.5 + 0.5 * sin(yShift * 34.0 + vnoise(vec2(fract(uv.x * 2.1 + PLAY * 3.0) * 5.0, yShift * 6.0)) * 1.6);

  // c0: secondary (brushed steel rule body), c1: primary (bright chamfered top bevel), c2: accent (tip-contact gleam pool).
  vec3 bodyCol = c0 * (0.76 + 0.20 * brush);
  vec3 bevelCol = mix(c0 * 1.08, c1, 0.65);
  vec3 col = mix(bodyCol, bevelCol, bevelBand);
  col = mix(col, c1 * 1.12, bevelSeam * 0.55);
  col = mix(col, c0 * 0.32, tickMask * 0.74);
  col = mix(col, c2, clamp(0.55 * pool * bevelBand + 0.88 * rimSheen, 0.0, 1.0));

  float fillA = fillw(dRule, 0.45);
  float glowA = EDGE > 0.2 ? EDGE * 0.36 * pool * halo(max(dRule, 0.0), 0.14) * rev : 0.0;
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  return vec4(inked(col, dRule), max(fillA, glowA) * guard);
}`,
});

/** Crisp precision starburst glint blooming where the parted nib tips meet the steel rule blade. */
export const nibTipGlint = defineShape({
  name: 'nib-tip-glint',
  about: 'A delicate optical four-point glint star with a horizontal blade-edge flare where the nibs meet the steel rule.',
  params: { open: 1, wide: 1.4 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp(p_open, 0.0, 1.0);
  if (s < 0.04) return vec4(0.0);
  vec2 q = abs(uv) / s;

  // Slender horizontal flare along the rule blade + crisp vertical needle + hot diamond core (all strictly inside 0.68).
  float hLen = min(0.68, 0.50 * p_wide);
  float dH = max(q.x - hLen, q.y - max(0.0, (1.0 - q.x / hLen) * 0.105));
  float dV = max(q.y - 0.56, q.x - max(0.0, (1.0 - q.y / 0.56) * 0.105));
  vec2 r45 = abs(rot2(0.785398) * uv) / s;
  float dDiag = max(max(r45.x, r45.y) - 0.26, min(r45.x, r45.y) - 0.048);
  float dCore = (q.x + q.y - 0.21) * 0.7071;

  float dStar = min(min(dH, dV), min(dDiag, dCore)) * s;
  float starFill = fillw(dStar, 0.26);
  float coreFill = fillw(dCore * s, 0.20);

  float rad = length(q) / 0.64;
  // c0: core (hot pinpoint), c1: accent (glint arms), c2: primary (outer sheen halo).
  vec3 col = mix(c1, c2, smoothstep(0.28, 0.92, rad));
  col = mix(col, c0, max(coreFill, 1.0 - smoothstep(0.0, 0.38, rad)));

  float haloA = EDGE > 0.2 ? EDGE * 0.58 * halo(max(dStar, 0.0), 0.20 * s) * s : 0.0;
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  vec3 finalRgb = starFill > 0.01 ? inked(col, dStar * 2.0) : mix(c1, c2, 0.45);
  return vec4(finalRgb, max(starFill, haloA) * guard);
}`,
});
