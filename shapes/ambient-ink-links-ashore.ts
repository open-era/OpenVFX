// Shapes for ambient.ink-links-ashore: a hand-inked chain of interlocking links drawing across the water,
// a coastline contour with land hatching and a water-side depth line, broken ink water marks on the sea,
// and an organic ink bloom where the chain lands on the shore.
import { defineShape } from '../core/define.ts';

/**
 * A hand-inked chain of interlocking rounded links along a gentle meander, revealed link by link from the left.
 * c0 main links, c1 the alternating narrow links, c2 a wet highlight along the upper rim of the wide links.
 */
export const inkChain = defineShape({
  name: 'ink-chain',
  about: 'Inked chain links along a curved centreline that unrolls from the left edge as reveal goes 0 to 1.',
  params: { links: 8, width: 0.19, bend: 0.5, phase: 0, reveal: 1 },
  glsl: `vec4 chainLink(float lidx, vec2 p, float links, float width, float bend, float phase, float revealPx) {
  if (lidx < -0.5 || lidx > links - 0.5) return vec4(c0, 1.0);
  float m = 0.14;
  float dx = (2.0 * ASPECT - 2.0 * m) / (links + 0.6);
  float cx = -ASPECT + m + (lidx + 0.8) * dx;
  float g = clamp((revealPx - cx) / (0.62 * dx) + 0.5, 0.0, 1.0);
  if (g <= 0.02) return vec4(c0, 1.0);

  float t = clamp(cx / (2.0 * ASPECT) + 0.5, 0.0, 1.0);
  float ang = t * 3.14159265;
  float env = sin(ang);
  float denv = cos(ang) * 3.14159265 / (2.0 * ASPECT);
  float wave = 0.34 * sin(cx * 2.6 + phase) + 0.10 * sin(cx * 5.2 - phase * 1.6);
  float dwave = 0.884 * cos(cx * 2.6 + phase) + 0.52 * cos(cx * 5.2 - phase * 1.6);
  float y0 = 0.10 * cx + bend * env * wave;
  float dy = 0.10 + bend * (denv * wave + env * dwave);
  float nrm = inversesqrt(1.0 + dy * dy);
  float ct = nrm;
  float st = dy * nrm;

  float jit = 0.07 * sin(lidx * 1.7 + phase * 1.3);
  float cj = cos(jit);
  float sj = sin(jit);
  vec2 q = vec2(p.x - cx, p.y - y0);
  float along = q.x * ct + q.y * st;
  float across = -q.x * st + q.y * ct;
  float al2 = along * cj - across * sj;
  float ac2 = along * sj + across * cj;
  along = al2;
  across = ac2;

  float a = 0.66 * dx;
  float odd = mod(lidx, 2.0);
  float b = mix(0.44, 0.22, odd) * dx;
  float w = width * dx * (0.88 + 0.16 * sin(lidx * 2.3 + phase * 3.0));
  float alongG = (along + a) / max(g, 0.02) - a;
  float dCap = length(vec2(max(abs(alongG) - (a - b), 0.0), across)) - b;
  float d = abs(dCap) - w * 0.5;
  float edge = clamp(abs(dCap) / max(w * 0.5, 1e-4), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.34 + 0.66 * (1.0 - edge));
  float hi = smoothstep(0.02, 0.30, across / max(b, 1e-3)) * (1.0 - 0.55 * edge) * (1.0 - odd);
  col = mix(col, c2, clamp(hi * 0.55, 0.0, 1.0));
  return vec4(col, d);
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.002) return vec4(0.0);
  vec2 p = uv * vec2(ASPECT, 1.0);
  float links = max(p_links, 2.0);
  float m = 0.14;
  float dx = (2.0 * ASPECT - 2.0 * m) / (links + 0.6);
  float u = (p.x + ASPECT - m) / dx - 0.8;
  float base = floor(u + 0.5);
  float bend = clamp(p_bend, 0.0, 1.0);
  float revealPx = (rev * 2.0 - 1.0) * ASPECT;
  vec4 best = vec4(c0, 1.0);
  for (int k = -1; k <= 1; k++) {
    vec4 c = chainLink(base + float(k), p, links, p_width, bend, p_phase, revealPx);
    if (c.a < best.a) best = c;
  }
  float cov = fillw(best.a, 0.09);
  if (cov < 0.004) return vec4(0.0);
  return vec4(best.rgb, cov);
}`,
});

/**
 * An inked coastline contour running top to bottom, with slanted land hatching on its landward side and a thin
 * parallel depth line on the water side. It draws outward from a fixed landing point as reveal goes 0 to 1.
 * c0 coastline, c1 land hatching, c2 water-side depth line.
 */
export const inkShore = defineShape({
  name: 'ink-shore',
  about: 'An inked coastline contour with land hatching and a parallel depth line, revealed outward from a landing point.',
  params: { coast: 0.6, hatch: 5, reveal: 1, phase: 0, landY: 0.13 },
  glsl: `vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.002) return vec4(0.0);
  vec2 p = uv * vec2(ASPECT, 1.0);
  float coast = clamp(p_coast, 0.0, 1.0);
  float amp = 0.08 + 0.12 * coast;
  float ph = p_phase;
  float y = p.y;
  float ry = abs(y - p_landY);
  float front = ry - rev * 1.12;
  float ends = (1.0 - smoothstep(0.72, 0.88, abs(y)));

  // The coastline passes exactly through its base x at the landing line so the chain can meet it.
  float dy = y - p_landY;
  float x0 = -0.05 + amp * sin(dy * 2.7) + 0.35 * amp * sin(dy * 5.4);
  float dx0 = amp * 2.7 * cos(dy * 2.7) + 0.35 * amp * 5.4 * cos(dy * 5.4);
  float slope = inversesqrt(1.0 + dx0 * dx0);

  // Main inked coastline: tapered at both ends, slightly dry-brush uneven in width.
  float halfW = 0.050 * ends * (0.86 + 0.20 * sin(y * 13.0 + ph * 2.0));
  float dLine = max((abs(p.x - x0) - halfW) * slope, front);

  // Thin parallel depth contour on the water side.
  float x1 = x0 - 0.105 - 0.022 * sin(dy * 6.5 + ph * 1.3);
  float dx1 = dx0 - 0.022 * 6.5 * cos(dy * 6.5 + ph * 1.3);
  float slope1 = inversesqrt(1.0 + dx1 * dx1);
  float dKey = max((abs(p.x - x1) - 0.020 * ends) * slope1, front);

  // Short slanted hatching marks in a staggered row on the landward side of the coast.
  float land = p.x - x0;
  float along = p.x * 0.85 - y * 0.52;
  float across = p.x * 0.52 + y * 0.85;
  float hf = max(p_hatch, 0.01);
  float lf = hf * 0.82;
  float stripe = floor(across * hf);
  float stagger = 0.5 * mod(stripe, 2.0) / lf;
  float ac = (fract(across * hf + 0.5) - 0.5) / hf;
  float al = (fract(along * lf + stagger + ph * 0.31) - 0.5) / lf;
  float hl = 0.40 / lf;
  float hw = 0.026;
  float dCap = length(vec2(max(abs(al) - (hl - hw), 0.0), ac)) - hw;
  float band = max(max(0.065 - land, land - 0.34), abs(y) - 0.82);
  float dHatch = max(max(dCap, band), front);

  float hatchOn = step(0.25, p_hatch);
  float hatchCov = fillw(dHatch, 0.09) * hatchOn;
  float keyCov = fillw(dKey, 0.10);
  float lineCov = fillw(dLine, 0.10);

  vec3 col = c1;
  float cov = hatchCov;
  col = mix(col, c2, keyCov);
  cov = max(cov, keyCov);
  col = mix(col, c0, lineCov);
  cov = max(cov, lineCov);
  if (cov < 0.004) return vec4(0.0);
  return vec4(col, cov);
}`,
});

/**
 * Rows of broken, hand-drawn wavy ink marks on the water, clipped at the drawing front from the left.
 * c0 and c1 alternate as the two ink tones, c2 a small glint on the crest of each mark.
 */
export const inkWaterMarks = defineShape({
  name: 'ink-water-marks',
  about: 'Broken wavy ink dashes in rows across the water, clipped at a left-to-right drawing front.',
  params: { rows: 3, width: 0.105, reveal: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  float rows = clamp(floor(p_rows + 0.5), 0.0, 6.0);
  if (rows < 0.5 || rev < 0.002) return vec4(0.0);
  vec2 p = uv * vec2(ASPECT, 1.0);
  float ph = p_phase;
  float span = rows > 1.5 ? 1.32 / (rows - 1.0) : 0.0;
  float rowF = rows > 1.5 ? (p.y + 0.66) / span : 0.5;
  float ri = clamp(floor(rowF + 0.5), 0.0, rows - 1.0);
  float rowY = rows > 1.5 ? ri * span - 0.66 : 0.0;
  float dy = p.y - rowY;
  if (abs(dy) > (rows > 1.5 ? span * 0.5 : 1.0)) return vec4(0.0);

  float cellW = 1.0;
  float roff = fract(sin(ri * 37.13 + ph * 2.1) * 437.58);
  float cx = (p.x + roff * cellW) / cellW;
  float ci = floor(cx);
  float lx = (fract(cx) - 0.5) * cellW;
  float ccx = (ci + 0.5 - roff) * cellW;
  float edgeOn = step(abs(ccx), ASPECT - 0.52);
  float has = step(0.16, fract(sin(ci * 12.9 + ri * 78.2 + ph) * 935.1));
  float drop = fract(sin(ci * 5.7 + ri * 19.4 + ph * 0.7) * 271.3);
  if (drop < 0.16) return vec4(0.0);

  float wave = 0.03 * sin(lx * 4.2 + ci * 1.7 + ri * 2.3 + ph);
  float tap = smoothstep(0.0, 0.14, 0.32 - abs(lx));
  float w = p_width * (0.82 + 0.34 * sin(ci * 3.1 + ri * 4.7 + ph * 2.0));
  float d = max(abs(dy - wave) - w * tap, abs(lx) - 0.32);
  float revealX = (rev * 2.0 - 1.0) * ASPECT;
  d = max(d, p.x - revealX);
  d += (1.0 - has) * 2.0;
  d += (1.0 - edgeOn) * 2.0;
  float cov = fillw(d, 0.10);
  if (cov < 0.004) return vec4(0.0);

  float alt = step(0.5, fract(sin(ci * 7.3 + ri * 3.1 + ph) * 91.7));
  vec3 col = mix(c0, c1, alt);
  float crest = (1.0 - smoothstep(0.0, 0.04, abs(dy - wave - 0.02))) * (1.0 - alt * 0.5);
  col = mix(col, c2, clamp(crest * 0.45, 0.0, 1.0));
  return vec4(col, cov);
}`,
});

/**
 * An organic ink bloom with a thin offset ripple ring, used where the chain lands on the shore.
 * c0 bloom core, c1 bloom rim, c2 the ripple ring.
 */
export const inkBloom = defineShape({
  name: 'ink-bloom',
  about: 'A ragged landing ink blot with a broken ripple ring that grows as open goes 0 to 1.',
  params: { radius: 0.40, open: 1, wobble: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.004) return vec4(0.0);
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float ph = p_phase;
  float wob = 0.16 * sin(ang * 3.0 + ph) + 0.10 * sin(ang * 5.0 - ph * 1.7) + 0.05 * sin(ang * 8.0 + ph * 2.3);
  float R = p_radius * op * (1.0 + p_wobble * wob);
  float dBody = r - R;
  float ringR = R + 0.22 + 0.08 * op;
  float dRing = abs(r - ringR) - 0.045 * (1.0 - 0.25 * op);
  float arcs = step(0.28, abs(sin(ang * 1.5 + ph)));
  float covBody = fillw(dBody, 0.18);
  float covRing = fillw(dRing, 0.12) * arcs * step(0.10, op);
  vec3 col = mix(c1, c0, clamp(0.35 + 0.65 * r / max(R, 1e-3), 0.0, 1.0));
  col = mix(col, c2, covRing * 0.85);
  float cov = max(covBody, covRing);
  if (cov < 0.004) return vec4(0.0);
  return vec4(col, cov);
}`,
});
