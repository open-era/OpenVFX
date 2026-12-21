// Shapes for a pipe dripping into a spreading puddle: a banded pipe spout, a growing shoreline puddle
// with a wet rim and sheen, and a glossy bead or falling teardrop.
import { defineShape } from '../core/define.ts';

/** A horizontal pipe with a bolted flange, a downward elbow spout and a banded mouth opening. */
export const pipeSpout = defineShape({
  name: 'pipe-spout',
  about: 'A horizontal pipe with a bolted flange, an elbow spout pointing down and dark mouth opening.',
  params: { gloss: 1 },
  glsl: `
float psSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float psBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sc = SIZE.y / 0.46;
  float rp = 0.20 * sc;
  float sx = SIZE.x - 0.60 * sc;
  float yA = 0.12 * sc;
  float mouthY = -0.32 * sc;
  float dH = psSeg(q, vec2(-SIZE.x + 0.30 * sc, yA), vec2(sx, yA)) - rp;
  float dV = max(abs(q.x - sx) - rp, max(mouthY - q.y, q.y - yA));
  float dPipe = min(dH, dV);
  float dFlange = psBox(q - vec2(sx - 0.48 * sc, yA), vec2(0.075 * sc, rp * 1.20), 0.03 * sc);
  float dEnd = psBox(q - vec2(-SIZE.x + 0.42 * sc, yA), vec2(0.06 * sc, rp * 1.17), 0.026 * sc);
  float dCuff = psBox(q - vec2(sx, mouthY + 0.08 * sc), vec2(rp * 1.40, 0.085 * sc), 0.034 * sc);
  float d = min(dPipe, min(min(dFlange, dEnd), dCuff));

  // Cross-pipe coordinate for cylinder shading: horizontal run uses y, spout uses x.
  float t = q.x > sx - rp + 0.03 ? (q.x - sx) / rp : (q.y - yA) / rp;
  vec3 body = mix(c1, c0, smoothstep(-0.98, -0.05, t));
  body = mix(body, c1, 0.45 * smoothstep(0.42, 0.98, t));
  float catchl = smoothstep(0.16, 0.34, t) * (1.0 - smoothstep(0.50, 0.68, t));
  body = mix(body, c2, clamp(0.62 * p_gloss * catchl, 0.0, 1.0));

  vec3 ringCol = mix(c1, c2, 0.70 + 0.25 * catchl * p_gloss);
  vec3 cuff = mix(mix(c2, c1, 0.30), c2, clamp(0.55 + 0.45 * catchl * p_gloss, 0.0, 1.0));
  vec2 mo = (q - vec2(sx, mouthY + 0.010)) / vec2(rp * 0.96, rp * 0.38);
  float mouth = 1.0 - smoothstep(0.82, 1.0, length(mo));
  cuff = mix(cuff, c1 * 0.45, mouth * 0.95);

  vec3 col = body;
  float inFlange = 1.0 - smoothstep(-0.008, 0.008, min(dFlange, dEnd) - dPipe);
  float inCuff = 1.0 - smoothstep(-0.008, 0.008, dCuff - dPipe);
  col = mix(col, ringCol, inFlange);
  col = mix(col, cuff, inCuff);

  return vec4(inked(col, d / sc), fillw(d / sc, 0.55));
}`,
});

/** A spreading ground puddle: a shaded pool with a wavy shoreline and a bright sheen highlight. */
export const puddlePool = defineShape({
  name: 'puddle-pool',
  about: 'A spreading ground puddle shading from its bright centre to a deep rim, with a glow sheen on its surface.',
  params: { radius: 0.6, irregular: 0.55, seed: 1.2, gloss: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  if (p_radius < 0.01) return vec4(0.0);
  float ang = atan(uv.y, uv.x);
  float rim = 0.81 + p_irregular * (0.070 * sin(2.0 * ang + p_seed) + 0.060 * sin(3.0 * ang - 1.3 * p_seed) + 0.036 * sin(5.0 * ang + 0.7 * p_seed + 0.9) + 0.018 * sin(9.0 * ang + 2.3 * p_seed));
  float R = rim * p_radius;
  float rad = length(uv);
  float d = rad - R;
  float inner = rad / max(R, 1e-3);

  vec3 col = mix(c0, c1, 0.12 + 0.60 * smoothstep(0.10, 1.0, inner));
  vec2 sh = (uv - vec2(0.26, -0.24) * p_radius) / max(p_radius, 0.05);
  col = mix(col, c1, 0.30 * (1.0 - smoothstep(0.10, 0.80, length(sh))));

  vec2 hp = (uv - vec2(-0.30, 0.20) * p_radius) / max(vec2(0.27, 0.115) * p_radius, vec2(0.01));
  float sheen = 1.0 - smoothstep(0.55, 1.05, length(hp));
  sheen *= 1.0 - smoothstep(0.76, 0.94, inner);
  col = mix(col, c2, sheen * clamp(0.48 + 0.42 * p_gloss, 0.0, 1.0));

  vec2 gp = (uv - vec2(0.25, -0.07) * p_radius) / max(vec2(0.085, 0.058) * p_radius, vec2(0.005));
  float glint = 1.0 - smoothstep(0.50, 1.02, length(gp));
  col = mix(col, c2, 0.72 * glint * clamp(p_gloss, 0.0, 1.0));

  return vec4(inked(col, d), fillw(d, 0.34));
}`,
});

/** The raised wet rim around a spreading puddle with a bright catchlight on its upper arc. */
export const puddleEdge = defineShape({
  name: 'puddle-edge',
  about: 'The raised wet rim around a spreading puddle, with a bright catchlight on its upper arc.',
  params: { radius: 0.6, irregular: 0.55, seed: 1.2, gloss: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  if (p_radius < 0.01) return vec4(0.0);
  float ang = atan(uv.y, uv.x);
  float rim = 0.81 + p_irregular * (0.070 * sin(2.0 * ang + p_seed) + 0.060 * sin(3.0 * ang - 1.3 * p_seed) + 0.036 * sin(5.0 * ang + 0.7 * p_seed + 0.9) + 0.018 * sin(9.0 * ang + 2.3 * p_seed));
  float R = rim * p_radius;
  float rad = length(uv);
  float dBand = max(rad - R, R * 0.86 - rad);
  vec3 col = c0;
  float up = 1.0 - smoothstep(0.35, 1.05, abs(ang - 2.35));
  col = mix(col, c1, 0.75 * up * clamp(p_gloss, 0.0, 1.0));
  return vec4(inked(col, dBand), fillw(dBand, 0.5));
}`,
});

/** A glossy hanging bead or falling teardrop with a bright glint and shaded underside. */
export const liquidDrop = defineShape({
  name: 'liquid-drop',
  about: 'A glossy bead or falling teardrop tapering to a tail, with a bright glint and shaded underside.',
  params: { tail: 0.3, gloss: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  float cy = -0.22;
  float rad = 0.68;
  float dCircle = length(uv - vec2(0.0, cy)) - rad;
  float tip = mix(cy + rad, 0.95, p_tail);
  float span = max(tip - cy, 1e-3);
  float t = clamp((uv.y - cy) / span, 0.0, 1.0);
  float w = rad * pow(max(1.0 - t, 0.0), 0.85);
  float dTail = max(abs(uv.x) - w, max(cy - uv.y, uv.y - tip));
  float d = min(dCircle, dTail);

  float rNorm = clamp(length(uv - vec2(0.0, cy)) / rad, 0.0, 1.5);
  vec3 col = mix(c0, c1, 0.10 + 0.58 * smoothstep(0.28, 1.0, rNorm));
  float under = 1.0 - smoothstep(-0.52, 0.06, uv.y - cy);
  col = mix(col, c1, 0.38 * under);

  vec2 hp = (uv - vec2(-0.25, cy + 0.12)) / vec2(0.17, 0.23);
  float gl = length(hp) - 1.0;
  float glint = (PIXEL > 0.0 ? step(gl, 0.0) : 1.0 - smoothstep(-0.30, 0.20, gl)) * clamp(0.55 + 0.45 * p_gloss, 0.0, 1.0);
  col = mix(col, c2, glint);

  vec2 dp = (uv - vec2(0.24, cy - 0.22)) / vec2(0.09, 0.09);
  float pin = 1.0 - smoothstep(0.6, 1.0, length(dp));
  col = mix(col, c2, 0.45 * pin * clamp(p_gloss, 0.0, 1.2));

  return vec4(inked(col, d), fillw(d, 0.55));
}`,
});
