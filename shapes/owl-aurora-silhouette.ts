import { defineShape } from '../core/define.ts';

// An owl in profile gliding toward +x: rounded ear-tufted head, hooked beak, short fanned tail and two swept
// wings whose quills swing up and down around the shoulder with `beat`. The body is painted with c0 and darkened
// so a game's recolour still reaches it; the upper and leading edges catch an aurora rim in c1 and c2.
export const owlSilhouette = defineShape({
  name: 'owl-aurora-silhouette',
  about: 'A dark flying owl silhouette in profile with swept beating wings, ear tufts and a glowing aurora rim.',
  params: { beat: 0, sweep: 0.35, glow: 0.4 },
  glsl: `float oaSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

float oaMin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float oaWing(vec2 p, vec2 sh, float ang, float armL, float spread, float len, float thick) {
  vec2 w = sh + armL * vec2(cos(ang), sin(ang));
  float d = oaSeg(p, sh, w, thick * 1.02, thick * 0.72);
  vec2 mid = w + 0.32 * len * vec2(cos(ang + 0.1 - 0.45 * spread), sin(ang + 0.1 - 0.45 * spread));
  d = oaMin(d, oaSeg(p, sh, mid, thick * 0.92, thick * 0.62), 0.06);
  for (int i = 0; i < 5; i++) {
    float t = float(i) / 4.0;
    float fa = ang + 0.12 - spread * t;
    float l = len * (0.88 + 0.16 * sin(3.14159265 * t));
    vec2 base = w + 0.03 * vec2(cos(fa), sin(fa));
    vec2 tip = w + l * vec2(cos(fa), sin(fa)) + vec2(-0.05 * t, 0.02 * t);
    d = oaMin(d, oaSeg(p, base, tip, thick * 0.44, thick * 0.2), 0.03);
  }
  return d;
}

vec4 shape(vec2 uv) {
  float beat = clamp(p_beat, -1.0, 1.0);
  float sw = clamp(p_sweep, 0.0, 1.0);
  vec2 p = uv * 1.16 + vec2(-0.09, 0.225);

  // Plump body, round head, hooked beak, two tall ear tufts and a short fanned tail.
  float d = oaSeg(p, vec2(-0.30, -0.05), vec2(0.16, 0.0), 0.11, 0.165);
  d = oaMin(d, length(p - vec2(0.31, 0.06)) - 0.165, 0.06);
  d = oaMin(d, oaSeg(p, vec2(0.21, 0.16), vec2(0.12, 0.42), 0.062, 0.02), 0.04);
  d = oaMin(d, oaSeg(p, vec2(0.35, 0.17), vec2(0.38, 0.44), 0.062, 0.02), 0.04);
  d = oaMin(d, oaSeg(p, vec2(0.45, 0.05), vec2(0.52, -0.04), 0.044, 0.013), 0.025);
  d = oaMin(d, oaSeg(p, vec2(-0.28, -0.03), vec2(-0.66, -0.20), 0.066, 0.038), 0.04);
  d = oaMin(d, oaSeg(p, vec2(-0.30, -0.01), vec2(-0.73, -0.03), 0.07, 0.044), 0.04);
  d = oaMin(d, oaSeg(p, vec2(-0.28, 0.02), vec2(-0.63, 0.15), 0.066, 0.038), 0.04);

  // Near wing sweeps up and back; the far wing trails a little later and lower.
  float ang = 2.35 - beat;
  vec2 sh = vec2(0.10, 0.08);
  float armL = 0.34 - 0.05 * sw;
  float spread = 0.66 + 0.16 * sw;
  float dwFar = oaWing(p, sh + vec2(-0.02, -0.02), ang + 0.32, armL * 0.9, spread * 0.86, 0.39, 0.078);
  float dwNear = oaWing(p, sh, ang, armL, spread, 0.47, 0.10);
  d = oaMin(d, dwFar, 0.05);
  d = oaMin(d, dwNear, 0.055);

  // Dark silhouette: paint with c0 and darken so a recolour still reaches the body.
  vec3 sil = c0 * 0.18;
  float rim = smoothstep(-0.09, -0.014, d);
  float face = clamp(0.42 + 1.05 * (p.y + 0.38 * p.x - 0.12), 0.0, 1.0);
  vec3 col = mix(sil, c1, clamp(rim * face * 0.86, 0.0, 1.0));
  col = mix(col, c2, clamp(pow(rim, 3.0) * face * 0.22, 0.0, 1.0));

  float bodyA = fillw(d, 0.24);
  float haloA = EDGE * 0.6 * p_glow * halo(max(d, 0.0), 0.14);
  return vec4(inked(col, d * 2.4), max(bodyA, haloA));
}`,
});
