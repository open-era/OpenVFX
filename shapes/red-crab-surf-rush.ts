import { defineShape } from '../core/index.ts';

/** A repeating cell per crab: side-on scuttling crabs with raised, snapping pincers and stalk eyes. */
export const redCrabCharge = defineShape({
  name: 'red-crab-charge',
  about: 'A row of side-on crabs scuttling forward with raised, snapping pincers and stalk eyes.',
  params: { count: 5, shift: 0, beat: 0, snap: 0.5, claw: 1, aspect: 5, rise: 0, scale: 1 },
  glsl: `float crabSeg(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a, v) / max(dot(v, v), 0.0001), 0.0, 1.0));
}
vec2 crabTurn(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
}
vec4 shape(vec2 uv) {
  float count = max(1.0, floor(p_count + 0.5));
  float pitch = 2.0 / count;
  float cell = floor((uv.x + 1.0) / pitch - p_shift);
  float cx = (cell + 0.5 + p_shift) * pitch - 1.0;
  float rad = 0.46 * pitch;
  float emerge = 1.0 - smoothstep(1.0 - 1.25 * pitch, 1.0 - 0.80 * pitch, abs(cx));
  if (emerge < 0.001) return vec4(0.0);
  float border = (1.0 - smoothstep(0.80, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.94, abs(uv.y)));
  float sc = max(0.001, p_scale);
  vec2 q = vec2((uv.x - cx) / (rad * sc), (uv.y - p_rise) / (rad * p_aspect * sc));
  if (abs(q.x) > 1.4 || q.y > 1.25 || q.y < -1.15) return vec4(0.0);
  float cycle = p_beat * 6.283185 + cell * 1.9;
  float bob = 0.045 * sin(cycle * 2.0);

  float body = (length((q - vec2(-0.05, 0.08 + bob)) / vec2(0.58, 0.40)) - 1.0) * 0.40;
  float legs = 2.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float ph = cycle + fi * 2.25;
    float swing = sin(ph);
    float lift = max(0.0, cos(ph)) * 0.60;
    vec2 hip = vec2(-0.34 + fi * 0.19, -0.16 + bob);
    vec2 knee = vec2(hip.x * 1.55 - 0.05 + 0.09 * swing, -0.48 + 0.10 * lift);
    vec2 toe = vec2(hip.x * 1.95 - 0.10 + 0.22 * swing, -0.86 + 0.22 * lift);
    legs = min(legs, crabSeg(q, hip, knee) - 0.072);
    legs = min(legs, crabSeg(q, knee, toe) - 0.042);
  }
  vec2 eyeA = vec2(0.31, 0.62 + bob);
  vec2 eyeB = vec2(0.12, 0.67 + bob);
  float stalks = min(crabSeg(q, vec2(0.22, 0.38 + bob), eyeA), crabSeg(q, vec2(0.03, 0.40 + bob), eyeB)) - 0.048;
  float eyes = min(length(q - eyeA), length(q - eyeB)) - 0.105;
  vec2 shoulder = vec2(0.28, 0.16 + bob);
  vec2 elbow = vec2(0.46 + 0.10 * p_claw, 0.40 + bob);
  vec2 palm = vec2(0.62 + 0.14 * p_claw, 0.62 + 0.05 * p_claw + bob);
  float arm = min(crabSeg(q, shoulder, elbow) - 0.080, crabSeg(q, elbow, palm) - 0.070);
  vec2 h = crabTurn(q - palm, -0.62) / (0.235 * p_claw);
  float gapA = (abs(h.y + 0.10 * h.x) - (0.04 + 0.56 * (0.2 + 0.8 * p_snap)) * smoothstep(-0.25, 0.95, h.x)) * 0.235 * p_claw;
  float clawA = max((length(h * vec2(1.0, 0.80)) - 1.0) * 0.235 * p_claw, -gapA);
  vec2 palmB = vec2(0.36 + 0.12 * p_claw, 0.75 + 0.04 * p_claw + bob);
  float armB = crabSeg(q, vec2(0.18, 0.34 + bob), palmB) - 0.064;
  vec2 hb = crabTurn(q - palmB, -0.95) / (0.180 * p_claw);
  float gapB = (abs(hb.y + 0.10 * hb.x) - (0.04 + 0.50 * (0.8 - 0.8 * p_snap)) * smoothstep(-0.25, 0.95, hb.x)) * 0.180 * p_claw;
  float clawB = max((length(hb * vec2(1.0, 0.82)) - 1.0) * 0.180 * p_claw, -gapB);

  float limbs = min(min(legs, min(arm, armB)), min(stalks, min(clawA, clawB)));
  float d = min(limbs, min(body, eyes));

  vec3 shell = mix(c1, c0, smoothstep(-0.36, 0.40, q.y));
  float ridge = abs(q.y - (0.02 + 0.34 * q.x * q.x)) - 0.052;
  shell = mix(shell, c2, fillw(ridge, 0.06) * 0.45);
  shell = mix(shell, c1, fillw(length((q - vec2(-0.06, 0.0)) / vec2(0.60, 0.22)) - 1.0, 0.05) * 0.50);
  vec3 paint = mix(c1, c0, 0.32);
  paint = mix(paint, shell, fillw(body, 0.04));
  paint = mix(paint, mix(c0, c1, 0.4), fillw(stalks, 0.04));
  paint = mix(paint, mix(c1, c0, 0.5), fillw(min(clawB, armB), 0.04));
  paint = mix(paint, c0, fillw(arm, 0.04));
  paint = mix(paint, mix(c0, c2, 0.52), fillw(clawA, 0.04));
  paint = mix(paint, c2, fillw(eyes, 0.05));
  paint = mix(paint, c1, fillw(min(length(q - eyeA), length(q - eyeB)) - 0.040, 0.03) * 0.85);
  return vec4(inked(paint, d * 1.3) * border, fillw(d, 0.07) * emerge * border);
}`,
});

/** A breaking wall of surf: a swell with a frothy curling lip arching over a deep barrel. */
export const surfBreaker = defineShape({
  name: 'surf-breaker',
  about: 'A swell of breaking surf with a frothy lip curling over a deep barrel and churned foam at its foot.',
  params: { curl: 0.6, foam: 1, chop: 1, phase: 0, aspect: 3.2 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 w = vec2(uv.x * p_aspect, uv.y);
  float noise = vnoise(vec2(w.x * 1.3 + PLAY * 0.9, w.y * 1.9 - PLAY * 0.5) + p_phase);
  float fine = vnoise(vec2(w.x * 4.2 + 2.0, w.y * 5.6 + PLAY * 1.6) + p_phase * 1.7);
  // Incoming swell: a broad face and a taller shoulder left of centre.
  float face = (length((w - vec2(-0.80, -0.66)) / vec2(2.60, 1.10)) - 1.0) * 0.9;
  float swell = (length((w - vec2(-0.70, -0.42)) / vec2(1.75, 1.20)) - 1.0) * 0.9;
  float mound = min(face, swell);
  // The barrel rolls forward and down as curl grows: a thick frothy lip arching over a hollow in the face.
  vec2 c = vec2(-0.10 + 0.62 * p_curl, 0.08 - 0.02 * p_curl);
  vec2 os = (w - c) / vec2(0.94, 0.72);
  vec2 is = (w - c) / vec2(0.56, 0.42);
  float outerD = (length(os) - 1.0) * 0.72;
  float hollow = (length(is) - 1.0) * 0.42;
  float arch = max(outerD, -hollow);
  arch = max(arch, -os.y * 0.72 - 0.24);
  float body = min(mound, arch);
  body = max(body, abs(w.x) - 3.20);
  body = max(body, -w.y - 0.78);
  float froth = clamp(0.45 + 0.72 * noise + 0.45 * fine, 0.0, 1.0);
  float rightSide = smoothstep(-0.25, 0.35, os.x);
  float lipFoam = (1.0 - smoothstep(-0.09, 0.08, arch)) * (0.35 + 0.65 * rightSide);
  float crestFoam = 1.0 - smoothstep(-0.04, 0.22, mound);
  float baseFoam = 1.0 - smoothstep(-0.78, -0.50, w.y);
  float rimFoam = (1.0 - smoothstep(0.02, 0.14, abs(hollow))) * rightSide;
  float white = lipFoam * (0.65 + 0.50 * fine) + crestFoam * (0.22 + 0.80 * froth) + baseFoam * (0.45 + 0.60 * froth) + rimFoam * 0.45 * froth;
  white = clamp(white * p_foam, 0.0, 1.0);
  float shade = clamp(0.42 + 0.32 * (w.y + 0.70) - 0.06 * w.x + 0.20 * (noise - 0.5), 0.0, 1.0);
  vec3 water = c0 * (0.62 + 0.46 * shade);
  water = mix(water, c2, 0.14 * smoothstep(0.66, 0.90, fine) * smoothstep(-0.40, 0.30, w.y));
  float inHollow = 1.0 - smoothstep(-0.12, 0.02, hollow);
  water = water * (1.0 - 0.50 * inHollow);
  vec3 paint = mix(water, mix(c2, c0, 0.25), white);
  float border = (1.0 - smoothstep(0.80, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.94, abs(uv.y)));
  return vec4(inked(paint, body * 0.8) * border, fillw(body * 0.5, 0.14) * border);
}`,
});

/** A lacy sheet of whitewater sliding up the sand with a scalloped front and foaming holes. */
export const surfWash = defineShape({
  name: 'surf-wash',
  about: 'A lacy sheet of whitewater sliding up the sand with a scalloped front and foaming holes.',
  params: { chop: 1, solid: 0.8, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float n = vnoise(vec2(uv.x * 4.5 + PLAY * 1.1, uv.y * 5.5 - PLAY * 0.7) + p_phase);
  float fine = vnoise(vec2(uv.x * 13.0 + 2.0, uv.y * 15.0 + PLAY * 1.9) + p_phase);
  float lobes = 0.06 * sin(uv.x * 8.0 + 1.2) + 0.04 * sin(uv.x * 15.0 + 0.5) + 0.07 * (n - 0.5) * p_chop;
  float d = (length(uv / vec2(0.90, 0.84)) - 1.0 + lobes) * 0.86;
  float inside = 1.0 - smoothstep(-0.4, 0.0, d);
  float lace = smoothstep(0.62, 0.84, fine * 0.55 + n * 0.55);
  float border = (1.0 - smoothstep(0.78, 0.92, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.92, abs(uv.y)));
  float a = fillw(d * 2.6, 0.2) * border * (1.0 - 0.65 * lace * inside * (1.0 - p_solid));
  vec3 paint = mix(c1, c0, smoothstep(-0.15, 0.65, n + 0.25 * uv.x));
  paint = mix(paint, c2, smoothstep(0.55, 0.90, fine) * 0.85);
  paint = mix(paint, c2, 0.35 * (1.0 - smoothstep(0.04, 0.22, abs(d + 0.05))));
  return vec4(paint * border, a);
}`,
});

/** A bank of wet shore sand with a scalloped tide line, grit and a glossy sheen. */
export const sandShore = defineShape({
  name: 'wet-sand-shore',
  about: 'A bank of wet shore sand with a scalloped tide line, grit and a glossy sheen.',
  params: { sheen: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float g = vnoise(vec2(uv.x * 9.0 + PLAY * 2.0, uv.y * 22.0 + 1.0) + p_phase);
  float g2 = vnoise(vec2(uv.x * 24.0 + 3.0, uv.y * 44.0 + PLAY * 3.0) + p_phase);
  float ripples = 0.025 * sin(uv.x * 8.0 + uv.y * 5.0 + 2.0 * g);
  float d = (length(uv / vec2(0.88, 0.80)) - 1.0) * 0.9 + ripples;
  float border = (1.0 - smoothstep(0.80, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.94, abs(uv.y)));
  float film = 0.5 + 0.5 * sin(uv.y * 6.0 - uv.x * 2.0 + 1.3 * g);
  vec3 paint = c0 * (0.62 + 0.16 * g);
  paint = mix(paint, c1, 0.30 * smoothstep(0.70, 0.98, film) * p_sheen);
  paint = paint * (0.86 + 0.22 * g2);
  float tide = uv.y - (0.24 + 0.10 * sin(uv.x * 4.5 + 0.8) + 0.08 * g);
  paint = mix(paint, c2, stroke(tide, 0.024) * 0.45);
  return vec4(paint * border, fillw(d * 2.2, 0.25) * border);
}`,
});

/** Soft wind-blown spindrift lifting off the crest; the flat drawing and the volume fallback. */
export const surfMist = defineShape({
  name: 'surf-spindrift',
  about: 'A soft billow of wind-blown spray lifting off the crest of a breaker.',
  params: { density: 1, phase: 0, drift: 0 },
  glsl: `float mistPuff(vec2 uv, vec2 c, float r) {
  return halo(length((uv - c) * vec2(1.0, 2.0)), r);
}
vec4 shape(vec2 uv) {
  float n = vnoise(uv * 4.5 + vec2(PLAY * 0.8 + p_drift * 1.6, p_phase));
  float fine = vnoise(uv * 11.0 + vec2(2.0 + p_drift, PLAY * 1.6) + p_phase);
  vec2 q = uv - vec2(0.16 * p_drift, 0.0);
  float a = 0.0;
  a = max(a, mistPuff(q, vec2(-0.62, -0.06), 0.36));
  a = max(a, mistPuff(q, vec2(-0.22, 0.10), 0.46));
  a = max(a, mistPuff(q, vec2(0.26, 0.02), 0.42));
  a = max(a, mistPuff(q, vec2(0.68, -0.08), 0.32));
  a *= (0.50 + 0.50 * n + 0.18 * fine) * p_density;
  float border = (1.0 - smoothstep(0.78, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.94, abs(uv.y)));
  a *= border;
  vec3 paint = mix(c0, c1, clamp(0.30 + 0.45 * n + 0.25 * uv.y, 0.0, 1.0));
  paint = mix(paint, c2, smoothstep(0.62, 0.90, fine) * 0.40);
  return vec4(paint * border, clamp(a, 0.0, 1.0));
}`,
});
