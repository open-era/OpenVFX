import { defineShape } from '../core/define.ts';

// A small long-tailed mouse in side profile drawn flat on the ground plane: a rounded back and rump, a pointed snout
// with a round ear, two little legs that sweep in quick bursts and freeze in the pauses between them, and a thin
// curving tail that wags. It is the running silhouette the scurrying mouse casts on the floor; it faces +x.
export const scurryingMouse = defineShape({
  name: 'scurrying-mouse',
  about: 'A small scurrying mouse silhouette in side profile with a pointed snout, round ear, pumping legs and a thin trailing tail.',
  params: { gait: 24, wag: 10, stride: 1, tail: 1, ear: 1 },
  glsl: `float inside(float d, float r) {
  return 1.0 - smoothstep(-r, 0.0, d);
}
float sdEll(vec2 p, vec2 c, vec2 r, float ang) {
  vec2 q = p - c;
  float cs = cos(ang), sn = sin(ang);
  q = vec2(q.x * cs + q.y * sn, -q.x * sn + q.y * cs);
  q /= r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(1e-5, dot(ba, ba)), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec2 tailAt(float s, float t, float wag) {
  float sway = sin(s * 4.6 - t * wag) * (0.15 + 0.85 * s);
  return vec2(-0.34 - 0.58 * p_tail * s, 0.02 + 0.13 * sway - 0.03 * s);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float ph = T * p_gait;
  float amp = max(0.0, p_stride);
  q.y -= 0.014 * amp * sin(ph * 2.0);
  // ---- body, head, snout, ears
  float dBody = sdEll(q, vec2(-0.04, 0.02), vec2(0.40, 0.29), -0.10);
  float dHead = sdEll(q, vec2(0.32, 0.08), vec2(0.24, 0.19), 0.10);
  float dSnout = sdTaper(q, vec2(0.44, 0.045), vec2(0.74, -0.015), 0.11, 0.038);
  float dNose = length(q - vec2(0.755, -0.02)) - 0.045;
  float dEar = length(q - vec2(0.30, 0.30)) - 0.15 * p_ear;
  float dEarIn = length(q - vec2(0.31, 0.29)) - 0.082 * p_ear;
  float dEar2 = length(q - vec2(0.18, 0.25)) - 0.11 * p_ear;
  // ---- two fine whiskers off the snout
  float dWhisk = min(sdTaper(q, vec2(0.66, 0.02), vec2(0.88, 0.085), 0.014, 0.006),
    sdTaper(q, vec2(0.66, -0.005), vec2(0.875, -0.06), 0.014, 0.006));
  // ---- legs sweep only while the mouse darts; the little paws flick up on the return stroke
  float sn1 = sin(ph), cs1 = cos(ph);
  float sn2 = sin(ph + 3.14159265), cs2 = cos(ph + 3.14159265);
  vec2 fF = vec2(0.17 + 0.19 * amp * sn1, -0.40 + 0.07 * amp * max(0.0, cs1));
  vec2 fH = vec2(-0.15 + 0.19 * amp * sn2, -0.40 + 0.07 * amp * max(0.0, cs2));
  float dLegF = sdTaper(q, vec2(0.17, -0.11), fF, 0.085, 0.05);
  float dLegH = sdTaper(q, vec2(-0.14, -0.10), fH, 0.105, 0.055);
  float dPawF = sdEll(q, fF + vec2(0.045, -0.025), vec2(0.085, 0.055), 0.1);
  float dPawH = sdEll(q, fH + vec2(0.055, -0.025), vec2(0.093, 0.058), 0.1);
  // ---- long thin tail, five tapered segments
  float dTail = 1e6;
  for (int i = 0; i < 5; i++) {
    float s0 = float(i) / 5.0;
    float s1t = float(i + 1) / 5.0;
    dTail = min(dTail, sdTaper(q, tailAt(s0, T, p_wag), tailAt(s1t, T, p_wag), mix(0.055, 0.012, s0), mix(0.055, 0.012, s1t)));
  }
  // ---- union
  float dSil = min(min(dBody, dHead), min(dSnout, min(dEar, dEar2)));
  dSil = min(dSil, min(dLegF, dLegH));
  dSil = min(dSil, min(dPawF, dPawH));
  dSil = min(dSil, min(dTail, dWhisk));
  float cov = fillw(dSil, 0.25);
  if (cov <= 0.002) return vec4(0.0);
  // ---- paint: deep secondary silhouette, lit primary back and tail, accent ear, nose and paws
  float hi = smoothstep(0.17, 0.31, q.y - 0.02) * (0.30 + 0.70 * (1.0 - smoothstep(-0.15, 0.5, q.x)));
  vec3 col = mix(c1, c0, 0.72 * hi);
  float tailTip = (1.0 - smoothstep(-0.82, -0.66, q.x)) * inside(dTail, 0.05);
  col = mix(col, c2, 0.85 * tailTip);
  col = mix(col, c2, inside(dEarIn, 0.02) * 1.0);
  col = mix(col, c1, inside(dEar2, 0.02) * 0.5);
  col = mix(col, c2, inside(dNose, 0.015));
  col = mix(col, c2, inside(min(dPawF, dPawH), 0.02));
  float dEye = length(q - vec2(0.45, 0.13)) - 0.036;
  col = mix(col, c0, inside(dEye, 0.012));
  col = mix(col, c0, inside(dWhisk, 0.01) * 0.8);
  col = inked(col, dSil * 0.7);
  return vec4(col, cov);
}`,
});

// A whole scurrying trail drawn on one ground quad: a line of tiny four-toed mouse paw prints, each pressed in as the
// mouse darts past, ringed by a lifted collar of pale dust that collapses as it settles, and a broken dusty wake
// lying along the path behind the runner. Positions are on the ground plane (uv * SIZE, in effect units), so the same
// drawing is the floor seen from above in 2D and the projection of that floor in 3D. The mouse's path is a darting
// zigzag: it scoots in quick bursts with brief pauses between them, and each print is born where it is at that moment.
export const mouseDustTracks = defineShape({
  name: 'mouse-dust-tracks',
  about: 'A scurrying line of small four-toed mouse paw prints pressed into dust, each in its own collar of dust with a broken dust wake behind them.',
  params: {
    steps: 7, length: 3.2, weave: 0.62, phase: 0, size: 0.18, spread: 0.17,
    runStart: 0.08, runDur: 1.85, darts: 4, pause: 0.3, linger: 0.65, dur: 3.4,
    sunX: 0.6, sunY: 0.8,
  },
  glsl: `float pathY(float u, float weave, float phase) {
  return weave * (0.85 * sin(phase + u * 2.8) + 0.15 * sin(phase * 1.7 + u * 6.2));
}
float pathSlope(float u, float weave, float phase, float len) {
  return weave * (0.85 * 2.8 * cos(phase + u * 2.8) + 0.15 * 6.2 * cos(phase * 1.7 + u * 6.2)) / max(0.2, len);
}
// The fraction of the crossing already done at run fraction r: quick darts, each ending in a short pause.
float dartsU(float r, float darts, float pause) {
  float q = clamp(r, 0.0, 1.0) * darts;
  float k = floor(min(q, darts - 0.0001));
  float f = clamp(q - k, 0.0, 1.0);
  float f2 = clamp((f - pause) / max(0.05, 1.0 - pause), 0.0, 1.0);
  f2 = f2 * f2 * (3.0 - 2.0 * f2);
  return clamp((k + f2) / darts, 0.0, 1.0);
}
// The run fraction at which the mouse reaches trail progress u.
float dartsTime(float u, float darts, float pause) {
  float qt = min(clamp(u, 0.0, 1.0) * darts, darts - 0.0001);
  float k = floor(qt);
  float f = qt - k;
  return (k + pause + f * (1.0 - pause)) / darts;
}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  float n = max(2.0, floor(p_steps + 0.5));
  float last = n - 1.0;
  float len = max(0.6, p_length);
  float spacing = len / last;
  float halfL = 0.5 * len;
  float ic = clamp(round((P.x + halfL) / spacing), 0.0, last);
  float bestEdge = 1e6;
  float bestDabEdge = 1e6;
  float bestD = 1e6;
  float bestGrain = 0.0;
  vec2 bestRel = vec2(0.0);
  vec2 bestSun = vec2(0.0);
  float hit = 0.0;

  for (int k = -1; k <= 1; k++) {
    float idx = clamp(ic + float(k), 0.0, last);
    float t = idx / last;
    float hj2 = hash21(vec2(idx + 21.5, p_phase + 3.7));
    float hs = hash21(vec2(idx + 67.5, p_phase + 9.1));
    float y0 = pathY(t, p_weave, p_phase);
    float sl = pathSlope(t, p_weave, p_phase, len);
    float heading = atan(sl);
    float ch = cos(heading), sh = sin(heading);
    float side = mod(idx, 2.0) < 0.5 ? 1.0 : -1.0;
    vec2 c = vec2(-halfL + len * t, y0) + vec2(-sh, ch) * side * p_spread;
    float birth = p_runStart + p_runDur * dartsTime(t, p_darts, p_pause) + (hj2 - 0.5) * 0.02;
    float age = T - birth;
    float life = max(0.4, p_dur - birth);
    float press = 0.085;
    float fadeSpan = min(0.55, max(0.22, life - press - 0.26));
    float hold = max(0.06, min(p_linger, life - press - fadeSpan - 0.14));
    if (age >= 0.0 && age < life) {
      float pressK = 1.0 - pow(1.0 - clamp(age / press, 0.0, 1.0), 3.0);
      float soft = clamp((age - press - hold) / max(0.05, fadeSpan), 0.0, 1.0);
      soft = soft * soft * (3.0 - 2.0 * soft);
      float remain = 1.0 - soft;
      if (pressK > 0.001 && remain > 0.001) {
        float scale = max(0.001, p_size * (0.9 + 0.18 * hs) * pressK * (0.35 + 0.65 * remain));
        vec2 off = P - c;
        vec2 rel = vec2(off.x * ch + off.y * sh, -off.x * sh + off.y * ch) / scale;
        float grain = vnoise(rel * 5.5 + vec2(idx * 13.1, p_phase * 7.3) + SEED * 17.0) - 0.5;
        // A rounded palm pad behind four splayed toe dabs; the paw points the way the mouse runs.
        float dPalm = length((rel - vec2(-0.24, 0.0)) * vec2(1.0, 1.25)) - 0.30;
        float dToes = 1e6;
        for (int j = 0; j < 4; j++) {
          float fj = float(j) - 1.5;
          float ty = fj * 0.37;
          float tx = 0.25 + 0.15 * cos(fj * 0.85);
          float ang = fj * 0.26;
          vec2 q = rel - vec2(tx, ty);
          vec2 rj = vec2(q.x * cos(ang) + q.y * sin(ang), -q.x * sin(ang) + q.y * cos(ang));
          dToes = min(dToes, length(rj * vec2(0.85, 1.35)) - 0.17);
        }
        float d = min(dPalm, dToes) + grain * 0.07;
        float haloW = (0.105 + 0.07 * grain) * (0.5 + 0.5 * remain) + 0.05 * soft;
        float edge = (d - haloW) * scale;
        if (edge < bestEdge) {
          bestEdge = edge;
          bestDabEdge = d * scale;
          bestD = d;
          bestGrain = grain;
          bestRel = rel;
          bestSun = vec2(p_sunX * ch + p_sunY * sh, -p_sunX * sh + p_sunY * ch);
          hit = 1.0;
        }
      }
    }
  }

  // ---- dust wake: a thin, broken dusty smear laid down along the path behind the scurrying mouse.
  float tu = clamp((P.x + halfL) / len, 0.0, 1.0);
  float wy0 = pathY(tu, p_weave, p_phase);
  float wsl = pathSlope(tu, p_weave, p_phase, len);
  float wdy = (P.y - wy0) / sqrt(1.0 + wsl * wsl);
  float wBorn = p_runStart + p_runDur * dartsTime(tu, p_darts, p_pause);
  float wAge = T - wBorn;
  float wTaper = clamp(wAge / 0.1, 0.0, 1.0) * clamp((p_linger + 1.15 - wAge) / 0.9, 0.0, 1.0)
    * clamp((p_dur - 0.05 - T) / 0.7, 0.0, 1.0);
  float wNoise = fbm(vec2(P.x * 1.5, wdy * 7.5) + vec2(p_phase * 3.1, SEED * 7.0));
  float wPatch = smoothstep(0.44, 0.72, wNoise);
  float endFeather = clamp((halfL - abs(P.x)) / 0.12, 0.0, 1.0);
  float insideSpan = step(-halfL - 0.02, P.x) * step(P.x, halfL + 0.02);
  float wWidth = 0.34 * wTaper * wPatch * endFeather;
  float wd = abs(wdy) - wWidth;
  float cow = wWidth > 0.001 ? fillw(wd, 0.35) * insideSpan : 0.0;

  // ---- paw print drawn over the wake.
  float cop = 0.0;
  vec3 printCol = vec3(0.0);
  if (hit > 0.5) {
    cop = fillw(bestEdge, 0.35);
    if (cop > 0.002) {
      vec2 sun = normalize(bestSun + vec2(1e-4, 0.0));
      float sd = dot(bestRel, sun);
      float wall = clamp(0.5 - 1.3 * sd, 0.0, 1.0);
      float covD = fillw(bestDabEdge, 0.35);
      // Dark pressed palm and toe dabs sitting in a pale collar of pushed-up accent dust.
      vec3 haloCol = mix(c2, c0, 0.16 + 0.28 * bestGrain);
      vec3 dabCol = mix(c1, c0, 0.16 + 0.50 * wall);
      printCol = mix(haloCol, dabCol, covD);
    }
  }
  vec3 wakeCol = mix(mix(c1, c2, 0.25 + 0.30 * (1.0 - wPatch)), c0, 0.25 * wPatch);
  vec3 col = mix(wakeCol, printCol, cop);
  float cov = max(cow * (1.0 - cop), cop);
  if (cov <= 0.002) return vec4(0.0);
  return vec4(col, cov);
}`,
});
