import { defineShape } from '../core/index.ts';

// A fan of pointed leaves on a short stalk. Layer 0 paints the leaf bodies and veins, layer 1 paints the
// flickering rim along each leaf edge, layer 2 paints the twinkling star glints on those rims. All three
// share the same leaf geometry so the rims and glints stay registered with the edges.
export const leafFan = defineShape({
  name: 'leaf-fan',
  about: 'A fan of pointed leaves with flickering rims and star glints along their edges.',
  params: {
    leaves: 5,
    spread: 0.84,
    breadth: 0.17,
    arch: 0.14,
    edge: 0.05,
    cells: 6,
    power: 1,
    phase: 0,
    tempo: 3,
    glint: 0.9,
    layer: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float n = p_leaves;
  float crisp = step(EDGE, 0.2);
  float ew = max(p_edge, PIXEL * 0.9);
  vec3 rgb = vec3(0.0);
  float cover = 0.0;
  if (p_layer < 0.5) {
    float stalkD = max(abs(uv.x) - 0.034, max(-0.98 - uv.y, uv.y + 0.70));
    float stalk = fillw(stalkD, 0.14);
    rgb = mix(rgb, inked(mix(c1, c0, 0.32), stalkD), stalk);
    cover = max(cover, stalk);
  }
  vec2 root = vec2(0.0, -0.72);
  for (int i = 0; i < 7; ++i) {
    float j = float(i);
    float present = step(j + 0.5, n);
    float u = n > 1.5 ? (j / (n - 1.0)) * 2.0 - 1.0 : 0.0;
    float seedA = hash21(vec2(j + 3.0, PLAY * 19.0 + 2.0));
    float seedB = hash21(vec2(j + 11.0, PLAY * 7.0 + 5.0));
    float ang = 1.5707963 + p_spread * u + (seedA - 0.5) * 0.26;
    float L = (1.02 + 0.34 * (1.0 - abs(u))) * (0.92 + 0.16 * seedB);
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 perp = vec2(-dir.y, dir.x);
    vec2 v = uv - root;
    float along = dot(v, dir);
    float across = dot(v, perp);
    float t = clamp(along / max(L, 0.001), 0.0, 1.0);
    float bend = p_arch * (seedA * 2.0 - 1.0) * t * t * L;
    float y = across - bend;
    float w = p_breadth * L * pow(max(0.0, sin(3.14159265 * t)), 0.72) * (1.0 - 0.32 * t);
    float d = max(max(abs(y) - w, -along), along - L);
    if (p_layer < 0.5) {
      float mask = present * fillw(d, 0.22);
      float midN = abs(y) / max(w, 0.0005);
      float halfFace = smoothstep(-0.012, 0.012, y);
      float tipL = 0.3 + 0.7 * smoothstep(0.0, 0.9, t);
      vec3 leaf = mix(c1, c0, clamp(0.28 + 0.46 * tipL + 0.18 * halfFace, 0.0, 1.0));
      float rib = 1.0 - smoothstep(0.02, 0.10, midN);
      float sv = abs(fract(t * 4.2 + midN * 1.3 - 0.2) - 0.5);
      float veins = (1.0 - smoothstep(0.04, 0.12, sv)) * smoothstep(0.10, 0.26, midN) * (1.0 - smoothstep(0.86, 1.0, midN));
      leaf = mix(leaf, c2, 0.42 * max(rib, veins * 0.55));
      leaf = mix(leaf, c1, 0.35 * smoothstep(0.82, 1.0, midN));
      leaf *= 0.85;
      rgb = mix(rgb, inked(leaf, d), mask);
      cover = max(cover, mask);
    } else {
      float side = y >= 0.0 ? 1.0 : -1.0;
      float cc = t * p_cells + 0.5 * side + seedA * 2.0;
      float cell = floor(cc);
      float h = hash21(vec2(cell + j * 23.0 + side * 5.0, PLAY * 53.0 + 4.0));
      float wave = max(0.0, sin(p_phase * p_tempo * 2.0 + h * 6.2831853));
      float fast = max(0.0, sin(p_phase * p_tempo * 3.0 + h * 19.0 + 1.3));
      float pulse = max(0.9 * pow(wave, 1.7), 0.55 * pow(fast, 3.5));
      float amp = clamp(p_power, 0.0, 1.1);
      if (p_layer < 1.5) {
        float band = max(d, -d - ew);
        float em = present * fillw(band, ew);
        float lit = clamp(pulse * amp + 0.06, 0.0, 1.0);
        float covSoft = em * (0.24 + 0.76 * lit);
        float covFlat = em * step(0.18, lit);
        float cov = mix(covSoft, covFlat, crisp);
        vec3 rc = mix(c1, c2, 0.35 + 0.3 * sin(h * 12.0 + p_phase));
        rc = mix(rc, c0, clamp(pulse * 1.0, 0.0, 1.0));
        rgb = mix(rgb, rc, cov);
        cover = max(cover, cov);
      } else {
        float tc = clamp((cell + 0.5 - 0.5 * side - seedA * 2.0) / max(p_cells, 1.0), 0.0, 1.0);
        float bendC = p_arch * (seedA * 2.0 - 1.0) * tc * tc * L;
        float wC = p_breadth * L * pow(max(0.0, sin(3.14159265 * tc)), 0.72) * (1.0 - 0.32 * tc);
        vec2 spot = root + dir * (tc * L) + perp * (bendC + side * wC);
        vec2 off = uv - spot;
        float peak = clamp(pulse, 0.0, 1.0) * clamp(amp, 0.0, 1.0) * p_glint;
        float rad = max(0.09 * peak, PIXEL * 1.0);
        vec2 ao = abs(off);
        float core = length(off) - rad * 0.5;
        float armX = ao.y * 2.2 + ao.x - rad;
        float armY = ao.x * 2.2 + ao.y - rad;
        float dstar = min(core, min(armX, armY));
        float sm = present * fillw(dstar, 0.1) * step(0.08, peak);
        rgb = mix(rgb, mix(c2, c0, 0.7), sm);
        cover = max(cover, sm);
      }
    }
  }
  return vec4(rgb, cover);
}`,
});

// A small hanging lamp: cord, flared shade with a lit lower rim, and a bulb whose brightness follows `power`.
export const lampHood = defineShape({
  name: 'lamp-hood',
  about: 'A hanging lamp shade with a cord and a bright bulb that dims with lamp power.',
  params: { power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec3 rgb = vec3(0.0);
  float cover = 0.0;
  float power = clamp(p_power, 0.0, 1.0);
  float cordD = max(abs(uv.x) - 0.04, max(uv.y - 0.92, 0.38 - uv.y));
  float cord = fillw(cordD, 0.12);
  rgb = mix(rgb, inked(mix(c1, c2, 0.25), cordD), cord);
  cover = max(cover, cord);
  float t = clamp((0.46 - uv.y) / 0.38, 0.0, 1.0);
  float hw = mix(0.15, 0.58, t);
  float shadeD = max(abs(uv.x) - hw, max(uv.y - 0.46, 0.10 - uv.y));
  float shade = fillw(shadeD, 0.3);
  vec3 sc = mix(c1, c2, 0.18 + 0.32 * t);
  float rim = (1.0 - smoothstep(0.0, 0.08, uv.y - 0.10)) * smoothstep(0.12, 0.38, abs(uv.x));
  sc = mix(sc, c2, 0.45 * rim);
  sc = mix(sc, c0, 0.5 * rim * power);
  rgb = mix(rgb, inked(sc, shadeD), shade);
  cover = max(cover, shade);
  vec2 bc = vec2(0.0, 0.02);
  float bulbD = length(uv - bc) - 0.2;
  float bulb = fillw(bulbD, 0.2);
  vec3 bulbC = mix(c1, c0, clamp(0.25 + 0.75 * power, 0.0, 1.0));
  bulbC = mix(bulbC, c0, 0.35 * power);
  rgb = mix(rgb, inked(bulbC, bulbD), bulb);
  cover = max(cover, bulb);
  return vec4(rgb, cover);
}`,
});

// A soft cone of lamp light falling from the lamp onto the leaves. In flat themes its width follows the lamp
// power in crisp steps instead of a soft gradient.
export const lampBeam = defineShape({
  name: 'lamp-beam',
  about: 'A cone of light widening from the lamp down onto the leaves.',
  params: { power: 1, top: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  float yy = uv.y * 0.5 + 0.5;
  float crisp = step(EDGE, 0.2);
  float pw = clamp(p_power, 0.0, 1.0);
  float hw = mix(0.94, p_top, yy) * mix(0.55, 1.0, pw);
  float d = abs(uv.x) - hw;
  float fadeV = smoothstep(0.0, 0.16, yy) * (1.0 - smoothstep(0.84, 1.0, yy));
  float edge = 1.0 - smoothstep(-0.28, 0.0, d);
  float body = edge * fadeV * (0.35 + 0.5 * yy) * pw;
  float solid = step(d, 0.0) * step(0.015, yy) * (1.0 - step(0.96, yy));
  float cov = mix(body, solid, crisp);
  vec3 bc = mix(c1, c0, clamp(0.2 + 0.45 * yy * pw, 0.0, 1.0));
  return vec4(bc, cov);
}`,
});
