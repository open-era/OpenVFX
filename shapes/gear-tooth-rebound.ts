// Shapes for tech.gear-tooth-rebound: a jammed cog wheel with one springy tooth that keeps slapping
// against a fixed seal pawl, plus the thin contact ring that marks each slap.
import { defineShape } from '../core/define.ts';

/**
 * The toothed cog wheel (one tooth slot left open at the top for the separate springing tooth).
 * `c0` bright rim and teeth, `c1` recessed web and spokes. `turn` is the whole-wheel shudder in radians.
 */
export const gearWheel = defineShape({
  name: 'gear-wheel',
  about: 'A spoked spur gear with one tooth slot left open at the top for a separate springing tooth.',
  params: { turn: 0, teeth: 12 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 6.2831853 / max(p_teeth, 4.0);
  vec2 p = rot2(-p_turn) * uv;
  float r = length(p);
  float a = atan(p.y, p.x);
  // Fold the angle into the nearest tooth centre (teeth sit at top + k * pitch).
  float tg = mod(a - 1.5707963 + 0.5 * pitch, pitch) - 0.5 * pitch;
  vec2 tp = r * vec2(cos(tg), abs(sin(tg)));
  float RO = 0.60;
  float RT = 0.76;
  float hw = mix(0.085, 0.050, clamp((tp.x - RO) / (RT - RO), 0.0, 1.0));
  float dTooth = max(tp.x - RT, tp.y - hw);
  float slotDist = abs(mod(a - 1.5707963 + 3.1415927, 6.2831853) - 3.1415927);
  float dOuter = mix(min(r - RO, dTooth), r - RO, step(slotDist, 0.5 * pitch));
  // Bore and six-spoke window web.
  float dHole = 0.115 - r;
  float sp = 6.2831853 / 6.0;
  float sa = mod(a + 0.5 * sp, sp) - 0.5 * sp;
  float bar = r * abs(sin(sa)) - 0.045;
  float win = max(max(r - 0.45, 0.23 - r), -bar);
  float d = max(max(dOuter, dHole), -win);

  float lit = 0.5 + 0.5 * cos(a - 2.35);
  float rimBand = smoothstep(0.47, 0.60, r);
  float tip = smoothstep(0.62, 0.76, r);
  vec3 paint = mix(c1, c0, clamp(0.14 + 0.40 * rimBand + 0.30 * lit * rimBand + 0.20 * lit, 0.0, 1.0));
  paint = mix(paint, c0, 0.45 * tip);
  // Spokes and hub cap in c2 (accent), with a brighter hub ring in c0.
  float spokeMask = (1.0 - smoothstep(-0.002, 0.010, bar)) * smoothstep(0.18, 0.24, r) * (1.0 - smoothstep(0.44, 0.50, r));
  float hubMask = 1.0 - smoothstep(0.185, 0.235, r);
  paint = mix(paint, c2 * (0.70 + 0.42 * lit), max(spokeMask, hubMask));
  float groove = abs(r - 0.51);
  paint *= 1.0 - 0.30 * (1.0 - smoothstep(0.006, 0.018, groove));
  float hubRing = abs(r - 0.172);
  paint = mix(paint, c0, 1.0 - smoothstep(0.010, 0.022, hubRing));
  return vec4(inked(paint, d * 2.2), fillw(d, 0.24));
}`,
});

/**
 * The single springy tooth that rides on the top of the wheel and bends sideways into the latch.
 * `lean` is the tangential shift of the tooth tip in quad units (negative recoils back);
 * `turn` follows the wheel's shudder. `c0` tooth face, `c1` hot leading edge, `c2` shaded root.
 */
export const springTooth = defineShape({
  name: 'spring-tooth',
  about: 'One gear tooth whose tip shears sideways as a cantilever, flaring hot when pressed into a stop.',
  params: { turn: 0, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = rot2(-p_turn) * uv;
  // Cantilever shear: the root is anchored on the rim, the tip moves by p_lean.
  float h = clamp((p.y - 0.56) / (0.76 - 0.56), 0.0, 1.0);
  vec2 q = vec2(p.x - p_lean * h, p.y);
  float g = clamp((q.y - 0.56) / (0.76 - 0.56), 0.0, 1.0);
  float hw = mix(0.090, 0.052, g);
  float d = max(max(abs(q.x) - hw, q.y - 0.76), 0.56 - q.y);
  // Chamfer the outer tip corners slightly so the tooth reads machined.
  float cham = (abs(q.x) - hw + 0.014 + (q.y - 0.746)) * 0.7071;
  d = max(d, cham);

  float hot = smoothstep(0.02, 0.15, p_lean);
  vec3 col = mix(c2, c0, 0.35 + 0.65 * g);
  float lead = smoothstep(hw - 0.036, hw - 0.008, q.x);
  col = mix(col, c1, clamp(0.68 * lead + 0.32 * hot, 0.0, 1.0));
  float rootShade = 1.0 - smoothstep(0.58, 0.66, q.y);
  col = mix(col, c2 * 0.72, 0.55 * rootShade);
  return vec4(inked(col, d * 2.4), fillw(d, 0.16));
}`,
});

/**
 * The fixed seal pawl clamping the gap clockwise of the top tooth: a rounded block on a curved bracket
 * with two bolt heads. Its contact face glows in `c2` when `heat` is high.
 * `c0` block face, `c1` bracket metal, `c2` bolts and hot contact.
 */
export const sealLatch = defineShape({
  name: 'seal-latch',
  about: 'A rounded pawl block on a bolted curved bracket, with a contact face that heats up when struck.',
  params: { teeth: 12, latch: 1, heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 6.2831853 / max(p_teeth, 4.0);
  // Turn the gap direction (clockwise of the top tooth) onto +y.
  vec2 q = rot2(0.5 * pitch) * uv;
  float r = length(q);
  float phi = atan(q.x, q.y);
  // Curved clamp bar sweeping from just left of the gap down the right side of the rim.
  float a0 = -0.18;
  float a1 = 0.76;
  float dArc = max(abs(r - 0.875) - 0.056, max(a0 - phi, phi - a1) * r);
  vec2 e1 = vec2(0.875 * sin(a0), 0.875 * cos(a0));
  vec2 e2 = vec2(0.875 * sin(a1), 0.875 * cos(a1));
  dArc = min(dArc, min(length(q - e1) - 0.056, length(q - e2) - 0.056));

  float L = clamp(p_latch, 0.55, 1.3);
  float hw = 0.13 * L;
  float hh = 0.105 * L;
  vec2 bc = vec2(-0.015 + hw, 0.80);
  float rad = 0.032;
  vec2 bq = abs(q - bc) - vec2(hw - rad, hh - rad);
  float dBlock = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - rad;

  vec2 bolt1 = vec2(0.875 * sin(0.06), 0.875 * cos(0.06));
  vec2 bolt2 = vec2(0.875 * sin(0.56), 0.875 * cos(0.56));
  float dBolt = min(length(q - bolt1) - 0.030, length(q - bolt2) - 0.030);
  float dPin = length(q - (bc + vec2(0.015, 0.0))) - 0.038;
  float d = min(min(dArc, dBlock), min(dBolt, dPin));

  float lit = 0.5 + 0.5 * cos(atan(uv.y, uv.x) - 2.35);
  float inBlock = fillw(dBlock, 0.22);
  float inBolt = fillw(dBolt, 0.07);
  float inPin = fillw(dPin, 0.08);
  vec3 arcCol = mix(c1, c0, 0.12 + 0.30 * lit);
  vec3 blockCol = mix(c1, c0, 0.40 + 0.55 * lit);
  vec3 col = mix(arcCol, blockCol, inBlock);
  float heat = clamp(p_heat, 0.0, 1.0);
  float face = (1.0 - smoothstep(0.015, 0.070, q.x + 0.015)) * (1.0 - smoothstep(0.08, 0.15, abs(q.y - 0.80))) * inBlock;
  col = mix(col, c2, clamp(max(inBolt, inPin * 0.9) + heat * face * (0.55 + 0.45 * lit), 0.0, 1.0));
  return vec4(inked(col, d * 2.2), fillw(d, 0.22));
}`,
});

/**
 * A thin expanding ring that vanishes cleanly as its width reaches zero and has no ghost in flat styles.
 * `c0` outer edge, `c1` hot inner edge.
 */
export const contactRing = defineShape({
  name: 'contact-ring',
  about: 'A thin contact ring that disappears cleanly when its width reaches zero.',
  params: { radius: 0.6, width: 0.1, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = max(p_width, 1e-4);
  float d = abs(r - p_radius) - w * 0.5;
  float fade = smoothstep(0.0, 0.012, p_width);
  float soft = fillw(d, max(w * 2.0, 0.08));
  float light = EDGE * 0.5 * p_bloom * halo(max(d, 0.0), w * 1.8 + 0.04);
  float a = max(soft, light) * fade;
  float inkD = d * max(1.0, 0.10 / w);
  return vec4(inked(mix(c0, c1, clamp(d / w + 0.5, 0.0, 1.0)), inkD), a);
}`,
});
