// Shapes for lantern-lit sand glyphs: a rippled sand slab, carved glyph tiles dropping in, a hanging lantern and the
// light it throws in one quad.
import { defineShape } from '../core/define.ts';

/**
 * A wide slab of rippled desert sand with a raised rim and a warm wash across the middle where the lantern light
 * falls. c0 is the sand body, c1 the wind-combed ripple crests, c2 the light wash and rim highlight.
 */
export const sandGlyphBed = defineShape({
  name: 'sand-glyph-bed',
  about: 'A wide slab of rippled sand with a raised rim and a warm wash across its centre.',
  params: { ripples: 0.6, wash: 0.45, drift: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  // Narrower at the far (top) edge for a little ground perspective.
  vec2 q = vec2(uv.x / mix(0.88, 1.0, clamp(0.5 - 0.5 * uv.y, 0.0, 1.0)), uv.y);
  float rx = 0.94;
  float ry = 0.72;
  float rr = 0.17;
  vec2 dq = abs(q) - vec2(rx - rr, ry - rr);
  float d = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - rr;

  float seedOff = fract(SEED * 17.3) * 9.0;
  float grain = vnoise(uv * 24.0 + vec2(seedOff, 4.7));
  float warp = (vnoise(vec2(uv.x * 2.2 + seedOff, uv.y * 2.6 + 1.7)) - 0.5) * 0.7;
  float band = sin((uv.y + warp * 0.24) * 15.0 + uv.x * 1.6 + p_drift * 2.4);
  float crest = smoothstep(0.05, 0.78, band) * clamp(p_ripples, 0.0, 1.2);
  vec3 col = mix(c0, c1, clamp(crest * 0.72 + grain * 0.16, 0.0, 1.0));

  float wash = (1.0 - smoothstep(0.05, 0.78, length(uv * vec2(0.72, 1.05)))) * clamp(p_wash, 0.0, 1.2);
  col = mix(col, c2, clamp(wash * 0.46, 0.0, 1.0));

  float rim = fillw(d + 0.085, 0.15) * (1.0 - fillw(d + 0.035, 0.15));
  col = mix(col, mix(c0, c2, 0.55), rim * 0.55);

  if (EDGE < 0.2) return vec4(inked(col, d), fill(d));
  return vec4(col, (1.0 - smoothstep(-0.16, 0.05, d)));
}`,
});

/**
 * A carved sand-glyph tablet: a beveled slab whose face carries one of four deep-carved glyphs. Before its lantern
 * lights it the stone lies dim and the glyph reads as a dark groove; once lit the face brightens and the inscription
 * burns from c1 into c2. c0 is the sand stone, c1 the lit inscription, c2 the hot glow and sunlit bevel.
 */
export const sandGlyphTile = defineShape({
  name: 'sand-glyph-tile',
  about: 'A beveled sand tablet with one of four carved glyphs that lights from dark carving to a hot glowing inscription.',
  params: { glyph: 0, glow: 0.8, lit: 1, round: 0.12 },
  glsl: `float tileSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * t);
}
vec4 shape(vec2 uv) {
  float h = 0.78;
  float rr = clamp(p_round, 0.04, 0.3);
  // Slab thickness: the top face sits a little up, the lower rim shows beneath it.
  vec2 faceUv = uv - vec2(0.0, 0.055);
  vec2 qF = abs(faceUv) - vec2(h * 0.95 - rr, h * 0.83 - rr);
  float dFace = length(max(qF, 0.0)) + min(max(qF.x, qF.y), 0.0) - rr;
  vec2 slabUv = uv + vec2(0.0, 0.045);
  vec2 qS = abs(slabUv) - vec2(h * 0.95 - rr, h * 0.85 - rr);
  float dSlab = length(max(qS, 0.0)) + min(max(qS.x, qS.y), 0.0) - rr;
  float d = min(dFace, dSlab);

  float seedOff = fract(SEED * 23.1 + p_glyph * 2.3) * 9.0;
  float grain = vnoise(uv * 18.0 + vec2(seedOff, 3.4));
  float ripple = 0.5 + 0.5 * sin(uv.y * 15.0 + uv.x * 3.5 + seedOff);
  float litN = clamp(p_lit, 0.0, 1.0);
  float dim = mix(0.5, 1.0, litN);
  vec3 stone = mix(c0 * 0.62, c0, fillw(dFace, 0.26)) * dim;
  stone = mix(stone, c2 * (0.5 + 0.5 * litN), (grain * 0.16 + ripple * 0.08) * (0.5 + 0.5 * litN));
  float bevel = fillw(dFace + 0.085, 0.2);
  stone = mix(stone, mix(c0 * dim, c2, 0.55), bevel * 0.55);

  // Carved glyph: four original marks selected by p_glyph.
  vec2 g = faceUv / h;
  float gw = max(0.08, (1.5 * PIXEL) / max(h, 0.25));
  float idx = mod(floor(p_glyph + 0.5), 4.0);
  float gd = 1e4;
  if (idx < 0.5) {
    float dia = abs(abs(g.x) + abs(g.y) - 0.46) - gw;
    float seed = length(g) - (0.105 + gw * 0.4);
    gd = min(dia, seed);
  } else if (idx < 1.5) {
    float ring = abs(length(g) - 0.40) - gw;
    float bar = max(abs(g.y) - gw, abs(g.x) - 0.30);
    float pupil = length(g) - (0.085 + gw * 0.35);
    gd = min(min(ring, bar), pupil);
  } else if (idx < 2.5) {
    float lintel = max(abs(g.y - 0.38) - gw, abs(g.x) - 0.40);
    float posts = max(abs(abs(g.x) - 0.28) - gw, abs(g.y + 0.02) - 0.40);
    float postMid = max(abs(g.x) - gw, abs(g.y + 0.02) - 0.40);
    gd = min(min(lintel, posts), postMid);
  } else {
    float cA = min(tileSeg(g, vec2(-0.40, -0.02), vec2(0.0, 0.36)), tileSeg(g, vec2(0.0, 0.36), vec2(0.40, -0.02))) - gw;
    float cB = min(tileSeg(g, vec2(-0.40, -0.34), vec2(0.0, 0.04)), tileSeg(g, vec2(0.0, 0.04), vec2(0.40, -0.34))) - gw;
    float seed = length(g - vec2(0.0, -0.48)) - (0.07 + gw * 0.3);
    gd = min(min(cA, cB), seed);
  }

  float lit = clamp(p_glow, 0.0, 1.4);
  float litMask = smoothstep(0.0, 0.25, lit);
  float cover = fillw(gd + gw * 0.18, 0.16);
  float groove = fillw(gd - gw * 1.35, 0.2);
  vec3 carved = mix(c0 * 0.2, c1, clamp(lit * 0.85, 0.0, 1.0));
  stone = mix(stone, carved, groove * 0.55);
  vec3 hot = mix(c1, c2, clamp(lit * 0.5, 0.0, 1.0));
  stone = mix(stone, hot, cover * smoothstep(0.0, 0.22, lit));

  // The lit face lifts a little and warms across the top.
  float faceLift = clamp(lit, 0.0, 1.0) * litMask;
  stone = mix(stone, mix(c1, c2, 0.3), faceLift * 0.08 * fillw(dFace, 0.5));

  float bodyA = fillw(d, 0.18);
  float softHalo = EDGE > 0.2 ? EDGE * 0.34 * litMask * halo(max(d, 0.0), 0.2) : 0.0;
  vec3 outCol = bodyA > 0.05 ? inked(stone, d) : mix(c1, c2, 0.4);
  return vec4(outCol, max(bodyA, softHalo));
}`,
});

/**
 * A small hanging lantern with a bail handle, a roofed cap, a ribbed glass chamber, a foot and a tassel. The glass
 * holds a dark wick when p_lit is 0 and warms from c1 into a c2 flame as p_lit rises. c0 is the metal frame, c1 the
 * glass, c2 the hot light and flame.
 */
export const sandLantern = defineShape({
  name: 'sand-lantern',
  about: 'A hanging lantern with a bail handle, ribbed glass chamber, foot and tassel, dark unlit and warming to a hot flame when lit.',
  params: { lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float hot = clamp(p_lit, 0.0, 1.35);
  float px = max(PIXEL, 0.016);

  // Bail handle arching above the cap.
  float loop = abs(length(vec2(x, y - 0.56)) - 0.25) - max(0.045, 0.7 * PIXEL);
  loop = max(loop, 0.50 - y);
  float knob = length(vec2(x, y - 0.52)) - 0.075;
  // Roof, brim and cap ring.
  float roofT = clamp((y - 0.33) / 0.14, 0.0, 1.0);
  float roofD = max(x - mix(0.45, 0.15, roofT), abs(y - 0.40) - 0.075);
  float brim = max(x - 0.50, abs(y - 0.30) - 0.035);
  // Glass chamber: a bulging barrel.
  float glassW = 0.435 - 0.42 * y * y;
  float glassD = max(x - glassW, abs(y + 0.01) - 0.30);
  // Ribs and collars in the frame.
  float rib = max(abs(x - 0.215) - max(0.028, 0.45 * PIXEL), abs(y + 0.01) - 0.305);
  float collar = max(x - 0.455, abs(y + 0.325) - 0.04);
  // Foot and tassel.
  float base = max(x - 0.40, abs(y + 0.39) - 0.055);
  float bead = length(vec2(x, y + 0.51)) - 0.07;
  float tasW = mix(0.075, 0.025, clamp(-(y + 0.56) / 0.26, 0.0, 1.0));
  float tassel = max(x - tasW, abs(y + 0.68) - 0.13);

  float frameD = min(min(min(min(loop, knob), min(roofD, brim)), min(rib, collar)), min(min(base, bead), tassel));

  // Flame tongue inside the glass.
  float fy = (y + 0.21) / 0.32;
  float fw = 0.095 * sqrt(max(0.0, fy * (1.0 - fy))) * (1.0 - 0.3 * fy);
  float flameD = max(abs(x - 0.02 * sin(fy * 4.0)) - fw, max(-fy, fy - 1.0) * 0.32);

  float flameG = exp(-length((uv - vec2(0.0, -0.05)) * vec2(2.3, 1.35)) * 1.9);
  vec3 glassCol = mix(c0 * 0.55, c1, clamp(hot * (0.42 + 0.68 * flameG), 0.0, 1.0));
  glassCol = mix(glassCol, c2, clamp(hot * flameG * 0.88, 0.0, 1.0));
  glassCol = mix(glassCol, mix(c1, c2, 0.72), fillw(flameD, 0.1) * clamp(hot, 0.0, 1.0));
  float shine = fillw(abs(uv.x + 0.27) - 0.028, 0.1) * fillw(abs(y + 0.01) - 0.16, 0.12);
  glassCol = mix(glassCol, c2, shine * 0.4 * (0.4 + 0.6 * clamp(hot, 0.0, 1.0)));

  // Metal frame shaded from c0 into c2 highlights, catching warm light when lit.
  vec3 frameCol = mix(c0 * 0.74, c2, 0.22 + 0.28 * clamp(y * 0.5 + 0.6, 0.0, 1.0));
  frameCol = mix(frameCol, c1, 0.2 * clamp(hot, 0.0, 1.0));

  float dAll = min(glassD, frameD);
  float glassMask = fillw(glassD, 0.2);
  vec3 col = mix(c0 * 0.5, glassCol, glassMask);
  float frameMask = fillw(frameD, 0.12);
  col = mix(col, frameCol, frameMask);

  float bodyA = fillw(dAll, 0.16);
  float softHalo = EDGE > 0.2 ? EDGE * 0.3 * clamp(hot, 0.0, 1.0) * halo(max(dAll, 0.0), 0.16) : 0.0;
  return vec4(inked(col, dAll), max(bodyA, softHalo));
}`,
});

/**
 * Everything a lantern's light draws, in one quad: a halo round the lamp, a pool of light on the sand beneath it,
 * and a widening shaft between them. Soft themes get smooth gradients and a streaked shaft; flat themes get crisp
 * ringed discs with an ink rim and three solid rays. c0 is the outer light, c1 the hot core, c2 the ray tips.
 * p_env scales every piece from 0 to its full reach; p_bb tracks the falling tablet under the shaft.
 */
export const lanternLightCast = defineShape({
  name: 'lantern-light-cast',
  about: 'A lantern halo, a ground pool and a shaft of light in one quad: soft glow gradients in soft themes, crisp ringed discs and rays in flat themes.',
  params: {
    hy: 0, hrx: 0.5, hry: 0.5, py: 0, prx: 0.5, pry: 0.3, bt: 0.6, bb: -0.4,
    btrx: 0.05, bbrx: 0.35, rays: 10, turn: 0, heat: 1, core: 0.42, env: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float env = clamp(p_env, 0.0, 1.4);
  if (env <= 0.001) return vec4(0.0);
  float heat = clamp(p_heat, 0.0, 1.3);
  // Halo round the lantern and pool on the sand: two round glows sharing one radial pattern.
  vec2 hu = (uv - vec2(0.0, p_hy)) / vec2(max(p_hrx * env, 1e-4), max(p_hry * env, 1e-4));
  vec2 pu = (uv - vec2(0.0, p_py)) / vec2(max(p_prx * env, 1e-4), max(p_pry * env, 1e-4));
  float rh = length(hu);
  float rp = length(pu);
  float r = min(rh, rp);
  float scaleH = min(p_hrx, p_hry) * env;
  float scaleP = min(p_prx, p_pry) * env;
  float dLight = rh < rp ? (rh - 1.0) * scaleH : (rp - 1.0) * scaleP;
  float ang = atan(uv.y - p_hy, uv.x + 1e-5) + p_turn;
  float lobe = pow(0.5 + 0.5 * cos(ang * max(1.0, p_rays)), 2.0);

  // Shaft of light from the lantern (p_bt, top) down to the falling tablet (p_bb, bottom).
  float span = max(p_bt - p_bb, 1e-4);
  float t = clamp((p_bt - uv.y) / span, 0.0, 1.0);
  float hw = mix(p_btrx, p_bbrx, t) * env;
  float ay = SIZE.y / max(SIZE.x, 1e-4);

  if (EDGE < 0.2) {
    float edge = 0.94 + 0.045 * lobe;
    float ring = fillw(abs(r - p_core - 0.14) - 0.032, 0.4) * fillw(r - edge + 0.05, 0.55);
    vec3 colL = mix(c0, c1, clamp(1.0 - r / max(edge, 0.01), 0.0, 1.0) * 0.8);
    colL = mix(colL, c1, fillw(r - p_core, 0.6) * 0.9);
    colL = mix(colL, c1, ring);
    float aLight = fill(dLight) * fillw(r - edge, 0.55);

    float minW = max(0.055, 0.9 * PIXEL) * (0.75 + 0.25 * heat) * max(env, 0.001);
    float rayD = 1e3;
    for (int k = -1; k <= 1; k++) {
      float fx = float(k) * hw * 0.58;
      float w = mix(minW, minW * 1.75, t);
      rayD = min(rayD, max(abs(uv.x - fx) - w, max(p_bb - uv.y, uv.y - p_bt) * ay));
    }
    float aBeam = fill(rayD);
    vec3 colB = mix(c0, c1, clamp(1.0 - t * 0.9, 0.0, 1.0) * 0.75);
    vec3 outCol = aLight > 0.5 ? inked(colL, dLight) : colB;
    return vec4(outCol, max(aLight, aBeam));
  }

  // Soft themes: smooth radial glow and a streaked shaft.
  float edge = 0.88 + 0.10 * lobe;
  float fall = clamp(1.0 - r / edge, 0.0, 1.0);
  float glow = pow(fall, 1.7);
  float inner = pow(clamp(1.0 - r / (edge * 0.55), 0.0, 1.0), 1.5);
  vec3 colL = mix(c0, c1, inner * 0.9);
  colL = mix(colL, c2, lobe * fall * 0.35);
  float aLight = clamp(glow * (0.55 + 0.45 * heat) * clamp(env, 0.0, 1.0), 0.0, 1.0);

  float inside = clamp(1.0 - abs(uv.x) / max(hw, 1e-4), 0.0, 1.0);
  float vy = min(p_bt - uv.y, uv.y - p_bb);
  float ends = smoothstep(0.0, 0.12, vy);
  float streak = 0.55 + 0.45 * vnoise(vec2(uv.x * 7.0 + 3.1, uv.y * 1.4 + p_turn * 0.2));
  vec3 colB = mix(c0, c1, pow(inside, 1.6));
  colB = mix(colB, c2, pow(inside, 4.0) * 0.35);
  float aBeam = clamp(pow(inside, 0.8) * ends * streak * 0.72 * heat * clamp(env, 0.0, 1.0), 0.0, 1.0);
  vec3 outCol = aBeam > aLight ? colB : colL;
  return vec4(outCol, max(aLight, aBeam));
}`,
});
