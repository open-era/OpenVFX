import { defineShape } from '../core/define.ts';

/**
 * The ward keeps the original paper box, seal, brush sigil and halo; only its projection into space is new:
 * yaw turns it about the vertical, pitch tips its face toward or away from the viewer. The quad keeps the
 * original size: the projected sheet, halo and spark all stay inside it at every angle it is played at.
 */

export const paperWardDepth = defineShape({
  name: 'arcane-paper-ward-depth',
  about: 'A narrow curling paper slip bearing a square seal, a linked brush sigil and a bright cut edge, turned and tilted in space.',
  params: { layer: 0, bend: 0, yaw: 0, pitch: 0, gleam: 0.5, hand: 1 },
  glsl: `float wardLine(vec2 q, vec2 a, vec2 b, float w) {
  vec2 axis = b - a;
  float s = clamp(dot(q - a, axis) / dot(axis, axis), 0.0, 1.0);
  return length(q - a - axis * s) - w * (1.22 - 0.55 * s);
}
vec4 shape(vec2 uv) {
  // Recover the point of the tilted sheet under this fragment: the ray from the camera through the quad meets the sheet.
  float width = max(0.25, ASPECT / 0.61);
  vec2 s = vec2(uv.x * 0.805 * width, uv.y * 1.32);
  float cy = cos(p_yaw), sy = sin(p_yaw), cp = cos(p_pitch), sp = sin(p_pitch);
  vec3 ua = vec3(cy, sp * sy, -cp * sy);
  vec3 va = vec3(0.0, cp, sp);
  vec3 wa = vec3(sy, -cy * sp, cy * cp);
  float cam = 4.6;
  float t = cam * wa.z / max(cam * wa.z - dot(s, wa.xy), 1e-3);
  vec3 hit = vec3(t * s.x, t * s.y, cam * (1.0 - t));
  float X = dot(hit, ua);
  float Y = dot(hit, va);
  vec2 base = vec2(X / (0.805 * width), Y / 1.32);
  float rim = 1.0 - smoothstep(0.80, 0.93, max(abs(base.x), abs(base.y)));
  vec2 q = vec2(X / width, Y);
  q.x -= p_bend * (1.45 * q.y * q.y - 0.36);
  q.y += p_bend * q.x * q.y * 2.4;
  vec2 box = abs(q) - vec2(0.285, 0.775);
  float d = max(box.x, box.y);
  if (p_layer < 0.5) {
    vec2 flare = abs(q - vec2(p_hand * 0.35, 0.47));
    float ray = min(flare.x, flare.y) * 2.9 + max(flare.x, flare.y);
    float spark = fillw(ray - 0.128 * p_gleam, 0.036);
    float distanceToPaper = length(max(box, vec2(0.0)));
    float fog = halo(distanceToPaper, 0.265) * rim;
    float edge = halo(distanceToPaper, 0.084);
    float shine = 0.64 + 0.35 * p_gleam;
    float band = fillw(d - 0.047, 0.08);
    float aura = EDGE > 0.2 ? (fog * 0.72 + edge * 0.28) * shine : band;
    return vec4(mix(mix(c0, c1, 0.43 + edge * 0.15), c2, spark), max(spark, aura));
  }
  if (p_layer < 1.5) {
    float fold = smoothstep(-0.06, 0.04, q.x + 0.08 * q.y);
    vec3 paper = mix(c0, c1, 0.22 + 0.22 * fold + 0.16 * p_gleam);
    float trim = fillw(abs(d + 0.044) - 0.036, 0.04);
    float crease = fillw(q.x + 0.17 + 0.065 * q.y, 0.09);
    paper = mix(paper, c2, max(trim, 0.64 * crease));
    float glint = abs(q.y - 0.25 * q.x + 0.8 - 1.6 * p_gleam);
    paper = mix(paper, c1, 0.48 * fillw(glint - 0.085, 0.08) * fillw(d + 0.07, 0.04));
    return vec4(inked(paper, d), fillw(d, 0.24));
  }
  q.x *= p_hand;
  vec2 top = abs(q - vec2(0.0, 0.494));
  float seal = max(top.x, top.y) - 0.161;
  float cut = abs(top.x + top.y - 0.091) - 0.024;
  vec3 stamp = mix(c1, c2, fillw(cut, 0.05));
  float glyph = wardLine(q, vec2(-0.16,0.19), vec2(0.16,0.24), 0.037);
  glyph = min(glyph, wardLine(q, vec2(0.035,0.29), vec2(-0.04,-0.07), 0.039));
  glyph = min(glyph, wardLine(q, vec2(-0.15,0.08), vec2(0.12,-0.20), 0.033));
  glyph = min(glyph, wardLine(q, vec2(0.15,0.09), vec2(-0.15,-0.21), 0.034));
  glyph = min(glyph, wardLine(q, vec2(-0.15,-0.30), vec2(0.13,-0.26), 0.038));
  glyph = min(glyph, wardLine(q, vec2(0.13,-0.26), vec2(-0.07,-0.45), 0.033));
  glyph = min(glyph, wardLine(q, vec2(-0.07,-0.45), vec2(0.085,-0.63), 0.043));
  float mark = min(glyph - 0.008, seal);
  return vec4(mix(c0 * 0.24, stamp, fillw(seal, 0.13)), fillw(mark, 0.072));
}`,
});
