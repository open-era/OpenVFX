// Shapes for ambient.carving-wood-grain: a dark wooden plank with its grain already visible, the bright
// groove a carving knife opens along its path, and the blade that cuts it.
import { defineShape } from '../core/define.ts';

/** The dark timber slab the carving happens on: a rounded board with a worn, beveled rim. */
export const darkPlank = defineShape({
  name: 'carving-dark-plank',
  about: 'A dark rounded wooden slab with a softly beveled rim and worn edges.',
  params: { bevel: 1, wear: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 h = vec2(0.90, 0.86);
  float r = 0.10;
  vec2 b = abs(q) - (h - r);
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - r;
  float sp = PLAY * 13.0;
  float broad = vnoise(vec2(q.x * 1.6 + sp, q.y * 2.3 + 3.1)) - 0.5;
  float fine = vnoise(vec2(q.x * 7.5 - sp, q.y * 11.0)) - 0.5;
  // Deep dark timber body, mottled like old stained wood.
  float tone = 0.64 + 0.24 * broad + 0.08 * fine;
  vec3 col = mix(c0 * 0.40, c1 * 0.56, clamp(tone, 0.0, 1.0));
  // A soft, low sheen across the middle of the board.
  float sheen = exp(-(q.y - 0.18) * (q.y - 0.18) * 5.0) * (0.5 + 0.5 * cos(q.x * 1.4 - sp));
  col = mix(col, c2 * 0.62, 0.10 * sheen);
  // Beveled rim: the far (upper) edge catches light, the near rim and corners sit in shade.
  float rim = smoothstep(-0.105, -0.012, d);
  float lit = smoothstep(-0.25, 0.45, q.y);
  col = mix(col, c1 * 0.30, rim * (0.56 - 0.30 * lit) * p_bevel);
  col = mix(col, c2 * 0.88, smoothstep(-0.048, -0.006, d) * lit * 0.46 * p_bevel);
  // Worn nicks along the rim.
  float nick = smoothstep(0.55, 0.95, vnoise(vec2(q.x * 13.0 + sp * 2.0, q.y * 9.0))) * p_wear;
  col = mix(col, c1 * 0.50, smoothstep(-0.06, -0.012, d) * nick * 0.5);
  return vec4(inked(col, d), fillw(d, 0.10));
}`,
});

/** The grain lines already running across the board, bending around one knot. Drawn full from the first frame. */
export const woodGrain = defineShape({
  name: 'carving-wood-grain',
  about: 'Dark wavy grain lines and a knot over the plank, already visible before any cut.',
  params: { strength: 0.8, knotX: 0.2, knotY: 0.0, lines: 3.1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 h = vec2(0.90, 0.86);
  float r = 0.10;
  vec2 bb = abs(q) - (h - r);
  float dBoard = length(max(bb, 0.0)) + min(max(bb.x, bb.y), 0.0) - r;
  float inside = fillw(dBoard + 0.03, 0.06);
  float sp = p_phase;
  // Grain flows along the plank, lifts over a knot and drifts a little with noise.
  vec2 dk = q - vec2(p_knotX, p_knotY);
  dk.y *= 1.35;
  float kr = length(dk);
  float knot = exp(-kr * kr * 9.0);
  float swirl = 0.20 * (dk.y / max(kr, 0.06)) * knot;
  float flow = q.y + 0.135 * (vnoise(vec2(q.x * 1.25 + sp, q.y * 2.4 + 1.3)) - 0.5)
             + 0.05 * sin(q.x * 4.2 + sp * 0.7) + swirl;
  // Broad dark late-wood bands.
  float f = flow * p_lines;
  float cell = abs(fract(f + 0.5) - 0.5);
  float wN = vnoise(vec2(q.x * 3.4 + sp * 1.7, floor(f + 0.5) * 1.9));
  float halfW = 0.15 + 0.15 * wN;
  float lineD = (cell - halfW) / p_lines;
  float lineC = fillw(lineD, 0.06);
  // Thin pale early-wood fibres between the bands.
  float f2 = flow * 11.0 + 0.37;
  float cell2 = abs(fract(f2 + 0.5) - 0.5);
  float fibW = 0.085 + 0.105 * vnoise(vec2(q.x * 5.0 - sp, floor(f2 + 0.5) * 2.3));
  float fibC = fillw((cell2 - fibW) / 11.0, 0.03) * 0.95;
  // Tight rings around the knot.
  float ringC = fillw(abs(fract(kr * 9.5 + 0.35) - 0.5) / 9.5 - 0.034, 0.035) * (1.0 - smoothstep(0.22, 0.42, kr));
  vec3 darkCol = mix(c0 * 0.24, c2 * 0.20, 0.35);
  vec3 fibreCol = mix(c1, c2, 0.42);
  vec3 ringCol = mix(darkCol, c1, 0.58);
  float darkC = max(lineC, ringC * 0.9) * p_strength;
  float fibC2 = fibC * (1.0 - darkC) * p_strength;
  vec3 col = mix(darkCol, ringCol, clamp(ringC * 1.5, 0.0, 1.0));
  col = mix(col, fibreCol, clamp(fibC2 / max(darkC + fibC2, 1e-4), 0.0, 1.0) * 0.92);
  float a = max(darkC, fibC2) * inside;
  return vec4(col, a);
}`,
});

/** The cut itself: a bright channel of fresh wood opened up to p_cut, with shaded walls and a torn bright lip. */
export const carvedGroove = defineShape({
  name: 'carving-groove',
  about: 'A fresh bright groove opened along the knife path up to its progress, with dark far wall and lit near lip.',
  params: { cut: 0, wave: 0.16, w: 0.115, slope: 0.08, phase: 0, depth: 1 },
  thin: 'w',
  glsl: `float cgPath(float x) {
  return p_slope * x + p_wave * sin(x * 2.2 + p_phase);
}
float cgSlope(float x) {
  return p_slope + p_wave * 2.2 * cos(x * 2.2 + p_phase);
}
vec4 shape(vec2 uv) {
  float x0 = -0.82;
  float x1 = 0.82;
  float cut = clamp(p_cut, 0.0, 1.0);
  float cutX = mix(x0, x1, cut);
  float w = p_w;
  // Project onto the carved part of the path.
  float xa = clamp(uv.x, x0, cutX);
  float ya = cgPath(xa), sa = cgSlope(xa);
  float xb = clamp(xa + ((uv.x - xa) + (uv.y - ya) * sa) / (1.0 + sa * sa), x0, cutX);
  float yb = cgPath(xb), sb = cgSlope(xb);
  float perp = (uv.y - yb) / sqrt(1.0 + sb * sb);
  float dx = max(max(x0 - uv.x, uv.x - cutX), 0.0);
  // The channel widens and narrows a little as the blade takes uneven bites.
  float ww = w * (0.88 + 0.12 * sin(xb * 7.0 + p_phase * 2.0)) + (PIXEL > 0.0 ? 0.012 : 0.0);
  float sdfG = length(vec2(dx, perp)) - ww;
  float across = perp / max(ww, 1e-4);
  // Fresh exposed wood: bright accent/core floor with fine grain marks.
  float gn = vnoise(vec2(uv.x * 22.0 + p_phase, uv.y * 60.0 + 3.0)) - 0.5;
  float gn2 = vnoise(vec2(uv.x * 6.5 - p_phase, uv.y * 14.0)) - 0.5;
  vec3 floorCol = mix(c0, c1, clamp(0.46 + 0.30 * gn2 + 0.14 * gn, 0.0, 1.0));
  // Far wall shaded, near wall lit, chatter across the channel floor.
  float far = smoothstep(0.16, 0.92, across);
  float near = (1.0 - smoothstep(-0.92, -0.16, across));
  vec3 shadeCol = mix(c2 * 0.46, c2 * 0.82, clamp(across, 0.0, 1.0));
  vec3 bodyCol = mix(floorCol, shadeCol, clamp(far * (0.62 + 0.34 * p_depth), 0.0, 1.0));
  bodyCol = mix(bodyCol, c1, near * 0.78);
  float chatter = sin(across * 9.0 + gn * 2.4 + p_phase) * 0.5 + 0.5;
  bodyCol = mix(bodyCol, shadeCol, chatter * 0.15 * (1.0 - smoothstep(0.2, 0.9, abs(across))) * p_depth);
  float gCov = fillw(sdfG, 0.06);
  // Torn bright lip along the near rim.
  float lipD = max(abs(perp + 1.34 * ww) - 0.34 * ww, max(x0 - uv.x, uv.x - cutX));
  float lipC = fillw(lipD, 0.04);
  vec3 lipCol = mix(c1, c0, clamp(0.55 + 0.32 * gn, 0.0, 1.0));
  // Thin dark shadow cast outside the far rim.
  float shD = max(abs(perp - 1.26 * ww) - 0.28 * ww, max(x0 - uv.x, uv.x - cutX));
  float shC = fillw(shD, 0.04) * 0.85;
  vec3 shCol = c2 * 0.42;
  float a = max(gCov, max(lipC, shC));
  vec3 col = (bodyCol * gCov + lipCol * lipC + shCol * shC) / max(gCov + lipC + shC, 1e-4);
  // Keep the cut inside the board and hidden before the first bite.
  vec2 hb = abs(uv) - (vec2(0.90, 0.86) - 0.10);
  float dBoard = length(max(hb, 0.0)) + min(max(hb.x, hb.y), 0.0) - 0.10;
  a *= fillw(dBoard + 0.02, 0.06) * smoothstep(0.0, 0.012, cut);
  return vec4(col, a);
}`,
});

/** The carving knife seen from above: pointed blade, honed bright edge, dark wooden grip. */
export const carvingKnife = defineShape({
  name: 'carving-knife',
  about: 'A short carving knife with a pointed steel blade, a bright honed edge and a dark grip.',
  params: { glint: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  // Kept well inside the quad so the antialiased edge is never clipped.
  vec2 q = uv * 1.16;
  float xBack = -0.42;
  float xTip = 0.66;
  float t = clamp((q.x - xBack) / (xTip - xBack), 0.0, 1.0);
  // The spine rises toward the grip, the cutting edge bellies down; both meet at the point.
  float spine = 0.34 * pow(1.0 - t, 0.72) - 0.02;
  float edge = -0.40 * pow(1.0 - t, 0.58) - 0.02;
  float dY = max(q.y - spine, edge - q.y);
  float dX = max(xBack - q.x, q.x - xTip);
  float dBlade = max(dX, dY);
  // Wooden grip behind the blade.
  vec2 hq = q - vec2(-0.68, 0.0);
  vec2 hb = abs(hq) - vec2(0.26, 0.30);
  float dHandle = length(max(hb, 0.0)) + min(max(hb.x, hb.y), 0.0) - 0.04;
  // Brushed steel body.
  float brush = vnoise(vec2(q.x * 4.0, q.y * 38.0 + 2.0)) - 0.5;
  float tone = 0.45 + 0.25 * smoothstep(edge, spine, q.y) + 0.35 * brush;
  vec3 steel = mix(c0 * 0.70, c0, clamp(tone, 0.0, 1.0));
  steel = mix(steel, c2 * 0.72, smoothstep(0.62, 0.92, t) * 0.28);
  // Honed bright cutting bevel along the lower edge.
  float edgeGap = q.y - edge;
  float bevelBand = smoothstep(-0.14, -0.04, edgeGap) * (1.0 - smoothstep(-0.02, 0.03, edgeGap));
  steel = mix(steel, c1, bevelBand * 0.85);
  // Glint near the point.
  float gx = q.x - (xTip - 0.14);
  float tipSheen = exp(-(gx * gx * 16.0 + q.y * q.y * 30.0));
  steel = mix(steel, c1, clamp(tipSheen * (0.45 + p_glint), 0.0, 1.0));
  // Grip: dark bound wood with a pale ferrule line.
  vec3 grip = mix(c2 * 0.46, c2 * 0.78, clamp(0.5 + 0.5 * sin(q.x * 16.0 + 0.8), 0.0, 1.0));
  float ferrule = smoothstep(-0.52, -0.47, q.x) * (1.0 - smoothstep(-0.43, -0.38, q.x));
  grip = mix(grip, c1, ferrule * 0.55);
  float aB = fillw(dBlade, 0.07);
  float aH = fillw(dHandle, 0.06);
  vec3 col = mix(grip, steel, clamp(aB, 0.0, 1.0));
  col = inked(col, min(dBlade, dHandle));
  return vec4(col, max(aB, aH));
}`,
});
