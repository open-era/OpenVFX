// Articulated 3-segment folding-rule heron stilts for ambient.heron-leg-stilting.
import { defineShape } from '../core/define.ts';

/**
 * Twin slender wading stilts unfolding upward joint by joint like a folding carpenter's rule: three-toed wading
 * feet planted at the water's edge, lower tarsus, reverse-bent hock hinge, upper shin segment, and a narrow hip
 * bridge connecting the rising stance. Each joint flashes a crisp click of light (c2) as it locks straight.
 */
export const heronStilts = defineShape({
  name: 'heron-stilts',
  about: 'Twin articulated wading stilts unfolding upward joint by joint with glowing lock clicks at each hinge.',
  params: { progress: 0.5, delay: 0.45, taper: 1.0, stance: 0.52, open: 1.0 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b, out float tOut) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  tOut = h;
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  if (p_open <= 0.01) return vec4(0.0);
  // Mirror horizontally with generous 1.35x quad margin so click halos never clip the quad border.
  vec2 p = uv * 1.35;
  vec2 q = vec2(abs(p.x), p.y);
  float baseX = clamp(p_stance * 0.46, 0.14, 0.44);
  float wScale = clamp(p_taper, 0.45, 1.75) * p_open;
  float baseY = -0.86;

  // Staggered 3-segment unfolding driven by p_progress (ramps past 1.0 so lock flashes fade back down).
  float st = clamp(p_delay, 0.08, 0.85) * 0.28;
  float span = max(1.0 - 2.0 * st, 0.2);
  float r1 = p_progress / span;
  float r2 = (p_progress - st) / span;
  float r3 = (p_progress - 2.0 * st) / span;
  float u1 = clamp(r1, 0.0, 1.0);
  float u2 = clamp(r2, 0.0, 1.0);
  float u3 = clamp(r3, 0.0, 1.0);
  float e1 = 1.0 - pow(1.0 - u1, 2.4);
  float e2 = 1.0 - pow(1.0 - u2, 2.4);
  float e3 = 1.0 - pow(1.0 - u3, 2.4);

  // Folding-rule joint kinematics: crouched zig-zag unfolds into tall wading stilts.
  vec2 j0 = vec2(baseX, baseY);
  vec2 j1 = j0 + vec2((1.0 - e1) * 0.19 - 0.02 * e1, mix(0.16, 0.54, e1));
  vec2 j2 = j1 + vec2(-(1.0 - e2) * 0.24 + 0.03 * e2, mix(0.14, 0.56, e2));
  vec2 j3 = j2 + vec2((1.0 - e3) * 0.12 - 0.04 * e3, mix(0.12, 0.54, e3));

  float t1 = 0.0;
  float t2 = 0.0;
  float t3 = 0.0;
  float d1 = segDist(q, j0, j1, t1) - mix(0.044, 0.058, t1) * wScale;
  float d2 = segDist(q, j1, j2, t2) - mix(0.054, 0.072, t2) * wScale;
  float d3 = segDist(q, j2, j3, t3) - mix(0.066, 0.086, t3) * wScale;

  // Splayed wading-bird toes planted on the shallow water surface + hip arch bridging the two stilts.
  float footT = 0.0;
  float dToe1 = segDist(q, j0 - vec2(0.11 * wScale, 0.02), j0 + vec2(0.14 * wScale, -0.01), footT) - 0.03 * wScale;
  float dHip = segDist(q, vec2(0.0, j3.y + 0.06 * wScale), j3, footT) - 0.056 * wScale;

  // Articulated knuckle rings at j1, j2, j3.
  float rJ = 0.09 * wScale;
  float dj1 = length(q - j1) - rJ * 0.94;
  float dj2 = length(q - j2) - rJ * 1.06;
  float dj3 = length(q - j3) - rJ * 1.12;
  float jointD = min(dj1, min(dj2, dj3));
  float limbD = min(min(d1, d2), min(d3, min(dToe1, dHip)));
  float d = min(limbD, jointD);

  // Brief click-of-light flash at each joint right as its segment locks straight, fading cleanly afterwards.
  float click1 = exp(-pow(abs((r1 - 0.94) / 0.16), 2.0));
  float click2 = exp(-pow(abs((r2 - 0.94) / 0.16), 2.0));
  float click3 = exp(-pow(abs((r3 - 0.94) / 0.16), 2.0));
  float jFlash = max(click1 * exp(-pow(max(dj1, 0.0) / 0.13, 2.0)),
                 max(click2 * exp(-pow(max(dj2, 0.0) / 0.14, 2.0)),
                     click3 * exp(-pow(max(dj3, 0.0) / 0.15, 2.0))));

  // Horizontal marsh-reed shadow bars sliding across the stilts.
  float reedBar = 0.5 + 0.5 * sin(q.y * 15.0 + q.x * 4.5);
  float isJoint = step(jointD, limbD + 0.012);
  float isHip = step(dHip, min(min(d1, d2), d3) + 0.008);

  if (EDGE < 0.2) {
    float stepP = min(length(dFdx(p)), length(dFdy(p)));
    // Progressive pixel cutoff: thin tarsus vanishes first as p_open tapers, thickest hip last.
    float vis = step(0.42 * max(stepP, PIXEL * 1.35), 0.086 * wScale);
    float cov = fill(d) * vis;
    vec3 limbCol = mix(c0, c1, step(0.54, reedBar));
    vec3 col = mix(limbCol, c2, clamp(isJoint + isHip * 0.85, 0.0, 1.0));
    col = mix(col, c2, clamp(step(0.32, jFlash), 0.0, 1.0));
    return vec4(inked(col, d * 1.35), cov);
  }

  float body = fillw(d, 0.085);
  vec3 limbCol = mix(c1 * 0.72, c0, 0.44 + 0.48 * (1.0 - reedBar * 0.52));
  vec3 col = mix(limbCol, c2, clamp((1.0 - smoothstep(-0.018, 0.035, jointD)) * 0.78 + (1.0 - smoothstep(-0.015, 0.03, dHip)) * 0.65, 0.0, 1.0));
  col = mix(col, c2, clamp(jFlash * 0.95, 0.0, 1.0));
  float clickHalo = EDGE * 0.85 * jFlash;
  float rimGlow = EDGE * 0.22 * halo(max(d, 0.0), 0.08);
  float a = clamp(max(body, max(clickHalo, rimGlow)), 0.0, 1.0);
  return vec4(inked(col, d * 1.35), a);
}`,
});
