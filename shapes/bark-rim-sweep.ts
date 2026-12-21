import { defineShape } from '../core/index.ts';

/** A round sawn log end: pale growth rings inside a ragged dark bark rim that appears section by section. */
export const sawnLog = defineShape({
  name: 'sawn-log',
  about: 'A pale sawn log end with growth rings, radial checks and a ragged bark rim revealed section by section.',
  params: { rim: 0.26, rings: 6, bark: 0.1, crack: 0.55, reveal: 0, start: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  vec2 dir = uv / max(r, 1e-4);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float lump = vnoise(dir * 3.1 + vec2(PLAY * 13.0, PLAY * 7.0));
  float fine = vnoise(dir * 7.3 + vec2(PLAY * 5.0, 3.0));
  float outer = 0.94 - p_bark * (0.10 + 0.22 * lump + 0.08 * fine);
  float faceR = outer * (1.0 - p_rim);
  float dFace = r - faceR;
  float face = fillw(dFace, 0.62);
  float rr = clamp(r / max(faceR, 1e-3), 0.0, 1.0);
  float wob = 0.35 * sin(a * 2.0 + PLAY * 6.2831853) + 0.15 * sin(a * 5.0 + PLAY * 3.0);
  float ring = 0.5 + 0.5 * sin(rr * p_rings * 6.2831853 + wob + rr * 1.5);
  float band = smoothstep(0.42, 0.92, ring);
  float grain = vnoise(vec2(rr * 11.0, cos(a) * 2.2) + vec2(PLAY * 17.0, sin(a) * 1.9));
  vec3 faceCol = mix(c0, c2, 0.10 + 0.24 * grain + 0.16 * (1.0 - rr));
  faceCol = mix(faceCol, c1, 0.58 * band * (0.32 + 0.68 * rr));
  float split = 0.0;
  for (int i = 0; i < 3; i++) {
    float fa = PLAY * 6.2831853 + float(i) * 2.39996;
    float da = abs(atan(sin(a - fa), cos(a - fa)));
    float w = 0.016 + 0.045 * p_crack;
    float line = 1.0 - smoothstep(0.0, w, da);
    float reach = smoothstep(0.08, 0.42, rr) * (1.0 - smoothstep(0.80, 0.97, rr));
    split = max(split, line * reach);
  }
  faceCol = mix(faceCol, c1 * 0.48, split * (0.50 + 0.42 * p_crack));
  faceCol = inked(faceCol, dFace);
  float inBark = fillw(r - outer, 0.55) * fillw(faceR - r, 0.55);
  float plate = fbm(dir * 6.0 + vec2(PLAY * 8.0, r * 5.0));
  float plate2 = vnoise(dir * 13.0 + vec2(PLAY * 3.0, r * 9.0));
  float rough = clamp(p_bark * 5.0, 0.0, 1.0);
  vec3 barkCol = mix(c1 * mix(0.88, 0.48, rough), c1, plate);
  float lip = 1.0 - smoothstep(0.0, 0.055, r - faceR);
  barkCol = mix(barkCol, c2 * 0.82, 0.34 * rough * smoothstep(0.56, 0.96, plate2));
  barkCol = mix(barkCol, c2, 0.42 * lip);
  float delta = mod(a - p_start, 6.2831853);
  float span = p_reveal * 6.2831853;
  float aaA = mix(0.012, 0.075, soft);
  float rem = span - delta;
  float rev = smoothstep(-aaA, aaA, rem) * step(0.001, span);
  rev = max(rev, smoothstep(6.20, 6.283, span));
  rev = mix(step(0.0, rem) * step(0.001, span), rev, soft);
  rev = max(rev, smoothstep(6.20, 6.283, span));
  float barkCov = inBark * rev;
  float baseCov = stroke(r - (outer - 0.012), 0.010);
  vec3 outerCol = mix(c1 * 0.72, barkCol, clamp(barkCov / max(max(barkCov, baseCov), 1e-3), 0.0, 1.0));
  outerCol = inked(outerCol, r - outer);
  vec3 col = mix(outerCol, faceCol, face);
  float alpha = max(face, max(barkCov, baseCov));
  return vec4(col, alpha);
}`,
});

/** A radial clock-hand shadow with a fading wake and a bright leading edge. */
export const sweepHand = defineShape({
  name: 'sweep-hand',
  about: 'A radial shadow hand with a fading wake and bright leading edge, sweeping around a log end.',
  params: { angle: 0, hand: 0.4, tail: 0.85, inner: 0.66 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float sd = atan(sin(p_angle - a), cos(p_angle - a));
  float t = clamp(r / max(p_inner, 0.02), 0.0, 1.0);
  float arm = p_hand * mix(1.18, 0.58, t);
  float aa = mix(0.010, 0.020 + 0.030 * EDGE, soft);
  float lead = smoothstep(-aa, aa, sd);
  float back = 1.0 - smoothstep(arm - aa, arm + aa, sd);
  float hand = lead * back;
  float wakeSpan = mix(0.55, 1.0, soft);
  float wq = clamp((sd - arm) / max(p_tail * wakeSpan, 0.001), 0.0, 1.0);
  float wake = (1.0 - wq) * (1.0 - wq) * step(arm, sd);
  float live = step(0.004, p_hand);
  float cover = mix(hand + wake, hand + wake * 0.55, soft);
  float rad = fillw(r - 0.955, 0.75);
  float inside = 1.0 - smoothstep(p_inner - 0.05, p_inner + 0.03, r);
  vec3 dark = mix(c0, c1, mix(0.22, 0.12, soft));
  vec3 col = dark * mix(mix(0.64, 0.74, soft), mix(0.32, 0.50, soft), inside);
  float glint = 1.0 - smoothstep(0.0, 1.0, abs(sd - 0.028) / max(0.018 + 0.012 * EDGE, 0.008));
  glint = glint * glint * smoothstep(0.10, 0.28, r) * (1.0 - smoothstep(0.86, 0.955, r)) * live;
  col = mix(col, c2 * 0.92, glint * mix(0.55, 0.72, soft));
  float aSoft = clamp(cover * rad * mix(0.68, 0.92, inside), 0.0, 1.0);
  float aFlat = clamp(hand + wake, 0.0, 1.0) * rad;
  float alpha = mix(aFlat, aSoft, soft) * live;
  return vec4(col, alpha);
}`,
});
