import { defineShape } from '../core/define.ts';

// One keyboard layout shared by its body, its lit key faces and the two wavefront bands. The key light is a
// function of layer time and distance from the struck key, so every pass sees the same dimming wave.
export const pianoKeyWave = defineShape({
  name: 'piano-key-dim-wave',
  about: 'A keyboard of ivory naturals and ebony accidentals, the lit faces of its keys, or the two wavefront bands spreading outward.',
  params: {
    mode: 0, keys: 7, strike: 3.5, hold: 0.11, wave: 0.52, fade: 0.3, far: 3, sharps: 0.58,
    gain: 1, sheen: 0.1, grain: 0.4,
  },
  glsl: `float boxS(vec2 p, vec2 b, float r) {
  vec2 v = abs(p) - b + r;
  return length(max(v, vec2(0.0))) + min(max(v.x, v.y), 0.0) - r;
}
float keyLight(float d) {
  float struck = step(d, 0.25);
  float arrival = p_hold + (d / max(p_far, 1.0)) * p_wave;
  float since = T - arrival;
  float dec = 1.0 - smoothstep(0.0, p_fade, since);
  float att = mix(smoothstep(0.0, 0.05, since), 1.0, struck);
  return att * dec;
}
vec4 shape(vec2 uv) {
  float kw = 1.80 / p_keys;
  float q = (uv.x + 0.90) / kw;
  float k = floor(q);
  float lx = (fract(q) - 0.5) * kw;
  float j = floor(q + 0.5);
  float bx = (q - j) * kw;
  float pat = mod(j - 1.0, 7.0);
  float ok = 1.0 - (step(1.5, pat) * step(pat, 2.5) + step(5.5, pat));
  float valid = ok * step(0.5, j) * step(j, p_keys - 0.5);
  float yMid = 0.01;
  float bBot = 0.92 - p_sharps * 1.82;
  float bd = boxS(vec2(uv.x, uv.y - yMid), vec2(0.955, 0.955), 0.055);
  float ka = boxS(vec2(uv.x, uv.y - yMid), vec2(0.90, 0.91), 0.02);
  float wf = max(boxS(vec2(lx, uv.y - yMid), vec2(0.5 * kw, 0.91), 0.02), ka);
  float bfGeo = boxS(vec2(bx, uv.y - (0.92 + bBot) * 0.5), vec2(0.31 * kw, (0.92 - bBot) * 0.5), 0.025);
  float bf = mix(1.0, bfGeo, valid);
  float wMask = fillw(wf, 0.05);
  float bMask = fillw(bf, 0.05);
  float edgeX = 0.5 * kw - abs(lx);
  float ty = clamp((uv.y + 0.90) / 1.82, 0.0, 1.0);

  if (p_mode < 0.5) {
    float seamW = max(0.004, PIXEL * 0.55);
    float gap = smoothstep(0.001, seamW, edgeX);
    float grain = 0.92 + 0.08 * hash21(vec2(k, floor(p_grain * 47.0)));
    vec3 lacquer = c1 * 0.17;
    vec3 ivory = mix(c0, c1, 0.20 + 0.26 * ty) * grain;
    ivory = mix(lacquer, ivory, gap);
    ivory = mix(ivory, c1, 0.18 * (1.0 - smoothstep(0.0, 0.05, edgeX)));
    float bevel = 1.0 - smoothstep(0.0, 0.045, edgeX);
    ivory = mix(ivory, c0, 0.16 * bevel);
    float shine = 1.0 - smoothstep(0.04, 0.24, abs(uv.y - 0.24 * uv.x + p_sheen));
    ivory *= 0.92 + 0.11 * shine;
    ivory += c2 * 0.12 * (1.0 - smoothstep(0.0, 0.035, abs(uv.y - 0.905)));
    ivory += c0 * 0.12 * (1.0 - smoothstep(0.0, 0.04, uv.y + 0.90));
    if (EDGE > 0.2) ivory = mix(ivory, c1, 0.20) * 0.84;
    vec3 ebony = lacquer * 1.1 + c1 * (0.10 + 0.14 * smoothstep(bBot, 0.92, uv.y));
    float bSide = 1.0 - smoothstep(0.0, 0.03, 0.31 * kw - abs(bx));
    ebony += c0 * 0.16 * bSide * (0.35 + 0.65 * smoothstep(bBot, 0.92, uv.y));
    ebony += c2 * 0.26 * fillw(abs(uv.y - bBot - 0.015), 0.010);
    float rail = max(smoothstep(0.90, 0.925, abs(uv.x)), max(smoothstep(0.92, 0.935, uv.y), (1.0 - smoothstep(-0.92, -0.90, uv.y))));
    vec3 boardCol = mix(lacquer + c2 * 0.10 * (0.4 + 0.6 * smoothstep(-0.9, 0.9, uv.y)), c2, 0.10 + 0.42 * rail);
    boardCol += c2 * 0.24 * fillw(abs(uv.y - 0.936), 0.014);
    boardCol += c0 * 0.14 * fillw(abs(uv.y + 0.925), 0.012);
    if (EDGE > 0.2) boardCol = mix(boardCol, c1, 0.22) * 0.9;
    vec3 body = mix(boardCol, ivory, wMask);
    body = mix(body, ebony, bMask);
    return vec4(inked(body, bd), fill(bd));
  }

  if (p_mode < 1.5) {
    float dW = abs(k + 0.5 - p_strike);
    float dB = abs(j - p_strike);
    float wLight = keyLight(dW) * p_gain / (1.0 + 0.30 * dW);
    float bLight = keyLight(dB) * p_gain / (1.0 + 0.30 * dB);
    float lit = mix(wLight, bLight, bMask);
    float mask = max(wMask, bMask);
    float rim = 1.0 - smoothstep(0.0, 0.05, edgeX);
    float cl = clamp(lit, 0.0, 1.0);
    vec3 col = mix(c1, c0, smoothstep(0.22, 0.9, cl));
    col = mix(col, c2, clamp(0.55 * ty + 0.55 * rim * cl, 0.0, 0.85));
    if (EDGE <= 0.2) {
      float spanW = -0.90 + 1.82 * clamp(wLight * 1.3, 0.0, 1.0);
      float spanB = bBot + (0.92 - bBot) * clamp(bLight * 1.3, 0.0, 1.0);
      float region = mix(step(uv.y, spanW), step(uv.y, spanB), bMask);
      return vec4(col, mask * region);
    }
    return vec4(col, mask * clamp(lit * 1.3, 0.0, 1.0));
  }

  float r = (T - p_hold) / max(p_wave, 0.0001);
  float onWave = step(0.0, r) * step(r, 1.0);
  float rq = clamp(r, 0.0, 1.0);
  float qL = p_strike - rq * p_far;
  float qR = p_strike + rq * p_far;
  float dband = min(abs(q - qL), abs(q - qR)) * kw;
  float gainW = onWave * pow(1.0 - rq, 0.9);
  float w = 0.105 - 0.050 * rq;
  float km = fillw(ka, 0.06);
  float ed = clamp(dband / max(w, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, (1.0 - smoothstep(0.0, 0.28, ed)) * 0.75);
  col = mix(col, c2, 0.55 * smoothstep(0.75, 1.15, ed));
  if (EDGE <= 0.2) {
    float wfW = w * gainW;
    return vec4(col, km * step(dband, wfW) * step(0.002, wfW));
  }
  float core = fillw(dband - w * 0.40, 0.12);
  float glowA = halo(max(dband - w * 0.20, 0.0), w * 1.35);
  return vec4(col, km * gainW * max(core, 0.80 * glowA));
}`,
});
