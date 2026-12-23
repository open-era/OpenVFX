// Shapes for ambient.barnacle-flash-open: a fixed colony of acorn barnacles whose hinged plates
// swing open in sequence with a glowing mantle, the flashes those openings throw, and the wet rock slab beneath.
import { defineShape } from '../core/define.ts';

/** Star-burst scale over its 0..1 life: pops up at once, peaks early, shrinks to nothing. */
const FLASH_POP = `float flashPop(float u) {
  if (u <= 0.0) return 0.32;
  if (u >= 1.0) return 0.0;
  if (u < 0.22) return mix(0.32, 1.0, u / 0.22);
  if (u < 0.58) return mix(1.0, 0.34, (u - 0.22) / 0.36);
  return 0.34 * clamp((1.0 - u) / 0.42, 0.0, 1.0);
}`;

const RING_POP = `float ringPop(float u) {
  if (u <= 0.0) return 0.26;
  if (u < 0.55) return mix(0.26, 1.0, u / 0.55);
  if (u < 0.8) return mix(1.0, 0.72, (u - 0.55) / 0.25);
  return 0.72 * clamp((1.0 - u) / 0.2, 0.0, 1.0);
}`;

/**
 * One acorn barnacle drawn at p (effect units around the quad centre) with half-size s: a ribbed
 * calcareous cone, a darker foot ring, a recessed mantle and two oval opercular plates hinged at the
 * rim that swing upright as the shell opens. op is the opening 0..1.1, gl the glow 0..1, gape scales
 * the swing, var picks the rib phase and ridge shading.
 * c0: shell wall and outer lid plates (primary), c1: shaded ribs, foot and mantle recess (secondary),
 * c2: glowing mantle, lit inner lids and soft open halo (accent).
 */
const SHELL_FN = `vec4 shellAt(vec2 p, vec2 c, float s, float op, float gl, float gape, float var) {
  vec2 uv = (p - c) / max(s, 0.001);

  // Calcareous cone wall with a rounded foot
  float yb = -0.72;
  float yt = 0.22;
  float baseRx = 0.80;
  float baseRy = 0.17;
  float topRx = 0.35;
  float tt = clamp((uv.y - yb) / (yt - yb), 0.0, 1.0);
  float w = mix(baseRx, topRx, pow(tt, 0.82));
  float sideD = abs(uv.x) - w;
  float topD = uv.y - yt;
  vec2 be = (uv - vec2(0.0, yb)) / vec2(baseRx, baseRy);
  float baseD = (length(be) - 1.0) * baseRy;
  float coneD = max(max(sideD, topD), yb - uv.y);
  float bodyD = min(coneD, baseD);

  // Fanning radial ribs running from the apex down the wall
  float apexY = 0.26;
  float ang = atan(uv.x, max(apexY - uv.y, 0.02));
  float ribs = 0.5 + 0.5 * cos(ang * 15.0 + var * 6.2831853);
  vec3 wall = mix(c1, c0, clamp(0.30 + 0.54 * ribs - 0.30 * uv.x, 0.0, 1.0));
  if (EDGE < 0.2) {
    wall = mix(c1, c0, step(0.44, ribs));
    wall = mix(wall, c0, 0.22 * smoothstep(yb + 0.12, yt, uv.y));
    wall = mix(wall, c2, step(-0.24, uv.y) * gl * 0.85);
  } else {
    wall = mix(wall, c0, 0.26 * smoothstep(yb + 0.18, yt, uv.y));
    wall = mix(wall, c2, 0.34 * gl * smoothstep(0.02, 0.22, uv.y));
  }
  // Darker foot ring where the shell meets the rock
  float foot = 1.0 - smoothstep(yb - 0.06, yb + 0.10, uv.y);
  wall = mix(wall, c1 * 0.74, foot * 0.55);

  // Aperture oval and glowing inner mantle
  vec2 apC = vec2(0.0, 0.21);
  vec2 apR = vec2(0.30, 0.10);
  vec2 aq = (uv - apC) / apR;
  float apD = (length(aq) - 1.0) * apR.y;
  float inner = clamp(1.0 - length(aq), 0.0, 1.0);
  vec3 cavCol = mix(c1 * 0.50, c2, smoothstep(0.05, 0.78, inner) * (0.45 + 0.55 * gl));
  if (EDGE < 0.2) {
    cavCol = mix(c1 * 0.58, c2, step(0.05, inner) * (0.80 + 0.20 * gl));
  } else {
    cavCol = mix(cavCol, c2, smoothstep(0.42, 0.95, inner) * 0.45 * gl);
  }

  // Two opercular plates hinged at the sides of the rim, swinging upright as they open
  float swing = clamp(op * clamp(gape, 0.2, 1.8), 0.0, 1.3);
  float phi = swing * 1.75;
  float cs = cos(phi);
  float sn = sin(phi);
  vec2 hr = vec2(0.30, 0.19);
  vec2 dr = uv - hr;
  vec2 pr = vec2(dr.x * cs - dr.y * sn, dr.x * sn + dr.y * cs);
  vec2 lr = (pr - vec2(-0.17, 0.07)) / vec2(0.19, 0.145);
  float lidR = (length(lr) - 1.0) * 0.145;
  vec2 hl = vec2(-0.30, 0.19);
  vec2 dl = uv - hl;
  vec2 pl = vec2(dl.x * cs + dl.y * sn, -dl.x * sn + dl.y * cs);
  vec2 ll = (pl - vec2(0.17, 0.07)) / vec2(0.19, 0.145);
  float lidL = (length(ll) - 1.0) * 0.145;
  float lidD = min(lidL, lidR);

  float ridgeR = 0.5 + 0.5 * cos((pr.x + pr.y) * 34.0);
  float ridgeL = 0.5 + 0.5 * cos((pl.x + pl.y) * 34.0);
  vec3 colR = mix(c0, c1, 0.20 + 0.16 * (1.0 - ridgeR));
  vec3 colL = mix(c0, c1, 0.20 + 0.16 * (1.0 - ridgeL));
  vec3 lidCol = mix(colL, colR, step(lidR, lidL));
  // Seam between the closed plates
  float seam = (1.0 - smoothstep(0.0, 0.032, abs(uv.x))) * (1.0 - smoothstep(0.0, 0.45, op));
  lidCol = mix(lidCol, INK, seam * 0.85);
  // The inner face of the plates lights up in accent as they swing open
  if (EDGE < 0.2) {
    lidCol = mix(lidCol, c2, step(0.10, swing) * gl);
  } else {
    lidCol = mix(lidCol, c2, 0.55 * gl * smoothstep(0.15, 0.85, swing));
  }

  vec3 bodyCol = inked(wall, bodyD);
  vec3 cavRgb = inked(cavCol, apD);
  vec3 lidRgb = inked(lidCol, lidD);
  float bodyCov = fillw(bodyD, 0.85);
  float cavCov = fillw(apD, 0.35);
  float lidCov = fillw(lidD, 0.30);

  vec3 rgb = bodyCol;
  float cov = bodyCov;
  rgb = mix(rgb, cavRgb, cavCov);
  cov = max(cov, cavCov);
  rgb = mix(rgb, lidRgb, lidCov);
  cov = max(cov, lidCov);

  // Soft halo around the opening in smooth themes
  float softOnly = step(0.2, EDGE);
  float hq = length((uv - apC) / vec2(0.44, 0.32));
  float glowCov = softOnly * EDGE * (0.18 + 0.72 * gl) * gl * halo(max(hq - 1.0, 0.0) * 0.30, 0.26)
    * (1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y))));
  float cover = max(cov, glowCov);
  vec3 outRgb = mix(c2, rgb, clamp(cov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`;

/**
 * The fixed colony of acorn barnacles in one draw: back row first, then the front row over it.
 * Each barnacle's plates snap open in turn (order offset by p_first) and stay open for p_linger
 * seconds before closing again; p_fade scales the whole colony to nothing at the end.
 * c0, c1, c2 as in barnacle-shell.
 */
export const barnacleCluster = defineShape({
  name: 'barnacle-cluster',
  about: 'A fixed cluster of ribbed acorn barnacles whose hinged plates pop open in sequence with a glowing mantle.',
  params: { count: 6, span: 1.6, size: 0.38, sweep: 0.72, linger: 0.4, gape: 1, first: 0, fade: 1 },
  glsl: `${SHELL_FN}
vec4 shape(vec2 uv) {
  float fade = clamp(p_fade, 0.0, 1.0);
  if (fade < 0.005) return vec4(c0, 0.0);
  vec2 p = uv * (SIZE.x / fade);

  float n = clamp(floor(p_count + 0.5), 2.0, 8.0);
  float nb = ceil(n * 0.5);
  float nf = floor(n * 0.5);
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  for (int j = 0; j < 8; j++) {
    float fj = float(j);
    float valid = step(fj + 0.5, n);
    float isBack = step(fj + 0.5, nb);
    float frontI = 2.0 * (fj - nb) + 1.0;
    float backI = 2.0 * fj;
    float fi = mix(frontI, backI, isBack);
    float back = isBack;
    float col = floor(fi * 0.5);
    float cols = mix(nf, nb, back);
    float hasCols = step(1.5, cols);
    float baseU = col / max(cols - 1.0, 1.0);
    float spanU = hasCols * (baseU - 0.5);
    float rowSpan = mix(0.82, 1.0, back);
    float x = spanU * p_span * rowSpan;
    float rowF = mix(1.0, 0.9, back);
    float s = p_size * rowF;
    float baseY = mix(-0.22, -0.08, back);
    float cy = baseY + 0.88 * s;

    float ord = mod(fi - p_first + n, n);
    float phase = n > 1.5 ? ord / (n - 1.0) : 0.0;
    float t0 = 0.08 + phase * p_sweep;
    float t = T - t0;
    float a = clamp(t / 0.12, 0.0, 1.0);
    float am1 = a - 1.0;
    float rise = max(1.0 + 2.70158 * am1 * am1 * am1 + 1.70158 * am1 * am1, 0.0);
    float b = clamp((t - 0.12 - p_linger) / 0.16, 0.0, 1.0);
    float op = step(0.0, t) * rise * (1.0 - b * b);
    float gl = clamp(op, 0.0, 1.0);
    float var = hash21(vec2(fi + 1.0, SEED * 43.0 + 3.0));
    vec4 sh = shellAt(p, vec2(x, cy), s, op, gl, p_gape, var);
    float aC = sh.a * valid;
    acc = sh.rgb * aC + acc * (1.0 - aC);
    accA = aC + accA * (1.0 - aC);
  }
  float outA = clamp(accA, 0.0, 1.0);
  vec3 outRgb = acc / max(outA, 0.0001);
  return vec4(outRgb, outA);
}`,
});

/**
 * One opening flash drawn at p around effect units c with half-size fh: a hot-centred star burst and
 * an expanding ring that together last 0.30 s from ft = 0.
 * c0: star spikes and ring band (accent), c1: hot star centre and ring sheen (core).
 */
const FLASH_FN = `vec4 flashAt(vec2 p, vec2 c, float fh, float ft, float rot, float var) {
  if (ft < 0.0 || ft > 0.30) return vec4(c0, 0.0);
  float cr = cos(rot);
  float sr = sin(rot);
  vec2 q = p - c;
  vec2 uv = vec2(q.x * cr - q.y * sr, q.x * sr + q.y * cr) / max(fh, 0.001);
  vec3 rgb = vec3(0.0);
  float cov = 0.0;

  // Star burst, 0..0.26 s
  float ub = ft / 0.26;
  float bp = flashPop(ub);
  if (bp > 0.004) {
    vec2 bu = uv / (0.94 * bp);
    float r = length(bu);
    float turn = atan(bu.y, bu.x) / 6.2831853 + var * 0.41;
    float cell = floor(turn * 7.0);
    float sd = abs(fract(turn * 7.0) - 0.5) * 2.0;
    float len = 1.0 - 0.45 * hash21(vec2(cell, var * 91.0 + 2.0));
    float edge = mix(0.16, len, pow(1.0 - sd, 1.5));
    float d = r - edge;
    float a = fillw(d, 0.62);
    vec3 col = mix(c1, c0, smoothstep(0.0, 0.7, r));
    rgb = inked(col, d);
    cov = a;
  }

  // Expanding ring, 0..0.30 s
  float ur = ft / 0.30;
  float rp = ringPop(ur);
  if (rp > 0.004) {
    float r = length(uv);
    float R = 1.082 * rp;
    float wf = ur < 0.6 ? mix(0.20, 0.10, ur / 0.6) : mix(0.10, 0.02, (ur - 0.6) / 0.4);
    float hw = 0.132 * wf;
    float d = abs(r - R) - hw;
    float a = fillw(d, 0.22);
    float dc = clamp(d / max(0.264 * wf, 0.001) + 0.5, 0.0, 1.0);
    vec3 col = mix(c0, c1, dc * dc * 0.75);
    float inkD = d * max(1.0, 0.10 / max(hw, 0.001));
    vec3 ringRgb = inked(col, inkD);
    rgb = ringRgb * a + rgb * (1.0 - a);
    cov = a + cov * (1.0 - a);
  }
  return vec4(cov > 0.0001 ? rgb / cov : rgb, cov);
}`;

/**
 * All opening flashes of the colony in one draw: loops the same layout and timing as the cluster shape
 * and draws the star bursts and rings of every barnacle whose opening is live.
 * c0: spikes and rings (accent), c1: hot centres and ring sheen (core).
 */
export const barnacleFlash = defineShape({
  name: 'barnacle-flash',
  about: 'A sequence of star bursts and expanding rings thrown from a fixed cluster of opening barnacles.',
  params: { count: 6, span: 1.6, size: 0.38, sweep: 0.72, linger: 0.4, first: 0, flash: 0.42 },
  glsl: `${FLASH_POP}
${RING_POP}
${FLASH_FN}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE.x;
  float n = clamp(floor(p_count + 0.5), 2.0, 8.0);
  float nb = ceil(n * 0.5);
  float nf = floor(n * 0.5);
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  for (int j = 0; j < 8; j++) {
    float fj = float(j);
    float valid = step(fj + 0.5, n);
    float isBack = step(fj + 0.5, nb);
    float frontI = 2.0 * (fj - nb) + 1.0;
    float backI = 2.0 * fj;
    float fi = mix(frontI, backI, isBack);
    float back = isBack;
    float col = floor(fi * 0.5);
    float cols = mix(nf, nb, back);
    float hasCols = step(1.5, cols);
    float baseU = col / max(cols - 1.0, 1.0);
    float spanU = hasCols * (baseU - 0.5);
    float rowSpan = mix(0.82, 1.0, back);
    float x = spanU * p_span * rowSpan;
    float rowF = mix(1.0, 0.9, back);
    float s = p_size * rowF;
    float baseY = mix(-0.22, -0.08, back);
    float cy = baseY + 1.09 * s;

    float ord = mod(fi - p_first + n, n);
    float phase = n > 1.5 ? ord / (n - 1.0) : 0.0;
    float t0 = 0.08 + phase * p_sweep;
    float ft = T - (t0 + 0.01);
    float var = hash21(vec2(fi + 7.0, SEED * 29.0 + 5.0));
    float rot = (var - 0.5) * 0.8;
    vec4 fl = flashAt(p, vec2(x, cy), p_flash * rowF, ft, rot, var);
    float aF = fl.a * valid;
    acc = fl.rgb * aF + acc * (1.0 - aF);
    accA = aF + accA * (1.0 - aF);
  }
  float outA = clamp(accA, 0.0, 1.0);
  vec3 outRgb = acc / max(outA, 0.0001);
  return vec4(outRgb, outA);
}`,
});

/**
 * A wet, lumpy rock slab for the barnacle colony to sit on: a rounded boulder edge with strata bands,
 * a dark lower face and a few damp glints, kept inside its own quad.
 * c0: lit rock top (primary), c1: shaded rock body and strata (secondary), c2: damp glint flecks (accent).
 */
export const barnacleRock = defineShape({
  name: 'barnacle-rock',
  about: 'A wet, lumpy rock slab with strata bands and a few damp glints for a barnacle colony.',
  params: { bumps: 5, wet: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Lumpy boulder outline, comfortably inside the quad
  vec2 rq = vec2(uv.x / 0.95, (uv.y + 0.20) / 0.68);
  float ang = atan(rq.y, rq.x);
  float rad = length(rq);
  float bump = 1.0 + 0.06 * cos(ang * p_bumps + 0.5) + 0.04 * cos(ang * (p_bumps * 2.0) + 1.9)
    + 0.02 * cos(ang * (p_bumps * 4.0) + 0.3);
  float d = (rad - 0.90 * bump) * 0.52;

  // Strata bands and fine grain; rock stays mostly in shade so the shells pop off it
  float strata = 0.5 + 0.5 * sin((uv.y - uv.x * 0.18) * 18.0 + 0.6 + 0.8 * sin(uv.x * 6.0));
  float grain = vnoise(uv * vec2(6.0, 9.0) + 3.0);
  float lit = smoothstep(0.08, 0.46, uv.y + 0.10 * grain);
  vec3 rock = mix(c1 * 0.86, c0, clamp(0.05 + 0.24 * lit + 0.10 * grain, 0.0, 1.0));
  if (EDGE < 0.2) {
    rock = mix(c1 * 0.88, c0, step(0.74, lit + 0.14 * grain));
    rock = mix(rock, c1 * 0.68, step(0.70, strata) * 0.45);
  } else {
    rock = mix(rock, c1 * 0.72, 0.36 * strata);
    rock = mix(rock, c0, 0.22 * lit * smoothstep(0.18, 0.55, uv.y));
  }
  // Darker wet lower face
  rock = mix(rock, c1 * 0.55, (1.0 - smoothstep(-0.66, -0.22, uv.y)) * 0.70);
  // Damp glint flecks on the upper face
  float gn = vnoise(uv * vec2(14.0, 18.0) + 9.0);
  float fleck = EDGE < 0.2 ? step(0.88, gn) : smoothstep(0.86, 0.97, gn);
  float glint = fleck * smoothstep(-0.02, 0.26, uv.y) * p_wet;
  rock = mix(rock, c2, glint * 0.9);
  rock = inked(rock, d);
  return vec4(rock, fill(d));
}`,
});
