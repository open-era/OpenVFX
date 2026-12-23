import { defineShape } from '../core/define.ts';

// Round rawhide shield with pebbled hide grain, laced rim and a domed boss.
// Distances are in uv units: q = uv / RSH maps the shield radius to 1, so q * RSH is uv.
export const hideShield = defineShape({
  name: 'hide-shield',
  about: 'A hand-cut round stitched hide shield: pebbled hide face with folds and pores, thick laced rim and collared boss.',
  params: { grain: 22, stitches: 18, boss: 0.24, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float RSH = 0.8;
  vec2 q = uv / RSH;
  float ang = atan(q.y, q.x);
  float cut = 1.0 + 0.014 * sin(ang * 3.0 + PLAY * 6.2831853) + 0.008 * sin(ang * 5.0 - PLAY * 3.14159);
  float r = length(q) / cut;
  float d = (r - 1.0) * RSH;
  float body = fill(d) * (1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y))));
  // pebbled rawhide grain and pores
  vec2 g = q * p_grain + vec2(PLAY * 13.7, PLAY * 7.3) + p_phase;
  vec2 wv = g + 0.55 * vec2(vnoise(g * 0.47), vnoise(g * 0.47 + 5.1));
  float pebble = vnoise(wv);
  float pore = vnoise(wv * 2.3 + 3.7);
  float ridge = smoothstep(0.26, 0.58, pebble) - smoothstep(0.58, 0.86, pebble);
  float tooth = 0.55 * ridge + 0.45 * pore;
  // blotchy hide tone and radial folds gathered near the rim
  float mottle = fbm(q * 2.4 + vec2(PLAY * 4.1, PLAY * 2.3));
  float wrinkle = vnoise(vec2(ang * 3.2 + mottle * 1.6, r * 4.2 + PLAY * 2.0));
  float gather = smoothstep(0.40, 0.82, r) * (0.5 + 0.5 * sin(ang * 13.0 + 3.2 * wrinkle + PLAY * 4.0));
  float round = clamp(0.50 + 0.42 * dot(q, vec2(-0.42, 0.58)) - 0.16 * r * r, 0.0, 1.2);
  float skin = clamp(0.14 + 0.26 * round + 0.40 * tooth + 0.30 * (mottle - 0.5) - 0.10 * gather, 0.0, 1.0);
  vec3 faceCol = mix(c1 * 0.84, c0, skin);
  faceCol *= 0.90 + 0.10 * mottle;
  faceCol = mix(faceCol, c1 * 0.55, smoothstep(0.60, 0.86, pore) * 0.42);
  faceCol = mix(faceCol, c1 * 0.52, gather * smoothstep(0.58, 0.84, r) * 0.42);
  faceCol = mix(faceCol, c1 * 0.60, 0.60 * smoothstep(0.75, 0.82, r));
  // thick rawhide rim with dark groove against the face and lit outer lip
  float rim = smoothstep(0.80, 0.835, r);
  float lip = smoothstep(0.955, 0.985, r) * (1.0 - smoothstep(0.99, 1.0, r));
  float groove = smoothstep(0.80, 0.815, r) * (1.0 - smoothstep(0.815, 0.845, r));
  vec3 rimCol = mix(c1 * 0.66, c0, 0.10 + 0.24 * tooth + 0.34 * lip);
  rimCol = mix(rimCol, c1 * 0.55, 0.55 * groove);
  // short diagonal lacing stitches around the rim
  float n = max(p_stitches, 4.0);
  float turn = (ang / 6.2831853 + 0.5) * n;
  float f = fract(turn) - 0.5;
  float across = f * (6.2831853 / n) * max(r, 0.25);
  float sw = max(0.020, 0.80 * PIXEL / RSH);
  float sd = max(abs(across - (r - 0.90) * 0.55) - sw, abs(r - 0.90) - 0.065);
  float stitch = fillw(sd * RSH, 0.075);
  vec3 stitchCol = mix(c2, c0, 0.12 + 0.22 * tooth);
  // collared domed boss
  float rb = max(p_boss, 0.08);
  float collarMask = stroke((r - rb * 1.16) * RSH, rb * 0.11 * RSH);
  vec3 collarCol = mix(c1 * 0.72, c0, 0.18 + 0.28 * round) * (0.88 + 0.12 * tooth);
  float br = r / rb;
  float dome = sqrt(max(0.0, 1.0 - br * br));
  float bossCov = fill((r - rb) * RSH);
  vec2 bn = q / max(rb, 1e-4);
  float hi = smoothstep(0.10, 0.90, dot(bn, normalize(vec2(-0.45, 0.58)))) * dome;
  float foot = 1.0 - smoothstep(0.55, 0.95, br);
  vec3 bossCol = mix(c2 * 0.62, c2, foot * (0.75 + 0.25 * dome)) * (0.88 + 0.12 * tooth);
  bossCol = mix(bossCol, c0, 0.50 * hi);
  // assemble from the back up
  vec3 col = faceCol;
  col = mix(col, rimCol, rim);
  col = mix(col, stitchCol, stitch * rim);
  col = mix(col, collarCol, collarMask * (1.0 - bossCov) * (1.0 - stitch * 0.6));
  col = mix(col, bossCol, bossCov);
  col = mix(col, c1 * 0.52, 0.55 * stroke((r - rb) * RSH, 0.016));
  return vec4(inked(col, d), body);
}`,
});

// A travelling band of light across the hide face and rim, its brightness broken up by the pebbled
// grain, with an optional weaker trailing echo band. Hard-edged bands in flat themes.
export const hideSweep = defineShape({
  name: 'hide-sweep',
  about: 'A band of light moving across the hide shield, broken by pebble grain, with an optional trailing echo band.',
  params: { center: -1.6, width: 0.25, slant: 0.42, echo: 0.55, grain: 22, solid: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float RSH = 0.8;
  vec2 q = uv / RSH;
  float ang = atan(q.y, q.x);
  float cut = 1.0 + 0.014 * sin(ang * 3.0 + PLAY * 6.2831853) + 0.008 * sin(ang * 5.0 - PLAY * 3.14159);
  float r = length(q) / cut;
  float disc = p_solid > 0.5 ? step(r, 0.985) : (1.0 - smoothstep(0.96, 1.0, r));
  vec2 dir = vec2(cos(p_slant), sin(p_slant));
  float pos = dot(q, dir);
  float w = max(p_width, 0.04);
  float x = abs(pos - p_center) / w;
  float ew = w * (0.35 + 0.32 * clamp(p_echo, 0.0, 1.0));
  float ex = abs(pos - (p_center - w * 1.85)) / ew;
  // same grain coordinates as the shield face so the light catches the same pebbles
  vec2 g = q * p_grain + vec2(PLAY * 13.7, PLAY * 7.3) + p_phase;
  vec2 wv = g + 0.55 * vec2(vnoise(g * 0.47), vnoise(g * 0.47 + 5.1));
  float pebble = vnoise(wv);
  float pore = vnoise(wv * 2.3 + 3.7);
  float ridge = smoothstep(0.26, 0.58, pebble) - smoothstep(0.58, 0.86, pebble);
  float tooth = 0.55 * ridge + 0.45 * pore;
  float face = 1.0 - smoothstep(0.78, 0.86, r);
  float grainLift = 0.64 + 0.36 * tooth * (0.30 + 0.70 * face);
  if (p_solid > 0.5) {
    float mainFlat = step(x, 1.0);
    float coreFlat = step(x, 0.36);
    float echoFlat = step(ex, 1.0) * step(0.001, p_echo);
    vec3 col = mix(c0 * 0.92, c2, coreFlat);
    col = mix(col, c0 * 0.78, echoFlat * (1.0 - mainFlat));
    float cov = max(mainFlat, echoFlat) * disc;
    return vec4(col, cov);
  }
  float mainSoft = pow(max(0.0, 1.0 - clamp(x, 0.0, 1.0)), 1.4) * grainLift;
  float echoSoft = pow(max(0.0, 1.0 - clamp(ex, 0.0, 1.0)), 1.8) * clamp(p_echo, 0.0, 1.0) * 0.55 * grainLift;
  vec3 mainCol = mix(c1, c0, smoothstep(0.04, 0.65, mainSoft));
  mainCol = mix(mainCol, c2, smoothstep(0.45, 0.95, mainSoft) * 0.95);
  vec3 echoCol = mix(c1, c0, 0.55);
  float a = clamp(max(mainSoft, echoSoft), 0.0, 1.0) * disc;
  vec3 col = mix(echoCol, mainCol, clamp(mainSoft * 2.0, 0.0, 1.0));
  return vec4(col, a);
}`,
});

// Sparkles and a rim catch-light that travel with the light band: small four-point glints on the
// pebbled hide and a hot sliver on the rim where the band crosses it.
export const hideGlint = defineShape({
  name: 'hide-glint',
  about: 'Small sparkling catch-lights on the hide grain and a hot sliver along the rim, riding the light band.',
  params: { center: -1.6, width: 0.25, slant: 0.42, grain: 22, solid: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float RSH = 0.8;
  vec2 q = uv / RSH;
  float ang = atan(q.y, q.x);
  float cut = 1.0 + 0.014 * sin(ang * 3.0 + PLAY * 6.2831853) + 0.008 * sin(ang * 5.0 - PLAY * 3.14159);
  float r = length(q) / cut;
  float disc = p_solid > 0.5 ? step(r, 0.985) : (1.0 - smoothstep(0.96, 1.0, r));
  vec2 dir = vec2(cos(p_slant), sin(p_slant));
  float pos = dot(q, dir);
  float w = max(p_width, 0.04);
  float nearBand = 1.0 - clamp(abs(pos - p_center) / (w * 1.35), 0.0, 1.0);
  float cells = max(2.6, 4.0 + 0.08 * (p_grain - 22.0));
  vec2 sg = q * cells + vec2(PLAY * 3.1 + p_phase * 0.37, PLAY * 5.3);
  vec2 sc = floor(sg);
  vec2 sf = fract(sg) - 0.5;
  float h = hash21(sc + vec2(7.1, 3.7) + floor(PLAY * 17.0));
  float diamond = abs(sf.x) + abs(sf.y) - 0.30;
  float arms = min(max(abs(sf.x) - 0.045, abs(sf.y) - 0.40), max(abs(sf.y) - 0.045, abs(sf.x) - 0.40));
  float sd = min(diamond, arms) * (RSH / cells);
  float star = fillw(sd, 0.07);
  float lit = step(0.74, h);
  if (p_solid > 0.5) {
    float inBand = step(abs(pos - p_center), w * 1.05);
    float rim = step(0.80, r) * step(r, 0.975) * inBand;
    float sparks = star * lit * step(r, 0.80) * inBand;
    float cov = max(rim, sparks) * disc;
    return vec4(mix(c0, c1, rim * 0.35), cov);
  }
  float rimCatch = smoothstep(0.80, 0.83, r) * (1.0 - smoothstep(0.94, 0.98, r)) * pow(max(0.0, nearBand), 1.6);
  float sparks = star * lit * smoothstep(0.0, 0.50, nearBand) * (1.0 - smoothstep(0.78, 0.82, r));
  float a = clamp(max(rimCatch * 0.85, sparks * 0.95), 0.0, 1.0) * disc;
  vec3 col = mix(c1, c0, clamp(sparks + rimCatch * 0.7, 0.0, 1.0));
  return vec4(col, a);
}`,
});
