import { defineShape } from '../core/define.ts';

// Shared rocket geometry in the shape's own uv space: origin at the hull centre, nose pointing along +x.
// Every part of the rocket and the shade cast on it uses the same numbers, so the layers line up.
const ROCKET_GEO = `
float bodySd(vec2 p) {
  vec2 q = abs(p - vec2(-0.37, 0.0)) - (vec2(0.37, p_girth) - 0.05);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.05;
}
float noseLen() { return max(0.78 * p_taper, 0.08); }
float noseSide(vec2 p) {
  float L = noseLen();
  return (L * abs(p.y) - p_girth * (L - p.x)) / sqrt(p_girth * p_girth + L * L);
}
float noseSd(vec2 p) {
  float L = noseLen();
  return max(max(noseSide(p), -p.x), p.x - L) - 0.018;
}
float bellSd(vec2 p) {
  float t = clamp((-0.74 - p.x) / 0.15, 0.0, 1.0);
  float bellR = mix(0.11, 0.19, t);
  return max(abs(p.y) - bellR, abs(p.x + 0.815) - 0.075) - 0.015;
}
float edgeHalf(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return dot(p - a, normalize(vec2(e.y, -e.x)));
}
float triSd(vec2 p, vec2 a, vec2 b, vec2 c) {
  return max(max(edgeHalf(p, a, b), edgeHalf(p, b, c)), edgeHalf(p, c, a));
}
float finSd(vec2 p) {
  vec2 q = vec2(p.x, abs(p.y));
  return triSd(q, vec2(-0.36, 0.78 * p_girth), vec2(-0.88, p_girth + 0.28), vec2(-0.72, 0.70 * p_girth));
}
`;

export const rocketHull = defineShape({
  name: 'rocket-hull',
  about: 'Rounded rocket fuselage and tapered nose cone with cel-shaded skin, seams and a tail stripe.',
  params: { girth: 0.32, taper: 1, stripe: -0.68 },
  glsl: `${ROCKET_GEO}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float R = max(p_girth, 0.05);
  float d = min(bodySd(p), noseSd(p));
  float rLocal = p.x > 0.0 ? R * clamp((noseLen() - p.x) / noseLen(), 0.0, 1.0) : R;
  float ny = clamp(p.y / max(rLocal, 0.03), -1.0, 1.0);
  float roundK = sqrt(max(0.0, 1.0 - ny * ny));
  float lit = clamp(0.46 + 0.42 * roundK - 0.24 * ny, 0.0, 1.0);
  if (EDGE < 0.2) lit = floor(lit * 4.0 + 0.5) * 0.25;
  vec3 hull = mix(c1, c0, lit);
  float stripe = fillw(abs(p.x - p_stripe) - 0.048, 0.15);
  hull = mix(hull, mix(c2, c1, 0.12 * (1.0 - lit)), stripe);
  float seam = min(abs(p.x + 0.565), abs(p.x + 0.255));
  hull = mix(hull, c1 * 0.62, 0.72 * fillw(seam - 0.008, 0.12));
  vec3 nose = mix(c1, c2, 0.22 + 0.78 * lit);
  nose = mix(nose, c0, 0.28 * smoothstep(0.58, 1.0, lit));
  float collar = fillw(abs(p.x - 0.005) - 0.016, 0.12);
  nose = mix(nose, c1 * 0.66, 0.85 * collar);
  vec3 col = mix(hull, nose, smoothstep(-0.012, 0.012, p.x));
  col = inked(col, d);
  return vec4(col, fill(d));
}`,
});

export const rocketFins = defineShape({
  name: 'rocket-fins',
  about: 'Swept tail fins and a flared engine bell with a bright leading edge.',
  params: { girth: 0.32, taper: 1 },
  glsl: `${ROCKET_GEO}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float R = max(p_girth, 0.05);
  float dFin = finSd(p) - 0.012;
  float dBell = bellSd(p);
  float d = min(dFin, dBell);
  vec2 q = vec2(p.x, abs(p.y));
  float along = clamp((q.x + 0.88) / 0.52, 0.0, 1.0);
  float outK = clamp((q.y - R) / 0.28, 0.0, 1.0);
  float lit = clamp(0.34 + 0.56 * along - 0.22 * (1.0 - outK), 0.0, 1.0);
  if (EDGE < 0.2) lit = floor(lit * 4.0 + 0.5) * 0.25;
  vec3 fin = mix(c1, c0, lit);
  vec2 A = vec2(-0.36, 0.78 * R);
  vec2 B = vec2(-0.88, R + 0.28);
  vec2 C = vec2(-0.72, 0.70 * R);
  float lead = edgeHalf(q, A, B);
  fin = mix(fin, c2, 0.82 * fillw(abs(lead + 0.030) - 0.018, 0.2));
  fin = mix(fin, c1 * 0.55, 0.5 * fillw(abs(edgeHalf(q, B, C) + 0.035) - 0.018, 0.2));
  float bLit = clamp(0.52 - 0.40 * abs(p.y) / 0.19 + 0.16 * clamp((-0.74 - p.x) / 0.15, 0.0, 1.0), 0.0, 1.0);
  if (EDGE < 0.2) bLit = floor(bLit * 4.0 + 0.5) * 0.25;
  vec3 bell = mix(c1 * 0.7, c2, bLit);
  bell = mix(bell, c1 * 0.48, fillw(abs(p.x + 0.77) - 0.014, 0.12));
  vec3 col = mix(fin, bell, step(dBell, dFin));
  col = inked(col, d);
  return vec4(col, fill(d));
}`,
});

export const rocketWindow = defineShape({
  name: 'rocket-window',
  about: 'A round porthole with a shaded brass frame, deep glass and two bright streaks of reflection.',
  params: { girth: 0.32, taper: 1, turn: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dOuter = r - 0.82;
  float dInner = r - 0.52;
  float a = atan(uv.y, uv.x);
  float fLit = 0.5 + 0.5 * cos(a - p_turn);
  if (EDGE < 0.2) fLit = floor(fLit * 3.0 + 0.5) / 3.0;
  vec3 frame = mix(c2 * 0.68, c2, 0.35 + 0.65 * fLit);
  frame = mix(frame, c1, 0.18 * fillw(r - 0.67, 0.3));
  float gLit = clamp(1.0 - r / 0.52, 0.0, 1.0);
  if (EDGE < 0.2) gLit = floor(gLit * 3.0 + 0.5) / 3.0;
  vec3 glass = mix(c1 * 0.20, c1 * 0.62, gLit);
  vec2 g = rot2(-p_turn) * uv;
  float inner = fillw(dInner - 0.03, 0.25);
  float glint = fillw(abs(g.x + 0.15) - 0.050, 0.2) * inner;
  glint = max(glint, fillw(abs(g.y - 0.15) - 0.032, 0.18) * inner);
  glass = mix(glass, c0, 0.88 * glint);
  float frameMask = fillw(dOuter, 0.25) * (1.0 - fillw(dInner, 0.25));
  vec3 col = mix(glass, frame, frameMask);
  col = inked(col, dOuter);
  return vec4(col, fillw(dOuter, 0.25));
}`,
});

export const rocketShade = defineShape({
  name: 'rocket-shade',
  about: 'Sliding bars of cast shade with a soft or stepped penumbra, wrapped over the tapered rocket.',
  params: { girth: 0.32, taper: 1, width: 0.34, softness: 0.06, lean: 0.22, bend: 0.14, center: 0, count: 1 },
  glsl: `${ROCKET_GEO}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float R = max(p_girth, 0.05);
  float L = noseLen();
  float silD = min(min(bodySd(p), noseSd(p)), min(bellSd(p), finSd(p) - 0.012));
  float sil = fillw(silD, 0.25);
  if (sil < 0.001) return vec4(0.0);
  float rLocal = p.x > 0.0 ? R * clamp((L - p.x) / L, 0.0, 1.0) : R;
  float ny = clamp(p.y / max(rLocal, 0.02), -1.0, 1.0);
  float dome = sqrt(max(0.0, 1.0 - ny * ny));
  float wrap = p_bend * dome * clamp(rLocal / R, 0.0, 1.0);
  float proj = p.x + p_lean * p.y + wrap - p_center;
  float gap = p_width * 1.65;
  float bar = clamp(floor(proj / gap + p_count * 0.5), 0.0, p_count - 1.0);
  float bx = proj - (bar - 0.5 * (p_count - 1.0)) * gap;
  float edge = abs(bx) - 0.5 * p_width;
  float g = clamp(bx / max(p_width, 0.02) + 0.5, 0.0, 1.0);
  vec3 tint = mix(c0, c1, 0.30 + 0.50 * g);
  float alpha;
  if (EDGE < 0.2) {
    float pen = fillw(edge - 0.052, 0.14) * (1.0 - fillw(edge, 0.14));
    tint = mix(tint, mix(c1, c2, 0.55), 0.72 * pen);
    alpha = fillw(edge, 0.14) * 0.84 * sil;
  } else {
    float rim = smoothstep(-p_softness, p_softness, edge);
    tint = mix(tint, c2, 0.42 * (1.0 - rim) * rim * 2.0);
    alpha = (1.0 - rim) * 0.78 * sil;
  }
  return vec4(tint * 0.26, alpha);
}`,
});

export const rocketGlint = defineShape({
  name: 'rocket-glint',
  about: 'A bright rim highlight along the rocket nose and a small star glint at its tip.',
  params: { girth: 0.32, taper: 1, center: 0, width: 0.34 },
  glsl: `${ROCKET_GEO}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float R = max(p_girth, 0.05);
  float L = noseLen();
  float inset = -noseSide(p);
  float inNose = step(0.015, p.x) * step(p.x, L - 0.02) * step(0.0, inset);
  float flank = inNose * step(0.0, p.y) * fillw(abs(inset - 0.050) - 0.036, 0.16);
  float bodyTop = step(-0.64, p.x) * step(p.x, -0.07) * step(0.0, p.y)
    * fillw(abs((R - abs(p.y)) - 0.048) - 0.030, 0.16);
  flank = max(flank, bodyTop);
  float dLead = p.x - (p_center + 0.35 * p_width);
  float lead = exp(-(dLead * dLead) / 0.085);
  float rimK = clamp(0.34 + 0.66 * lead, 0.0, 1.0);
  float dTip = p_center - L;
  float pulse = clamp(exp(-(dTip * dTip) / 0.075), 0.0, 1.0);
  vec2 t = vec2(p.x - (L + 0.012), p.y);
  float room = max(0.045, 0.985 - (L + 0.012));
  float armX = min(0.085 + 0.050 * pulse, room);
  float widX = 0.024 + 0.012 * pulse;
  float armY = 0.060 + 0.035 * pulse;
  float widY = 0.020 + 0.010 * pulse;
  float starX = fillw(abs(t.x) * (widX / armX) + abs(t.y) - widX, 0.22);
  float starY = fillw(abs(t.y) * (widY / armY) + abs(t.x) - widY, 0.22);
  float dDot = length(t * vec2(1.0, 1.2)) - (0.018 + 0.020 * pulse);
  float star = max(max(starX, starY), fillw(dDot, 0.20));
  vec3 col = mix(c1, c0, clamp(0.52 + 0.48 * rimK, 0.0, 1.0));
  col = mix(col, c0, 0.85 * star);
  float alpha;
  if (EDGE < 0.2) alpha = max(flank, star) * 0.92;
  else alpha = clamp(max(flank * (0.55 + 0.45 * rimK), star * (0.55 + 0.45 * pulse)), 0.0, 1.0) * 0.85;
  return vec4(col, alpha);
}`,
});
