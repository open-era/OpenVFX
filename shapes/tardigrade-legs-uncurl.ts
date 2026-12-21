import { defineShape } from '../core/define.ts';

// Plump water-bear body seen from above, drawn flat on the ground plane and pointing along +x (head to the right).
// Four overlapping trunk lobes and a smaller head make the segmented silhouette; each trunk lobe swells a little as
// its pair of legs pushes out. p_length, p_girth, p_start, p_gap, p_span and p_pairs are supplied by the effect.
const torso = `
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float trunkR(float base, float pairIndex, float openAmt) {
  float t = clamp((U - (p_start + pairIndex * p_gap)) / max(p_span, 0.0001), 0.0, 1.0) * openAmt;
  float swell = 4.0 * t * (1.0 - t);
  float breath = 0.013 * sin(6.2831853 * (U * 1.35 + 0.17 * pairIndex));
  return base * p_girth * (1.0 + 0.11 * p_swell * swell + breath);
}

float bodySdf(vec2 p) {
  float d = length(p - vec2(-0.86 * p_length, 0.0)) - trunkR(0.74, 3.0, step(3.5, p_pairs));
  d = smin(d, length(p - vec2(-0.40 * p_length, 0.0)) - trunkR(0.88, 2.0, step(2.5, p_pairs)), 0.022);
  d = smin(d, length(p - vec2(0.06 * p_length, 0.0)) - trunkR(0.92, 1.0, step(1.5, p_pairs)), 0.022);
  d = smin(d, length(p - vec2(0.50 * p_length, 0.0)) - trunkR(0.88, 0.0, step(0.5, p_pairs)), 0.022);
  float head = 0.64 * p_girth * (1.0 + 0.013 * sin(6.2831853 * (U * 1.35 + 0.74)));
  d = smin(d, length(p - vec2(0.92 * p_length, 0.0)) - head, 0.03);
  return d;
}`;

export const tardigradeBody = defineShape({
  name: 'tardigrade-body',
  about: 'A plump four-segmented water-bear body with a round mouth, two small eyes and paired dorsal bumps, each segment swelling as its leg pair pushes out.',
  params: { length: 0.74, girth: 0.387, start: 0.05, gap: 0.11, span: 0.30, pairs: 4, swell: 1 },
  glsl: torso + `
vec4 shape(vec2 uv) {
  float d = bodySdf(uv);
  float w = max(p_girth, 0.001);
  float dome = clamp(-d / (0.38 * w), 0.0, 1.0);
  vec3 skin = mix(c1, c0, smoothstep(0.40, 0.66, dome));
  // Wet sheen along the upper back, toward the head.
  float sheen = smoothstep(0.28, 0.9, dome) * smoothstep(0.05, 0.95, uv.y / w * 0.72 - uv.x / max(p_length, 0.001) * 0.35 + 0.15);
  skin = mix(skin, c0, 0.5 * sheen);

  float inside = 1.0 - smoothstep(-0.115, -0.045, d);

  // Segment creases bowing toward the tail.
  float yb = clamp(abs(uv.y) / w, 0.0, 1.0);
  float bow = -0.06 * w * (1.0 - yb * yb);
  float xb = min(min(abs(uv.x - (-0.63 * p_length + bow)), abs(uv.x - (-0.17 * p_length + bow))), abs(uv.x - (0.28 * p_length + bow)));
  float crease = fillw(xb - 0.045 * w, 0.14) * inside;
  skin = mix(skin, c1, 0.9 * crease);

  // Paired dorsal bumps: two rows of four on the trunk segments.
  float bd = 1e3;
  for (int j = 0; j < 4; ++j) {
    float xl = j < 1 ? -0.86 : j < 2 ? -0.40 : j < 3 ? 0.06 : 0.50;
    float bx = xl * p_length - 0.02 * w;
    bd = min(bd, min(length(uv - vec2(bx, 0.36 * w)), length(uv - vec2(bx, -0.36 * w))));
  }
  float bump = fillw(bd - 0.135 * w, 0.12) * inside;
  skin = mix(skin, c2, 0.94 * bump);

  // Round snout mouth with a darker opening and a bright lip.
  vec2 mc = vec2(0.92 * p_length + 0.20 * w, 0.0);
  float md = length(uv - mc);
  float mr = 0.19 * w;
  vec3 mcol = mix(c2, c1, step(md, mr * 0.56));
  skin = mix(skin, mcol, 0.97 * fillw(md - mr, 0.16));

  // Two small eyes on the head.
  vec2 ey = vec2(0.92 * p_length - 0.12 * w, 0.42 * w);
  float ed = length(vec2(abs(uv.x - ey.x), abs(uv.y) - ey.y)) - 0.075 * w;
  skin = mix(skin, c1, 0.95 * fillw(ed, 0.10) * inside);

  return vec4(inked(skin, d), fillw(d, 0.30));
}`,
});

// Wet film on the ground around the creature: a wavy meniscus rim hugging the body footprint, with a small ripple
// crescent spreading near each pair of feet as it plants. Laid flat in the ground plane (space: 'ground').
export const groundFilm = defineShape({
  name: 'tardigrade-ground-film',
  about: 'A thin meniscus rim of a water film around the creature, with small ripple crescents spreading out by each pair of feet as they plant.',
  params: { ax: 0.78, ay: 0.78, start: 0.05, gap: 0.11, span: 0.30, pairs: 4, rid: 0.185, expand: 0.2, thick: 1, s0: 0.42, s1: 0.05, s2: -0.33, s3: -0.72 },
  glsl: `
vec4 shape(vec2 uv) {
  float mx = max(p_ax, 0.001);
  float my = max(p_ay, 0.001);
  float qx = uv.x / mx;
  float qy = uv.y / my;
  float q = qx * qx + qy * qy;
  float m = min(mx, my);
  float d = (q - 1.0) * m * 0.5;
  float ang = atan(qy, qx);
  float cs = cos(ang);
  float wav = 0.78 + 0.22 * sin(ang * 5.0 + U * 4.0);
  float rimW = max(0.022 * p_thick * wav, 1.3 * PIXEL);
  float pulse = 0.0;
  float arcCov = 0.0;
  vec3 arcCol = c1;
  for (int j = 0; j < 4; ++j) {
    float pairIndex = float(j);
    float on = step(pairIndex + 0.5, p_pairs);
    float t0 = p_start + pairIndex * p_gap + p_span * 0.68;
    float prog = clamp((U - t0) / max(p_rid, 0.001), 0.0, 1.0) * on;
    float live = on * step(0.0005, prog) * (1.0 - step(0.999, prog));
    float sc = pairIndex < 1.0 ? p_s0 : pairIndex < 2.0 ? p_s1 : pairIndex < 3.0 ? p_s2 : p_s3;
    float lobe = 1.0 - smoothstep(0.07, 0.19, abs(cs - sc));
    pulse += sin(3.14159265 * prog) * lobe * on;
    float s = 1.0 + p_expand * (1.0 - (1.0 - prog) * (1.0 - prog));
    float w = 0.024 * p_thick * pow(max(0.0, 1.0 - prog), 1.3);
    w = max(w, 1.15 * PIXEL) * (1.0 - step(0.88, prog));
    float dq = abs(q - s * s) * m * 0.5;
    float cov = stroke(dq, w) * live * lobe;
    arcCol = mix(arcCol, mix(c1, c0, prog), cov);
    arcCov = max(arcCov, cov);
  }
  float rim = stroke(d, rimW + 0.010 * p_thick * pulse);
  vec3 col = mix(c0, c2, 0.55 + 0.25 * smoothstep(-rimW, rimW, d));
  col = mix(col, c0, 0.35 * clamp(pulse, 0.0, 1.0));
  col = mix(col, arcCol, arcCov);
  float a = max(rim, arcCov);
  if (EDGE > 0.2) {
    float glow = halo(max(d, 0.0), 0.13 * p_thick);
    a = max(a, 0.28 * EDGE * glow);
    float film = (1.0 - smoothstep(0.72, 1.0, q)) * (1.0 - rim);
    col = mix(col, c0, film * 0.65);
    a = max(a, 0.06 * film);
  }
  return vec4(col, a);
}`,
});
