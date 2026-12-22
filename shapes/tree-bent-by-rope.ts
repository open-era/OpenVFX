import { defineShape } from '../core/define.ts';

export const bentBark = defineShape({
  name: 'bent-bark',
  about: 'A root-flared trunk and forked limbs bowing sideways under rope pull; c0 bark, c1 its shaded side, c2 the lit rim.',
  params: { bend: 0, lean: 0, girth: 1, phase: 0 },
  glsl: `float stemArm(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * t) - mix(ra, rb, t);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float h = clamp((p.y + 0.955) / 1.80, 0.0, 1.0);
  float shift = p_bend * 0.46 * pow(h, 1.6) + p_lean * h;
  vec2 q = vec2(p.x + shift, p.y);
  float g = p_girth;
  float cx = 0.040 * sin(h * 3.4 + p_phase) * (1.0 - 0.35 * h);
  float x = q.x - cx;
  float r = g * (0.135 - 0.078 * h + 0.23 * exp(-h * 15.0));
  r *= 1.0 + 0.07 * sin(p.y * 26.0 + p_phase * 2.0);
  float d = abs(x) - r;
  d = max(d, max(-0.945 - p.y, p.y - 0.30));
  // splayed root feet gripping the ground
  float root = min(stemArm(q, vec2(cx, -0.86), vec2(-0.34 * g, -0.935), 0.070 * g, 0.030 * g),
                   stemArm(q, vec2(cx, -0.86), vec2(0.35 * g, -0.935), 0.070 * g, 0.030 * g));
  root = min(root, stemArm(q, vec2(cx, -0.85), vec2(-0.13 * g, -0.945), 0.060 * g, 0.028 * g));
  root = min(root, stemArm(q, vec2(cx, -0.85), vec2(0.15 * g, -0.945), 0.060 * g, 0.028 * g));
  d = min(d, root);
  // forked limbs, still in the unbent design space
  float fl = 0.06 + 0.05 * sin(p_phase * 1.7);
  float fr = 0.06 + 0.04 * sin(p_phase * 2.3 + 1.1);
  float armL = stemArm(q, vec2(cx - 0.01, 0.02), vec2(-0.48 + 0.05 * sin(p_phase), 0.52 + fl), 0.076 * g, 0.038 * g);
  float armR = stemArm(q, vec2(cx + 0.01, 0.02), vec2(0.50 + 0.05 * sin(p_phase * 1.3), 0.56 + fr), 0.078 * g, 0.040 * g);
  float armM = stemArm(q, vec2(cx, 0.05), vec2(0.10 + 0.06 * sin(p_phase * 0.8), 0.80), 0.070 * g, 0.034 * g);
  float armL2 = stemArm(q, vec2(-0.27, 0.26), vec2(-0.15 + 0.05 * sin(p_phase * 2.0), 0.80), 0.052 * g, 0.028 * g);
  float armR2 = stemArm(q, vec2(0.27, 0.30), vec2(0.35 + 0.05 * sin(p_phase * 1.4), 0.82), 0.053 * g, 0.028 * g);
  d = min(d, min(min(armL, armR), min(armM, min(armL2, armR2))));
  // bark tone: lit side, ridges and fine grain
  float lit = clamp(0.5 + 0.85 * x / max(r, 0.06), 0.0, 1.0);
  float ridges = 0.5 + 0.5 * sin(p.y * 23.0 - 5.0 * x * g + p_phase * 1.6);
  float grain = 0.5 + 0.5 * sin(p.y * 62.0 + 2.4 * sin(x * 42.0 + p_phase) + p_phase);
  vec3 bark = mix(c1, c0, clamp(0.6 * lit + 0.24 * ridges, 0.0, 1.0));
  bark = mix(bark, c2, 0.36 * smoothstep(0.55, 0.95, lit) * smoothstep(0.35, 0.85, ridges));
  bark *= 0.84 + 0.18 * grain;
  return vec4(inked(bark, d * 1.35), fillw(d, 0.14));
}`,
});

export const bentLeaves = defineShape({
  name: 'bent-leaves',
  about: 'Scalloped clumps of foliage with layered leaf dapple that lean with the bent trunk; c0 leaves, c1 deep shade, c2 sunlit tips.',
  params: { bend: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // the clump leans a little more at its top as the trunk bows
  q.x += p_bend * 0.10 * (uv.y * 0.5 + 0.35);
  float ph = p_phase;
  float d = 1.8;
  d = min(d, length((q - vec2(-0.40, -0.04)) * vec2(1.0, 0.92)) - 0.46);
  d = min(d, length((q - vec2(0.41, -0.02)) * vec2(1.0, 0.94)) - 0.44);
  d = min(d, length((q - vec2(-0.11, 0.33)) * vec2(0.98, 1.0)) - 0.41);
  d = min(d, length((q - vec2(0.24, 0.35)) * vec2(0.98, 1.0)) - 0.39);
  d = min(d, length((q - vec2(0.03, -0.30)) * vec2(1.04, 0.86)) - 0.43);
  d = min(d, length((q - vec2(0.0, 0.01)) * vec2(1.0, 0.95)) - 0.50);
  float ang = atan(q.y, q.x);
  d += 0.042 * sin(ang * 9.0 + ph) + 0.026 * sin(ang * 17.0 - ph * 1.3);
  float n = vnoise(q * 4.4 + vec2(ph * 1.7, ph * 0.9));
  float n2 = vnoise(q * 9.2 - vec2(ph * 2.1, ph * 1.4));
  float light = -q.y * 0.60 - q.x * 0.38 + 0.55 * (n - 0.5) + 0.22 * (n2 - 0.5);
  vec3 shade = mix(c1, c0, 0.20 + 0.28 * n);
  vec3 leaf = mix(shade, c0, smoothstep(-0.22, 0.02, light));
  leaf = mix(leaf, c2, 0.62 * smoothstep(0.06, 0.30, light));
  float gap = smoothstep(0.50, 0.72, vnoise(q * 3.0 + vec2(ph, 3.4)));
  leaf = mix(leaf, c1 * 0.80, 0.36 * gap);
  return vec4(inked(leaf, d * 1.2), fillw(d, 0.34));
}`,
});

export const tornSoil = defineShape({
  name: 'torn-soil',
  about: 'Torn arcs, root cracks and clods of scuffed soil dragged outward under a bent trunk; c0 soil, c1 deep furrow, c2 lifted lip.',
  params: { sweep: 0, drag: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(p_drag, 0.0);
  float r = length(q);
  float th = atan(q.y, q.x);
  float sw = clamp(p_sweep, 0.0, 1.0);
  float pullA = abs(atan(sin(th - 3.14159265), cos(th - 3.14159265)));
  // curved torn ridges fanning out on the pull side
  float marks = 2.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float gate = smoothstep(fi * 0.26, fi * 0.26 + 0.24, sw);
    float rad = 0.30 + 0.22 * fi + 0.04 * sin(p_phase + fi * 2.3);
    float wob = 0.035 * sin(th * 4.0 + fi * 2.1 + p_phase);
    float halfW = 0.046 - 0.008 * fi;
    float seg = abs(r - rad - wob) - halfW;
    float span = (pullA - (0.50 + 0.55 * gate)) * r;
    marks = min(marks, max(seg, span) + (1.0 - gate) * 2.0);
  }
  // radial cracks around the root plate
  float cracks = 2.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float a0 = -1.15 + fi * 0.575 + 0.25 * sin(p_phase * 1.9 + fi * 1.3);
    float da = atan(sin(th - a0), cos(th - a0));
    float len = (0.36 + 0.26 * sin(p_phase * 1.3 + fi * 2.7)) * sw;
    float t = clamp((r - 0.20) / max(len, 0.02), 0.0, 1.0);
    float jag = 0.018 * sin(r * 33.0 + fi * 3.4 + p_phase);
    float line = max(abs(da + jag * 0.6) * r - 0.032 * (1.0 - 0.7 * t),
                     max(0.20 - r, r - (0.20 + len)));
    cracks = min(cracks, line);
  }
  cracks += (1.0 - smoothstep(0.0, 0.12, sw)) * 2.0;
  // clods kicked out along the torn arcs
  float clods = 2.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float a = p_phase * 2.0 + fi * 1.0472;
    float rr = (0.28 + 0.14 * mod(fi, 3.0) + 0.10 * sin(p_phase + fi)) * sw;
    vec2 c = vec2(-cos(a) * rr, sin(a) * rr * 0.9);
    clods = min(clods, length(q - c) - (0.024 + 0.010 * sin(fi * 2.2 + p_phase)));
  }
  clods += (1.0 - smoothstep(0.05, 0.25, sw)) * 2.0;
  float d = min(min(marks, cracks), clods);
  float cover = fillw(d, 0.25);
  float lip = smoothstep(-0.055, -0.012, d);
  vec3 soil = mix(c1, c0, 0.35 + 0.65 * lip);
  soil = mix(soil, c2, smoothstep(-0.018, 0.0, d) * 0.75);
  soil *= 0.88 + 0.22 * vnoise(q * 7.0 + p_phase);
  return vec4(soil, cover);
}`,
});
