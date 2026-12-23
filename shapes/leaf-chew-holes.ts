import { defineShape } from '../core/define.ts';

// Shared leaf geometry: the whole blade outline, the stem and the local point inside it.
const leafSpace = `
float bladeT(float y) { return (y - p_base) / (p_tip - p_base); }
float bladeHalf(float y) {
  float a = clamp(bladeT(y), 0.0, 1.0);
  float w = p_stem + p_width * pow(max(sin(3.141593 * a), 0.0), 0.62) * (1.0 - 0.25 * a);
  return w * pow(1.0 - a, 0.15);
}
float leafDist(vec2 q) {
  float blade = max(abs(q.x) - bladeHalf(q.y), max(p_base - q.y, q.y - p_tip));
  float stem = max(abs(q.x) - p_stem, max(-q.y, q.y - p_base));
  return min(blade, stem);
}
`;

export const leafBlade = defineShape({
  name: 'leaf-chew-blade',
  about: 'A broad toothed leaf standing on its stem, with a rib, arching side veins and a grainy surface.',
  params: { base: 0.28, tip: 2.92, width: 0.98, stem: 0.055, mid: 1.48 },
  glsl: `${leafSpace}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * SIZE.x, p_mid + uv.y * SIZE.y);
  float a = clamp(bladeT(q.y), 0.0, 1.0);
  float hw = bladeHalf(q.y);
  float ld = leafDist(q);
  float du = ld / SIZE.x;
  float bend = 0.055 * sin((q.y - p_base) * 1.7) * smoothstep(0.0, 0.22, a);
  float xr = q.x - bend;
  float across = clamp(abs(xr) / max(hw, 0.03), 0.0, 1.0);
  float grain = vnoise(vec2(q.x * 15.0, q.y * 23.0) + vec2(PLAY * 9.0));
  float blotch = vnoise(vec2(q.x * 4.5, q.y * 6.5) + vec2(PLAY * 3.0));
  float shade = clamp(0.34 + 0.20 * (1.0 - across) + 0.12 * (1.0 - a) + 0.16 * (blotch - 0.5), 0.0, 1.0);
  vec3 paint = mix(c1, c0, shade * (0.86 + 0.16 * grain));
  float arch = (q.y - p_base) - abs(xr) * 1.05;
  float vein = (1.0 - smoothstep(0.0, 0.10, abs(fract(arch * 2.3 + 0.15) - 0.5)));
  vein *= smoothstep(0.035, 0.13, abs(xr)) * (1.0 - smoothstep(0.70, 0.94, across));
  paint = mix(paint, c2, 0.6 * vein);
  float fine = (1.0 - smoothstep(0.0, 0.085, abs(fract(arch * 5.6 + 0.3) - 0.5)));
  fine *= smoothstep(0.04, 0.14, abs(xr)) * (1.0 - smoothstep(0.66, 0.92, across));
  paint = mix(paint, c2, 0.24 * fine);
  float rib = abs(xr) - (0.032 - 0.018 * a) * smoothstep(0.0, 0.07, a);
  paint = mix(paint, c2, 0.85 * fillw(rib / SIZE.x, 0.09));
  paint = mix(paint, c2, 0.4 * smoothstep(0.80, 1.0, across));
  float stemM = smoothstep(p_base + 0.06, p_base - 0.02, q.y);
  vec3 stemPaint = mix(c1, c2, 0.32 + 0.36 * (1.0 - smoothstep(0.0, 0.035, abs(q.x))));
  paint = mix(paint, stemPaint, stemM);
  return vec4(inked(paint, du), fillw(du, 0.62));
}`,
});

const trailSpace = `
float trailX(float y) {
  return p_lane * bladeHalf(y) + p_bend * (0.62 * sin(6.1 * y + p_phase) + 0.26 * sin(11.7 * y - p_phase));
}
`;

export const chewTrail = defineShape({
  name: 'leaf-chew-trail',
  about: 'A crawling trail of ragged chewed holes with pale torn lips and dark hollow interiors.',
  params: {
    base: 0.28, tip: 2.92, width: 0.98, stem: 0.055, mid: 1.48,
    start: 0.68, span: 1.86, lane: 0, bend: 0.11, phase: 0,
    hole: 0.1, spacing: 0.25, holes: 7, head: 0, salt: 0,
  },
  glsl: `${leafSpace}${trailSpace}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * SIZE.x, p_mid + uv.y * SIZE.y);
  float leaf = leafDist(q);
  float d = 1e3;
  vec2 bc = vec2(0.0);
  float hs = 0.5;
  for (int i = 0; i < 8; ++i) {
    float fi = float(i);
    if (fi < p_holes) {
      float h1 = hash21(vec2(fi + 3.0, p_salt + 0.37));
      float h2 = hash21(vec2(fi + 11.0, p_salt + 5.13));
      float along = (fi + 0.5) * p_spacing + (h1 - 0.5) * p_spacing * 0.36;
      float cy = p_start + along;
      float tk = clamp(along / max(p_span, 0.001), 0.0, 1.0);
      float grow = clamp((p_head - tk) / 0.08, 0.0, 1.0);
      if (grow > 0.002) {
        float cx = trailX(cy) + (h2 - 0.5) * p_hole * 0.45;
        float r = p_hole * (0.74 + 0.48 * h1) * grow;
        vec2 dv = q - vec2(cx, cy);
        float ang = atan(dv.y, dv.x + 1e-4);
        float rag = 1.0 + 0.1 * sin(2.0 * ang + h1 * 6.283) + 0.065 * sin(3.0 * ang - h2 * 4.7)
                  + 0.11 * (vnoise(q * 26.0 + vec2(fi * 3.7, hs)) - 0.5);
        float hi = length(dv) - r * rag;
        if (hi < d) {
          d = hi;
          bc = vec2(cx, cy);
          hs = h1;
        }
      }
    }
  }
  float dy = clamp((q.y - bc.y) / max(p_hole, 0.01), -1.0, 1.0);
  vec3 voidCol = c1 * (0.10 + 0.12 * smoothstep(-0.8, 1.0, dy));
  float fibre = vnoise(q * 33.0 + vec2(p_salt + hs * 4.0, hs * 2.0));
  vec3 rimCol = mix(mix(c0, c1, 0.30 + 0.35 * fibre), c2, 0.14 * fibre);
  vec3 paint = mix(voidCol, rimCol, smoothstep(-0.05, -0.012, d));
  float lip = 0.02 * (0.5 + 0.8 * vnoise(q * 38.0 + vec2(hs * 6.0, p_salt)));
  float ed = d - lip;
  float a = fillw(ed / SIZE.x, 0.12) * fillw(leaf / SIZE.x, 0.62);
  return vec4(inked(paint * (0.90 + 0.16 * fibre), ed * 2.6 / SIZE.x), a);
}`,
});

export const grub = defineShape({
  name: 'leaf-chew-grub',
  about: 'A fat segmented grub with a pale glossy back, darker head capsule, tiny jaws and short prolegs.',
  params: { wig: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float arch = 0.06 * p_wig * (1.0 - q.x * q.x);
  vec2 r = vec2(q.x, q.y - arch);
  float body = 1e3;
  for (int i = 0; i < 5; ++i) {
    float fi = float(i);
    float cx = -0.68 + 0.30 * fi;
    float rr = 0.27 * (0.72 + 0.28 * sin(3.141593 * (fi + 0.55) / 5.3));
    body = min(body, length(r - vec2(cx, 0.0)) - rr);
  }
  float legs = 1e3;
  for (int i = 0; i < 3; ++i) {
    float fi = float(i);
    legs = min(legs, length(r - vec2(-0.46 + 0.31 * fi, -0.30)) - 0.082);
  }
  float headD = length(r - vec2(0.64, 0.02)) - 0.235;
  float jaws = min(length(r - vec2(0.83, 0.075)) - 0.07, length(r - vec2(0.83, -0.075)) - 0.07);
  float d = min(min(body, legs), min(headD, jaws));
  float lit = clamp(0.5 + 0.42 * r.y / 0.27, 0.0, 1.0);
  float seg = fract((r.x + 0.68) / 0.30);
  float seam = 1.0 - smoothstep(0.0, 0.16, abs(seg - 0.5));
  vec3 skin = mix(c2, c0, 0.30 + 0.62 * lit);
  skin = mix(skin, c1, 0.42 * seam);
  float gloss = length((r - vec2(-0.10, 0.14)) * vec2(0.42, 1.6)) - 0.11;
  skin = mix(skin, c1, 0.5 * fillw(gloss, 0.25));
  vec3 headPaint = mix(c2, c0, 0.18 + 0.24 * lit);
  vec3 paint = mix(skin, headPaint, (1.0 - smoothstep(-0.02, 0.015, headD)));
  paint = mix(paint, mix(c2, c1, 0.25), (1.0 - smoothstep(-0.015, 0.02, jaws)));
  float legM = (1.0 - smoothstep(-0.02, 0.01, legs)) * (1.0 - smoothstep(-0.30, -0.255, r.y));
  paint = mix(paint, mix(c2, c0, 0.25), 0.75 * legM);
  return vec4(inked(paint, d), fillw(d, 0.5));
}`,
});
