import { defineShape } from '../core/define.ts';

// All passes share one rig: a pivot near the top of the wall, a swinging trapeze bar,
// and a hanging gymnast whose silhouette drifts to the right like a cast shadow.
export const gymnastShadow = defineShape({
  name: 'gymnast-shadow',
  about: 'A lit masonry wall, a dusty chalk arc and the swinging cast shadow of a gymnast on a trapeze.',
  params: {
    pass: 0, phase: 0, lean: 0, swing: 0.46, offset: 0.22, softness: 0.026, depth: 0.86,
    cycles: 1, drop: 0.68, body: 1, limb: 1, arch: 0.35, frame: 1.1, chalk: 0.55, motion: 1,
  },
  glsl: `float gymSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 e = b - a;
  return length(p - a - e * clamp(dot(p - a, e) / max(dot(e, e), 1e-6), 0.0, 1.0)) - r;
}
vec2 gymSpin(vec2 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}
float gymLeg(vec2 p, vec2 hip, float ang, float knee, float H, float L) {
  vec2 l = gymSpin(p - hip, -ang);
  float d = gymSeg(l, vec2(0.0), vec2(0.0, 0.190 * H), 0.047 * H * L);
  vec2 k = l - vec2(0.0, 0.190 * H);
  k = gymSpin(k, -knee);
  d = min(d, gymSeg(k, vec2(0.0), vec2(0.0, 0.180 * H), 0.030 * H * L));
  d = min(d, gymSeg(k, vec2(0.0, 0.172 * H), vec2(0.0, 0.240 * H), 0.016 * H * L));
  return d;
}
float gymBody(vec2 p, float H, float L, float bend, float splay) {
  // p: x right, y down from the bar; the figure hangs by both hands.
  float d = gymSeg(p, vec2(-0.186 * H, 0.004 * H), vec2(-0.204 * H, 0.148 * H), 0.030 * H * L);
  d = min(d, gymSeg(p, vec2(0.186 * H, 0.004 * H), vec2(0.204 * H, 0.148 * H), 0.030 * H * L));
  d = min(d, gymSeg(p, vec2(-0.204 * H, 0.150 * H), vec2(-0.112 * H, 0.312 * H), 0.035 * H * L));
  d = min(d, gymSeg(p, vec2(0.204 * H, 0.150 * H), vec2(0.112 * H, 0.312 * H), 0.035 * H * L));
  d = min(d, length(p - vec2(-0.186 * H, 0.002 * H)) - 0.040 * H * L);
  d = min(d, length(p - vec2(0.186 * H, 0.002 * H)) - 0.040 * H * L);
  d = min(d, gymSeg(p, vec2(-0.104 * H, 0.316 * H), vec2(0.104 * H, 0.316 * H), 0.060 * H * L));
  d = min(d, gymSeg(p, vec2(0.0, 0.350 * H), vec2(0.0, 0.445 * H), 0.098 * H * L));
  d = min(d, gymSeg(p, vec2(0.0, 0.445 * H), vec2(0.0, 0.522 * H), 0.080 * H * L));
  d = min(d, gymSeg(p, vec2(-0.062 * H, 0.560 * H), vec2(0.062 * H, 0.560 * H), 0.076 * H * L));
  d = min(d, gymSeg(p, vec2(0.0, 0.198 * H), vec2(0.0, 0.330 * H), 0.029 * H * L));
  d = min(d, length(p - vec2(0.0, 0.120 * H)) - 0.078 * H * L);
  d = min(d, length(p - vec2(0.060 * H, 0.082 * H)) - 0.036 * H * L);
  d = min(d, gymLeg(p, vec2(-0.060 * H, 0.572 * H), bend - splay, 0.55 * bend, H, L));
  d = min(d, gymLeg(p, vec2(0.060 * H, 0.572 * H), bend + splay, 0.55 * bend, H, L));
  return d;
}
float gymRig(vec2 loc, float drop, float barHalf) {
  float rope = max(0.016, 0.62 * PIXEL);
  float d = gymSeg(loc, vec2(-barHalf, drop), vec2(barHalf, drop), 0.031);
  d = min(d, gymSeg(loc, vec2(-0.045, -0.005), vec2(-barHalf, drop), rope));
  d = min(d, gymSeg(loc, vec2(0.045, -0.005), vec2(barHalf, drop), rope));
  return d;
}
vec3 gymWall(vec2 uv) {
  vec2 tile = (uv + vec2(0.07, 0.11)) * vec2(2.2, 4.4);
  tile.x += mod(floor(tile.y), 2.0) * 0.5;
  vec2 seam = (0.5 - abs(fract(tile) - 0.5)) / vec2(2.2, 4.4);
  float joint = min(seam.x, seam.y);
  float mortar = fillw(joint - max(0.008, PIXEL * 0.22), 0.05);
  float grain = hash21(floor(tile) + vec2(5.0, 8.0));
  float lip = fillw(abs(seam.y - 0.016) - 0.005, 0.04) * step(0.5, fract(tile.y));
  float relief = (0.82 + 0.16 * grain + 0.10 * lip) * (1.0 - 0.22 * mortar);
  float mott = vnoise(uv * 3.4 + vec2(1.7, 4.2));
  relief *= 0.93 + 0.11 * mott;
  float sun = clamp(1.0 - length((uv - vec2(-0.12, 0.20)) * vec2(0.95, 1.02)) * 0.78, 0.0, 1.0);
  vec3 base = mix(c0, c1, smoothstep(0.12, 0.74, 1.04 - sun * 0.92));
  vec3 lit = mix(base, c2, 0.45 * smoothstep(0.22, 0.96, sun));
  float beam = length(vec2(uv.x + 0.06 * uv.y, uv.y * 1.02));
  lit *= 1.0 - 0.22 * smoothstep(0.72, 0.95, beam);
  return lit * relief;
}
vec4 shape(vec2 uv) {
  float beam = length(vec2(uv.x + 0.06 * uv.y, uv.y * 1.02));
  float wallMask = fillw(beam - 0.93, 0.7);
  if (p_pass < 0.5) {
    vec3 plaster = gymWall(uv);
    return vec4(inked(plaster, beam - 0.93), wallMask);
  }
  vec2 v = uv * p_frame;
  vec2 pivot = vec2(0.0, 0.80);
  vec2 shift = vec2(0.70, -0.25) * p_offset;
  vec2 sv = v - shift;
  sv.x -= 0.18 * p_offset * (0.80 - v.y);
  vec2 q = sv - pivot;
  if (p_pass < 1.5) {
    float rad = length(q);
    float ang = atan(q.x, -q.y);
    float span = p_swing * p_motion * 1.14 + 0.05;
    float grain = vnoise(vec2(ang * 19.0, rad * 26.0));
    float grain2 = vnoise(vec2(ang * 47.0 + 3.0, 1.0));
    float w = 0.018 + 0.046 * grain + 0.030 * grain2;
    float band = abs(rad - p_drop) - w;
    float sweep = 1.0 - smoothstep(span * 0.60, span + 0.06, abs(ang));
    sweep *= 0.55 + 0.45 * (1.0 - smoothstep(0.0, span, abs(ang)));
    vec3 chalkCol = mix(c1, c0, 0.40 + 0.55 * grain);
    if (EDGE < 0.2) {
      float a = fillw(band, 0.16) * step(0.22, grain2) * step(0.03, sweep) * step(0.01, p_chalk);
      return vec4(chalkCol, a * wallMask);
    }
    float a = (1.0 - smoothstep(-0.015, 0.022, band)) * (0.62 + 0.38 * smoothstep(0.10, 0.48, grain2));
    return vec4(chalkCol, clamp(a * sweep * p_chalk * 1.7, 0.0, 1.0) * wallMask);
  }
  float t = 6.2831853 * U * p_cycles + p_phase;
  float wave = sin(t) + 0.07 * sin(2.0 * t + 0.55);
  float ang = p_swing * p_motion * wave + p_lean;
  vec2 D = vec2(sin(ang), -cos(ang));
  vec2 R = vec2(cos(ang), sin(ang));
  vec2 loc = vec2(dot(q, R), dot(q, D));
  float H = 0.80 * p_body;
  float barHalf = 0.30 * p_body;
  float blur = p_softness * clamp(1.22 - 0.42 * v.y, 0.55, 1.55);
  bool pen = p_pass < 2.5 || (p_pass > 3.5 && p_pass < 4.5);
  bool bodyPass = p_pass < 3.5;
  float d;
  if (bodyPass) {
    float bend = p_arch * p_motion * (0.44 * cos(t) + 0.10 * cos(2.0 * t));
    float splay = 0.095 + 0.05 * p_arch * p_motion * cos(t);
    d = gymBody(loc - vec2(0.0, p_drop), H, p_limb, bend, splay);
  } else {
    d = gymRig(loc, p_drop, barHalf);
    vec2 up = sv - pivot;
    d = min(d, gymSeg(up, vec2(0.0, 0.05), vec2(0.0, 0.11), 0.022));
    d = min(d, gymSeg(up, vec2(-0.075, 0.11), vec2(0.075, 0.11), 0.018));
    d = min(d, abs(length(up) - 0.032) - 0.013);
  }
  vec3 plaster = gymWall(uv);
  vec3 shade = mix(plaster, 0.14 * c1 + 0.03 * c0 + 0.030 * c2, sqrt(p_depth) * 0.94);
  if (pen) {
    float edge;
    if (EDGE < 0.2) {
      edge = fillw(abs(d) - 0.49 * blur, 0.17);
    } else {
      edge = 1.0 - smoothstep(0.0, blur, abs(d));
    }
    return vec4(mix(plaster, shade, EDGE < 0.2 ? 0.41 : 0.65), edge * wallMask);
  }
  float a = EDGE < 0.2 ? fillw(d, 0.13) : 1.0 - smoothstep(-0.30 * blur, 0.34 * blur, d);
  return vec4(shade, a * wallMask);
}`,
});
