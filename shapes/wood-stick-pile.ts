import { defineShape } from '../core/define.ts';

/**
 * A stacked heap of cut wooden sticks lying in tiers, seen from the front at a slight downward angle.
 * Each tier above rests in the valley of the one below, and the two top sticks slide out down the slopes.
 * `uv.x` spans the quad's width and `uv.y` its height, with the ground at `uv.y = -1`.
 */
export const stickPile = defineShape({
  name: 'wood-stick-pile',
  about: 'A stacked pile of cut wooden sticks in tiers, with cut end grain and grain lines, settling and sliding.',
  params: { settle: 0, slide: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float A = max(ASPECT, 0.5);
  vec2 p = vec2(uv.x * A, uv.y);
  float seed = PLAY * 17.3;
  vec3 col = vec3(0.0);
  float cov = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float t = floor(fi * 0.5);
    float side = mod(fi, 2.0);
    float sgn = side * 2.0 - 1.0;
    float prog = t / 3.0;
    float r0 = hash21(vec2(fi + 2.3, seed + 1.0));
    float r1 = hash21(vec2(fi + 5.7, seed + 4.0));
    float r2 = hash21(vec2(fi + 8.1, seed + 9.0));
    float rad = mix(0.30, 0.22, prog) * (0.86 + 0.22 * r0);
    float sT = mix(1.0, 0.46, pow(prog, 0.85));
    float halfLen = A * 0.50 * sT * (0.88 + 0.20 * r1);
    float cx = sgn * A * 0.18 * sT * (0.82 + 0.36 * r2);
    float cy = -1.0 + 0.42 + t * mix(0.41, 0.32, p_settle) + (r1 - 0.5) * 0.03;
    float ang = sgn * 0.055 * (0.35 + r2) * (1.0 - 0.55 * prog) + 0.03 * (r0 - 0.5);
    cx *= 1.0 + 0.14 * p_settle * prog;
    // The top two sticks slide down and out to lie on the ground beside the pile.
    if (i >= 6) {
      float restX = sgn * A * 0.70;
      float restY = -1.0 + rad + 0.05;
      float sl = p_slide;
      cx = mix(cx, restX, sl);
      cy = mix(cy, restY, sl);
      ang = mix(ang, sgn * 0.14, sl);
    } else {
      cx += sgn * A * 0.065 * p_slide * prog;
      cy -= 0.05 * p_slide * prog;
    }
    vec2 d0 = p - vec2(cx, cy);
    float ca = cos(ang), sa = sin(ang);
    vec2 l = vec2(d0.x * ca + d0.y * sa, -d0.x * sa + d0.y * ca);
    float d = length(vec2(max(abs(l.x) - (halfLen - rad), 0.0), l.y)) - rad;
    if (d < 0.12) {
      float ny = clamp(l.y / rad, -1.0, 1.0);
      float nx = clamp(l.x / max(halfLen, 0.001), -1.0, 1.0);
      float lit = clamp(0.52 + 0.60 * ny - 0.12 * nx, 0.0, 1.0);
      float grain = sin(l.x * 9.0 + 1.6 * sin(l.x * 3.1 + r0 * 6.28) + ny * 1.5 + fi * 1.7);
      vec3 wood = mix(c1 * 0.82, c0, smoothstep(0.05, 0.95, lit));
      wood *= 0.90 + 0.10 * grain;
      float hi = smoothstep(0.25, 0.70, ny);
      wood = mix(wood, c2, 0.47 * smoothstep(0.08, 0.68, ny) * (0.65 + 0.35 * sin(l.x * 5.0 + r2 * 5.0)));
      // Cut end grain rings on both ends, drawn as flattened ovals.
      float e = length(vec2((abs(l.x) - (halfLen - rad * 0.60)) / max(rad * 0.55, 0.001), l.y / max(rad, 0.001)));
      float endMask = (1.0 - smoothstep(0.82, 1.04, e)) * step(abs(l.x), halfLen - rad * 0.05);
      vec3 endWood = mix(c2, c0, 0.24 + 0.32 * smoothstep(0.1, 0.9, sin(e * 8.5 + r0 * 5.0)));
      endWood = mix(endWood, c1, 0.2 * smoothstep(0.6, 0.95, sin(e * 15.0 + r0 * 3.0)));
      wood = mix(wood, endWood, endMask * 0.85);
      // A knot on some sticks.
      vec2 kp = vec2((l.x - (r1 - 0.5) * halfLen * 0.9) * 3.2, l.y);
      float kr = length(kp);
      wood = mix(wood, c1 * 0.55, 0.55 * (1.0 - smoothstep(0.05, 0.12, kr)) * step(0.38, r2));
      // The underside of each cylinder falls into shade so tiers separate without an outline.
      wood *= 0.56 + 0.44 * smoothstep(-1.0, -0.05, ny);
      float a = fillw(d, 0.24);
      col = mix(col, inked(wood, d * 0.5), a);
      cov = max(cov, a);
    }
  }
  return vec4(col, cov);
}`,
});

/**
 * One cut wooden stick across its quad, used by flat hosts as the falling stick fallback.
 * `uv.x` runs along the stick and `uv.y` across its thickness.
 */
export const looseStick = defineShape({
  name: 'loose-stick',
  about: 'A single cut wooden stick seen from the side, with end grain, grain lines and shaded underside.',
  params: { grain: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float asp = max(ASPECT, 0.6);
  float rr = 1.0 / asp;
  float d = length(vec2(max(abs(uv.x) - (1.0 - rr), 0.0), uv.y)) - 1.0;
  float ny = clamp(uv.y, -1.0, 1.0);
  float lit = clamp(0.52 + 0.60 * ny, 0.0, 1.0);
  float grain = sin(uv.x * 7.0 + 1.5 * sin(uv.x * 3.0 + p_grain * 6.28) + ny * 1.4);
  vec3 wood = mix(c1 * 0.82, c0, smoothstep(0.05, 0.95, lit));
  wood *= 0.90 + 0.10 * grain;
  wood = mix(wood, c2, 0.47 * smoothstep(0.08, 0.68, ny));
  float e = length(vec2((abs(uv.x) - (1.0 - rr * 0.60)) / max(rr * 0.55, 0.001), ny));
  float endMask = 1.0 - smoothstep(0.82, 1.04, e);
  vec3 endWood = mix(c2, c0, 0.24 + 0.32 * smoothstep(0.1, 0.9, sin(e * 8.5 + p_grain * 5.0)));
  endWood = mix(endWood, c1, 0.2 * smoothstep(0.6, 0.95, sin(e * 15.0 + p_grain * 3.0)));
  wood = mix(wood, endWood, endMask * 0.85);
  wood *= 0.56 + 0.44 * smoothstep(-1.0, -0.05, ny);
  return vec4(inked(wood, d * 0.5), fillw(d, 0.4));
}`,
});

/**
 * A soft contact shadow under the pile. It has a solid body in flat themes (no alpha dither) and a soft
 * penumbra only in themes with soft edges.
 */
export const pileShadow = defineShape({
  name: 'pile-shadow',
  about: 'A soft dark pool of shadow on the ground beneath a heap, with a crisp edge in flat styles.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.85, r));
  if (EDGE > 0.2) {
    float a = clamp(1.0 - r, 0.0, 1.0);
    return vec4(col, a * a * 0.72);
  }
  return vec4(col, fill(r - 0.82));
}`,
});
