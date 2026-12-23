import { defineShape } from '../core/define.ts';

/** A folded cloth hem that sews its herringbone thread, a rising afterimage and needle glints in passes. */
export const hemEmbroidery = defineShape({
  name: 'golden-hem-embroidery',
  about: 'A draped hem band, its herringbone satin stitches, a lifting golden afterimage and small needle glints.',
  params: {
    pass: 0, count: 10, sag: 0.12, wave: 0.036, folds: 2.2, phase: 0,
    drop: 0.176, gauge: 0.022, sew: 0, trail: 0.72, lift: 0.11, afterglow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float spanW = 0.86;
  float pitch = 2.0 * spanW / p_count;
  float c = 0.05 - p_sag * (1.0 - x * x) + p_wave * sin(p_folds * x + p_phase);
  float ly = y - c;
  if (p_pass < 0.5) {
    float h = 0.5 * p_drop;
    float body = max(abs(ly) - h, max(-0.90 - x, x - 0.90));
    float pleat = 0.5 + 0.5 * sin(x * p_folds * 4.6 + p_phase * 1.7 + ly * 2.4);
    float fold = smoothstep(-h, h, ly);
    vec3 dye = mix(c1, c0, 0.08 + 0.46 * pleat * (0.45 + 0.55 * fold));
    dye *= 0.68 + 0.36 * fold;
    float trim = abs(abs(ly) - h + 0.028 * p_drop) - 0.42 * p_gauge - 0.010;
    dye = mix(dye, c2, 0.74 * fillw(trim, 0.09));
    return vec4(inked(dye, body * 2.2), fillw(body, 0.16));
  }
  float q = (x + spanW) / (2.0 * spanW) * p_count;
  float fi = clamp(floor(q), 0.0, p_count - 1.0);
  float lx = x - (-spanW + (fi + 0.5) * pitch);
  float side = 2.0 * mod(fi, 2.0) - 1.0;
  float tilt = side * 0.58;
  vec2 ax = vec2(sin(tilt), cos(tilt));
  vec2 pr = vec2(lx, ly);
  float al = dot(pr, ax);
  float ac = dot(pr, vec2(ax.y, -ax.x));
  float halfLen = 0.55 * p_drop;
  float r = max(p_gauge, 0.58 * PIXEL);
  float age = p_sew * p_count - fi;
  if (p_pass < 1.5) {
    float grow = clamp(age / 0.86, 0.0, 1.0);
    float tip = halfLen * (2.0 * grow - 1.0);
    float outA = max(max(al - tip, -halfLen - al), 0.0);
    float bulge = 0.86 + 0.14 * sqrt(max(0.0, 1.0 - (al * al) / (halfLen * halfLen)));
    float dStitch = length(vec2(outA, ac)) - r * bulge;
    float ends = max(-0.88 - x, x - 0.88);
    float frontX = -spanW + 2.0 * spanW * clamp(p_sew, 0.0, 1.0);
    float grown = clamp((frontX - x) / 0.035, 0.0, 1.0);
    float rail = abs(abs(ly) - 0.5 * p_drop) - 0.60 * r;
    float railD = max(rail, max(ends, (1.0 - grown) * 0.055));
    float stitchCover = fillw(max(dStitch, ends), 0.05) * smoothstep(0.01, 0.09, grow);
    float railCover = fillw(railD, 0.055) * step(0.001, p_sew);
    float cover = max(stitchCover, railCover);
    if (cover < 0.002) return vec4(0.0);
    float rib = 0.5 + 0.5 * sin(al / max(r, 0.001) * 1.15 + fi * 2.3);
    float round = clamp(ac / max(r * bulge, 0.0001), -1.0, 1.0);
    float sheen = smoothstep(0.0, 0.9, 1.0 - abs(round + 0.32));
    float fresh = (1.0 - smoothstep(0.0, 2.6, age));
    vec3 yarn = mix(c1, c0, 0.28 + 0.44 * rib);
    yarn = mix(yarn, c2, 0.55 * sheen * (0.35 + 0.65 * fresh));
    yarn = mix(yarn, c2, 0.22 * fresh);
    vec3 railYarn = mix(c0, c2, 0.35);
    vec3 col = mix(railYarn, yarn, stitchCover / max(cover, 0.0001));
    return vec4(col, cover);
  }
  if (p_pass < 2.5) {
    float frontX = -spanW + 2.0 * spanW * clamp(p_sew, 0.0, 1.0);
    float behind = frontX - x;
    float trailLen = max(p_trail, 0.05) * 2.0 * spanW;
    float lag = clamp(behind / trailLen, 0.0, 1.0);
    float back = max(0.0, 1.0 - lag);
    float frontSoft = smoothstep(-0.03, 0.05, behind);
    float strength = p_afterglow * frontSoft * back * (0.55 + 0.45 * back);
    float ends = max(-0.90 - x, x - 0.90);
    vec2 pr1 = vec2(lx, ly - p_lift);
    float al1 = dot(pr1, ax);
    float ac1 = dot(pr1, vec2(ax.y, -ax.x));
    float d1 = length(vec2(max(abs(al1) - halfLen, 0.0), ac1)) - r;
    vec2 pr2 = vec2(lx, ly - 2.0 * p_lift);
    float al2 = dot(pr2, ax);
    float ac2 = dot(pr2, vec2(ax.y, -ax.x));
    float d2 = length(vec2(max(abs(al2) - halfLen, 0.0), ac2)) - r;
    float s1 = strength;
    float s2 = strength * 0.62;
    float soft1 = halo(max(d1, 0.0), r * 1.9 + 0.025);
    float soft2 = halo(max(d2, 0.0), r * 2.6 + 0.038);
    float hard1 = fillw(d1 + (1.0 - s1) * r * 1.05, 0.13);
    float hard2 = fillw(d2 + (1.0 - s2) * r * 1.05, 0.15);
    float bandGlow = halo(abs(ly), 0.95 * p_drop + 0.055) * strength * 0.26;
    float cov = 0.0;
    if (EDGE < 0.2) {
      cov = max(hard1, hard2) * step(ends, 0.0);
    } else {
      cov = max(max(soft1 * s1, soft2 * s2 * 0.8), bandGlow) * (1.0 - smoothstep(-0.015, 0.02, ends));
    }
    float hot = clamp(strength * 1.1, 0.0, 1.0);
    vec3 ghost = mix(c2, c0, 0.72 + 0.28 * hot);
    ghost = mix(ghost, c1, 0.36 * hot * hot);
    return vec4(ghost, clamp(cov, 0.0, 1.0));
  }
  float t = clamp((age - 0.72) / 1.25, 0.0, 1.0);
  if (t <= 0.0 || t >= 1.0) return vec4(0.0);
  float pop = sin(3.141593 * t);
  float h1 = hash21(vec2(fi + 3.1, PLAY * 37.0));
  float h2 = hash21(vec2(fi + 19.7, PLAY * 73.0 + 5.0));
  float h3 = hash21(vec2(fi + 41.3, PLAY * 11.0 + 9.0));
  vec2 gp = vec2((h1 - 0.5) * pitch * 0.7, (0.10 + 0.66 * h2) * p_drop + p_lift * 0.5 * t);
  vec2 gq = vec2(lx, ly) - gp;
  float rad = max(0.22 * p_drop * (0.78 + 0.44 * h3) * pop, 0.6 * PIXEL);
  vec2 av = abs(gq);
  float spike = min(av.x + av.y * 4.6, av.y + av.x * 4.6) - rad * 1.55;
  float core = length(gq) - rad * 0.62;
  float d = min(spike, core);
  float ends = max(-0.88 - x, x - 0.88);
  float cover = fillw(max(d, ends), 0.16);
  float soft = 0.0;
  if (EDGE >= 0.2) soft = 1.0;
  float glow = soft * 0.6 * halo(length(gq), rad * 3.4) * pop;
  vec3 col = mix(c0, c1, fillw(length(gq) - rad * 0.55, 0.12));
  return vec4(col, clamp(max(cover, glow), 0.0, 1.0));
}`,
});

export const hemGlint = defineShape({
  name: 'golden-hem-glint',
  about: 'A sharp four-point sewing glint with a hot white-gold centre and a soft warm halo.',
  params: { luster: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 av = abs(uv);
  float r = length(uv);
  float spike = min(av.x + av.y * 4.7, av.y + av.x * 4.7) - 0.85;
  float core = r - 0.34;
  float d = min(spike, core);
  float body = fillw(d, 0.18);
  float hot = fillw(r - 0.30, 0.14);
  vec3 col = mix(c0, c1, hot);
  col = mix(col, c2, 0.42 * p_luster * fillw(d + 0.14, 0.14));
  float soft = 0.0;
  if (EDGE >= 0.2) soft = 1.0;
  float glow = soft * 0.62 * halo(r, 0.96);
  return vec4(inked(col, d), max(body, glow));
}`,
});
