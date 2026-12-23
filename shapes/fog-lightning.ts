import { defineShape } from '../core/define.ts';

/**
 * The fog bank behind which lightning flashes. It is both the ordinary 2D fallback of the `fx.volume` fog box and
 * the direct shape the flat themes draw. Three ragged clefts sit where the strikes happen; they tear the bank open
 * and glow hot from behind as each beat lands.
 */
export const fogBank = defineShape({
  name: 'fog-bank',
  about: 'A billowing bank of ground fog with three torn clefts that light up from behind when lightning flashes.',
  params: {
    density: 1,
    phase: 0,
    drift: 0.5,
    fade: 1,
    gap: 0.19,
    gxA: -0.62,
    gxB: 0.58,
    gxC: 0.02,
    litA: 0,
    litB: 0,
    litC: 0,
  },
  thin: 'fade',
  glsl: `float bankLobe(vec2 q, vec2 c, vec2 r, float dissolve) {
  return (length((q - c) / r) - 1.0 + dissolve) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float litA = max(p_litA, 0.0);
  float litB = max(p_litB, 0.0);
  float litC = max(p_litC, 0.0);
  float wob = 0.05 * sin(uv.y * 6.5 + p_phase * 8.0);
  if (EDGE < 0.2) {
    // Flat styles: a row of overlapping cel-shaded fog billows resting on the ground.
    float sway = 0.05 * sin(p_phase * 6.2831853 + T * p_drift * 1.1);
    vec2 xy = vec2(uv.x - sway, uv.y);
    float f = 0.82 + 0.24 * clamp(p_density, 0.4, 1.8);
    float dissolve = (1.0 - clamp(p_fade, 0.0, 1.0)) * 1.5;
    float d = 9.0;
    // Wide rolling base bank.
    d = min(d, bankLobe(xy, vec2(0.0, -1.0 + 0.30 * f), vec2(0.96 * f, 0.19 * f + 0.06), dissolve));
    // Middle row of overlapping billows.
    d = min(d, bankLobe(xy, vec2(-0.72, -1.0 + 0.50 * f), vec2(0.30 * f, 0.28 * f + 0.07), dissolve));
    d = min(d, bankLobe(xy, vec2(-0.34, -1.0 + 0.56 * f), vec2(0.32 * f, 0.32 * f + 0.07), dissolve));
    d = min(d, bankLobe(xy, vec2(0.06, -1.0 + 0.57 * f), vec2(0.31 * f, 0.33 * f + 0.07), dissolve));
    d = min(d, bankLobe(xy, vec2(0.44, -1.0 + 0.55 * f), vec2(0.32 * f, 0.31 * f + 0.07), dissolve));
    d = min(d, bankLobe(xy, vec2(0.78, -1.0 + 0.49 * f), vec2(0.29 * f, 0.27 * f + 0.07), dissolve));
    // Crown of smaller puffs on top.
    d = min(d, bankLobe(xy, vec2(-0.54, -1.0 + 0.68 * f), vec2(0.24 * f, 0.26 * f + 0.06), dissolve));
    d = min(d, bankLobe(xy, vec2(-0.10, -1.0 + 0.74 * f), vec2(0.26 * f, 0.28 * f + 0.06), dissolve));
    d = min(d, bankLobe(xy, vec2(0.36, -1.0 + 0.70 * f), vec2(0.25 * f, 0.26 * f + 0.06), dissolve));
    d = min(d, bankLobe(xy, vec2(0.70, -1.0 + 0.62 * f), vec2(0.22 * f, 0.22 * f + 0.06), dissolve));
    d += 0.030 * (fbm(vec2(uv.x * 4.5 + p_phase * 5.0, uv.y * 4.5)) - 0.5);
    // Three torn V-shaped clefts above the low base band.
    float cutY = uv.y + 0.50;
    float taper = 0.30 + 0.70 * clamp((uv.y + 0.50) / 1.0, 0.0, 1.0);
    float hw = p_gap * taper * 0.9;
    float dxA = abs(xy.x - p_gxA + wob);
    float dxB = abs(xy.x - p_gxB - wob * 0.8);
    float dxC = abs(xy.x - p_gxC + wob * 0.6);
    d = max(d, min(hw - dxA, cutY));
    d = max(d, min(hw - dxB, cutY));
    d = max(d, min(hw - dxC, cutY));
    // The bank has already shrunk inward through the dissolve in each lobe.
    float dd = d;
    // Backlight bleeding through the fog from each flash.
    float light = litA * exp(-((uv.x - p_gxA) * (uv.x - p_gxA)) / 0.20)
                + litB * exp(-((uv.x - p_gxB) * (uv.x - p_gxB)) / 0.20)
                + litC * exp(-((uv.x - p_gxC) * (uv.x - p_gxC)) / 0.20);
    float rim = 0.0;
    rim = max(rim, litA * (1.0 - smoothstep(0.0, hw * 2.1, dxA)));
    rim = max(rim, litB * (1.0 - smoothstep(0.0, hw * 2.1, dxB)));
    rim = max(rim, litC * (1.0 - smoothstep(0.0, hw * 2.1, dxC)));
    rim *= step(-0.62, uv.y);
    float under = 1.0 - smoothstep(-0.82, -0.58, uv.y);
    float crest = smoothstep(-0.10, 0.14, uv.y + 0.10 * (fbm(xy * 3.4 + vec2(p_phase * 3.0, 1.7)) - 0.5) * 2.0);
    vec3 col = mix(c1, c0, under);
    col = mix(col, c2, clamp(crest * 0.55 + light * (0.45 + 0.55 * crest) + rim * 0.9, 0.0, 1.0));
    float cover = fillw(dd, 0.26) * step(0.015, p_fade);
    return vec4(inked(col, dd), cover);
  }
  // Soft styles: layered billows of translucent mist drifting across the frame.
  float scroll = p_drift * T * 0.20 + p_phase * 5.3;
  vec2 q = vec2(uv.x * 2.1 + scroll, uv.y * 2.4 + p_phase * 2.1);
  float n1 = fbm(q);
  float n2 = fbm(q * 2.2 + vec2(3.7, -1.4));
  float n3 = fbm(q * 4.3 + vec2(-2.1, 4.6));
  float billow = n1 * 0.55 + n2 * 0.30 + n3 * 0.15;
  float top = 0.56 + 0.56 * billow - 0.13 * uv.x * uv.x + 0.05 * sin(uv.x * 3.2 + p_phase * 6.0);
  float gy = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float body = smoothstep(top + 0.12, top - 0.26, gy);
  float side = (1.0 - smoothstep(0.72, 1.02, abs(uv.x) + 0.14 * (n2 - 0.5)));
  float base = smoothstep(-0.01, 0.08, gy);
  float wob2 = 0.06 * sin(uv.y * 6.0 + p_phase * 8.0) + 0.05 * (n2 - 0.5);
  float adxA = abs(uv.x - p_gxA + wob2);
  float adxB = abs(uv.x - p_gxB - wob2 * 0.8);
  float adxC = abs(uv.x - p_gxC + wob2 * 0.6);
  float openY = smoothstep(0.02, 0.16, gy) * (1.0 - smoothstep(0.68, 1.06, gy));
  float taper = 0.42 + 0.58 * smoothstep(0.04, 0.62, gy);
  float hw = p_gap * taper;
  float cA = (1.0 - smoothstep(hw * 0.35, hw, adxA)) * openY;
  float cB = (1.0 - smoothstep(hw * 0.35, hw, adxB)) * openY;
  float cC = (1.0 - smoothstep(hw * 0.35, hw, adxC)) * openY;
  float cleft = max(cA, max(cB, cC));
  float gA = exp(-((uv.x - p_gxA) * (uv.x - p_gxA)) / 0.17) * litA;
  float gB = exp(-((uv.x - p_gxB) * (uv.x - p_gxB)) / 0.17) * litB;
  float gC = exp(-((uv.x - p_gxC) * (uv.x - p_gxC)) / 0.17) * litC;
  float lit = gA + gB + gC;
  float rim = max(litA * (1.0 - smoothstep(0.0, hw * 2.2, adxA)),
              max(litB * (1.0 - smoothstep(0.0, hw * 2.2, adxB)),
                  litC * (1.0 - smoothstep(0.0, hw * 2.2, adxC)))) * openY;
  float dens = body * side * base * (0.58 + 0.60 * billow);
  dens *= 1.0 - 0.95 * cleft;
  float fogLevel = clamp(dens * (0.68 + 0.40 * clamp(p_density, 0.3, 2.0)), 0.0, 0.92);
  fogLevel *= clamp(p_fade, 0.0, 1.0);
  float shade = clamp(0.02 + 0.30 * billow + 0.16 * (1.0 - gy) * body, 0.0, 1.0);
  vec3 col = mix(c0, c1, shade);
  float glow = clamp(lit * (0.55 + 0.90 * billow + 0.60 * body) + rim * 1.25, 0.0, 1.5);
  col = mix(col, c2, clamp(glow, 0.0, 1.0));
  return vec4(col, clamp(fogLevel * (0.80 + 0.34 * min(glow, 1.2)), 0.0, 0.94));
}`,
});

/**
 * A jagged lightning channel with two forked branches. Drawn behind the fog: its hot core shows through the clefts
 * while the fog veils its outer haze.
 */
export const fogBolt = defineShape({
  name: 'fog-bolt',
  about: 'A jagged forked lightning channel with a hot core and soft haze, growing downward as it strikes.',
  params: { width: 0.075, jag: 0.6, reach: 1, forks: 2, tilt: 0 },
  thin: 'width',
  glsl: `float boltSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec2 boltNode(float i, float jag, float tilt) {
  float t = i / 6.0;
  float y = mix(0.80, -0.80, t);
  float s = floor(PLAY * 97.0 + 3.0);
  float k1 = hash21(vec2(i + 1.0, s + 1.7)) - 0.5;
  float k2 = hash21(vec2(i + 9.0, s + 6.3)) - 0.5;
  float env = sin(3.14159265 * t);
  float x = mix(tilt, -tilt * 0.4, t) + (k1 * 0.58 + k2 * 0.10) * jag * env;
  return vec2(x, y);
}
vec4 shape(vec2 uv) {
  float jag = clamp(p_jag, 0.0, 1.0);
  float tilt = p_tilt;
  float dMain = 9.0;
  float along = 0.0;
  vec2 p0 = boltNode(0.0, jag, tilt);
  for (int i = 1; i <= 6; ++i) {
    float fi = float(i);
    vec2 p1 = boltNode(fi, jag, tilt);
    float dd = boltSeg(uv, p0, p1);
    vec2 ba = p1 - p0;
    float h = clamp(dot(uv - p0, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
    if (dd < dMain) {
      dMain = dd;
      along = (fi - 1.0 + h) / 6.0;
    }
    p0 = p1;
  }
  float dBr1 = 9.0;
  float aBr1 = 0.0;
  vec2 pa = boltNode(2.0, jag, tilt);
  vec2 dir1 = normalize(vec2(0.52, -0.86));
  for (int i = 1; i <= 3; ++i) {
    float fi = float(i);
    float s = floor(PLAY * 91.0 + 7.0);
    float k = hash21(vec2(fi + 3.0, s + 2.2)) - 0.5;
    vec2 nb = pa + dir1 * 0.17 + vec2(k * 0.10 * jag, -0.04);
    float dd = boltSeg(uv, pa, nb);
    if (dd < dBr1) { dBr1 = dd; aBr1 = fi / 3.0; }
    pa = nb;
  }
  float dBr2 = 9.0;
  float aBr2 = 0.0;
  pa = boltNode(4.0, jag, tilt);
  vec2 dir2 = normalize(vec2(-0.56, -0.83));
  for (int i = 1; i <= 3; ++i) {
    float fi = float(i);
    float s = floor(PLAY * 83.0 + 5.0);
    float k = hash21(vec2(fi + 13.0, s + 4.6)) - 0.5;
    vec2 nb = pa + dir2 * 0.16 + vec2(k * 0.10 * jag, -0.04);
    float dd = boltSeg(uv, pa, nb);
    if (dd < dBr2) { dBr2 = dd; aBr2 = fi / 3.0; }
    pa = nb;
  }
  float wMain = p_width * (1.0 - 0.45 * along) * (0.82 + 0.34 * sin(3.14159265 * clamp(along, 0.0, 1.0)));
  float f1 = clamp(p_forks, 0.0, 1.0);
  float f2 = clamp(p_forks - 1.0, 0.0, 1.0);
  float wBr1 = p_width * 0.58 * (1.0 - 0.45 * aBr1);
  float wBr2 = p_width * 0.54 * (1.0 - 0.45 * aBr2);
  float dm = dMain - wMain * 0.5;
  float db1 = dBr1 - wBr1 * 0.5 + (1.0 - f1) * 2.5;
  float db2 = dBr2 - wBr2 * 0.5 + (1.0 - f2) * 2.5;
  float d = min(dm, min(db1, db2));
  float yCut = mix(0.80, -0.80, clamp(p_reach, 0.0, 1.0));
  float mask = smoothstep(yCut - 0.14, yCut + 0.05, uv.y);
  float edge = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float vis = mask * edge;
  if (EDGE < 0.2) {
    float core = fillw(d, 0.24) * vis;
    float rim = fillw(d - p_width * 1.15, 0.24) * vis;
    vec3 col = mix(c1, c0, core);
    return vec4(col, max(core, rim));
  }
  float body = 1.0 - smoothstep(-p_width * 0.35, p_width * 0.55, d);
  float halo = exp(-max(d, 0.0) / (p_width * 3.2 + 0.012));
  float a = clamp(body + 0.55 * halo * (1.0 - 0.35 * body), 0.0, 1.0) * vis;
  vec3 col = mix(c2, c1, clamp(halo, 0.0, 1.0));
  col = mix(col, c0, body);
  return vec4(col, a);
}`,
});

/**
 * Storm light and wet mist sheen on the ground beneath the fog: three pools that brighten and fade with the three
 * flashes, so the floor under the fog catches every beat.
 */
export const fogGround = defineShape({
  name: 'fog-ground',
  about: 'Three pools of storm light and wet mist sheen on the ground beneath the fog, pulsing with each flash.',
  params: {
    litA: 0,
    litB: 0,
    litC: 0,
    gxA: -0.62,
    gxB: 0.58,
    gxC: 0.02,
    phase: 0,
    pool: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float litA = max(p_litA, 0.0);
  float litB = max(p_litB, 0.0);
  float litC = max(p_litC, 0.0);
  float r = 0.36 + 0.16 * p_pool;
  float total = 0.0;
  float hot = 0.0;
  float sd = 9.0;
  for (int i = 0; i < 3; ++i) {
    float g = i == 0 ? p_gxA : (i == 1 ? p_gxB : p_gxC);
    float l = i == 0 ? litA : (i == 1 ? litB : litC);
    float dx = (uv.x - g) / r;
    float dy = (uv.y + 0.10) / 0.48;
    float rr = dx * dx + dy * dy;
    float w = exp(-rr * 2.2);
    float cw = exp(-rr * 8.5);
    total += w * l;
    hot += cw * l;
    float scale = 0.56 + 0.36 * clamp(l, 0.0, 1.2);
    float poolSd = (sqrt(rr) - scale) * r;
    // Each pool only exists while its own flash lights it.
    sd = min(sd, poolSd + (1.0 - step(0.06, l)) * 4.0);
  }
  float sheen = 0.65 + 0.35 * vnoise(vec2(uv.x * 6.5 + p_phase * 5.0, uv.y * 10.0 - T * 0.7));
  if (EDGE < 0.2) {
    float cover = fillw(sd, 0.26);
    vec3 col = mix(c1, c0, clamp(hot * 1.1, 0.0, 1.0));
    col = mix(col, c2, clamp((total - hot) * 0.55, 0.0, 1.0));
    return vec4(inked(col, sd), cover);
  }
  float a = clamp((total * 0.85 + hot * 0.75) * sheen, 0.0, 1.0) * 0.95;
  vec3 col = mix(c2, c1, clamp(total * 1.15, 0.0, 1.0));
  col = mix(col, c0, clamp(hot * 1.2, 0.0, 1.0));
  return vec4(col, a);
}`,
});
