// Oil Lamp Wick Trimming shapes: brass oil-lamp burner with braided cotton wick & charred tip,
// articulated tin wick-trimming shears, and a teardrop flame that jumps at the snip then steadies.
import { defineShape } from '../core/define.ts';

const WICK_HELPER_GLSL = `
float sdBoxLamp(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdSegLamp(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/**
 * Brass oil-lamp burner collar with wick-guide tube, braided cotton wick and removable charred tip.
 * c0 = brass collar & charred tip (secondary), c1 = braided cotton wick & brass rim (accent),
 * c2 = warm reflected lamplight on burner shoulder (primary).
 */
export const oilLampBurner = defineShape({
  name: 'oil-lamp-burner',
  about: 'A brass oil-lamp burner collar holding a braided cotton wick topped by a charred tip that disappears at the snip.',
  params: { charTip: 1, lit: 0.6, open: 1, bloom: 1 },
  thin: '',
  glsl: `${WICK_HELPER_GLSL}
vec4 shape(vec2 uv) {
  if (p_open < 0.06) return vec4(0.0);
  float op = clamp(p_open, 0.0, 1.0);
  float lit = clamp(p_lit, 0.0, 1.0);
  float ch = clamp(p_charTip, 0.0, 1.85);

  // Flared brass reservoir collar base + stepped neck + wick-guide ferrule.
  float dBase = sdBoxLamp(uv - vec2(0.0, -0.44) * op, vec2(0.56, 0.16) * op, 0.06 * op);
  float dNeck = sdBoxLamp(uv - vec2(0.0, -0.22) * op, vec2(0.36, 0.12) * op, 0.04 * op);
  float dTube = sdBoxLamp(uv - vec2(0.0, -0.02) * op, vec2(0.18, 0.14) * op, 0.03 * op);
  float dBrass = min(dBase, min(dNeck, dTube));

  // Braided cotton wick rising out of the brass wick-guide tube.
  float wickTop = (0.34 + 0.05 * min(ch, 1.0)) * op;
  float dWick = sdBoxLamp(uv - vec2(0.0, 0.20) * op, vec2(0.095, 0.16) * op, 0.025 * op);

  // Bulbous blackened charred crust mushrooming at the top of the wick before the snip.
  float dChar = 2.0;
  if (ch > 0.04) {
    float cRad = (0.08 + 0.055 * ch) * op;
    float bumpN = 0.02 * sin(uv.x * 26.0 + uv.y * 18.0) * op;
    dChar = length((uv - vec2(0.0, wickTop) * op) * vec2(0.88, 1.15)) - cRad - bumpN;
  }

  float dAll = min(dBrass, min(dWick, dChar));
  float allFill = fill(dAll);
  float softHalo = EDGE * 0.28 * p_bloom * (0.4 + 0.6 * lit) * halo(max(dAll, 0.0), 0.14 * op);
  if (allFill < 0.002 && softHalo < 0.002) return vec4(0.0);

  float brassFill = fillw(dBrass, 0.12);
  float wickFill = fillw(dWick, 0.09);
  float charFill = ch > 0.04 ? fillw(dChar, 0.09) : 0.0;

  // Metallic cylindrical shading across brass collar (c0 base, c1 bright specular ribs, c2 warm top reflection).
  float specX = exp(-pow(abs((uv.x + 0.16 * op) / max(0.18 * op, 0.02)), 2.0));
  float topWarm = smoothstep(-0.36 * op, 0.1 * op, uv.y);
  vec3 brassCol = mix(c0 * 0.68, c0 * 1.02, 0.4 + 0.6 * specX);
  brassCol = mix(brassCol, c1, specX * 0.58 + smoothstep(-0.28 * op, -0.18 * op, uv.y) * smoothstep(-0.10 * op, -0.18 * op, uv.y) * 0.45);
  brassCol = mix(brassCol, c2, topWarm * (0.28 + 0.42 * lit));

  // Braided cotton wick texture in c1 (accent) warmed toward c2 near the glowing top.
  float braid = 0.5 + 0.5 * sin(uv.y * 42.0 + abs(uv.x) * 28.0);
  vec3 wickCol = mix(c1 * 0.78, c1 * 1.05, braid);
  wickCol = mix(wickCol, c2, smoothstep(0.14 * op, 0.36 * op, uv.y) * (0.35 + 0.35 * lit));

  // Charred wick mushroom tip: deep c0 with faint glowing ember rim at its base.
  vec3 charCol = mix(c0 * 0.45, c2, smoothstep(wickTop + 0.04 * op, wickTop - 0.07 * op, uv.y) * 0.65);

  vec3 col = brassCol;
  col = mix(col, wickCol, wickFill * (1.0 - brassFill * 0.6));
  col = mix(col, charCol, charFill);

  float a = max(allFill, softHalo);
  vec3 finalCol = mix(c2, inked(col, dAll), clamp(allFill / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalCol, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Pair of small articulated tin wick-trimming shears closing cleanly across the wick tip.
 * c0 = tin steel blades (accent), c1 = handles & pivot shadow (secondary), c2 = honed blade edge gleam (core).
 */
export const wickTrimShears = defineShape({
  name: 'wick-trim-shears',
  about: 'A pair of small articulated tin wick shears whose two blades open wide and snap shut across the wick.',
  params: { gap: 0.4, gleam: 0.6, open: 1, bloom: 1 },
  thin: '',
  glsl: `${WICK_HELPER_GLSL}
vec4 shape(vec2 uv) {
  if (p_open < 0.06) return vec4(0.0);
  float op = clamp(p_open, 0.0, 1.0);
  float ang = clamp(p_gap, 0.0, 0.72);
  float gl = clamp(p_gleam, 0.0, 1.5);

  // Pivot sits slightly right of centre so the blade tips meet cleanly at the left wick cut point (-0.56).
  vec2 piv = vec2(0.06, 0.0) * op;
  vec2 q = uv - piv;

  // Upper blade rotated +ang, lower blade rotated -ang around the pivot.
  vec2 qUp = rot2(ang) * q;
  vec2 qDn = rot2(-ang) * q;

  // Tapered triangular scissor blades extending left (-x) to the snip tip at (-0.64, 0).
  float bLen = 0.66 * op;
  float tUp = clamp(-qUp.x / max(bLen, 0.02), 0.0, 1.0);
  float wUp = (0.095 - 0.075 * tUp) * op;
  float dBladeUp = max(abs(qUp.y - wUp * 0.45) - wUp * 0.55, max(-qUp.x - bLen, qUp.x - 0.08 * op));

  float tDn = clamp(-qDn.x / max(bLen, 0.02), 0.0, 1.0);
  float wDn = (0.095 - 0.075 * tDn) * op;
  float dBladeDn = max(abs(qDn.y + wDn * 0.45) - wDn * 0.55, max(-qDn.x - bLen, qDn.x - 0.08 * op));

  // Two short curved shanks + circular finger rings extending rightward (+x) from the pivot.
  float dShankUp = sdSegLamp(qUp, vec2(0.05, 0.02) * op, vec2(0.45, 0.16) * op) - 0.048 * op;
  float dShankDn = sdSegLamp(qDn, vec2(0.05, -0.02) * op, vec2(0.45, -0.16) * op) - 0.048 * op;
  float dRingUp = abs(length(qUp - vec2(0.56, 0.20) * op) - 0.125 * op) - 0.05 * op;
  float dRingDn = abs(length(qDn - vec2(0.56, -0.20) * op) - 0.125 * op) - 0.05 * op;

  float dBlades = min(dBladeUp, dBladeDn);
  float dHandles = min(min(dShankUp, dShankDn), min(dRingUp, dRingDn));
  float dPivot = length(q) - max(0.055 * op, PIXEL * 1.1);
  float dAll = min(min(dBlades, dHandles), dPivot);

  float allFill = fill(dAll);
  float softHalo = EDGE * 0.3 * p_bloom * (0.35 + 0.65 * gl) * halo(max(dBlades, 0.0), 0.14 * op);
  if (allFill < 0.002 && softHalo < 0.002) return vec4(0.0);

  float bladeFill = fillw(dBlades, 0.08);
  float handleFill = fillw(dHandles, 0.08);
  float pivotFill = fillw(dPivot, 0.08);

  // Metallic tin blade sheen with bright honed inner cutting edge (c2).
  float edgeD = min(abs(qUp.y), abs(qDn.y));
  float edgeGleam = fillw(edgeD - max(0.026 * op, PIXEL * 1.1), 0.05) * bladeFill * (0.45 + 0.55 * min(gl, 1.2));
  vec3 bladeCol = mix(c0 * 0.85, c0 * 1.12, 0.5 + 0.5 * smoothstep(-bLen, 0.0, q.x));
  bladeCol = mix(bladeCol, c2, edgeGleam);

  vec3 handleCol = mix(c1 * 0.92, c0, 0.56);
  vec3 col = mix(handleCol, bladeCol, bladeFill * (1.0 - handleFill * 0.4));
  col = mix(col, mix(c1, c2, 0.5), pivotFill);

  float a = max(allFill, softHalo);
  vec3 finalCol = mix(c0, inked(col, dAll), clamp(allFill / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalCol, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Sculpted teardrop oil-lamp flame that starts ragged/wide, jumps high at the snip, and settles
 * into a steady, narrower, luminous point.
 * c0 = outer warm flame body (primary), c1 = inner golden flame sheath (accent), c2 = white-hot core (core).
 */
export const trimmedLampFlame = defineShape({
  name: 'trimmed-lamp-flame',
  about: 'A teardrop oil-lamp flame that flickers raggedly before the snip, leaps tall at the cut and settles into a clean narrow point.',
  params: { height: 0.75, slim: 0.5, flutter: 0.5, glow: 1.15, open: 1, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_open < 0.06) return vec4(0.0);
  float op = clamp(p_open, 0.0, 1.0);
  float h = clamp(p_height, 0.2, 1.0) * op;
  float slim = clamp(p_slim, 0.0, 1.0);
  float g = clamp(p_glow, 0.3, 2.2);
  float seedA = fract(PLAY * 19.73) * 6.2831853;

  // Flame stays anchored right on the wick tip (baseY = -0.64) while opening and closing cleanly.
  float baseY = -0.64;
  float flameLen = max(1.24 * h, 0.05);
  float t = clamp((uv.y - baseY) / flameLen, -0.25, 1.25);

  // Subtle horizontal flame flicker sway (stronger before trim when flutter is high, steady after).
  float sway = sin(U * 22.0 + t * 4.5 + seedA) * 0.065 * clamp(p_flutter, 0.0, 1.0) * max(t, 0.0) * op;
  float dx = uv.x - sway;

  // Teardrop width profile: round belly at t = 0.25, tapering smoothly to a sharp point at t = 1.0.
  float belly = mix(0.46, 0.29, slim);
  float tc = clamp(t, 0.0, 1.0);
  float profile = sin(pow(tc, 0.62) * 3.14159265) * (1.0 - 0.38 * tc) * belly * op;
  // Smooth cap at bottom & top so the SDF is continuous with zero flat cuts.
  float dVert = max(baseY - uv.y, uv.y - (baseY + flameLen));
  float dFlame = max(abs(dx) - profile, dVert);
  // Smooth union with an elliptical belly near the bottom so the teardrop silhouette is 100% silky.
  float dBelly = (length(vec2(dx / max(belly * 0.94 * op, 0.02), (uv.y - (baseY + flameLen * 0.27)) / max(flameLen * 0.30, 0.02))) - 1.0) * belly * 0.52 * op;
  float kSm = 0.065 * op;
  float hSm = clamp(0.5 + 0.5 * (dFlame - dBelly) / max(kSm, 0.002), 0.0, 1.0);
  dFlame = mix(dFlame, dBelly, hSm) - kSm * hSm * (1.0 - hSm);

  // Mid golden sheath (c1) & hot inner teardrop core (c2).
  float dSheath = max(abs(dx) - profile * 0.68, max((baseY + flameLen * 0.06) - uv.y, uv.y - (baseY + flameLen * 0.82)));
  float dCore = length(vec2(dx / max(belly * 0.42 * op, 0.02), (uv.y - (baseY + flameLen * 0.24)) / max(flameLen * 0.28, 0.02))) - 1.0;
  dCore *= belly * 0.35 * op;

  float flameFill = fill(dFlame);
  float sheathFill = fillw(dSheath, 0.14) * flameFill;
  float coreFill = fillw(dCore, 0.12) * flameFill;

  float softHalo = EDGE * p_bloom * min(g, 1.8) * 0.52 * halo(max(dFlame, 0.0), 0.26 * op) * (1.0 - smoothstep(0.76, 0.98, length(uv)));
  float a = max(flameFill, softHalo);
  if (a < 0.002) return vec4(0.0);

  vec3 col = mix(c0, c1, sheathFill * 0.88);
  col = mix(col, c2, coreFill * 0.92);
  vec3 finalCol = mix(c0, inked(col, dFlame), clamp(flameFill / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalCol, clamp(a, 0.0, 1.0));
}`,
});
