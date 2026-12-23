import { defineShape } from '../core/define.ts';

/** The flank of the large host fish: a deep oval body with dark bands, a pale belly, a gill cover and an eye. */
export const hostFlank = defineShape({
  name: 'host-flank',
  about: 'A large fish flank facing right, with dark bands, a pale belly, lateral line, gill cover and eye.',
  params: { sheen: 0.2, breath: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  // Half-height: deepest through the middle, pinched into a tail stalk at the left.
  float span = sqrt(max(0.0, 1.0 - pow(abs((x - 0.03) / 0.9), 1.85)));
  float stalk = mix(0.24, 1.0, smoothstep(-0.95, -0.18, x));
  float h = 0.68 * span * stalk * (1.0 + 0.015 * sin(p_breath * 6.2831853));
  float spine = 0.045 * sin(x * 2.6 + 0.4);
  float v = y - spine;
  float d = (abs(v) - h) * 0.66;
  // Dark vertical bands crossing the back; they fade toward the pale belly.
  float band = fillw(abs(fract(x * 2.1 + 0.16 * v + 0.1) - 0.5) - 0.28, 0.14);
  vec3 col = mix(c1, c0, 0.9 * smoothstep(-0.5, 0.5, v));
  col = mix(col, c1 * 0.78, 0.62 * band * smoothstep(-0.44, -0.04, v));
  col = mix(col, c2, 0.7 * (1.0 - smoothstep(-0.52, -0.22, v)));
  if (EDGE > 0.2) {
    // Fine markings only in soft themes: lateral line, gill cover and travelling sheen.
    float lat = fillw(abs(v - 0.045 * sin(4.2 * x + 0.3)) - 0.03, 0.07);
    col = mix(col, c1, 0.5 * lat * smoothstep(-0.74, -0.46, x) * (1.0 - smoothstep(0.62, 0.9, x)));
    float gr = length(vec2(x - 0.28, v * 0.92));
    float gill = fillw(abs(gr - 0.27) - 0.028, 0.07) * step(0.31, x) * (1.0 - smoothstep(0.34, 0.44, abs(v)));
    col = mix(col, c1, 0.62 * gill);
    float sheen = fillw(abs(x - p_sheen) - 0.065, 0.1) * (1.0 - smoothstep(0.06, 0.46, abs(v)))
      * smoothstep(-0.86, -0.58, x) * (1.0 - smoothstep(0.52, 0.8, x));
    col = mix(col, c2, 0.34 * sheen);
  }
  // Eye and mouth.
  float er = length(vec2(x - 0.6, v - 0.17));
  col = mix(col, c1, fillw(er - 0.085, 0.09));
  col = mix(col, c2, fillw(er - 0.032, 0.05));
  float mouth = fillw(abs(v + 0.1 + 0.24 * (0.92 - x)) - 0.026, 0.05) * smoothstep(0.76, 0.82, x);
  col = mix(col, c1, 0.75 * mouth);
  return vec4(inked(col, d * 0.6), fillw(d, 0.38));
}`,
});

/** A broad forked tail fin with rays, swaying to one side as the host fish holds station. */
export const hostTail = defineShape({
  name: 'host-tail',
  about: 'A broad forked tail fin with dark rays, swaying behind the host fish.',
  params: { sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  // Sway grows toward the trailing tips at the left.
  float t = clamp((0.98 - x) * 0.5, 0.0, 1.0);
  float v = uv.y - p_sway * t * t;
  float ay = abs(v);
  // The tail widens from a narrow stalk into two swept-back lobes with a notch between them.
  float outer = 0.06 + 0.56 * pow(t, 1.05);
  float notch = 0.4 * pow(clamp((t - 0.38) / 0.62, 0.0, 1.0), 1.3);
  float d = max(max(ay - outer, notch - ay), max(x - 0.94, -x - 0.92));
  float rays = 0.5 + 0.5 * sin(atan(v, x + 0.5) * 15.0);
  vec3 col = mix(c1, c0, (1.0 - smoothstep(-0.35, 0.95, x)));
  if (EDGE > 0.2) col = mix(col, c1 * 0.75, 0.36 * rays * (1.0 - smoothstep(0.45, 0.95, x)));
  col = mix(col, c2, 0.5 * (1.0 - smoothstep(-0.94, -0.4, x)));
  return vec4(inked(col, d * 0.66), fillw(d, 0.34));
}`,
});

/** A spiny dorsal fin combing back from the host fish's back. */
export const hostDorsal = defineShape({
  name: 'host-dorsal',
  about: 'A spiny dorsal fin with dark rays rising from the host fish’s back.',
  params: { sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float t = clamp((x + 1.0) * 0.5, 0.0, 1.0);
  // Tallest over the middle of the back, low toward the head and tail.
  float crest = 0.1 + 0.74 * sin(3.14159 * pow(clamp(t * 0.88 + 0.06, 0.0, 1.0), 0.85));
  float spikes = 0.16 * abs(fract(x * 5.0) - 0.5);
  float top = crest - spikes + p_sway * (0.25 + 0.75 * t) * 0.1;
  // The base follows a gentle arch so it tucks onto the back; the ends stay inside the quad.
  float base = -0.84 + 0.16 * (1.0 - (2.0 * t - 1.0) * (2.0 * t - 1.0));
  float d = max(max(y - top, base - y), abs(x) - 0.9);
  float rays = 0.5 + 0.5 * sin(atan(y - base, (x - 0.05) * 0.5) * 18.0);
  vec3 col = mix(c1 * 0.75, c0, smoothstep(-0.8, 0.55, y));
  if (EDGE > 0.2) col = mix(col, c1 * 0.7, 0.38 * rays * smoothstep(-0.7, 0.1, y));
  col = mix(col, c2, 0.4 * smoothstep(0.35, 0.9, y));
  return vec4(inked(col, d * 0.62), fillw(d, 0.26));
}`,
});

/** A rounded, rayed pectoral fin fanning back from the host flank. */
export const hostFin = defineShape({
  name: 'host-pectoral',
  about: 'A rounded, rayed pectoral fin fanning back along the host fish’s flank.',
  params: { fan: 0.45 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.82, 0.06);
  float r = length(q);
  float a = atan(q.y, q.x);
  float off = abs(abs(a) - 3.14159265);
  float fan = 0.44 + 0.2 * p_fan;
  float edge = mix(0.48, 0.86, 1.0 - smoothstep(0.0, fan, off));
  float d = max(r - edge, (off - fan) * r);
  float rays = 0.5 + 0.5 * sin((a + 3.14159265) * 12.0);
  vec3 col = mix(c0, c1, 0.45 * rays);
  col = mix(col, c2, 0.5 * smoothstep(0.3, 0.85, r));
  return vec4(inked(col, d * 0.68), fillw(d, 0.28));
}`,
});

/** A small vivid cleaner fish: bright body, dark lateral band, forked tail and fluttering fins. */
export const cleanerFish = defineShape({
  name: 'cleaner-fish',
  about: 'A small vivid cleaner fish with a bright flank, dark lateral band, forked tail and fluttering fins.',
  params: { bend: 0, beat: 0, fin: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float tailT = clamp((0.1 - x) / 0.9, 0.0, 1.0);
  float spine = p_bend * x * x - p_beat * tailT * tailT * 0.62;
  float v = uv.y - spine;
  float h = abs(v);
  vec2 bq = vec2((x - 0.1) / 0.72, v / 0.25);
  float body = (length(bq) - 1.0) * 0.22;
  // Forked tail fanning out behind the narrow stalk.
  float u = -x - 0.54;
  float tail = max(max(-u, u - 0.4), max(h - (0.14 + 0.46 * u), (0.03 + 0.2 * u) - h)) * 0.5;
  // Small paired fins that flare out with p_fin.
  vec2 fp = vec2(x - 0.02, h - (0.16 + 0.13 * p_fin));
  vec2 fr = rot2(-0.75) * fp;
  float fins = (length(vec2(fr.x / 0.26, fr.y / 0.085)) - 1.0) * 0.085;
  float d = min(body, min(tail, fins));
  vec3 scale = mix(c1, c0, (1.0 - smoothstep(-0.12, 0.26, h)));
  scale = mix(scale, c2, 0.35 * smoothstep(0.02, 0.2, v));
  float band = fillw(abs(v + 0.02 - 0.05 * sin(3.2 * x)) - 0.036, 0.07);
  scale = mix(scale, c1, 0.76 * band * smoothstep(-0.72, -0.35, x) * (1.0 - smoothstep(0.55, 0.82, x)));
  if (EDGE > 0.2) {
    float side = fillw(abs(v + 0.14 - 0.04 * sin(4.0 * x)) - 0.05, 0.08);
    scale = mix(scale, c2, 0.35 * side * smoothstep(-0.64, -0.3, x) * (1.0 - smoothstep(0.5, 0.82, x)));
  }
  float er = length(vec2(x - 0.64, v - 0.08));
  scale = mix(scale, c1, fillw(er - 0.08, 0.08));
  scale = mix(scale, c2, fillw(er - 0.032, 0.04));
  vec3 finCol = mix(c1, c2, 0.22 * smoothstep(0.08, 0.32, h));
  vec3 col = mix(finCol, scale, fillw(body, 0.14));
  return vec4(inked(col, d * 0.66), fillw(d, 0.32));
}`,
});

/** The shadow pool beneath the fish on the seabed, with slow breathing ripple rings. */
export const seabedPool = defineShape({
  name: 'seabed-pool',
  about: 'A dark shadow pool under the fish with thin breathing ripple rings on the seabed.',
  thin: 'scale',
  params: { scale: 1, shadow: 1, ripple: 0.7, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Long soft shadow of the hovering fish, slightly toward the tail.
  vec2 e = vec2((uv.x + 0.04) * 0.9, uv.y * 1.9);
  float rr = length(e);
  float shadowD = rr - 0.58;
  // Ripple rings that breathe in and out around the shadow.
  float ringD = 1e3;
  float ringTone = 0.0;
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float pulse = 0.5 + 0.5 * sin(6.2831853 * (U * (1.0 + k) + p_phase + k * 0.37));
    float rad = (0.44 + 0.14 * k + 0.04 * pulse) * p_scale;
    float w = 0.016 + 0.009 * k + PIXEL * 0.5;
    float d = abs(rr - rad) - w;
    if (d < ringD) { ringD = d; ringTone = pulse; }
  }
  // The filled shadow pool is for soft themes; flat themes keep only the ripple rings so no solid disc lies down.
  float soft = EDGE < 0.2 ? 0.0 : 1.0;
  float sh = fill(shadowD) * p_shadow * soft;
  float ring = fillw(ringD, 0.08) * p_ripple;
  // The shadow is a deep shade with a faint glossy crown; the rings catch the light.
  float crown = (1.0 - smoothstep(-0.09, 0.16, e.x)) * (1.0 - smoothstep(-0.14, 0.34, abs(e.y)));
  vec3 shade = mix(c0, c1, 0.06 + 0.12 * crown);
  vec3 ringCol = mix(c2, c1, 0.3 + 0.5 * ringTone);
  vec3 col = mix(shade, ringCol, clamp(ring, 0.0, 1.0));
  float a = max(sh * 0.9, ring);
  a = max(a, soft * EDGE * 0.25 * p_shadow * halo(max(shadowD, 0.0), 0.2));
  if (a < 0.004) return vec4(0.0);
  return vec4(col, a);
}`,
});
