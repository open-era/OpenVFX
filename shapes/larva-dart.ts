import { defineShape } from '../core/define.ts';

/**
 * A mosquito larva (wriggler) seen from above, head toward +x: a rounded head with two dark eye dots and a pair of
 * mouth brushes, a broad thorax, a tapered abdomen with segment grooves that curls and wriggles, and a short
 * breathing siphon at the tail. `wave` and `flick` set how strongly it wriggles, `curl` how much the tail curls to
 * one side; `beats` and `fast` are whole wriggles per layer period (so a looping layer closes) and `phase` turns the
 * waves. `bloom` adds a soft underwater glow in soft themes. Colours: c0 the body, c1 the head, brushes and sheen,
 * c2 the segment grooves and siphon.
 */
export const larva = defineShape({
  name: 'larva',
  about: 'A mosquito larva seen from above with a segmented wriggling abdomen, a rounded head with brushes and a tail siphon.',
  params: { wave: 0.5, curl: 0.42, flick: 0, beats: 2, fast: 8, phase: 0, bloom: 1 },
  glsl: `float larvaYc(float q) {
  float amp = (0.09 + 0.36 * p_wave) * (0.08 + 0.92 * clamp(q, 0.0, 1.0));
  float w1 = 6.2831853 * p_beats * U + q * 4.6 + p_phase * 6.2831853;
  float w2 = 6.2831853 * p_fast * U + q * 8.8 + p_phase * 12.5663706;
  return p_curl * 0.30 * q * q + amp * (0.70 * sin(w1) + 0.50 * p_flick * sin(w2));
}
float larvaEll(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float larvaSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  return length(p - (a + ab * t)) - mix(ra, rb, t);
}
vec4 shape(vec2 uv) {
  float xh = 0.78;
  float xt = -0.78;
  float span = xh - xt;
  float q = (xh - uv.x) / span;
  float yc = larvaYc(q);
  float uy = uv.y - yc;
  // Abdomen: tapered, seven segments with a gentle bulge at each, rounded at the tail.
  float qa = 0.29;
  float qb = 0.93;
  float s = clamp((q - qa) / (qb - qa), 0.0, 1.0);
  float width = mix(0.200, 0.078, s) * (1.0 + 0.065 * cos(s * 6.2831853 * 7.0));
  float dAbd = max(abs(uy) - width, max(qa - q, q - qb) * span);
  float xEnd = xh - qb * span;
  float yEnd = larvaYc(qb);
  dAbd = min(dAbd, length(vec2(uv.x - xEnd, uv.y - yEnd)) - 0.078);
  // Thorax and head: two rounded blocks riding the spine.
  float yTh = larvaYc(0.30);
  float yHd = larvaYc(0.08);
  float dTh = larvaEll(uv - vec2(0.42, yTh), vec2(0.270, 0.240));
  float dHead = larvaEll(uv - vec2(0.63, yHd), vec2(0.190, 0.165));
  // Mouth brushes at the front of the head.
  float yFront = larvaYc(0.04);
  vec2 tipL = vec2(0.86, yFront + 0.175);
  vec2 tipR = vec2(0.86, yFront - 0.175);
  float dBrush = min(larvaSeg(uv, vec2(0.78, yFront + 0.050), tipL, 0.038, 0.024),
                     larvaSeg(uv, vec2(0.78, yFront - 0.050), tipR, 0.038, 0.024));
  dBrush = min(dBrush, min(length(uv - tipL) - 0.054, length(uv - tipR) - 0.054));
  // Breathing siphon angled off the tail.
  vec2 sipA = vec2(xEnd + 0.04, yEnd);
  vec2 sipB = vec2(-0.79, yEnd - 0.125);
  float dSiphon = min(larvaSeg(uv, sipA, sipB, 0.060, 0.044), length(uv - sipB) - 0.060);
  // Eyes on the head.
  float dEye = min(length((uv - vec2(0.69, yHd + 0.085)) * vec2(1.0, 1.25)) - 0.034,
                   length((uv - vec2(0.69, yHd - 0.085)) * vec2(1.0, 1.25)) - 0.034);
  // Colours.
  float groove = smoothstep(0.34, 0.48, abs(fract(s * 7.0 + 0.5) - 0.5));
  vec3 abdCol = mix(c0, c2, groove * 0.82);
  float stripe = (1.0 - smoothstep(0.010, 0.050, abs(uy + width * 0.36)));
  abdCol = mix(abdCol, c1, stripe * 0.55);
  vec3 thorCol = mix(c0, c1, smoothstep(0.02, 0.14, uv.y - yTh) * 0.65);
  thorCol = mix(thorCol, c2, smoothstep(0.02, 0.16, -(uv.y - yTh)) * 0.42);
  vec3 headCol = mix(c1, c0, 0.18);
  vec3 col = dAbd <= min(dTh, dHead) ? abdCol : (dTh <= dHead ? thorCol : headCol);
  float dBody = min(dAbd, min(dTh, dHead));
  col = inked(col, dBody * 0.85);
  col = mix(col, c1, fillw(dBrush, 0.07));
  col = mix(col, c2, fillw(dSiphon, 0.07));
  col = mix(col, INK, fillw(dEye, 0.05));
  float cover = max(fillw(dBody, 0.16), max(fillw(dSiphon, 0.07), fillw(dBrush, 0.07)));
  if (EDGE > 0.2) cover = max(cover, 0.16 * p_bloom * halo(max(dBody, 0.0), 0.09));
  return vec4(col, cover);
}`,
});

/**
 * Raindrop ripple crests on water seen from above: an outer crest with a lit side and darker shade, plus two inner
 * echoes whose thickness fades with `echo`. `radius` is the outer crest's radius as a share of the quad, `width`
 * the crest thickness, `wobble` how uneven the rings are, `phase` turns the wobble. Colours: c0 outer crest, c1 its
 * sunlit side, c2 the inner echoes.
 */
export const dropRipple = defineShape({
  name: 'drop-ripple',
  about: 'Concentric ripple rings spreading from a raindrop impact on water seen from above, with a lit crest and inner echoes.',
  params: { radius: 0.5, width: 0.09, echo: 0.7, wobble: 0.035, phase: 0, bloom: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 n = uv / max(r, 1e-4);
  float ang = atan(n.y, n.x);
  float wob = 1.0 + p_wobble * (sin(ang * 3.0 + p_phase * 6.2831853) + 0.6 * sin(ang * 5.0 - p_phase * 9.4));
  float rr = r / max(wob, 0.4);
  float w = max(p_width, PIXEL * 0.8);
  float e2 = clamp((p_echo - 0.08) / 0.45, 0.0, 1.0);
  float e3 = clamp((p_echo - 0.5) / 0.45, 0.0, 1.0);
  float dOuter = abs(rr - p_radius) - 0.5 * w;
  float dSecond = abs(rr - p_radius * 0.66) - 0.5 * w * 0.66 * e2;
  float dThird = abs(rr - p_radius * 0.37) - 0.5 * w * 0.46 * e3;
  float lit = clamp(0.5 + 0.5 * dot(n, vec2(-0.55, 0.83)), 0.0, 1.0);
  vec3 outerCol = mix(c0, c1, smoothstep(0.28, 0.86, lit));
  outerCol = mix(outerCol, c2, smoothstep(0.86, 1.0, lit) * 0.55);
  vec3 echoCol = mix(c2, c1, smoothstep(0.55, 0.95, lit) * 0.42);
  float d = dOuter;
  vec3 col = outerCol;
  float inkScale = max(1.0, 0.10 / max(w, 1e-4));
  if (e2 > 0.02 && dSecond < d) {
    d = dSecond;
    col = echoCol;
    inkScale = max(1.0, 0.09 / max(w * 0.66 * e2, 1e-4));
  }
  if (e3 > 0.02 && dThird < d) {
    d = dThird;
    col = mix(c2, c0, 0.35);
    inkScale = max(1.0, 0.08 / max(w * 0.46 * e3, 1e-4));
  }
  float cover = fillw(d, 0.09);
  if (EDGE > 0.2) {
    float glowD = min(dOuter, dSecond);
    cover = max(cover, 0.40 * p_bloom * halo(max(glowD, 0.0), 0.10));
  }
  return vec4(inked(col, d * inkScale), cover);
}`,
});

/**
 * A raindrop splash seen from above: a quick spray of eight elongated droplets flying outward from a bright centre
 * bead. `radius` sizes the spray inside its quad, `drops` the droplet length, `fly` how far out they have flown,
 * `core` the centre bead, `phase` turns the spray. Colours: c0 the droplets' tails, c1 their bright heads and the
 * centre bead.
 */
export const splashSpray = defineShape({
  name: 'splash-spray',
  about: 'A quick raindrop splash seen from above: eight elongated droplets flying outward from a bright centre bead.',
  params: { radius: 0.72, drops: 0.22, fly: 0.35, core: 0.2, phase: 0, bloom: 1 },
  glsl: `float sprayEll(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float coreR = clamp(p_core, 0.0, 1.0) * p_radius;
  float dCore = coreR > 0.001 ? r - coreR : 1.0;
  float dDrop = 1.0;
  float dropT = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 3.7 + 1.3, 7.1));
    float h2 = hash21(vec2(fi * 5.3 + 2.9, 11.7));
    float h3 = hash21(vec2(fi * 2.3 + 4.1, 3.3));
    float ba = (fi + 0.5) * 0.7853982 + (h1 - 0.5) * 0.34 + p_phase * 6.2831853;
    float rc = p_radius * (0.40 + 0.30 * p_fly) * (0.85 + 0.18 * h2);
    float L = max(p_radius * p_drops * (1.3 + 0.5 * h1), PIXEL * 0.5);
    float W = max(p_radius * p_drops * (0.46 + 0.30 * h3), PIXEL * 0.45);
    vec2 dir = vec2(cos(ba), sin(ba));
    vec2 q = vec2(dot(uv, dir) - rc, uv.y * dir.x - uv.x * dir.y);
    float dd = sprayEll(q, vec2(L, W));
    if (dd < dDrop) {
      dDrop = dd;
      dropT = clamp((q.x + L) / max(2.0 * L, 1e-4), 0.0, 1.0);
    }
  }
  vec3 dropCol = mix(c0, c1, smoothstep(0.15, 0.85, dropT));
  vec3 col = dropCol;
  if (dCore < dDrop) col = c1;
  float cover = max(fillw(dDrop, 0.075), fillw(dCore, 0.10));
  if (EDGE > 0.2) cover = max(cover, 0.30 * p_bloom * halo(max(min(dDrop, dCore), 0.0), 0.09));
  return vec4(col, cover);
}`,
});
