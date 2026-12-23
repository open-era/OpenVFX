// Shapes for the Map Pantograph Copier: a four-bar brass drafting linkage, its running
// window-light sheen line, its six sequentially glinting pivot joints, and its drafting light.
//
// All four shapes share identical 2D parallelogram kinematics in quad UV space (-1..1) so
// bars, sheen, joints, and TypeScript ribbons/particles align without drift.
import { defineShape } from '../core/define.ts';

// Shared WGSL-portable GLSL kinematics and distance helpers embedded into each shape.
// Computes the 6 joints of the four-bar pantograph (A anchor, B elbow, C copy nib,
// D mid-anchor link, E tracer pivot, F mid-copy link) in UV space (-1..1).
const KINEMATICS = `
struct PantoPose {
  vec2 a;
  vec2 b;
  vec2 c;
  vec2 d;
  vec2 e;
  vec2 f;
};

PantoPose pantoPose(float swing, float span, float play, float fold) {
  PantoPose q;
  float s = swing * (1.0 - clamp(fold, 0.0, 1.0));
  float fAmt = clamp(fold, 0.0, 1.0);
  // Subtle hinge flex/backlash peak mid-swing, plus parallelogram scissor shift from jointPlay.
  float playFlex = sin(clamp(s, 0.0, 1.0) * 3.14159265) * 0.09 * play;
  float a1 = 1.14 - 0.34 * span * s - 0.08 * (play - 1.0) * (0.35 + 0.65 * s) + fAmt * 0.42;
  float a2 = -0.82 + 0.38 * span * s + 0.16 * (play - 1.0) * (0.45 + 0.55 * s) + playFlex - fAmt * 0.62;
  float l1 = 0.84 * (1.0 - 0.14 * fAmt);
  float l2 = 0.84 * (1.0 - 0.14 * fAmt);
  q.a = vec2(-0.68 + 0.12 * fAmt, -0.28);
  q.b = q.a + l1 * vec2(cos(a1), sin(a1));
  q.c = q.b + l2 * vec2(cos(a2), sin(a2));
  // Parallelogram inner links: ratio 0.52 keeps A, E, C collinear like a real enlarging pantograph.
  q.d = mix(q.a, q.b, 0.52);
  q.f = mix(q.b, q.c, 0.52);
  q.e = q.d + (q.f - q.b);
  return q;
}

// Segment projection returning (signed perpendicular distance, parameter t in 0..1, distance to segment).
vec3 pantoSeg(vec2 p, vec2 a, vec2 b) {
  vec2 ba = b - a;
  vec2 pa = p - a;
  float l2 = max(dot(ba, ba), 1e-5);
  float t = clamp(dot(pa, ba) / l2, 0.0, 1.0);
  vec2 diff = pa - ba * t;
  float len = sqrt(l2);
  vec2 n = vec2(-ba.y, ba.x) / len;
  float perp = dot(diff, n);
  return vec3(perp, t, length(diff));
}

vec4 pantoOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Slanted window light and drafting-sheet scale marks behind the pantograph frame. */
export const pantographWindowLight = defineShape({
  name: 'pantograph-window-light',
  about: 'Diagonal window-light band and ruled drafting scale marks behind the pantograph.',
  params: {
    swing: 0,
    sheen: 1,
    solid: 0,
    open: 1,
  },
  glsl: `
vec4 pantoWlOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Soft themes: a gentle slanted window-light shaft crossing the drafting table.
  vec2 dir = normalize(vec2(0.58, 0.81));
  vec2 perp = vec2(-dir.y, dir.x);
  float across = dot(uv - vec2(-0.08 + 0.16 * p_swing, 0.02), perp);
  float along = dot(uv, dir);
  float shaftW = 0.36 + 0.10 * p_sheen;
  float softBeam = (1.0 - smoothstep(0.06, shaftW, abs(across)))
    * (1.0 - smoothstep(0.52, 0.92, abs(along)))
    * (0.14 + 0.14 * p_swing) * clamp(p_sheen, 0.35, 1.8) * (1.0 - S) * op;
  // Secondary narrow sunbeam stripe inside the shaft.
  float subAcross = dot(uv - vec2(0.18 + 0.12 * p_swing, -0.05), perp);
  float subBeam = (1.0 - smoothstep(0.02, 0.16, abs(subAcross)))
    * (1.0 - smoothstep(0.45, 0.86, abs(along)))
    * (0.12 + 0.12 * p_swing) * clamp(p_sheen, 0.35, 1.8) * (1.0 - S) * op;
  vec4 col = vec4(mix(c0, c1, clamp(0.35 + 0.45 * p_swing, 0.0, 1.0)), clamp(softBeam + subBeam, 0.0, 0.48));

  // Drafting-sheet registration ruler along bottom edge and corner L-brackets (crisp in all themes,
  // and the clean solid graphic in flat themes so there is never a muddy wash or checker).
  float ruleY = -0.68;
  float ruleX = clamp(uv.x, -0.66 * op, 0.66 * op);
  float dRule = length(uv - vec2(ruleX, ruleY));
  float lw = max(mix(0.014, 0.019, S) * op, 0.75 * PIXEL * S);
  float ruleOn = step(max(0.004, 0.65 * px * S), lw);
  float ruleA = stroke(dRule, lw) * mix(0.65, 1.0, S) * ruleOn;

  // Periodic drafting tick marks along the bottom scale rule.
  float tickStep = 0.22;
  float tx = uv.x - clamp(round(uv.x / tickStep) * tickStep, -0.66 * op, 0.66 * op);
  float ty = uv.y - (ruleY + 0.048 * op);
  float dTick = max(abs(tx) - lw * 0.9, abs(ty) - 0.048 * op);
  float tickMask = step(abs(uv.x), 0.70 * op);
  float tickA = fillw(dTick, 0.18) * tickMask * mix(0.68, 1.0, S) * ruleOn;

  // Upper-right drafting corner angle bracket catching the window light.
  vec2 cPos = vec2(0.74, 0.60);
  float brLen = 0.24 * op;
  float dHor = length(uv - vec2(clamp(uv.x, cPos.x - brLen, cPos.x), cPos.y));
  float dVer = length(uv - vec2(cPos.x, clamp(uv.y, cPos.y - brLen, cPos.y)));
  float dCorner = min(dHor, dVer);
  float cornerA = stroke(dCorner, lw * 1.15) * mix(0.72, 1.0, S) * ruleOn;

  // Light sweep tint along the drafting ruler as the arm moves right.
  float sweepLit = 1.0 - smoothstep(0.0, 0.42, abs(uv.x - mix(-0.45, 0.52, p_swing)));
  vec3 markC = mix(c0, c1, clamp(0.28 + 0.62 * sweepLit * clamp(p_sheen, 0.4, 1.6), 0.0, 1.0));
  float marksA = clamp(max(max(ruleA, tickA), cornerA), 0.0, 1.0);
  col = pantoWlOver(vec4(markC, marksA), col);

  return col;
}`,
});

/** Four beveled brass pantograph bars: two outer main arms (c0) and two inner parallel links (c1). */
export const pantographArms = defineShape({
  name: 'pantograph-arms',
  about: 'Four articulated brass bars of a pantograph linkage with beveled edges and engraved scale ticks.',
  params: {
    swing: 0,
    span: 1,
    play: 1,
    barW: 0.044,
    sheen: 1,
    solid: 0,
    fold: 0,
    part: 0,
  },
  thin: 'barW',
  glsl: `${KINEMATICS}
vec4 pantoBar(vec2 uv, vec2 p0, vec2 p1, float halfW, vec3 bodyC, vec3 grooveC, vec3 rimC, float sheen, float S, float px) {
  vec3 seg = pantoSeg(uv, p0, p1);
  float w = max(halfW, 0.85 * PIXEL * S);
  float on = step(mix(1e-4, 0.65 * px, S), halfW);
  float d = seg.z - w;
  float a = max(fillw(d, 0.26), (1.0 - S) * EDGE * 0.32 * halo(max(d, 0.0), w * 1.3 + 0.02)) * on;
  if (a < 0.002) return vec4(bodyC, 0.0);

  // Beveled metallic cross-section: brighter on the window-facing side, deeper on the shaded bevel.
  float side = clamp(seg.x / max(w, 1e-4), -1.0, 1.0);
  float bevel = smoothstep(-0.85, 0.85, side);
  vec3 col = mix(mix(bodyC, grooveC, 0.34), mix(bodyC, rimC, 0.36 * clamp(sheen, 0.4, 1.5)), bevel);

  // Engraved scale groove & measurement notches along the center of the brass bar.
  float tickFreq = 10.0;
  float notch = (1.0 - smoothstep(0.04, 0.16, abs(fract(seg.y * tickFreq) - 0.5)))
    * step(0.14, seg.y) * step(seg.y, 0.86);
  float centerGroove = (1.0 - smoothstep(0.18, 0.42, abs(side))) * (0.28 + 0.42 * notch);
  col = mix(col, grooveC, clamp(centerGroove * mix(0.65, 0.85, S), 0.0, 0.85));

  // Keep ink outline proportional so thin bars never turn solid black in toon/pixel themes.
  float inkD = d * max(1.0, 0.085 / max(w, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  PantoPose q = pantoPose(p_swing, p_span, p_play, p_fold);
  float outerW = p_barW;
  float innerW = p_barW * 0.86;

  float part = floor(p_part + 0.5);
  vec4 col = vec4(0.0);
  if (part < 0.5 || part == 1.0) {
    // Inner parallel linkage bars (D-E and E-F) painted primarily in c1 (secondary) for clear depth & role share.
    vec4 b3 = pantoBar(uv, q.d, q.e, innerW, c1, c0, c2, p_sheen, S, px);
    vec4 b4 = pantoBar(uv, q.e, q.f, innerW, c1, c0, c2, p_sheen, S, px);
    col = pantoOver(b4, b3);
  }
  if (part < 0.5 || part == 2.0) {
    // Outer main brass arms (A-B and B-C) painted primarily in c0 (primary) with c1 grooves and c2 rim catchlight.
    vec4 b1 = pantoBar(uv, q.a, q.b, outerW, c0, c1, c2, p_sheen, S, px);
    vec4 b2 = pantoBar(uv, q.b, q.c, outerW, c0, c1, c2, p_sheen, S, px);
    col = pantoOver(b1, col);
    col = pantoOver(b2, col);
  }
  return col;
}`,
});

/** Bright window-light line running along the four brass bars, settling back into a still, dull gleam. */
export const pantographSheen = defineShape({
  name: 'pantograph-sheen',
  about: 'Bright specular highlight line travelling along the four brass bars, then settling to a dull gleam.',
  params: {
    swing: 0,
    span: 1,
    play: 1,
    barW: 0.044,
    sheen: 1,
    wave: 0,
    sweepOn: 1,
    solid: 0,
    fold: 0,
    part: 0,
  },
  thin: 'barW',
  glsl: `${KINEMATICS}
vec4 pantoLine(vec2 uv, vec2 p0, vec2 p1, float tStart, float tEnd, float halfW, float wave, float sweepOn, float sheen, float S, float px) {
  vec3 seg = pantoSeg(uv, p0, p1);
  // Global coordinate along the articulated arm from anchor (0) to copy nib (1).
  float globalT = mix(tStart, tEnd, seg.y);
  // Travelling bright specular pulse along the arm's length.
  float distWave = abs(globalT - wave);
  float pulse = exp(-distWave * distWave * 14.0) * sweepOn;
  // Subtle elongated leading & trailing streak along the beveled ridge.
  float streak = (1.0 - smoothstep(0.0, 0.44, distWave)) * sweepOn;
  // Resting dull gleam: a calm, narrow sheen ridge that stays quietly visible after the swing settles.
  float dull = 0.28 + 0.18 * (1.0 - abs(seg.y - 0.5) * 1.3);

  float strength = clamp((dull + (1.05 * pulse + 0.55 * streak) * sheen), 0.0, 1.6);
  // Offset slightly toward the window-facing bevel edge of the bar.
  float ridgeOff = halfW * 0.22;
  float dRidge = abs(seg.x - ridgeOff);
  // Clamp along bar ends so sheen never leaks past the joints.
  float endMask = smoothstep(0.01, 0.06, seg.y) * (1.0 - smoothstep(0.94, 0.99, seg.y));
  float insideBar = 1.0 - smoothstep(halfW * 0.78, halfW * 1.08, seg.z);

  float lineW = halfW * mix(0.28, 0.64, clamp(pulse * sheen, 0.0, 1.0)) * clamp(0.68 + 0.35 * sheen, 0.45, 1.6);
  float solidW = max(lineW, 0.85 * PIXEL * S);
  float on = step(mix(1e-4, 0.55 * px, S), lineW) * step(0.16, strength);

  float coreLine = stroke(dRidge, mix(lineW * 0.65, solidW * 0.82, S)) * endMask * insideBar;
  float glowLine = (1.0 - S) * EDGE * 0.78 * halo(dRidge, halfW * (1.05 + 0.85 * pulse) * clamp(sheen, 0.4, 1.6)) * endMask * insideBar;
  float a = clamp(max(coreLine, glowLine) * mix(clamp(strength, 0.0, 1.0), 1.0, S), 0.0, 1.0) * on;

  // Color shifts from warm dull gleam (c2/c1) to hot bright sheen line (c0) as the wave passes.
  vec3 dullCol = mix(c2, c1, 0.58);
  vec3 hotCol = mix(c1, c0, clamp(0.45 + 0.55 * pulse + 0.35 * coreLine, 0.0, 1.0));
  vec3 rgb = mix(dullCol, hotCol, clamp(0.32 + 0.68 * streak * sheen, 0.0, 1.0));
  return vec4(rgb, a);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  PantoPose q = pantoPose(p_swing, p_span, p_play, p_fold);
  float w = p_barW;

  float part = floor(p_part + 0.5);
  vec4 col = vec4(0.0);
  if (part < 0.5 || part == 1.0) {
    vec4 s3 = pantoLine(uv, q.d, q.e, 0.28, 0.72, w * 0.86, p_wave, p_sweepOn, p_sheen, S, px);
    vec4 s4 = pantoLine(uv, q.e, q.f, 0.45, 0.86, w * 0.86, p_wave, p_sweepOn, p_sheen, S, px);
    col = pantoOver(s4, s3);
  }
  if (part < 0.5 || part == 2.0) {
    vec4 s1 = pantoLine(uv, q.a, q.b, 0.00, 0.55, w, p_wave, p_sweepOn, p_sheen, S, px);
    vec4 s2 = pantoLine(uv, q.b, q.c, 0.45, 1.00, w, p_wave, p_sweepOn, p_sheen, S, px);
    col = pantoOver(s1, col);
    col = pantoOver(s2, col);
  }
  return col;
}`,
});

/** Six machined brass pivot joints that glint in sequence as the arm swings right. */
export const pantographJoints = defineShape({
  name: 'pantograph-joints',
  about: 'Six pivot pins and collars of the pantograph linkage, each catching a crisp star glint in turn.',
  params: {
    swing: 0,
    span: 1,
    play: 1,
    barW: 0.044,
    sheen: 1,
    glint: 1,
    phase: 0,
    solid: 0,
    fold: 0,
  },
  thin: 'barW',
  glsl: `${KINEMATICS}
// One machined pivot washer + inner pin + sequential 4-point specular star glint.
vec4 pantoJoint(vec2 uv, vec2 pos, float rad, float peakPhase, float phase, float glintScale, float sheen, float S, float px) {
  vec2 p = uv - pos;
  float r = length(p);
  float w = max(rad, 1.0 * PIXEL * S);
  float on = step(mix(1e-4, 0.65 * px, S), rad);

  // Outer machined brass collar (c0 = accent) and recessed pin cap (c2 = secondary).
  float dCollar = r - w;
  float collarA = max(fillw(dCollar, 0.22), (1.0 - S) * EDGE * 0.35 * halo(max(dCollar, 0.0), w * 0.9)) * on;
  float innerR = w * 0.48;
  float pinMask = fillw(r - innerR, 0.16);
  // Subtle dull rivet highlight dot on the upper-left rim of each joint even at rest.
  float dullDot = fillw(length(p - vec2(-w * 0.22, w * 0.22)) - w * 0.22, 0.14);
  vec3 jCol = mix(c0, c2, pinMask * 0.72);
  jCol = mix(jCol, c1, dullDot * 0.45);
  float inkD = dCollar * max(1.0, 0.09 / max(w, 1e-4));
  vec4 outCol = vec4(inked(jCol, inkD), clamp(collarA, 0.0, 1.0));

  // Sequential specular glint: sharp bell around peakPhase during the rightward swing.
  float dp = phase - peakPhase;
  float gl = exp(-dp * dp * 185.0) * clamp(sheen, 0.3, 1.8);
  // 4-point optical star cross rotated 22 degrees, needle-tapered and capped so rays stay crisp & in bounds.
  vec2 rp = rot2(0.38) * p;
  float gPow = min(gl, 1.35);
  float reach = min(0.24, (0.046 + 0.056 * glintScale) * (0.42 + 0.92 * gPow));
  float rayT = clamp(abs(rp.x) / max(reach, 1e-4), 0.0, 1.0);
  float rayU = clamp(abs(rp.y) / max(reach, 1e-4), 0.0, 1.0);
  float baseArm = max(min(w * 0.16, 0.017) * (0.75 + 0.35 * gPow), 0.75 * PIXEL * S);
  float dH = max(abs(rp.y) - baseArm * (1.0 - rayT) * (1.0 - 0.35 * rayT), abs(rp.x) - reach);
  float dV = max(abs(rp.x) - baseArm * (1.0 - rayU) * (1.0 - 0.35 * rayU), abs(rp.y) - reach);
  float dCore = r - min(w * 0.62, 0.048) * (0.45 + 0.55 * gPow);
  float dStar = min(min(dH, dV), dCore);
  float starOn = step(mix(0.06, 0.22, S), gl) * on;
  float starA = max(fillw(dStar, 0.16), (1.0 - S) * EDGE * 0.62 * halo(max(dStar, 0.0), min(w * 0.72, 0.055))) * mix(clamp(gl, 0.0, 1.0), 1.0, S) * starOn;
  vec3 starC = mix(c0, c1, clamp(0.42 + 0.58 * (1.0 - smoothstep(0.0, reach * 0.58, r)), 0.0, 1.0));
  outCol = pantoOver(vec4(starC, clamp(starA, 0.0, 1.0)), outCol);

  return outCol;
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  PantoPose q = pantoPose(p_swing, p_span, p_play, p_fold);
  float baseR = (0.026 + p_barW * 0.92) * step(1e-4, p_barW);

  // Six joints glinting in turn from anchor A across the frame to copy nib C.
  vec4 col = pantoJoint(uv, q.a, baseR * 1.24, 0.14, p_phase, p_glint, p_sheen, S, px);
  col = pantoOver(pantoJoint(uv, q.d, baseR * 0.94, 0.23, p_phase, p_glint, p_sheen, S, px), col);
  col = pantoOver(pantoJoint(uv, q.b, baseR * 1.12, 0.32, p_phase, p_glint, p_sheen, S, px), col);
  col = pantoOver(pantoJoint(uv, q.e, baseR * 1.06, 0.41, p_phase, p_glint, p_sheen, S, px), col);
  col = pantoOver(pantoJoint(uv, q.f, baseR * 0.94, 0.50, p_phase, p_glint, p_sheen, S, px), col);
  col = pantoOver(pantoJoint(uv, q.c, baseR * 1.16, 0.59, p_phase, p_glint, p_sheen, S, px), col);
  return col;
}`,
});
