// Shapes for ambient.drapery-fold-studies: a wooden studio drapery stand, a pleated hanging linen drape lit by
// a low-set tallow lamp whose raking light throws crisp shadow wedges into every fold trough, the tallow lamp
// itself, and its directional raking light fan.
//
// All animated terms read U (0..1) with integer cycles per period so the sustained loop is seamless. All colours
// come strictly from c0, c1, c2 and inked().
import { defineShape } from '../core/define.ts';

/** Wooden studio drapery rail, turned finials, side post, studio base plinth, and brass hanging pins. */
export const draperyStand = defineShape({
  name: 'drapery-stand',
  about: 'Wooden studio drapery rail, right upright post, turned finials and brass hanging pins: c0 wood frame, c1 lit bevel, c2 brass pins and brackets.',
  params: {
    /** Number of hanging folds / brass pins along the top bar (3..8). Rounded. */
    folds: 5,
    /** Lamp elevation 0.1..0.9 for directional rail highlight. */
    lampY: -0.2,
    /** Per-play seed offset for subtle wood grain variation. */
    phase: 0,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
float dsBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 dsOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float N = clamp(floor(p_folds + 0.5), 3.0, 8.0);
  // Local effect-unit coords matching quad half-size (1.26, 1.06) centred at (0.22, 0.02).
  vec2 p = uv * vec2(1.26, 1.06);

  // Horizontal wooden top crossbar at y = +0.81, spanning x: [-0.94, +1.04].
  float dRail = dsBox(p - vec2(0.05, 0.81), vec2(0.99, 0.062), 0.025);
  // Turned wooden finials at both ends of the top bar.
  float dFinL = length(p - vec2(-0.98, 0.81)) - 0.095;
  float dFinR = length(p - vec2(1.08, 0.81)) - 0.095;
  // Sturdy right upright studio post at x = +0.96, spanning y: [-0.86, +0.82].
  float dPost = dsBox(p - vec2(0.96, -0.02), vec2(0.068, 0.84), 0.022);
  // Studio bench/floor plinth bar along bottom (y = -0.88).
  float dFoot = dsBox(p - vec2(0.06, -0.88), vec2(1.06, 0.072), 0.026);
  // Diagonal corner brace tying the right post to the top rail.
  vec2 bp = p - vec2(0.84, 0.68);
  vec2 bq = rot2(0.7854) * bp;
  float dBrace = dsBox(bq, vec2(0.16, 0.036), 0.015);

  float dWood = min(min(dRail, min(dFinL, dFinR)), min(min(dPost, dFoot), dBrace));
  float dWoodN = dWood / 1.06;
  float woodA = fillw(dWoodN, 0.28);

  // Subtle wood grain modulated between c0 and c1.
  float grain = vnoise(vec2(p.x * 4.5 + p_phase * 5.7, p.y * 10.0 + p_phase * 2.9));
  float gBand = mix(grain, step(0.54, grain), S);
  // Directional warm edge highlight on left-facing rail & post surfaces facing the lamp.
  float lightFace = clamp(0.6 - p.x * 0.35 + (p.y - p_lampY) * 0.12, 0.0, 1.0);
  vec3 woodCol = mix(c0, c1, clamp(0.18 * gBand + 0.24 * lightFace, 0.0, 0.65));

  // Brass turned finials, end-collars, corner brace, base trim, and hanging pins in c2 (accent).
  float dColL = dsBox(p - vec2(-0.86, 0.81), vec2(0.055, 0.082), 0.018);
  float dColR = dsBox(p - vec2(0.96, 0.81), vec2(0.092, 0.086), 0.02);
  float dFootTrim = dsBox(p - vec2(0.06, -0.88), vec2(1.00, 0.042), 0.016);
  float dFootBracket = dsBox(p - vec2(0.96, -0.83), vec2(0.15, 0.085), 0.022);
  float dPostCollar = dsBox(p - vec2(0.96, 0.0), vec2(0.082, 0.14), 0.02);

  // Periodic brass drapery pins evenly spaced along the hanging width [-0.76, +0.76].
  float span = 1.52;
  float uPin = (p.x + 0.76) / span;
  float idx = clamp(floor(uPin * N), 0.0, N - 1.0);
  float pinX = -0.76 + ((idx + 0.5) / N) * span;
  float dPinHead = length(p - vec2(pinX, 0.77)) - 0.064;
  float dPinRing = length(p - vec2(pinX, 0.71)) - 0.048;
  float dPins = min(dPinHead, dPinRing);

  float dBrass = min(min(min(dFinL, dFinR), dBrace), min(min(dColL, dColR), min(min(dFootTrim, dFootBracket), min(dPostCollar, dPins))));
  float dBrassN = dBrass / 1.06;
  float brassA = fillw(dBrassN, 0.28);

  vec4 col = vec4(inked(woodCol, dWoodN), woodA);
  // Subtle rim lift on soft themes only.
  float rimGlow = (1.0 - S) * EDGE * 0.22 * halo(max(dWoodN, 0.0), 0.08);
  col = dsOver(col, vec4(c1, rimGlow));
  col = dsOver(vec4(inked(mix(c2, c1, 0.22 * lightFace), dBrassN), brassA), col);
  return col;
}`,
});

/** Hanging pleated linen drape with real analytic raking light, sharp illuminated ridges, and cast trough shadows. */
export const draperyLinen = defineShape({
  name: 'drapery-linen',
  about: 'Hanging pleated linen drape lit by a low side lamp: c0 lit linen flanks, c1 sharp grazing ridge crests, c2 shaded fold troughs and cast shadow wedges.',
  params: {
    /** Number of vertical linen pleats across the drape (3..8). Rounded. */
    folds: 5,
    /** Protrusion height of each linen ridge (0.35..1.85). */
    ridge: 1,
    /** Lamp elevation 0.1..0.9 (lower = sharper raking shadows). */
    lampAngle: 0.32,
    /** Depth and crispness of cast trough shadows (0.3..1.8). */
    shadowDepth: 1,
    /** Flicker cycles per period (1..4). Rounded. */
    flicker: 2,
    /** Grazing beam strength boosting ridge crest light (0.35..1.75). */
    beam: 1,
    /** Per-play seed offset for subtle linen weave & fold irregularity. */
    phase: 0,
    /** 1 when calm (reduced motion: steady flame and cloth), 0 normal. */
    calm: 0,
    /** 1 for flat themes (cel-stepped chiaroscuro bands), 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 dlOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float C = clamp(p_calm, 0.0, 1.0);
  float N = clamp(floor(p_folds + 0.5), 3.0, 8.0);
  float flick = max(1.0, floor(p_flicker + 0.5));

  // Local effect-unit coords matching quad half-size (1.02, 0.96) centred at (0.22, 0.02).
  vec2 p = uv * vec2(1.02, 0.96);

  // Subtle studio air breath and tallow flame flicker (integer cycles over U -> seamless).
  float uAnim = U * (1.0 - C);
  float flameWave = 0.5 + 0.5 * sin(uAnim * flick * TURN + p_phase * TURN);
  float flameJitter = (1.0 - C) * (0.14 * sin(uAnim * flick * TURN) + 0.06 * cos(uAnim * flick * 2.0 * TURN));
  float clothSway = (1.0 - C) * 0.022 * sin(uAnim * TURN + p.y * 2.4 + p_phase * TURN) * clamp((0.75 - p.y) / 1.5, 0.0, 1.0);

  // Normalized vertical hang v: 0 at top pins (y = +0.74), 1 at bottom hem (y = -0.74).
  float v = clamp((0.74 - p.y) / 1.48, 0.0, 1.0);
  // Cloth widens gently as gravity relaxes the pinched top folds downward.
  float halfW = mix(0.76, 0.84, v * 0.85);
  float xRel = (p.x - clothSway) / max(halfW, 0.1); // -1..+1 across cloth width

  // Periodic pleated ridge phase: N full ridges across [-1, +1] with graceful organic studio drape flow.
  // Near the top pins the folds are gathered tightly; lower down they curve gently and widen under gravity.
  float organicBend = 0.26 * sin(v * 3.14159 + p_phase * TURN) * (0.45 + 0.55 * (1.0 - abs(xRel)))
                    + 0.16 * sin(v * 5.2 + xRel * 2.1 + p_phase * 4.3) * v;
  float foldPhase = (xRel * 0.5 + 0.5) * N * TURN + organicBend;
  float foldCos = cos(foldPhase);
  float foldSin = sin(foldPhase);
  // Subtle secondary cross-pleat catenary drape between the hanging pins near the upper third.
  float catenary = (1.0 - v) * (1.0 - v) * 0.22 * (0.5 + 0.5 * cos(foldPhase * 2.0 + v * 4.5));
  // Protruding height (0 in trough, 1 on ridge crest) & horizontal slope dh/dx.
  float height = (0.5 - 0.5 * foldCos + catenary) * p_ridge;
  float slope = (0.5 * foldSin + 0.12 * cos(foldPhase * 2.0 + v * 4.5) * (1.0 - v)) * p_ridge * (N * 0.55);

  // Gracefully waisted side silhouette flaring subtly toward the heavy bottom hem.
  float sideCurve = halfW - 0.055 * sin(v * 3.14159) + 0.045 * v * v;
  // Sculpted scalloped top pin gather and deep organic scalloped bottom hemline following each fold ridge.
  float topEdge = 0.74 - 0.068 * (0.5 + 0.5 * foldCos) * clamp(p_ridge * 0.75, 0.35, 1.25);
  float botEdge = -0.68 - (0.095 + 0.075 * p_ridge) * (0.5 - 0.5 * foldCos) - 0.045 * sin(xRel * 2.4 + p_phase * 4.0);
  float dX = abs(p.x - clothSway) - sideCurve;
  float dY = max(p.y - topEdge, botEdge - p.y);
  // Rounded cloth boundary SDF.
  float dCloth = length(max(vec2(dX, dY), 0.0)) + min(max(dX, dY), 0.0) - 0.015;
  float dClothN = dCloth / 0.96;
  float clothA = fillw(dClothN, 0.24);

  // ---- Real analytic raking light from the low left-side tallow lamp!
  // Lower lampAngle = steeper grazing angle = sharper, longer shadow wedges thrown right into every trough.
  float lowFactor = 1.0 - clamp((p_lampAngle - 0.1) / 0.8, 0.0, 1.0); // 1 when very low, 0 when high
  float lampY = mix(-0.54, 0.42, clamp((p_lampAngle - 0.1) / 0.8, 0.0, 1.0)) + flameJitter * 0.18;
  // Grazing distance falloff across the cloth from left (near lamp) to right (far folds).
  vec2 toFrag = vec2(p.x + 1.24, p.y - lampY);
  float distFalloff = clamp(1.18 - 0.32 * length(toFrag), 0.38, 1.15);

  // Surface normal of the vertical pleat: facing left (-x) catches the raking lamp; facing right (+x) falls into shadow.
  vec2 n2 = normalize(vec2(-slope, 1.0));
  vec2 lDir = normalize(vec2(-0.92, mix(0.14, 0.76, 1.0 - lowFactor) + flameJitter * 0.12));
  float ndl = dot(n2, lDir);

  // Cast shadow wedge thrown by each ridge into the trough immediately to its right!
  // foldPhase mod 2pi: ridge crest sits at pi, right-hand trough runs from pi..2pi.
  float cellU = fract(foldPhase / TURN); // 0 = trough, 0.5 = ridge crest, 0.5..1.0 = leeward slope & trough
  float shadowReach = clamp(0.14 + 0.30 * lowFactor + 0.14 * p_ridge, 0.14, 0.48);
  float edgeSharp = mix(0.11, 0.025, lowFactor) / max(0.6 + 0.4 * p_shadowDepth, 0.4);
  float castShadow = smoothstep(0.50 - edgeSharp, 0.50 + edgeSharp, cellU)
                   * (1.0 - smoothstep(0.50 + shadowReach - edgeSharp, 0.50 + shadowReach + edgeSharp, cellU));
  // Combine self-shadowing (leeward slope) with crisp cast shadow wedge.
  float shade = clamp(castShadow * (0.72 + 0.35 * p_shadowDepth) + (1.0 - smoothstep(-0.55, 0.15, ndl)) * (0.55 + 0.32 * p_shadowDepth), 0.0, 1.0);
  // Subtle cel quantization in flat themes so toon/pixel read like classic graphic ink drapery studies.
  float shadeFlat = step(0.28, shade) * 0.55 + step(0.62, shade) * 0.45;
  float shadeFinal = mix(shade, shadeFlat, S);

  // Sharp grazing ridge highlight along the windward side of each crest facing the tallow lamp.
  float ridgePeak = smoothstep(0.22, 0.48, cellU) * (1.0 - smoothstep(0.49, 0.58, cellU));
  float grazingLit = clamp(ridgePeak * (0.52 + 0.48 * lowFactor) * (0.55 + 0.45 * p_beam) * (0.85 + 0.25 * flameWave) * distFalloff, 0.0, 1.0);
  grazingLit = mix(grazingLit, step(0.42, grazingLit) * 0.92, S);

  // Fine woven linen cross-grain texture.
  float weaveX = sin(p.x * 72.0 + p_phase * 12.0) * 0.5 + 0.5;
  float weaveY = sin(p.y * 64.0 + p_phase * 8.0) * 0.5 + 0.5;
  float weave = (weaveX * 0.5 + weaveY * 0.5) * (1.0 - S * 0.65);

  // Colour strictly from c0 (lit linen), c1 (grazing crest highlight), c2 (shaded troughs, darkened cleanly by shadowDepth).
  vec3 litLinen = mix(c0, mix(c0, c1, 0.28), weave * 0.22 * distFalloff);
  vec3 deepTrough = c2 * (1.0 - clamp(0.16 + 0.34 * p_shadowDepth * (0.5 + 0.5 * lowFactor), 0.15, 0.68));
  vec3 troughCol = mix(c2, deepTrough, clamp(castShadow * 0.85 + 0.15 * p_shadowDepth, 0.0, 1.0));

  vec3 colRgb = mix(litLinen, troughCol, shadeFinal);
  colRgb = mix(colRgb, c1, clamp(grazingLit * 0.88, 0.0, 0.92));

  // Thin crisp shadow crease line inside the deepest trough for unmistakable drapery study drafting clarity.
  float crease = 1.0 - smoothstep(0.0, mix(0.045, 0.025, lowFactor), abs(cellU - (0.52 + shadowReach * 0.35)));
  colRgb = mix(colRgb, deepTrough * 0.72, crease * clamp(0.45 * p_shadowDepth, 0.0, 0.75) * (1.0 - S * 0.3));

  vec4 outC = vec4(inked(colRgb, dClothN), clothA);
  // Subtle grazing rim lift on the left edge facing the lamp (soft themes only).
  float leftEdge = (1.0 - smoothstep(-0.80, -0.35, p.x));
  float rimGlow = (1.0 - S) * EDGE * 0.26 * p_beam * leftEdge * halo(max(dClothN, 0.0), 0.10);
  outC = dlOver(outC, vec4(mix(c0, c1, 0.55), rimGlow));
  return outC;
}`,
});

/** Low-set studio tallow lamp: brass saucer dish, loop handle, wax reservoir, wick, and breathing teardrop flame. */
export const draperyLamp = defineShape({
  name: 'drapery-lamp',
  about: 'Low studio tallow lamp with saucer dish, side handle, wick and flickering teardrop flame: c0 brass dish and outer flame, c1 hot flame core, c2 base pedestal.',
  params: {
    /** Flame breathing cycles per period (1..4). Rounded. */
    flicker: 2,
    /** Flame brilliance scaled by beamReach (0.35..1.75). */
    beam: 1,
    /** Per-play seed offset for flame sway phase. */
    phase: 0,
    /** 1 when calm (reduced motion), 0 normal. */
    calm: 0,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
float laBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float laSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 laOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float C = clamp(p_calm, 0.0, 1.0);
  float flick = max(1.0, floor(p_flicker + 0.5));
  // Local effect-unit coords matching quad half-size (0.44, 0.50).
  vec2 p = uv * vec2(0.44, 0.50);

  float uAnim = U * (1.0 - C);
  float breath = 0.5 + 0.5 * sin(uAnim * flick * TURN + p_phase * TURN);
  float sway = (1.0 - C) * (0.032 * sin(uAnim * flick * TURN) + 0.015 * cos(uAnim * flick * 2.0 * TURN));

  // Small wooden lamp block / shelf foot beneath the saucer in c2.
  float dShelf = laBox(p - vec2(-0.02, -0.32), vec2(0.28, 0.065), 0.022);
  float dShelfN = dShelf / 0.50;
  float shelfA = fillw(dShelfN, 0.30);
  vec4 col = vec4(inked(c2, dShelfN), shelfA);

  // Brass tallow saucer dish, spout lip on the right, and finger ring handle on the left in c0 (accent).
  float dDish = laBox(p - vec2(0.0, -0.17), vec2(0.25, 0.095), 0.052);
  float dLip = laSeg(p, vec2(0.16, -0.11), vec2(0.29, -0.08)) - 0.036;
  float dHandle = abs(length(p - vec2(-0.27, -0.16)) - 0.082) - 0.028;
  float dBase = min(min(dDish, dLip), dHandle);
  float dBaseN = dBase / 0.50;
  float baseA = fillw(dBaseN, 0.28);
  // Warm top-rim reflection on the brass saucer.
  float rimLit = smoothstep(-0.22, -0.09, p.y) * (0.35 + 0.35 * breath);
  vec3 dishCol = mix(c0, c1, clamp(rimLit * 0.55, 0.0, 0.65));
  col = laOver(vec4(inked(dishCol, dBaseN), baseA), col);

  // Short tallow candle stub & wick rising from the saucer centre.
  float dTallow = laBox(p - vec2(0.04, -0.05), vec2(0.075, 0.072), 0.025);
  float dTallowN = dTallow / 0.50;
  col = laOver(vec4(inked(mix(c1, c0, 0.35), dTallowN), fillw(dTallowN, 0.30)), col);

  // Teardrop tallow flame leaning slightly toward the drape with gentle flicker.
  float fScale = (0.78 + 0.28 * p_beam) * (0.90 + 0.16 * breath);
  vec2 fp = p - vec2(0.05, 0.06);
  fp.x -= sway * clamp((fp.y + 0.04) / 0.28, 0.0, 1.2) + 0.025 * clamp(fp.y / 0.24, 0.0, 1.0);
  // Pinched teardrop profile: wider at base, tapering smoothly to a bright point at top.
  float tY = clamp((fp.y + 0.03) / (0.29 * fScale), 0.0, 1.0);
  float fWidth = (0.105 * fScale) * sin(tY * 3.14159) * (1.15 - 0.55 * tY);
  float dFlameY = max(-(fp.y + 0.03), fp.y - 0.26 * fScale);
  float dFlame = max(abs(fp.x) - max(fWidth, 0.005), dFlameY);
  float dFlameN = dFlame / 0.50;
  float flameA = fillw(dFlameN, 0.28);
  float coreMask = fillw((length((fp - vec2(0.0, 0.065 * fScale)) / vec2(0.055 * fScale, 0.095 * fScale)) - 1.0) * 0.08 / 0.50, 0.30);
  vec3 flameCol = mix(c0, c1, clamp(coreMask + 0.35 * (1.0 - tY), 0.0, 1.0));

  // Soft golden flame aura on soft themes only.
  float haloA = (1.0 - S) * EDGE * (0.58 + 0.22 * breath) * clamp(0.65 + 0.35 * p_beam, 0.0, 1.2) * halo(max(dFlameN, 0.0), 0.38);
  col = laOver(vec4(mix(c0, c1, 0.45), haloA), col);
  col = laOver(vec4(inked(flameCol, dFlameN), flameA), col);
  return col;
}`,
});

/** Directional grazing light fan raking from the low tallow flame across the linen fold ridges. */
export const draperyBeam = defineShape({
  name: 'drapery-beam',
  about: 'Directional raking light fan grazing from the tallow lamp across the hanging folds: c0 warm rays, c1 bright lamp-side apex, c2 far edge tint.',
  params: {
    /** Lamp vertical coordinate in beam-local effect units. */
    lampY: -0.2,
    /** Reach and breadth of the grazing light fan (0.35..1.75). */
    beam: 1,
    /** Flicker cycles per period (1..4). Rounded. */
    flicker: 2,
    /** 1 when calm (reduced motion), 0 normal. */
    calm: 0,
    /** 1 for flat themes (crisp solid light shafts, zero translucent ghost), 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float C = clamp(p_calm, 0.0, 1.0);
  float flick = max(1.0, floor(p_flicker + 0.5));
  // Local effect-unit coords matching quad half-size (1.34, 0.96) centred at (0.16, 0.02).
  vec2 p = uv * vec2(1.34, 0.96);

  // Flame apex in beam-local coords: lampX (-1.02) - 0.16 + 0.06 = -1.12.
  vec2 origin = vec2(-1.12, p_lampY + 0.12);
  vec2 d = p - origin;
  float dist = length(d);
  float ang = atan(d.y, d.x);

  float uAnim = U * (1.0 - C);
  float pulse = 0.86 + 0.14 * sin(uAnim * flick * TURN);

  // Aim beam toward centre of hanging drape (0.08, 0.02).
  vec2 aim = vec2(0.10, 0.02) - origin;
  float aimAng = atan(aim.y, aim.x);
  float relAng = ang - aimAng;

  float halfCone = 0.40 + 0.16 * clamp(p_beam, 0.35, 1.75);
  float maxReach = (1.35 + 0.65 * clamp(p_beam, 0.35, 1.75)) * pulse;
  float radial = smoothstep(0.06, 0.24, dist) * (1.0 - smoothstep(maxReach * 0.45, maxReach, dist));

  // Soft themes: luminous directional raking fan with warm grazing shafts across the cloth.
  float angSoft = 1.0 - smoothstep(halfCone * 0.22, halfCone, abs(relAng));
  float shafts = 0.65 + 0.35 * cos(relAng * 8.0 + (1.0 - C) * 0.35 * sin(uAnim * flick * TURN));
  float softA = radial * angSoft * shafts * (0.28 + 0.16 * clamp(p_beam, 0.35, 1.75)) * pulse;

  // Flat themes: 2 clean, bold graphic light wedges shooting from the tallow flame toward the near folds
  // (thick enough to read crisply in toon and pixel without breaking into stray dots).
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float rayDist1 = abs(relAng - 0.18);
  float rayDist2 = abs(relAng + 0.14);
  float minW = max(0.036, 1.45 * px * 0.96);
  float rayW = max(minW, (0.042 + 0.016 * clamp(p_beam, 0.35, 1.75)) * (1.0 - smoothstep(0.2, maxReach * 0.58, dist) * 0.55));
  float rMask = step(0.18, dist) * step(dist, maxReach * 0.52);
  float rayD = min(rayDist1, rayDist2) * max(dist, 0.32) - rayW;
  float flatA = fillw(rayD / 0.96, 0.22) * rMask;

  float a = mix(softA, flatA, S);
  vec3 colRgb = mix(c1, c0, smoothstep(0.1, maxReach * 0.65, dist));
  colRgb = mix(colRgb, c2, smoothstep(maxReach * 0.55, maxReach, dist) * 0.40);
  return vec4(inked(colRgb, mix(1.0, rayD / 0.96, S)), clamp(a, 0.0, 1.0));
}`,
});
