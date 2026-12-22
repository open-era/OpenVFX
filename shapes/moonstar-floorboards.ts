import { defineShape } from '../core/index.ts';

// The pool wobble is shared by all three ground layers so the boards and stars stay aligned inside it.
const WOBBLE = `  float ang = atan(uv.y, uv.x);
  float wob = 0.055 * sin(ang * 3.0 + PLAY * 6.2831853) + 0.035 * sin(ang * 5.0 - PLAY * 3.1 + 6.2831853 * U);
  float R = p_fill * (1.0 + wob);`;

export const moonPool = defineShape({
  name: 'moon-pool',
  about: 'A soft, irregular pool of pale moonlight with a bright heart and a feathering glow at its rim.',
  params: { fill: 0.6667, soft: 0.24, mottle: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
${WOBBLE}
  float r = length(uv);
  float d = r - R;
  float hard = 1.0 - step(0.2001, EDGE);
  float swirl = 0.5 + 0.5 * vnoise(uv * 3.4 + vec2(PLAY * 17.0, PLAY * 9.0) + 0.45 * vec2(cos(6.2831853 * U), sin(6.2831853 * U)));
  float e = clamp(r / max(R, 0.001), 0.0, 1.6);
  float f = 1.0 - e;
  // Soft styles: hot c0 heart, c1 body, c2 rim spilling a faint feather past the edge.
  vec3 sCol = mix(c2, c1, smoothstep(-0.06, 0.12, f));
  sCol = mix(sCol, c0, smoothstep(0.45, 0.98, f) * (0.6 + 0.25 * swirl * p_mottle));
  float aSoft = halo(max(d, 0.0), p_soft) * (0.74 + 0.16 * swirl);
  // Flat styles: opaque oval, hot c0 heart, c1 body and c2 rim with an ink outline.
  float inner = fillw(r - R * 0.42, 0.42);
  float mid = fillw(r - R * 0.82, 0.42);
  vec3 fCol = mix(c2, c1, mid);
  fCol = mix(fCol, c0, inner);
  fCol = inked(fCol, d);
  float aFlat = fillw(d, 0.5);
  vec3 col = mix(sCol, fCol, hard);
  float a = mix(aSoft, aFlat, hard);
  return vec4(col, a);
}`,
});

export const moonBoards = defineShape({
  name: 'moon-boards',
  about: 'Plank seams, staggered butt joints, wood grain and bevel glints revealed in the pool of moonlight.',
  params: { half: 1.4, fx: 0, fy: 0, fill: 0.6667, planks: 6, slant: 0.14, grain: 0.7, seam: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
${WOBBLE}
  float dEdge = length(uv) - R;
  float hard = 1.0 - step(0.2001, EDGE);
  float clipSoft = 1.0 - smoothstep(-0.16, -0.02, dEdge);
  float clipHard = fillw(dEdge + 0.03, 0.25);
  float clip = mix(clipSoft, clipHard, hard);
  if (clip <= 0.001) return vec4(0.0);
  // World floor coordinates: the seams hold still while the lit pool slides over them.
  vec2 up = uv + vec2(p_fx, p_fy) / max(p_half, 0.001);
  float pitch = 2.0 / max(p_planks, 1.0);
  float across = up.y + p_slant * up.x;
  float row = floor(across / pitch + 0.5);
  float cy = across - row * pitch;
  float along = up.x - p_slant * up.y;
  vec2 rp = vec2(mod(row, 64.0) + PLAY * 41.0, PLAY * 23.0 + 7.0);
  float gph = hash21(rp + vec2(5.0, 1.0));
  float tone = hash21(rp + vec2(19.0, 3.0));
  float sw = 0.008 * EDGE + 0.004;
  float gapW = max(max(p_seam * pitch, 0.75 * PIXEL), 0.016);
  float seamD = abs(abs(cy) - 0.5 * pitch);
  float seamSoft = 1.0 - smoothstep(gapW - sw, gapW + sw, seamD);
  float seamHard = fillw(seamD - gapW, 0.12);
  float seamCov = mix(seamSoft, seamHard, hard);
  float jx = (hash21(rp + vec2(31.0, 7.0)) - 0.5) * 1.7;
  float jointD = abs(along - jx);
  float jointSoft = 1.0 - smoothstep(gapW - sw, gapW + sw, jointD);
  float jointHard = fillw(jointD - gapW, 0.12);
  float jointCov = mix(jointSoft, jointHard, hard);
  float seamMask = max(seamCov, jointCov);
  // Wood grain lines wander along each plank.
  float G = 5.0;
  float warp = 0.05 * sin(along * 2.4 + 12.0 * gph) + 0.02 * sin(along * 6.1 + 4.0 * gph);
  float thread = cy / pitch + warp;
  float gi = floor(thread * G + gph * 2.0);
  float grainD = abs(fract(thread * G + gph * 2.0) - 0.5) * (pitch / G);
  float grainW = max(0.010, 0.6 * PIXEL) * (0.7 + 0.6 * p_grain);
  float grainSoft = 1.0 - smoothstep(grainW * 0.3, grainW + sw, grainD);
  float grainHard = fillw(grainD - grainW, 0.12);
  float grainLine = mix(grainSoft, grainHard, hard);
  float grainOn = step(hash21(rp + vec2(gi * 1.7 + 11.0, 5.0)), p_grain);
  // A bevel glint runs along the upper face of every plank edge.
  float bvW = max(0.010, 0.55 * PIXEL);
  float bvD = abs(cy + 0.5 * pitch - gapW - 2.2 * bvW);
  float bvSoft = 1.0 - smoothstep(bvW * 0.35, bvW + sw * 0.7, bvD);
  float bvHard = fillw(bvD - bvW, 0.12);
  float bvLine = mix(bvSoft, bvHard, hard);
  // Hard styles: solid seam, bevel and grain marks, one colour each.
  float seamS = step(0.5, seamMask);
  float bvS = step(0.5, bvLine) * (1.0 - seamS);
  float grS = step(0.5, grainLine) * grainOn * (1.0 - seamS) * (1.0 - bvS);
  vec3 fCol = mix(c0, c1, bvS);
  float fA = (seamS + bvS + grS) * clipHard;
  // Soft styles: deep seams with a soft shadow beside them, lighter bevel glints and faint grain.
  float shadeD = seamD - gapW;
  float aShade = (1.0 - smoothstep(0.0, 0.08, shadeD)) * 0.24 * (1.0 - seamMask);
  float aSeam = seamMask * 0.92;
  float aBv = bvLine * (0.42 + 0.36 * tone) * (0.55 + 0.45 * vnoise(vec2(along * 1.7, row * 2.3))) * (1.0 - seamMask);
  float aGr = grainLine * grainOn * (0.38 + 0.3 * tone) * (1.0 - seamMask) * (1.0 - min(1.0, bvLine * 2.0));
  float sA = max(aSeam, max(max(aBv, aGr), aShade)) * clipSoft;
  vec3 sCol = mix(c0, c1, clamp(aBv * 1.4, 0.0, 1.0));
  vec3 col = mix(sCol, fCol, hard);
  float a = mix(sA, fA, hard);
  return vec4(col, a);
}`,
});

export const moonStars = defineShape({
  name: 'moon-stars',
  about: 'Four-pointed star glints of two sizes that slide across the floor and twinkle inside the moonlit pool.',
  params: { half: 1.4, fx: 0, fy: 0, fill: 0.6667, stars: 4, starSize: 0.15, drift: 3, twinkle: 2 },
  glsl: `vec4 shape(vec2 uv) {
${WOBBLE}
  float r = length(uv);
  float hard = 1.0 - step(0.2001, EDGE);
  float inSoft = 1.0 - smoothstep(R * 0.80, R * 0.99, r);
  float inFlat = fillw(r - R * 0.94, 0.3);
  float inside = mix(inSoft, inFlat, hard);
  if (inside <= 0.001) return vec4(0.0);
  // World floor coordinates: the star lattice slides over the boards as the pool moves.
  vec2 up = uv + vec2(p_fx, p_fy) / max(p_half, 0.001);
  // Bright four-point stars on a coarse lattice.
  vec2 cell = up * (p_stars * 0.5) - vec2(p_drift, 1.0) * U;
  vec2 id = floor(cell);
  vec2 f = cell - id - 0.5;
  vec2 hp = vec2(mod(id.x, 64.0), mod(id.y, 64.0)) + floor(PLAY * 97.0) + vec2(11.0, 37.0);
  float h1 = hash21(hp);
  float h2 = hash21(hp + vec2(13.0, 7.0));
  vec2 jit = (vec2(h1, h2) - 0.5) * 0.32;
  float tw = 0.62 + 0.38 * sin(6.2831853 * (p_twinkle * U + h1));
  float scl = (0.6 + 0.4 * h2) * (0.7 + 0.3 * tw);
  float cellU = 2.0 / max(p_stars, 1.0);
  vec2 q = (f - jit) * cellU / max(p_starSize * scl, 0.02);
  float ast = sqrt(abs(q.x)) + sqrt(abs(q.y));
  float starR = p_starSize;
  float dStar = (ast - 1.0) * starR;
  float cover = fillw(dStar, max(starR, 0.03));
  float crossD = min(abs(q.x) + abs(q.y) * 6.0, abs(q.y) + abs(q.x) * 6.0) - 1.55;
  float rayCover = fillw(crossD * starR, starR * 0.8);
  // Tiny distant stars on a finer, faster lattice.
  float mc = p_stars * 2.0;
  vec2 cell2 = up * (mc * 0.5) - vec2(p_drift * 2.0 + 1.0, -1.0) * U;
  vec2 id2 = floor(cell2);
  vec2 f2 = cell2 - id2 - 0.5;
  vec2 hp2 = vec2(mod(id2.x, 64.0), mod(id2.y, 64.0)) + floor(PLAY * 89.0) + vec2(3.0, 19.0);
  float g1 = hash21(hp2);
  float g2 = hash21(hp2 + vec2(5.0, 9.0));
  float g3 = hash21(hp2 + vec2(17.0, 2.0));
  vec2 jit2 = (vec2(g1, g2) - 0.5) * 0.58;
  float size2 = max(p_starSize * 0.36 * (0.55 + 0.45 * g3), 0.75 * PIXEL);
  vec2 q2 = (f2 - jit2) * (2.0 / mc) / max(size2, 0.015);
  float tw2 = 0.6 + 0.4 * sin(6.2831853 * (p_twinkle * U + g3 * 3.0));
  float ast2 = sqrt(abs(q2.x)) + sqrt(abs(q2.y));
  float d2 = (ast2 - 1.0) * size2;
  float exists2 = step(g1, 0.55);
  float cover2 = fillw(d2, max(size2, 0.02)) * exists2;
  // Soft styles: glowing stars with hot hearts and soft halos.
  float hot = 1.0 - smoothstep(0.0, 0.72, ast);
  vec3 sc = mix(c1, c0, hot);
  float glow = halo(max(dStar, 0.0), starR * 1.45);
  float sa = max(cover, rayCover * 0.85) * (0.55 + 0.45 * tw);
  sa = max(sa, glow * 0.5 * tw);
  vec3 sc2 = mix(c2, c0, 1.0 - smoothstep(0.0, 0.6, ast2));
  float sg2 = halo(max(d2, 0.0), size2 * 1.7) * 0.55 * tw2 * exists2;
  float sa2 = max(cover2 * (0.5 + 0.5 * tw2), sg2);
  float aSoft = clamp(sa + sa2 * (1.0 - sa), 0.0, 1.0);
  vec3 colS = mix(sc2, sc, clamp(sa / max(sa + sa2, 0.001), 0.0, 1.0));
  // Flat styles: crisp two-tone stars, c0 hearts inside c1 arms and rays, c2 for the far stars.
  float core = fillw((ast - 0.5) * starR, 0.3);
  vec3 fc = mix(c1, c0, core);
  float fa = step(0.5, max(cover, rayCover));
  vec3 fcStar = mix(c1, fc, step(0.5, cover));
  float core2 = fillw((ast2 - 0.56) * size2, 0.25);
  vec3 fc2 = mix(c2, c0, core2);
  float fa2 = step(0.5, cover2);
  vec3 fcol = mix(fc2, fcStar, fa);
  float fA = max(fa, fa2 * (1.0 - fa));
  vec3 col = mix(colS, fcol, hard);
  float a = mix(aSoft * inSoft, fA * inFlat, hard);
  return vec4(col, a);
}`,
});
