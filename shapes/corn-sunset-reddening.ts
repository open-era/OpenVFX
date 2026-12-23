import { defineShape } from '../core/define.ts';

// The low sunset sun behind the corn rows: a hot disc, a broad warm halo, a fan of tapering rays and two thin
// cloud bands. It deepens from gold toward red as p_red rises and sinks a little as p_sink rises.
export const cornSun = defineShape({
  name: 'corn-sunset-sun',
  about: 'A low sunset sun with a broad warm halo, a fan of soft rays and thin drifting cloud bands, deepening from gold to red.',
  params: { red: 0, sink: 0.2, rays: 6, open: 0.8, glow: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  vec2 c = vec2(0.0, 0.16 - 0.44 * p_sink);
  vec2 v = uv - c;
  float r = length(v);
  float rad = 0.30 + 0.035 * p_open;
  float dDisc = r - rad;
  // Two thin cloud bands drifting across the disc.
  float drift = 0.09 * sin(6.2831853 * U + p_phase) + 0.07 * U;
  float stripe = abs(uv.y - 0.02 - 0.018 * uv.x) - 0.018 * (0.72 - uv.x * 0.7 - drift);
  float low = abs(uv.y + 0.14 - 0.012 * uv.x) - 0.013 * (0.8 + uv.x * 0.5 - drift * 0.7);
  float cloud = min(stripe, low);
  dDisc = max(dDisc, -cloud);
  float edgeLimit = max(abs(uv.x), abs(uv.y)) - 0.95;
  dDisc = max(dDisc, edgeLimit);
  // A fan of tapering rays rising behind the disc.
  float ang = atan(v.x, max(v.y, 0.0005));
  float n = max(1.0, floor(p_rays + 0.5));
  float span = 0.85;
  float t = (ang / span + 1.0) * 0.5;
  float cell = floor(t * n);
  float f = fract(t * n) - 0.5;
  float h1 = hash21(vec2(cell + 3.0, fract(PLAY * 0.73) * 31.0 + 2.0));
  float h2 = hash21(vec2(cell + 9.0, fract(PLAY * 0.41) * 53.0 + 4.0));
  float bow = 0.10 * sin(6.2831853 * U + p_phase + h1 * 6.2831853);
  float ff = f + bow * (r - 0.15);
  float hw = 0.20 + 0.10 * h1;
  float rc = max(r, 0.03);
  float dAng = (abs(ff) - hw) * span / n * rc;
  float r1 = min(0.84, (0.54 + 0.20 * h2) * (0.55 + 0.60 * p_open));
  float dRay = max(max(dAng, 0.20 - r), r - r1);
  dRay = max(dRay, (abs(ang) - span) * rc * 0.9);
  dRay = max(dRay, edgeLimit);
  float inRay = ang < span ? fillw(dRay, 0.2) : 0.0;
  float inDisc = fillw(dDisc, 0.22);
  vec3 warm = mix(c0, c2, clamp(p_red, 0.0, 1.0));
  float heat = smoothstep(rad, rad * 0.15, r);
  vec3 discCol = mix(warm, c1, 0.42 + 0.55 * heat);
  vec3 glowCol = mix(warm, c1, 0.20 + 0.28 * p_red);
  if (soft > 0.5) {
    float haloA = halo(max(r - rad * 0.72, 0.0), 0.78 + 0.28 * p_glow) * (0.45 + 0.28 * p_glow);
    float rayA = halo(max(dRay, 0.0), 0.16) * (0.42 + 0.40 * h2) * (1.0 - smoothstep(0.84, 0.98, r));
    float a = max(max(inDisc, inRay * 0.5), max(haloA * 0.72, rayA * 0.75)) * smoothstep(0.0, 0.05, -edgeLimit);
    vec3 rgb = mix(glowCol, discCol, inDisc);
    rgb = mix(rgb, glowCol, clamp((1.0 - inDisc) * 0.35, 0.0, 1.0));
    return vec4(rgb, clamp(a, 0.0, 1.0));
  }
  // Flat styles: solid disc, hard rays and one solid halo ring, no see-through paint.
  float ringD = abs(r - (rad + 0.22)) - 0.12;
  ringD = max(ringD, edgeLimit);
  float ringA = fillw(ringD, 0.35);
  float aFlat = max(inDisc, max(inRay, ringA));
  vec3 flatCol = mix(glowCol, discCol, max(inDisc, inRay * 0.5));
  return vec4(inked(flatCol, min(dDisc, min(dRay, ringD)) * 1.3), aFlat);
}`,
});

// A row of standing corn: tall jointed stalks with broad arched strap leaves, a husked ear with a silk tuft on each
// stalk and a small tassel at the top. Local uv spans -1..1; p = (q.x, q.y - p_hh * 0.14) measures from the soil,
// and every part scales with p_hh / 1.2 so the row fits inside its quad at every height. p_lit is how much sunset
// light arrives; p_red deepens that light from gold to red.
export const cornRow = defineShape({
  name: 'corn-sunset-row',
  about: 'A row of standing corn stalks with arching strap leaves, husked ears, silk tufts and tassels, catching low sunset light.',
  params: { stalks: 6, w: 2.5, hh: 1.0, spread: 0.42, sway: 0.1, red: 0, lit: 1, sun: 0.35, phase: 0, grain: 0 },
  glsl: `vec2 leafField(vec2 p, float jx, float jy, float side, float reach, float rise, float droop, float width, float sunDir) {
  float outX = (p.x - jx) * side;
  float s = clamp(outX / max(reach, 0.01), 0.0, 1.0);
  float vc = rise * (s - 0.5 * s * s) - droop * s * s;
  float dv = rise * (1.0 - s) - 2.0 * droop * s;
  float du = reach * (0.72 + 0.56 * s);
  float slope = dv / max(du, 0.0001);
  float dist = abs(p.y - jy - vc) / sqrt(1.0 + slope * slope);
  float wl = width * pow(max(sin(3.141593 * pow(s, 0.62)), 0.0), 0.72) * (1.0 - 0.22 * s);
  float d = max(dist - wl, max(-outX, outX - reach) * 0.85);
  float lit = smoothstep(-0.55, 0.95, side * sunDir * (0.30 + 0.70 * s) + 0.28 * (p.y - jy - vc) / max(wl + 0.01, 0.012));
  return vec2(d, clamp(lit, 0.0, 1.0));
}
vec2 spikeField(vec2 p, float px, float py, float ux, float uy, float len, float width) {
  vec2 rel = p - vec2(px, py);
  float along = rel.x * ux + rel.y * uy;
  float across = rel.x * (-uy) + rel.y * ux;
  float s = clamp(along / max(len, 0.01), 0.0, 1.0);
  float w = width * (1.0 - 0.85 * s);
  float d = max(abs(across) - w, max(-along, along - len) * 0.8);
  return vec2(d, s);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_w, (uv.y + 1.0) * p_hh);
  float sc = p_hh / 1.2;
  vec2 p = vec2(q.x, q.y - 0.14 * p_hh);
  float border = max(abs(uv.x) - 0.89, abs(uv.y) - 0.89) * max(p_w, p_hh);
  float n = max(1.0, floor(p_stalks + 0.5));
  float sunDir = clamp(p_sun, -1.0, 1.0);
  float grainM = mod(p_grain, 29.0);
  float dAll = 1000.0;
  float litAll = 0.5;
  float hotAll = 0.0;
  float seedA = fract(PLAY * 0.71 + grainM * 0.137 + 0.31);
  float seedB = fract(PLAY * 0.53 + grainM * 0.211 + 0.67);
  float gust = 0.55 * sin(6.2831853 * U + p_phase * 0.7) + 0.45 * sin(12.56637 * U + p_phase * 0.3 + 1.3);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
      float u = fi / max(n - 1.0, 1.0);
      float h1 = hash21(vec2(fi * 1.83 + 2.0, seedA * 17.0 + 1.0));
      float h2 = hash21(vec2(fi * 2.47 + 6.0, seedB * 23.0 + 3.0));
      float h3 = hash21(vec2(fi * 3.11 + 9.0, seedA * 31.0 + 7.0));
      float root = ((u * 2.0 - 1.0) * 0.80 + (h1 - 0.5) * 0.16) * p_w * p_spread;
      float topY = p_hh * (1.18 + 0.24 * h2);
      float lean = (h3 - 0.5) * p_w * 0.12 + root * 0.08;
      float wave = p_sway * (0.74 * sin(6.2831853 * U + p_phase + fi * 1.7) + 0.26 * gust) * (0.75 + 0.5 * h1);
      float t = clamp(p.y / topY, 0.0, 1.0);
      float cx = root + lean * pow(t, 1.7) + wave * pow(t, 2.0);
      float halfW = mix(0.090, 0.040, t) * (0.85 + 0.30 * h2) * sc;
      float dStalk = max(abs(p.x - cx) - halfW, max(-p.y, p.y - topY) * 0.85);
      float litStalk = smoothstep(-0.9, 0.9, ((p.x - cx) / max(halfW, 0.006)) * sunDir) * 0.75 + 0.25;
      float node = smoothstep(0.36, 0.5, abs(fract(p.y * 3.6 / max(sc, 0.3) + h1) - 0.5));
      float hotStalk = smoothstep(0.52, 1.0, litStalk) * 0.70 * (1.0 - 0.45 * node);
      float dNear = dStalk;
      float litNear = litStalk;
      float hotNear = hotStalk;

      // Four broad strap leaves springing from joints up the stalk.
      for (int k = 0; k < 4; k++) {
        float fk = float(k);
        float side = mod(fi + fk, 2.0) < 0.5 ? 1.0 : -1.0;
        float jy = topY * (0.16 + 0.18 * fk + 0.05 * h1);
        float tj = clamp(jy / topY, 0.0, 1.0);
        float jx = root + lean * pow(tj, 1.7) + wave * pow(tj, 2.0);
        float reach = (0.34 + 0.22 * h2) * (0.85 + 0.32 * h3) * (1.0 + 0.07 * (3.0 - fk)) * sc;
        float rise = 0.50 * reach + 0.09 * sc;
        float droop = 0.88 * rise;
        float width = 0.095 * (0.8 + 0.4 * h1) * sc;
        vec2 lf = leafField(p, jx, jy, side, reach, rise, droop, width, sunDir);
        if (lf.x < dNear) { dNear = lf.x; litNear = lf.y; hotNear = lf.y * 0.55; }
      }

      // One husked ear with a kernel pattern and a silk tuft, on alternate sides of the stalk.
      float eSide = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
      float ey = topY * (0.40 + 0.15 * h1);
      float te = clamp(ey / topY, 0.0, 1.0);
      float ex = root + lean * pow(te, 1.7) + wave * pow(te, 2.0) + eSide * 0.09 * sc;
      float cosA = 0.52;
      float sinA = 0.854;
      vec2 erel = vec2((p.x - ex) * eSide, p.y - ey);
      float along = erel.x * cosA + erel.y * sinA;
      float across = -erel.x * sinA + erel.y * cosA;
      float eRad = (0.26 + 0.06 * h2) * sc;
      float ewid = 0.10 * (0.85 + 0.3 * h3) * sc;
      float taper = 1.0 - 0.42 * clamp(along / eRad, 0.0, 1.0);
      float eVal = length(vec2(along / eRad, across / max(ewid * taper, 0.01))) - 1.0;
      float dEar = eVal * ewid * 0.75;
      float alongS = along - eRad;
      float sS = clamp(alongS / (0.15 * sc), 0.0, 1.0);
      float silkLine = abs(across - 0.012 * sc * sin(sS * 5.0 + fi)) - 0.014 * sc * (1.0 - 0.8 * sS);
      float dSilk = max(silkLine, max(-alongS, alongS - 0.15 * sc) * 0.7);
      float dEarAll = min(dEar, dSilk);
      float litEar = clamp(0.45 + 0.35 * eSide * sunDir + 0.25 * across / max(ewid, 0.01), 0.0, 1.0);
      float kern = 0.84 + 0.16 * smoothstep(0.35, 0.9, abs(sin((along * 46.0 + across * 20.0) / max(sc, 0.3))));
      if (dEarAll < dNear) {
        dNear = dEarAll;
        litNear = litEar;
        hotNear = dEar < dSilk ? (0.38 + 0.50 * kern) * (0.4 + 0.6 * litEar) : 0.34;
      }

      // Tassel: a small fan of three thin spikes at the very top.
      float tx = root + lean + wave;
      float ty = topY;
      float dTas = min(spikeField(p, tx, ty, 0.0, 1.0, (0.26 + 0.06 * h1) * sc, 0.024 * sc).x,
        min(spikeField(p, tx, ty, 0.42, 0.91, (0.22 + 0.05 * h2) * sc, 0.022 * sc).x,
            spikeField(p, tx, ty, -0.42, 0.91, (0.22 + 0.05 * h3) * sc, 0.022 * sc).x));
      if (dTas < dNear) { dNear = dTas; litNear = 0.75; hotNear = 0.72; }

      if (dNear < dAll) { dAll = dNear; litAll = litNear; hotAll = hotNear; }
    }
  }
  float lit = clamp(p_lit, 0.0, 1.0);
  float red = clamp(p_red, 0.0, 1.0);
  dAll = max(dAll, border);
  vec3 shade = mix(c0 * 0.40, c1 * 0.32, red);
  vec3 warm = mix(mix(c0, c2, 0.34), c1, red * 0.85);
  float light = clamp(lit * (0.50 + 0.58 * litAll), 0.0, 1.0);
  vec3 body = mix(shade, warm, light);
  body = mix(body, c2, clamp(light * (0.10 + 0.95 * hotAll), 0.0, 0.90));
  return vec4(inked(body, dAll * 0.85), fillw(dAll, 0.20));
}`,
});

// The sunset light pool and furrowed soil on the ground under the corn rows. Local uv spans -1..1 over the field
// patch; p_gap is the row spacing in uv.y so the furrow crests and the shadows line up with the standing rows.
export const cornGround = defineShape({
  name: 'corn-sunset-ground',
  about: 'A warm pool of sunset light over furrowed soil under the corn rows, deepening from gold to red.',
  params: { red: 0, lit: 1, sun: 0.35, gap: 0.607, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float z = uv.y;
  float lit = clamp(p_lit, 0.0, 1.0);
  float red = clamp(p_red, 0.0, 1.0);
  float gap = max(p_gap, 0.15);
  float grainM = mod(p_grain, 23.0);
  float snake = 0.05 * sin(x * 2.6 + grainM);
  float ridge = cos((z + snake) * 6.2831853 / gap);
  float crest = smoothstep(-0.55, 0.75, ridge);
  float soilNoise = vnoise(vec2(x * 7.0 + grainM, z * 9.0 - grainM));
  float detail = vnoise(vec2(x * 23.0 - grainM, z * 19.0 + grainM));
  float rough = fbm(vec2(x * 3.2 + grainM, z * 3.2 - grainM));
  float fieldD = length(vec2(x * 0.95, z * 0.98)) - 0.76 + 0.12 * (rough - 0.5);
  fieldD = max(fieldD, (max(abs(x), abs(z)) - 0.89) * 2.0);
  float inside = fillw(fieldD, 0.6);
  float sunSide = clamp(p_sun, -1.0, 1.0);
  float pool = (1.0 - smoothstep(0.05, 1.55, length(vec2((x - sunSide * 0.40) * 0.75, z * 0.9))));
  float warm = clamp(lit * (0.14 + 0.52 * pool), 0.0, 1.0);
  float straw = smoothstep(0.80, 0.93, vnoise(vec2(x * 46.0 - grainM, z * 38.0 + grainM)));
  vec3 soil = mix(c0, c1, 0.55) * (0.24 + 0.16 * crest + 0.16 * soilNoise);
  vec3 glowCol = mix(mix(c2, c0, 0.28), c1, red);
  vec3 litCol = glowCol * (0.70 + 0.30 * pool) * (0.86 + 0.12 * crest + 0.10 * detail);
  vec3 body = mix(soil, litCol, warm);
  body = mix(body, glowCol, smoothstep(0.82, 1.0, crest) * warm * 0.28);
  body = mix(body, mix(c2, c0, 0.3), straw * (0.35 + 0.45 * warm));
  return vec4(body, inside);
}`,
});
