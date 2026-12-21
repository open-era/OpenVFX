// Shapes for the rain barrel overflowing with larvae: the coopered cask and its brimming water, the pouring
// overflow sheet, the ground puddle and a swarm of wriggling larvae. All colours come from c0, c1 and c2.
import { defineShape } from '../core/define.ts';

/**
 * A coopered wooden rain barrel seen slightly from above: bulging staves with grain and dark seams, three iron hoops
 * curving round the body, and an open elliptical rim with a dark mouth. `staves` is the number of staves across the
 * front, `bow` how far the waist bulges, `hoop` the half-thickness of each iron band, `tilt` the opening's squash
 * (front lip lower), `rim` the width of the lip and `grain` turns the wood figure. Colours: c0 lit wood and rim,
 * c1 shaded wood and seams, c2 iron hoops.
 */
export const rainCask = defineShape({
  name: 'rain-cask',
  about: 'A coopered wooden rain barrel seen slightly from above, with bulging staves, three iron hoops and an open elliptical rim.',
  params: { staves: 6, bow: 0.085, hoop: 0.065, tilt: 0.21, grain: 0, rim: 0.105 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float rx = 0.80;
  float yc = 0.76;
  float ry = rx * p_tilt;
  float yAx = -0.80;
  float ty = clamp((y - yAx) / (yc - yAx), 0.0, 1.0);
  float rad = rx + p_bow * sin(3.14159265 * ty);
  float fx = clamp(x / max(rad, 0.001), -1.0, 1.0);
  float front = sqrt(max(0.0, 1.0 - fx * fx));
  float yBot = yAx - ry * sqrt(max(0.0, 1.0 - (x / rx) * (x / rx)));
  float dSide = max(abs(x) - rad, max(y - yc, yBot - y));
  float dCap = (length(vec2(x / rx, (y - yc) / ry)) - 1.0) * ry;
  float dBody = min(dSide, dCap);
  // Staves, seams and grain.
  float board = asin(clamp(x / max(rad, 0.001), -1.0, 1.0)) * p_staves / 3.14159265;
  float plank = floor(board + 0.5);
  float seam = abs(fract(board + 0.5) - 0.5);
  float grain = sin(x * 24.0 + sin(y * 6.5 + plank * 2.3 + p_grain) * 1.4) * 0.5 + 0.5;
  float lit = clamp(0.52 - 0.48 * x + 0.28 * front, 0.0, 1.0);
  vec3 wood = mix(c1, c0, lit * 0.96);
  wood *= 0.90 + 0.14 * grain + 0.05 * sin(plank * 9.7 + p_grain * 4.0);
  wood = mix(wood, c1 * 0.42, (1.0 - smoothstep(0.0, 0.055, seam)) * 0.9);
  // Damp streaks running down the front from the brimming rim.
  float wet = smoothstep(0.14, 0.45, x) * (1.0 - smoothstep(0.24, yc, y)) * (0.5 + 0.5 * sin(x * 29.0 + y * 2.0 + p_grain * 5.0));
  wood = mix(wood, mix(c1, c0, 0.22), wet * 0.30);
  vec3 col = wood;
  // Three iron hoops wrapping round the staves.
  float z = y + rx * p_tilt * front;
  float d1 = abs(z - 0.48);
  float d2 = abs(z + 0.04);
  float d3 = abs(z + 0.56);
  float dHoop = min(d1, min(d2, d3)) - p_hoop;
  float hz = d1 <= d2 ? (d1 <= d3 ? 0.48 : -0.56) : (d2 <= d3 ? -0.04 : -0.56);
  float hBand = abs(z - hz) / max(p_hoop, 0.001);
  float glint = pow(clamp(0.72 - 0.55 * x, 0.0, 1.0), 2.0) * front;
  vec3 iron = mix(c2 * 0.46, c2, 0.30 + 0.70 * lit);
  iron += c2 * 0.24 * glint;
  iron *= 0.70 + 0.30 * (1.0 - smoothstep(0.70, 1.0, hBand));
  float bandMask = fillw(dHoop, 0.09) * step(dSide, 0.0);
  col = mix(col, inked(iron, dHoop * 2.0), bandMask);
  // Wooden rim lip around the open mouth.
  float rxIn = rx - p_rim;
  float ryIn = ry - p_rim * 0.55;
  float dHole = (length(vec2(x / max(rxIn, 0.01), (y - (yc - 0.01)) / max(ryIn, 0.01))) - 1.0) * min(ryIn, rxIn);
  float rimMask = fillw(max(dCap, -dHole), 0.09) * step(dBody, 0.0);
  vec3 rimCol = mix(c0, c1, smoothstep(yc - 0.05, yc + ry, y) * 0.58);
  rimCol = mix(rimCol, c0 * 1.05, (1.0 - smoothstep(0.0, 0.02, abs(dCap + 0.014))) * 0.6 * step(y, yc));
  rimCol = mix(rimCol, c1 * 0.72, (1.0 - smoothstep(0.0, 0.03, abs(dHole - 0.015))) * 0.55);
  col = mix(col, rimCol, rimMask);
  // Dark inner wall of the mouth, under the brimming water.
  vec3 mouth = mix(c1 * 0.46, c1 * 0.20, smoothstep(0.0, 0.16, -dHole));
  col = mix(col, mouth, fillw(dHole, 0.10) * step(dCap, 0.0));
  return vec4(inked(col, dBody * 1.15), fillw(dBody, 0.22));
}`,
});

/**
 * Brimming water seen inside a barrel's open rim: a surface crossed by travelling ripples and raindrop rings, a
 * lathered foam brim at the rim that swells over the front lip, and a bright meniscus. `phase` turns the pattern,
 * `ripple` how strongly the rings and swell show, `foam` how much lather gathers at the brim and `bulge` how far the
 * froth spills over the front. Colours: c0 surface, c1 shaded depth, c2 foam and ripple crests.
 */
export const caskWater = defineShape({
  name: 'cask-water',
  about: 'Brimming water inside a barrel rim, with travelling ripples, raindrop rings and a lathered foam brim spilling over the front.',
  params: { phase: 0, ripple: 1, foam: 0.8, bulge: 0.03 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.0001);
  float frontness = 1.0 - smoothstep(-0.65, 0.25, uv.y);
  float edge = 0.89 + p_bulge * frontness * (0.65 + 0.35 * sin(ang * 3.0 + p_phase + U * 12.566));
  float d = r - edge;
  // Raindrop rings spreading across the surface.
  float rings = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 ic = vec2(hash21(vec2(fi * 3.1, 0.7 + p_phase)) * 1.05 - 0.525, hash21(vec2(fi * 5.7, 4.3 + p_phase)) * 0.8 - 0.4);
    float ph = fract(U * 2.0 + hash21(vec2(fi * 2.3, 9.1 + p_phase)));
    float rr = length(uv - ic);
    float rad = ph * 0.62;
    float w = 0.055 * (1.0 - ph) + 0.012;
    rings = max(rings, stroke(rr - rad, w) * (1.0 - ph) * smoothstep(0.0, 0.12, ph));
  }
  vec3 body = mix(c0 * 0.42, c0, 0.40 + 0.45 * (1.0 - smoothstep(0.10, 0.85, r)));
  body = mix(body, c0 * 0.50, smoothstep(0.45, 0.95, r) * 0.32);
  body = mix(body, c1 * 0.45, smoothstep(0.74, 0.96, r) * 0.22);
  float rip = 0.5 + 0.5 * sin(r * 17.0 - U * 18.8495559 + p_phase + ang * 2.0);
  body = mix(body, c0, rip * 0.26 * p_ripple * (1.0 - r * 0.4));
  body = mix(body, c2, clamp(rings * p_ripple, 0.0, 1.0) * 0.9);
  // Lather gathered at the brim and spilling over the front lip.
  float brim = smoothstep(0.66, 0.93, r) * (0.45 + 0.55 * smoothstep(-0.55, 0.35, -uv.y));
  float froth = 0.5 + 0.5 * sin(ang * 11.0 + U * 12.566 + sin(ang * 5.0 - p_phase) * 1.6);
  float foamMask = clamp(brim * (0.40 + 0.60 * froth) * p_foam, 0.0, 1.0);
  body = mix(body, c2, foamMask * 0.88);
  // Bright meniscus along the front lip and a dark wet ring inside the rim.
  float men = smoothstep(0.78, 0.92, r) * (1.0 - smoothstep(-0.3, 0.35, uv.y));
  body = mix(body, c2, men * 0.55);
  float rim = (1.0 - smoothstep(0.80, 0.96, r)) * smoothstep(0.64, 0.90, r);
  body = mix(body, c0 * 0.48, rim * 0.45);
  return vec4(inked(body, d * 1.6), fillw(d, 0.28));
}`,
});

/**
 * A sheet of water pouring over a lip and arcing down in a curved fall: lit on one side, deep on the other, streaked
 * with flowing highlights and lather that gathers at the crest and tears along both edges. `arch` is how far the
 * stream travels across the quad (negative for a stream falling to the left), `sheet` its half-width, `wave` how
 * ragged its edges, `phase` turns the streaks. Colours: c0 lit water, c1 deep water, c2 foam and crest highlights.
 */
export const runoff = defineShape({
  name: 'runoff',
  about: 'A curved sheet of water pouring over a lip and falling with flowing streaks, lather at the crest and foamy torn edges.',
  params: { arch: 0.72, sheet: 0.26, wave: 0.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((0.92 - uv.y) / 1.86, 0.0, 1.0);
  float sgn = p_arch < 0.0 ? 1.0 : -1.0;
  float xc = sgn * (0.55 - abs(p_arch) * (1.0 - pow(1.0 - t, 1.8)));
  float w = p_sheet * (0.74 + 0.48 * t);
  w *= 1.0 + 0.10 * sin(t * 15.0 + p_wave * 6.283 + p_phase - U * 12.566)
           + 0.05 * sin(t * 27.0 - U * 18.849 + p_phase * 0.7);
  float dx = uv.x - xc;
  float d = max(max(abs(dx) - w, uv.y - 0.92), -uv.y - 0.94);
  float across = clamp(dx / max(w, 0.001), -1.0, 1.0);
  vec3 water = mix(c0 * 0.46, c0, 0.42 + 0.42 * (0.5 - 0.5 * across));
  water = mix(water, c1 * 0.55, smoothstep(0.10, 0.95, across) * 0.24);
  // Streaks flowing down the sheet.
  float streak = 0.5 + 0.5 * sin(t * 19.0 - U * 18.849 + across * 7.0 + p_phase
                  + 1.4 * sin(t * 6.0 + across * 3.0 - U * 6.283));
  water = mix(water, c2, streak * 0.34 * smoothstep(-0.3, 0.9, across));
  water = mix(water, c0, smoothstep(0.55, 0.95, streak) * 0.28);
  // Lather at the lip and torn foam along the edges.
  float foamWave = 0.5 + 0.5 * sin(t * 32.0 - U * 25.133 + p_phase * 1.4);
  float edgeFoam = smoothstep(0.50, 1.0, abs(across)) * (0.45 + 0.55 * foamWave);
  float crest = smoothstep(0.58, 0.80, uv.y);
  float foam = clamp(smoothstep(0.30, 0.90, edgeFoam) * 0.82 + crest * (0.52 + 0.35 * foamWave), 0.0, 1.0);
  water = mix(water, c2, foam * 0.90);
  water = mix(water, c0, crest * 0.14);
  water *= 1.0 - 0.16 * smoothstep(0.60, 1.0, abs(across)) * (1.0 - smoothstep(0.55, 1.0, abs(across)));
  return vec4(inked(water, d * 1.5), fillw(d, 0.30));
}`,
});

/**
 * A shallow puddle spread on the ground: deep at its irregular lobed edge, pale and swelling in the middle, ringed
 * with lather and dimpled by expanding raindrop rings. `phase` turns the lobes and rings, `ripple` how strong the
 * rings are, `foam` the lather about the rim and `lobes` the number of lobes on the edge. Colours: c0 shallow water,
 * c1 deep edge, c2 crests and foam.
 */
export const puddle = defineShape({
  name: 'puddle',
  about: 'A shallow lobed puddle on the ground with a foamy rim and expanding raindrop rings.',
  params: { phase: 0, ripple: 1, foam: 0.7, lobes: 3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.0001);
  float edge = 0.86 + 0.05 * sin(ang * p_lobes + p_phase) + 0.022 * sin(ang * (p_lobes * 2.0 + 1.0) - p_phase * 1.7);
  float d = r - edge;
  float rn = r / max(edge, 0.01);
  vec3 body = mix(c0, c0 * 0.50, smoothstep(0.10, 0.95, rn) * 0.82);
  body = mix(body, c1 * 0.58, smoothstep(0.35, 0.98, rn) * 0.26);
  body = mix(body, c0, 0.22 * (0.5 + 0.5 * sin(r * 9.0 - U * 12.566 + p_phase)));
  float swell = 0.5 + 0.5 * sin(r * 13.0 - U * 18.849 + ang * 2.0 + p_phase * 2.0);
  body = mix(body, c0, swell * 0.18 * p_ripple);
  // Raindrop rings expanding and fading.
  float rings = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 ic = vec2(hash21(vec2(fi * 4.1, 1.7 + p_phase)) * 1.10 - 0.55, hash21(vec2(fi * 2.9, 6.3 + p_phase)) * 0.90 - 0.45);
    float ph = fract(U * 2.0 + hash21(vec2(fi * 3.7, 8.9 + p_phase)));
    float rr = length(uv - ic);
    float rad = ph * 0.50;
    float w = 0.05 * (1.0 - ph) + 0.012;
    rings = max(rings, stroke(rr - rad, w) * (1.0 - ph) * smoothstep(0.0, 0.1, ph));
  }
  body = mix(body, c2, clamp(rings * p_ripple, 0.0, 1.0) * 0.9);
  // Lather ring about the rim.
  float rim = smoothstep(0.58, 0.98, rn);
  float froth = 0.5 + 0.5 * sin(ang * 9.0 + U * 12.566 + p_phase * 3.0) * sin(ang * 4.0 - p_phase);
  body = mix(body, c2, clamp(rim * (0.42 + 0.58 * froth) * p_foam, 0.0, 1.0) * 0.85);
  body = mix(body, c1 * 0.48, smoothstep(0.88, 1.0, rn) * 0.5);
  return vec4(inked(body, d * 1.5), fillw(d, 0.35));
}`,
});

/**
 * A swarm of wriggling mosquito larvae in one quad, each with a rounded head, mouth brushes, two eye dots, a broad
 * thorax, a tapered seven-segment abdomen that curls and wriggles, and a tail siphon. In cluster mode (`mode` 0)
 * `count` larvae (up to 8) sit seeded inside the ellipse `SIZE` minus a body margin, each at a seeded angle, with
 * `spread` shrinking the ellipse they occupy. In fall mode (`mode` 1) they slide down the runoff centerline, whose
 * offset is `arch`, two falls per layer, shrinking away at the lip and the puddle. `size` is the body half-size in
 * units, `wiggle` and `flick` set the wriggle, `seed` turns the pattern and `bloom` adds a soft theme glow. Colours:
 * c0 body, c1 head, brushes and sheen, c2 grooves, siphon and eyes.
 */
export const larvaSwarm = defineShape({
  name: 'larva-swarm',
  about: 'A swarm of up to eight wriggling mosquito larvae in one quad, either clustered in an ellipse or falling in a stream.',
  params: { count: 4, seed: 0, spread: 0.76, size: 0.22, wiggle: 0.5, flick: 0.3, arch: 0.72, mode: 0, bloom: 1 },
  glsl: `float swarmSpine(float q, float id) {
  float hh = hash21(vec2(id * 3.13 + 1.7, p_seed * 7.0 + 3.1));
  float amp = (0.07 + 0.34 * p_wiggle) * (0.10 + 0.90 * clamp(q, 0.0, 1.0));
  float beats = 2.0 + mod(id, 2.0);
  float fast = 6.0 + 2.0 * mod(id, 3.0);
  float ph = p_seed * 6.2831853 + id * 2.17;
  float w1 = 6.2831853 * beats * U + q * 4.2 + ph;
  float w2 = 6.2831853 * fast * U + q * 8.4 + ph * 2.0;
  return (0.20 + 0.25 * hh) * q * q * 0.9 + amp * (0.72 * sin(w1) + 0.45 * p_flick * sin(w2));
}
float swarmEll(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 0.0001);
}
float swarmCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  return length(p - (a + ab * t)) - mix(ra, rb, t);
}
vec2 swarmHead(float id) { return vec2(0.58, swarmSpine(0.12, id)); }
vec2 swarmThorax(float id) { return vec2(0.30, swarmSpine(0.27, id)); }
float swarmDist(vec2 q, float id) {
  float gq = (0.76 - q.x) / 1.56;
  float uy = q.y - swarmSpine(gq, id);
  float s = clamp((gq - 0.36) / 0.59, 0.0, 1.0);
  float width = mix(0.175, 0.060, s) * (1.0 + 0.07 * cos(s * 39.4784176));
  float dAbd = max(abs(uy) - width, max(0.36 - gq, gq - 0.95) * 1.56);
  float xEnd = 0.76 - 0.95 * 1.56;
  float yEnd = swarmSpine(0.95, id);
  dAbd = min(dAbd, length(vec2(q.x - xEnd, q.y - yEnd)) - 0.060);
  float dThor = swarmEll(q - swarmThorax(id), vec2(0.250, 0.210));
  float dHead = swarmEll(q - swarmHead(id), vec2(0.200, 0.165));
  float yF = swarmSpine(0.05, id);
  vec2 brL = vec2(0.83, yF + 0.185);
  vec2 brR = vec2(0.83, yF - 0.185);
  float dBr = min(swarmCap(q, vec2(0.74, yF + 0.05), brL, 0.036, 0.022), swarmCap(q, vec2(0.74, yF - 0.05), brR, 0.036, 0.022));
  dBr = min(dBr, min(length(q - brL) - 0.052, length(q - brR) - 0.052));
  vec2 spA = vec2(xEnd + 0.03, yEnd);
  vec2 spB = vec2(-0.80, yEnd + 0.13);
  float dSip = min(swarmCap(q, spA, spB, 0.056, 0.042), length(q - spB) - 0.056);
  return min(min(dAbd, min(dThor, dHead)), min(dBr, dSip));
}
vec3 swarmColour(vec2 q, float id) {
  float gq = (0.76 - q.x) / 1.56;
  float yc = swarmSpine(gq, id);
  float uy = q.y - yc;
  float s = clamp((gq - 0.36) / 0.59, 0.0, 1.0);
  float width = mix(0.175, 0.060, s) * (1.0 + 0.07 * cos(s * 39.4784176));
  float dAbd = max(abs(uy) - width, max(0.36 - gq, gq - 0.95) * 1.56);
  float xEnd = 0.76 - 0.95 * 1.56;
  float yEnd = swarmSpine(0.95, id);
  dAbd = min(dAbd, length(vec2(q.x - xEnd, q.y - yEnd)) - 0.060);
  vec2 tc = swarmThorax(id);
  vec2 hc = swarmHead(id);
  float dThor = swarmEll(q - tc, vec2(0.250, 0.210));
  float dHead = swarmEll(q - hc, vec2(0.200, 0.165));
  float yF = swarmSpine(0.05, id);
  vec2 brL = vec2(0.83, yF + 0.185);
  vec2 brR = vec2(0.83, yF - 0.185);
  float dBr = min(swarmCap(q, vec2(0.74, yF + 0.05), brL, 0.036, 0.022), swarmCap(q, vec2(0.74, yF - 0.05), brR, 0.036, 0.022));
  dBr = min(dBr, min(length(q - brL) - 0.052, length(q - brR) - 0.052));
  vec2 spA = vec2(xEnd + 0.03, yEnd);
  vec2 spB = vec2(-0.80, yEnd + 0.13);
  float dSip = min(swarmCap(q, spA, spB, 0.056, 0.042), length(q - spB) - 0.056);
  vec2 eL = hc + vec2(0.055, 0.085);
  vec2 eR = hc + vec2(0.055, -0.085);
  float dEye = min(length((q - eL) * vec2(1.0, 1.25)) - 0.032, length((q - eR) * vec2(1.0, 1.25)) - 0.032);
  float groove = smoothstep(0.32, 0.46, abs(fract(s * 7.0 + 0.5) - 0.5));
  vec3 abdCol = mix(c0, c2, groove * 0.90);
  float sheen = 1.0 - smoothstep(0.006, 0.030, abs(uy + width * 0.30));
  abdCol = mix(abdCol, c1, sheen * 0.32);
  vec3 thorCol = mix(c0, c1, smoothstep(0.02, 0.13, q.y - tc.y) * 0.32);
  thorCol = mix(thorCol, c2, smoothstep(0.02, 0.15, -(q.y - tc.y)) * 0.55);
  vec3 headCol = mix(c0, c1, 0.42);
  vec3 col = dAbd <= min(dHead, dThor) ? abdCol : (dHead <= dThor ? headCol : thorCol);
  col = mix(col, c1, fillw(dBr, 0.07));
  col = mix(col, c2, fillw(dSip, 0.07));
  col = mix(col, c2 * 0.35, fillw(dEye, 0.05));
  return col;
}
vec4 shape(vec2 uv) {
  vec2 wp = uv * SIZE;
  float cnt = clamp(floor(p_count + 0.5), 0.0, 8.0);
  float bestDist = 1e9;
  float bestId = -1.0;
  float bestLocalD = 1e9;
  vec2 bestQ = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < cnt) {
      vec2 cw = vec2(0.0);
      float ang = 0.0;
      float sc = p_size;
      float ok = 1.0;
      float h1 = hash21(vec2(fi * 2.31 + 1.1, p_seed * 5.0 + 0.3));
      if (p_mode < 0.5) {
        float h2 = hash21(vec2(fi * 4.71 + 3.3, p_seed * 9.0 + 1.7));
        float h3 = hash21(vec2(fi * 1.93 + 5.5, p_seed * 13.0 + 2.9));
        sc = p_size * (0.84 + 0.22 * h1);
        vec2 safe = max(SIZE - vec2(1.15 * sc), vec2(0.0));
        float a = h2 * 6.2831853;
        float rf = sqrt(h3) * p_spread;
        cw = vec2(cos(a) * rf * safe.x, sin(a) * rf * safe.y);
        ang = (h1 - 0.5) * 3.2;
      } else {
        float ti = fract(U * 2.0 + fi / max(cnt, 1.0) + p_seed);
        float tt = clamp(ti, 0.0, 1.0);
        float sgn = p_arch < 0.0 ? 1.0 : -1.0;
        float xc = sgn * (0.55 - abs(p_arch) * (1.0 - pow(1.0 - tt, 1.8)));
        float yc = 0.92 - 1.86 * tt;
        float ddx = -sgn * abs(p_arch) * 1.8 * pow(max(0.0, 1.0 - tt), 0.8) * SIZE.x;
        float ddy = -1.86 * SIZE.y;
        ang = atan(ddy, ddx + 0.0001) + 0.35 * sin(6.2831853 * U * 2.0 + fi * 1.7);
        cw = vec2(xc, yc) * SIZE;
        sc = p_size * smoothstep(0.0, 0.08, ti) * (1.0 - smoothstep(0.90, 1.0, ti));
        if (sc < 0.0005) ok = 0.0;
      }
      if (ok > 0.5) {
        vec2 local = rot2(-ang) * (wp - cw) / sc;
        float dl = swarmDist(local, fi);
        float dw = dl * sc;
        if (dw < bestDist) { bestDist = dw; bestId = fi; bestLocalD = dl; bestQ = local; }
      }
    }
  }
  if (bestId < 0.0) return vec4(0.0);
  vec3 col = swarmColour(bestQ, bestId);
  col = inked(col, bestLocalD * 2.6);
  float cover = fillw(bestLocalD, 0.25);
  if (EDGE > 0.2) cover = max(cover, 0.13 * p_bloom * halo(max(bestLocalD, 0.0), 0.11));
  return vec4(col, cover);
}`,
});
