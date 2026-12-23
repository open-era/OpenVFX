// Shapes for tech.desk-hologram-sink: a desk tabletop and its projector pad lying on the ground, a pale fan of
// projection light, and a scan-lined holographic card whose picture slides down through the desk line as the
// projection closes. All colours come from theme roles (c0, c1, c2); flat themes (EDGE <= 0.2) draw solid marks.
import { defineShape } from '../core/define.ts';

/**
 * The tabletop, lying flat on the floor (space: 'ground'): a beveled slab with grain, an inset groove, panel seams,
 * corner bolts and the circular socket the projector pad sits in.
 */
export const deskTop = defineShape({
  name: 'desk-top',
  about: 'A rounded tabletop slab with beveled rim, grain, inset groove, panel seams, corner bolts and a projector socket.',
  params: { grain: 0.55, phase: 0.3, socket: 0.5 },
  glsl: `float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
vec4 shape(vec2 uv) {
  float isSoft = step(0.2, EDGE);
  float A = ASPECT;
  vec2 q = vec2(uv.x * A, uv.y);
  vec2 he = vec2(A * 0.955, 0.905);
  float dBody = sdRound(q, he, 0.17);
  float body = fillw(dBody, 0.35);
  float box = max(abs(uv.x), abs(uv.y));
  float border = mix(step(box, 0.985), (1.0 - smoothstep(0.94, 1.0, box)), isSoft);

  float rim = body * (1.0 - fillw(dBody + 0.085, 0.22));
  float g1 = 0.5 + 0.5 * sin(q.y * 23.0 + sin(q.x * 1.9 + p_phase * 6.2831853) * 1.5);
  float g2 = 0.5 + 0.5 * sin(q.x * 3.1 + q.y * 8.0 + p_phase * 12.0);
  float grain = (g1 * 0.62 + g2 * 0.38) * p_grain;

  float dIn = sdRound(q, he - vec2(0.075), 0.11);
  float innerMask = fillw(dIn, 0.12);
  float groove = fillw(abs(dIn) - 0.010, 0.09) * body;
  float seamY = min(abs(q.y - 0.36), abs(q.y + 0.36)) - 0.008;
  float seam = fillw(seamY, 0.07) * innerMask * body;
  vec2 aq = abs(q);
  float rB = length(aq - (he - vec2(0.17, 0.155)));
  float bolt = fillw(rB - 0.036, 0.05) * body;

  float rC = length(q);
  float sock = fillw(abs(rC - p_socket) - 0.011, 0.09) * body;
  float seat = fillw(rC - p_socket + 0.015, 0.3) * body;

  float sheen = isSoft * EDGE * 0.7 * body * (1.0 - smoothstep(0.0, 0.34, abs(q.x * 0.5 + q.y * 0.86 - (p_phase - 0.5) * 1.1 - 0.08)));

  vec3 col = mix(c0, c1, clamp(0.10 + grain * 0.30 + seat * 0.14, 0.0, 1.0));
  col = mix(col, c1, clamp(rim * 0.5 + sheen, 0.0, 1.0));
  col = mix(col, c2, clamp(max(max(groove * 0.95, seam * 0.85), max(sock, bolt * 0.9)), 0.0, 1.0));
  col = inked(col, dBody);
  return vec4(col, body * border);
}`,
});

/**
 * The projector pad lying on the desk (space: 'ground'): a slowly turning segmented outer ring, a tick ring, an inner
 * ring and a bright centre lens that flares and throws an expanding flare ring while the projection drains through it.
 */
export const deskHoloPad = defineShape({
  name: 'desk-holo-pad',
  about: 'A projector pad on the desk with turning segmented rings, a bright lens and a contact flare ring.',
  params: { radius: 0.86, flare: 0, tint: 0.35, motion: 1, flicker: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = step(0.2, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float R = p_radius;
  float fl = clamp(p_flare, 0.0, 1.0);
  float rot = 6.2831853 * T * 0.42 * p_motion + PLAY * 6.2831853;
  float box = max(abs(uv.x), abs(uv.y));
  float border = mix(step(box, 0.95), (1.0 - smoothstep(0.88, 1.0, box)), isSoft);

  float dOut = abs(r - R) - max(0.034, PIXEL * 0.6);
  float seg = smoothstep(-0.22, 0.22, cos((ang - rot) * 9.0));
  float segMask = mix(step(0.44, seg), 0.42 + 0.58 * seg, isSoft);
  float outer = fillw(dOut, 0.3) * segMask * border;

  float dIn = abs(r - R * 0.56) - max(0.028, PIXEL * 0.55);
  float inner = fillw(dIn, 0.26) * border;

  float dTicks = abs(r - R * 0.76) - max(0.014, PIXEL * 0.45);
  float tickMask = step(0.86, cos((ang + rot * 0.6) * 4.0 + 0.785));
  float ticks = fillw(dTicks, 0.2) * tickMask * border;

  float dLens = r - R * (0.28 + 0.06 * fl);
  float lens = fillw(dLens, 0.4) * border;

  float flOn = step(0.02, fl);
  float dFl = abs(r - R * (0.34 + 0.62 * fl)) - max(0.018, PIXEL * 0.5);
  float flareRing = fillw(dFl, 0.2) * border * flOn * (1.0 - smoothstep(0.72, 1.0, fl));

  float glowA = isSoft * EDGE * border * (0.5 * halo(max(dLens, 0.0), 0.30) + 0.36 * halo(max(dOut, 0.0), 0.14) + 0.45 * halo(abs(dFl), 0.11) * flOn);
  float flkWave = 0.5 + 0.5 * sin(6.2831853 * T * 1.6 + PLAY * 17.0);
  float flk = 1.0 - p_flicker * 0.14 * flkWave;

  vec3 bodyCol = mix(c0, c2, clamp(p_tint * 0.45, 0.0, 1.0));
  vec3 col = mix(bodyCol, c2, clamp(outer * 0.92 + ticks * 0.7 + flareRing * 0.6, 0.0, 1.0));
  col = mix(col, c0, clamp(inner * 0.55, 0.0, 1.0));
  col = mix(col, c1, clamp(lens * 0.82 + flareRing * 0.5, 0.0, 1.0));
  col = mix(col * mix(1.0, flk, 0.35), col, isSoft);

  float softA = clamp(max(max(outer * 0.92, inner * 0.86), max(max(ticks * 0.8, lens * 0.86), max(glowA, flareRing))) * flk * border, 0.0, 1.0);
  float flatA = step(0.5, max(max(max(outer, inner), max(ticks, lens)), flareRing)) * border;
  return vec4(col, mix(flatA, softA, isSoft));
}`,
});

/**
 * The pale fan of projection light from the pad up to the hovering card: lit rails, upward-crawling scan bands and
 * soft haze that retract into the pad as `open` falls from 1 to 0.
 */
export const deskHoloBeam = defineShape({
  name: 'desk-holo-beam',
  about: 'A pale fan of projection light with lit rails and upward-crawling scan bands, retracting into the pad.',
  params: { base: 0.4, top: 0.86, open: 1, tint: 0.35, flicker: 0.4, lines: 8, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.015) return vec4(0.0);
  float isSoft = step(0.2, EDGE);
  float yn = (uv.y + 1.0) * 0.5;
  float topY = op;
  float ax = abs(uv.x);
  float ynTop = clamp(yn / max(topY, 0.04), 0.0, 1.0);
  float hw = min(mix(p_base, p_top, pow(ynTop, 0.85)) * (0.28 + 0.72 * op), 0.80);
  float d = ax - hw;

  float yEnvSoft = smoothstep(0.0, 0.05, yn) * smoothstep(topY + 0.02, topY - 0.20 * op + 0.001, yn);
  float borderSoft = (1.0 - smoothstep(0.84, 0.94, max(ax, abs(uv.y)))) * yEnvSoft * smoothstep(0.0, 0.2, op);
  float borderFlat = step(0.04, yn) * step(yn, topY - 0.03) * step(ax, 0.86) * step(0.05, op);
  float border = mix(borderFlat, borderSoft, isSoft);

  float inside = fillw(d, 0.55) * border;
  float rail = stroke(d, max(0.03, PIXEL * 0.55)) * border;
  float railGlow = isSoft * EDGE * 0.55 * halo(abs(d), 0.13) * border;

  float lf = clamp(floor(p_lines + 0.5), 3.0, 16.0);
  float scanPhase = (ynTop * lf * 0.5 - T * 0.9 * p_motion) * 6.2831853;
  float scan = 0.72 + 0.28 * sin(scanPhase);
  float flkWave = 0.5 + 0.5 * sin(T * 14.0 + PLAY * 19.0);
  float flk = 1.0 - p_flicker * 0.16 * flkWave;

  float fallOff = mix(0.74, 0.26, ynTop);
  float softBody = inside * fallOff * scan * 0.68;
  float flatBars = step(0.5, inside) * step(0.66, sin(scanPhase)) * step(ynTop, 0.86);
  float flatWall = step(0.5, rail);

  vec3 baseCol = mix(c0, c2, clamp(p_tint * 0.5, 0.0, 1.0));
  vec3 wallCol = mix(c2, c1, 0.25);
  vec3 col = mix(baseCol, wallCol, clamp(rail * 0.9 + railGlow * 0.55, 0.0, 1.0));
  col = mix(col * mix(1.0, flk, 0.4), col, isSoft);

  float softA = clamp(max(softBody, max(rail * 0.9, railGlow)) * flk, 0.0, 0.9);
  float flatA = max(flatBars, flatWall);
  return vec4(col, mix(flatA, softA, isSoft));
}`,
});

/**
 * The hovering holographic card: a scan-lined rounded panel with a wireframe cube emblem, a row of data bars and
 * glowing rims. `unfold` powers it on from a line; `slide` pushes the whole picture down to the desk line
 * (uv.y = -0.955) until it is swallowed; `enter` lights the hot band where it sinks in.
 */
export const deskHoloProjection = defineShape({
  name: 'desk-holo-projection',
  about: 'A scan-lined holographic card with a wireframe cube, data bars and hot rims that unfolds on power-on and slides down into the desk line as it closes.',
  params: { lines: 14, tint: 0.38, flicker: 0.4, slide: 0, half: 0.75, unfold: 1, bob: 0, motion: 1, hot: 0, enter: 0 },
  glsl: `float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
float sdHex(vec2 p, float r) {
  const vec3 k = vec3(-0.8660254, 0.5, 0.5773503);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float un = clamp(p_unfold, 0.0, 1.0);
  float H = clamp(p_half, 0.05, 0.86);
  float cut = -0.955;
  float slideFull = H - cut;
  if (un <= 0.02 || p_slide >= slideFull) return vec4(0.0);

  float isSoft = step(0.2, EDGE);
  float A = ASPECT;
  float sy = max(un, 0.03);
  float cy = (uv.y + p_slide - p_bob) / sy;
  vec2 pc = vec2(uv.x * A, cy);

  float above = mix(step(cut, uv.y), smoothstep(cut - 0.015, cut + 0.025, uv.y), isSoft);
  float van = 1.0 - smoothstep(slideFull - 0.05, slideFull, p_slide);
  float hx = (1.0 - smoothstep(0.87, 0.95, abs(uv.x)));
  float hy = (1.0 - smoothstep(0.87, 0.95, abs(uv.y)));
  float edgeMask = mix(step(abs(uv.x), 0.9) * step(abs(uv.y), 0.9), hx * hy, isSoft);
  float border = edgeMask * above * van;

  float calmSink = 1.0 - clamp(p_hot, 0.0, 1.0);
  float slipAmp = p_flicker * calmSink;
  float d1 = (fract(T * 0.73 + PLAY * 0.37 + SEED * 0.21) - 0.42) / 0.032;
  float d2 = (fract(T * 0.51 + PLAY * 0.63 + 0.2) - 0.78) / 0.026;
  float t1 = exp(-d1 * d1);
  float t2 = exp(-d2 * d2);
  float band1 = (1.0 - smoothstep(0.12, 0.30, abs(pc.y - H * 0.18)));
  float band2 = (1.0 - smoothstep(0.10, 0.26, abs(pc.y + H * 0.32)));
  float sgn = PLAY > 0.5 ? 1.0 : -1.0;
  pc.x -= slipAmp * sgn * (0.20 * t1 * band1 - 0.15 * t2 * band2);

  vec2 he = vec2(A * 0.80, H);
  float dPanel = sdRound(pc, he, 0.12);
  float inBody = fillw(dPanel, 0.45);
  float rimOut = stroke(dPanel, max(0.048, PIXEL * 0.65));
  float dIn = sdRound(pc, he - vec2(0.08), 0.08);
  float innerLine = fillw(abs(dIn) - 0.010, 0.10) * inBody;

  float lf = clamp(floor(p_lines + 0.5), 4.0, 30.0);
  float scanPhase = pc.y / max(H, 0.05) * lf * 3.14159265 - T * 5.5 * p_motion;
  float scanWave = 0.5 + 0.5 * sin(scanPhase);
  float scanSoft = 0.30 + 0.70 * smoothstep(0.24, 0.62, scanWave);
  float scanFlat = step(0.46, scanWave);

  vec2 ep = pc - vec2(0.0, H * 0.10);
  float R = min(he.x, he.y) * 0.50;
  float dHex = sdHex(ep, R);
  float hexRim = stroke(dHex, max(0.040, PIXEL * 0.58));
  float dY = min(min(sdSeg(ep, vec2(0.0), vec2(0.0, R)), sdSeg(ep, vec2(0.0), vec2(-0.8660254 * R, -0.5 * R))), sdSeg(ep, vec2(0.0), vec2(0.8660254 * R, -0.5 * R)));
  float cubeEdge = stroke(dY, max(0.026, PIXEL * 0.5));
  float coreDot = fillw(length(ep) - R * 0.13, 0.16);

  float dBar = min(
    min(sdRound(pc - vec2(-he.x * 0.30, -H * 0.58), vec2(he.x * 0.28, 0.028), 0.028),
        sdRound(pc - vec2(he.x * 0.26, -H * 0.58), vec2(he.x * 0.16, 0.028), 0.028)),
    sdRound(pc - vec2(-he.x * 0.02, -H * 0.72), vec2(he.x * 0.56, 0.024), 0.024));
  float barCov = fillw(dBar, 0.09);

  float enter = clamp(p_enter, 0.0, 1.0);
  float de = (uv.y - (cut + 0.035)) / 0.06;
  float edgeBand = exp(-de * de);
  float edgeFlat = step(cut, uv.y) * step(uv.y, cut + 0.15);
  float throat = enter * edgeBand;

  float flkWave = 0.5 + 0.5 * sin(T * 17.0 + PLAY * 23.0) * cos(T * 8.0 + PLAY * 5.0);
  float flk = 1.0 - p_flicker * 0.22 * flkWave * (1.0 - 0.5 * clamp(p_hot, 0.0, 1.0));
  float slipHit = clamp((t1 * band1 + t2 * band2) * slipAmp, 0.0, 1.0);

  vec3 baseCol = mix(c0, c2, clamp(p_tint, 0.0, 1.0));
  vec3 bodyCol = mix(baseCol, c2, clamp(scanWave * 0.35, 0.0, 1.0));
  float wire = clamp(max(max(rimOut, innerLine * 0.7), max(max(hexRim, cubeEdge), barCov)), 0.0, 1.0);
  vec3 col = mix(bodyCol, c2, clamp(wire * 0.9, 0.0, 1.0));
  float hot = clamp(max(coreDot, slipHit * 0.75), 0.0, 1.0);
  hot = clamp(max(hot, throat * 0.62), 0.0, 1.0);
  hot = clamp(max(hot, (1.0 - smoothstep(0.15, 0.55, un)) * 0.8), 0.0, 1.0);
  col = mix(col, c1, hot);
  col = mix(col * mix(1.0, flk, 0.4), col, isSoft);

  float edgeGlow = isSoft * EDGE * border * (0.80 * halo(abs(dPanel), 0.14) + 0.40 * halo(max(dPanel, 0.0), 0.24));
  float bodyA = inBody * (0.20 + 0.46 * scanSoft);
  float wireSoft = clamp(max(max(rimOut, innerLine * 0.75), max(max(hexRim * 0.95, cubeEdge * 0.9), max(barCov * 0.9, coreDot))), 0.0, 1.0);
  float softA = clamp(max(max(bodyA, wireSoft), max(edgeGlow, throat * 0.5)) * border * flk, 0.0, 1.0);
  float flatBody = step(0.5, inBody) * scanFlat;
  float flatWire = step(0.5, max(max(rimOut, hexRim), max(cubeEdge, max(barCov, coreDot))));
  float flatA = clamp(max(flatBody, flatWire) * border + step(0.06, enter) * edgeFlat * border, 0.0, 1.0);
  return vec4(col, mix(flatA, softA, isSoft));
}`,
});
