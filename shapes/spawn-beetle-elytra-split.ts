// Shapes for spawn.beetle-elytra-split: paired iridescent beetle wing cases (elytra) that crack along a central
// hairline seam and hinge open, warm inner light spilling from the fissure, and translucent veined hind wings
// slipping free with high-frequency flutter.
import { defineShape } from '../core/define.ts';

/**
 * Paired curved beetle wing cases (elytra) parting symmetrically along a central hairline seam.
 * c0 is the main iridescent carapace, c1 the deeper curved flanks and grooves, c2 the metallic sheen sweep and rim glint.
 */
export const elytraShell = defineShape({
  name: 'spawn-beetle-elytra-split-shell',
  about: 'Paired curved beetle wing cases with longitudinal ridges and sweeping metallic sheen that crack and hinge open.',
  thin: '',
  params: {
    /** Progress of the hairline crack down the centre seam from neck (+y) to tail (-y), 0..1. */
    crack: 1,
    /** How far the two wing cases have hinged open, 0..1. */
    split: 0.6,
    /** Lateral seam separation share at full split. */
    gap: 0.16,
    /** Outward hinge swing angle in radians at full split. */
    angle: 0.72,
    /** Sweeping metallic sheen progress across the curved ridges, 0..1. */
    sheen: 0.5,
    /** Overall scale of each wing case (1 standing, shrinks to 0 cleanly at the end so flat themes leave no ghost). */
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.001);
  if (p_scale <= 0.14) return vec4(0.0);

  // Mirror symmetrically across x = 0 so both elytra open identically on shoulder hinges.
  vec2 q = vec2(abs(uv.x), uv.y);

  // Shoulder hinge pivot near the upper thorax; as cases split they lift slightly and swing outward.
  vec2 restHinge = vec2(0.04, 0.44);
  vec2 hinge = vec2(0.04 + p_gap * p_split, 0.44 + 0.08 * p_split);
  float ang = p_angle * p_split;
  vec2 w = rot2(ang) * (q - hinge) + restHinge;

  // Scale around each elytron's centre for clean shrink-out with zero ghosting on flat themes.
  vec2 mid = vec2(0.19, -0.02);
  w = (w - mid) / sc + mid;

  // Beetle carapace outer oval: broader at rounded shoulders (+y), tapering smoothly toward the posterior tip (-y).
  vec2 e = w - vec2(0.0, -0.02);
  float ny = clamp(e.y / 0.56, -1.0, 1.0);
  float taper = 1.0 + 0.25 * ny - 0.13 * ny * ny;
  vec2 rad = vec2(0.40 * taper, 0.56);
  float dOval = (length(e / rad) - 1.0) * min(rad.x, rad.y);

  // Hairline crack zips down from neck (+0.56) toward tail (-0.58) with a clean tapered tip and zero horizontal notch.
  float crackY = mix(0.56, -0.64, p_crack);
  float cracked = smoothstep(crackY - 0.04, crackY + 0.12, w.y);
  float scutellum = 0.042 * smoothstep(0.38, 0.56, w.y);
  float hairCut = (0.018 + 0.026 * p_split) * mix(cracked, 1.0, smoothstep(0.0, 0.2, p_split)) + scutellum;
  // Crack slot SDF: negative inside the opened hairline (w.x < hairCut and w.y > crackY), positive outside.
  float dSlot = max(w.x - hairCut, crackY - w.y);
  float dInner = -dSlot;

  float k = 0.022;
  float h = clamp(0.5 + 0.5 * (dOval - dInner) / k, 0.0, 1.0);
  float d = (mix(dInner, dOval, h) + k * h * (1.0 - h)) * sc;

  float bodyA = fill(d);
  float rimHalo = EDGE * 0.34 * halo(max(d, 0.0), 0.085 * sc);
  float a = max(bodyA, rimHalo);
  if (a <= 0.001) return vec4(0.0);

  // Curved dome shading + longitudinal elytral grooves so c0 (primary) and c1 (secondary) both hold large share.
  float across = clamp(w.x / max(0.38 * taper, 0.06), 0.0, 1.0);
  float ribs = 0.5 + 0.5 * cos(across * 22.0 + 0.4);
  float groove = mix(0.20, 0.34, smoothstep(0.0, 0.5, EDGE));
  float flank = smoothstep(0.26, 0.86, across) * 0.80 + (1.0 - ribs) * groove;
  vec3 col = mix(c0, c1, clamp(flank, 0.0, 1.0));

  // Diagonal sweeping metallic sheen band + bright cracked seam bevel in c2 (accent).
  float sweepPos = mix(-0.78, 0.88, p_sheen);
  float sheenD = abs((w.y * 0.70 + w.x * 0.70) - sweepPos);
  float sheen = (1.0 - smoothstep(0.025, 0.23, sheenD)) * (0.64 + 0.36 * ribs);
  float seamRim = (1.0 - smoothstep(0.0, 0.095, max(w.x - hairCut, 0.0))) * cracked * (0.45 + 0.55 * p_split);
  col = mix(col, c2, clamp(sheen * 0.84 + seamRim * 0.62, 0.0, 1.0));

  // Scale ink distance when shrinking so toon outlines stay crisp instead of turning into solid ink specks.
  float inkD = d * max(1.0, 0.55 / sc);
  vec3 solidRgb = inked(col, inkD);
  vec3 finalRgb = mix(c2, solidRgb, clamp(bodyA / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

/**
 * Warm inner light spilling through the widening central hairline seam from neck to tail.
 * c0 is the hot centre core, c1 the warm glowing fissure border, c2 the outer light spill.
 */
export const elytraSeam = defineShape({
  name: 'spawn-beetle-elytra-split-seam',
  about: 'A central hairline crack widening from neck to tail with warm inner light spilling outward.',
  thin: 'width',
  params: {
    /** Progress of the hairline crack from neck (+y) to tail (-y), 0..1. */
    crack: 1,
    /** Half-width of the glowing fissure at its widest point, in uv units. */
    width: 0.14,
    /** Warm light spill reach and glow depth, 0.3..2. */
    depth: 1,
    /** Half-length of the seam along y, in uv units. */
    length: 0.54,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_width <= 0.006 || p_crack <= 0.01) return vec4(0.0);

  float yTop = p_length;
  float yBot = mix(p_length - 0.06, -p_length, p_crack);
  float span = max(yTop - yBot, 0.05);
  float t = clamp((uv.y - yBot) / span, 0.0, 1.0);

  // Tapered almond-fissure profile: sharp at neck hinge and advancing tip, fullest across the upper-mid thorax.
  float arch = pow(max(sin(t * 3.14159265), 0.0), 0.60) * (0.84 + 0.30 * t);
  float slitW = p_width * arch;

  float dx = abs(uv.x) - slitW;
  float dy = max(yBot - uv.y, uv.y - yTop);
  float d = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);

  // Solid fissure fill; on flat themes drop cleanly once narrower than ~0.85 pixel so no stray dots remain.
  float cut = mix(step(0.85 * px, p_width), 1.0, smoothstep(0.05, 0.25, EDGE));
  float coreA = fillw(d, max(p_width * 2.2, 0.08)) * cut;

  // Warm radiating light spill outside the fissure on soft themes, fading cleanly inside quad bounds.
  float rayRipple = 0.78 + 0.22 * sin(uv.y * 16.0 + SEED * 6.28318 + U * 4.5);
  float fadeEdge = 1.0 - smoothstep(0.74, 0.98, length(uv));
  float reach = clamp(0.12 + 0.18 * p_depth, 0.1, 0.48);
  float spillA = EDGE * clamp(0.48 + 0.36 * p_depth, 0.0, 1.0) * halo(max(d, 0.0), reach) * rayRipple * fadeEdge;

  float a = max(coreA, spillA);
  if (a <= 0.001) return vec4(0.0);

  // Hot c0 down the heart of the fissure, c1 along the glowing lips, c2 in the outer warm spill.
  float heart = 1.0 - clamp(abs(uv.x) / max(slitW, 0.008), 0.0, 1.0);
  vec3 innerCol = mix(c1, c0, smoothstep(0.14, 0.72, heart));
  vec3 spillCol = mix(c2, c1, smoothstep(0.0, 0.65, spillA));
  vec3 col = mix(spillCol, innerCol, clamp(coreA / max(a, 0.0001), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Translucent veined insect hind wings unfolding wide and slightly upward from beneath the parted wing cases.
 * c0 is the iridescent wing membrane, c1 the crisp glowing veins and costal edge, c2 the outer membrane shade.
 */
export const elytraWings = defineShape({
  name: 'spawn-beetle-elytra-split-wings',
  about: 'Paired translucent veined hind wings unfolding from beneath split beetle cases with high-frequency flutter.',
  thin: '',
  params: {
    /** How far the wings have unfolded outward, 0..1. */
    unfold: 1,
    /** Current wing flutter tilt angle in radians. */
    flutter: 0,
    /** Buzz motion-echo spread for fast flutter rates, 0..1. */
    buzz: 0.4,
    /** Wing span scale inside the quad, 0.4..1. */
    span: 0.9,
    /** Clean retract scale at the end of the effect, 1 -> 0. */
    close: 1,
  },
  glsl: `float wingSdf(vec2 q, vec2 pivot, float ang, float L, float W, out vec2 loc) {
  vec2 w = rot2(ang) * (q - pivot);
  loc = w;
  float s = clamp(w.x / max(L, 0.01), 0.0, 1.0);
  // Swept beetle hind wing: crisp arched costal leading edge and wide scalloped trailing fan.
  float lead = W * (0.44 * sin(pow(max(s, 0.0001), 0.52) * 3.14159265) + 0.14 * (1.0 - s));
  float trail = -W * (0.94 * sin(pow(max(s, 0.0001), 0.70) * 3.14159265) * (0.92 + 0.08 * cos(s * 14.0)));
  float dy = max(w.y - lead, trail - w.y);
  float dx = max(-w.x, w.x - L);
  return length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);
}

vec4 shape(vec2 uv) {
  float k = p_unfold * p_close;
  if (k <= 0.22) return vec4(0.0);

  vec2 q = vec2(abs(uv.x), uv.y);
  vec2 pivot = vec2(0.04, 0.20);
  float L = 0.92 * p_span * k;
  float W = 0.30 * (0.45 + 0.55 * p_unfold) * p_close;

  // Lift wings upward and outward (+0.28 rad in rot2 maps upward screen wings to local +x) to sweep past the parted elytra.
  float baseAng = 0.28;

  vec2 loc1;
  float d1 = wingSdf(q, pivot, baseAng + p_flutter, L, W, loc1);
  float m1 = fillw(d1, max(W * 1.4, 0.1));

  // Buzz motion-echo wing slightly offset in beat angle on soft themes.
  vec2 loc2;
  float echoOffset = 0.24 * p_buzz * (p_flutter >= 0.0 ? -1.0 : 1.0);
  float d2 = wingSdf(q, pivot, baseAng + p_flutter + echoOffset, L * 0.96, W * 0.92, loc2);
  float m2 = fillw(d2, max(W * 1.4, 0.1)) * EDGE * 0.45 * p_buzz;

  // Translucent membrane on soft themes, solid crisp wing on flat themes (zero checkerboard).
  float membraneAlpha = mix(1.0, 0.66, smoothstep(0.15, 0.45, EDGE));
  float bodyA = max(m1 * membraneAlpha, m2);

  // Fine radial chitin veins + leading costal edge + cross-vein arc inside the wing.
  float s = clamp(loc1.x / max(L, 0.01), 0.0, 1.0);
  float vAng = atan(loc1.y + 0.06 * W, max(loc1.x, 0.015));
  float radial = abs(fract((vAng + 0.52) * 3.2) - 0.5) * max(loc1.x, 0.08);
  float crossV = abs(s - 0.55) * L;
  float dVein = min(min(radial, crossV), abs(d1));
  float veinW = max(0.015 * p_close, PIXEL * 0.72);
  float veinA = stroke(dVein, veinW) * m1;

  float haloA = EDGE * 0.28 * halo(max(d1, 0.0), 0.08 * p_close);
  float a = max(max(bodyA, veinA), haloA);
  if (a <= 0.001) return vec4(0.0);

  // Iridescent gradient across the membrane: c0 (accent) at root & leading edge to c2 (secondary) toward outer fan.
  vec3 memCol = mix(c0, c2, smoothstep(0.20, 0.90, s));
  vec3 col = mix(memCol, c1, clamp(veinA * 0.92, 0.0, 1.0));

  float inkD = d1 * max(1.0, 0.55 / max(p_close, 0.12));
  vec3 finalRgb = mix(c0, inked(col, inkD), clamp(max(m1, veinA) / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});
