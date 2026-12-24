import { defineShape } from '../core/define.ts';

/** A warm sunlit stone patch that receives the lengthening shadows, lit from the low sun at the left. */
export const beadFloor = defineShape({
  name: 'bead-floor',
  about: 'A sunlit flagstone patch, warm toward the low sun at the left, with faint joints and grain.',
  params: { seed: 0, cx: 0, cy: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE + vec2(p_cx, p_cy);
  vec2 a = abs(uv);
  float rough = vnoise(q * 2.1 + p_seed * 5.0);
  float rim = pow(pow(a.x, 5.0) + pow(a.y, 5.0), 0.2) - (0.955 + 0.03 * (rough - 0.5));
  float mask = fillw(rim * 1.5, 0.35);
  // Flagstones laid in world units so the pattern stays put as the patch enters and leaves.
  vec2 g = q / vec2(1.15, 0.95) + vec2(p_seed * 0.17, p_seed * 0.31);
  vec2 cell = abs(fract(g) - 0.5);
  float joint = smoothstep(0.45, 0.49, max(cell.x, cell.y));
  float tone = vnoise(floor(g) * 3.7 + p_seed * 2.3);
  float grain = 0.90 + 0.08 * vnoise(q * 9.0 + p_seed) + 0.04 * vnoise(q * 27.0 - p_seed * 1.7);
  // The sun sits low to the left: flagstones toward it catch the warm light while the far ones fall into shade.
  float sun = clamp(0.52 - 0.42 * uv.x + 0.26 * uv.y, 0.0, 1.0);
  vec3 stone = mix(c1, c0, smoothstep(0.12, 0.74, sun + (tone - 0.5) * 0.4));
  float tint = hash21(floor(g) + vec2(p_seed, p_seed * 1.7));
  float warm = smoothstep(0.46, 0.64, tint * 0.62 + sun * 0.56);
  stone = mix(stone, c2, 0.74 * warm);
  stone *= grain;
  stone = mix(stone, c1 * 0.82, 0.30 * joint);
  return vec4(inked(stone, rim * 2.0), mask);
}`,
});

/**
 * The cast shadows lying on the floor. The stand's pole and arm, the thread and each hanging bead are projected
 * along the ground away from the sun: a point at height h lands h*S from its base, and a sphere or flange of radius
 * r spreads into an ellipse r*sqrt(1+S^2) long. As S grows with the light lowering, every shadow stretches outward.
 * Thread spools standing on the floor cast the same shadows: two flange ellipses joined by the wound thread.
 */
export const beadShadows = defineShape({
  name: 'bead-shadows',
  about: 'Cast shadows of a hanging bead strand with its stand, and of thread spools on the floor, lengthening away from a low sun.',
  params: {
    cx: 0, cy: 0, env: 1, stretch: 1, slant: 0.42, hookH: 1.4, dropFrac: 0.7, beadN: 5, beadR: 0.11,
    weight: 0.05, spoolN: 0, spoolH: 0.78, spoolR: 0.175, soft: 0.045, depth: 0.78, seed: 0,
  },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float ellDist(vec2 q, vec2 c, vec2 dir, vec2 perp, float a, float b) {
  vec2 rel = q - c;
  vec2 w = vec2(dot(rel, dir), dot(rel, perp));
  return (length(w / vec2(a, b)) - 1.0) * min(a, b);
}
float beadFac(float i) {
  return 0.86 + 0.14 * sin(i * 2.4 + 0.9);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE + vec2(p_cx, p_cy);
  float k = clamp(p_env, 0.0, 1.0);
  float S = max(p_stretch, 0.0);
  vec2 dir = vec2(cos(p_slant), -sin(p_slant));
  vec2 perp = vec2(-dir.y, dir.x);
  float major = sqrt(1.0 + S * S);
  float d = 999.0;
  float far = 0.0;
  float H = p_hookH * k;
  if (p_beadN > 0.5) {
    float armY = 0.955 * H;
    float armX = 0.300 * H;
    float footR = 0.170 * H;
    float poleW = 0.62 * p_weight * k;
    float threadW = 0.17 * p_weight * k;
    vec2 foot = dir * (0.02 * H * S);
    float dFoot = ellDist(q, foot, dir, perp, footR * (1.0 + 0.18 * S), footR);
    vec2 poleTop = dir * (armY * S);
    float dPole = segDist(q, vec2(0.0), poleTop) - poleW;
    vec2 armEnd = poleTop + vec2(armX, 0.0);
    float dArm = segDist(q, poleTop, armEnd) - poleW * 0.85;
    vec2 hook = vec2(armX, 0.0) + dir * (armY * S);
    float dropLen = p_dropFrac * p_hookH * k;
    float hTop = armY - 0.14 * H;
    float hBot = armY - dropLen;
    vec2 threadEnd = vec2(armX, 0.0) + dir * (hBot * S);
    float dThread = segDist(q, hook, threadEnd) - threadW;
    d = min(min(min(dFoot, dPole), dArm), dThread);
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      if (fi < p_beadN - 0.5) {
        float t = p_beadN > 1.5 ? fi / (p_beadN - 1.0) : 0.5;
        float hi = hTop + (hBot - hTop) * t;
        vec2 bc = vec2(armX, 0.0) + dir * (hi * S);
        float r = p_beadR * beadFac(fi) * k;
        d = min(d, ellDist(q, bc, dir, perp, r * major, r));
        far = max(far, clamp(hi * S * 0.42, 0.0, 1.0));
      }
    }
  }
  for (int j = 0; j < 3; j++) {
    float fj = float(j);
    if (fj < p_spoolN - 0.5) {
      float unit = p_spoolH * k;
      float x0 = p_beadN > 0.5 ? -1.22 : -0.82;
      vec2 basej = vec2((x0 + 1.26 * fj) * unit, (p_beadN > 0.5 ? 0.58 : 0.0) * unit);
      float Rf = p_spoolR * k;
      float Rc = 0.62 * Rf;
      vec2 cB = basej + dir * (0.06 * unit * S);
      vec2 cT = basej + dir * (0.94 * unit * S);
      float aF = Rf * major;
      float dSp = min(ellDist(q, cB, dir, perp, aF, Rf), ellDist(q, cT, dir, perp, aF, Rf));
      dSp = min(dSp, segDist(q, cB, cT) - Rc);
      d = min(d, dSp);
      far = max(far, clamp(0.94 * unit * S * 0.7, 0.0, 1.0));
    }
  }
  float soft = p_soft * k * (0.7 + 0.55 * far);
  float crisp = fillw(d, 0.35);
  float pen = 1.0 - smoothstep(-soft, soft, d);
  float cover = mix(crisp, pen, clamp((EDGE - 0.2) / 0.55, 0.0, 1.0));
  float grain = vnoise(q * 21.0 + p_seed * 5.0);
  vec3 shade = mix(c0, c1, clamp(0.32 * (1.0 - cover) + 0.20 * (1.0 - grain), 0.0, 1.0));
  shade *= 0.90 + 0.14 * grain;
  float alpha = cover * (EDGE > 0.2 ? p_depth * (0.86 + 0.14 * grain) : 1.0);
  return vec4(shade, alpha);
}`,
});
