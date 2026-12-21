import { defineShape } from '../core/define.ts';

/** A thick wooden tread block seen in three-quarter view: lit plank top, shaded riser and flowing grain. */
export const woodStep = defineShape({
  name: 'leaf-steps-wood',
  about: 'A thick wooden tread block with a lit plank top, a shaded front riser and wavy wood grain.',
  params: { thick: 0.3, grain: 0.37 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float halfW = 0.90;
  float faceT = -0.10 - p_thick * 1.30;
  float faceB = -0.86;
  float topB = 0.46;
  float t = clamp((p.y - faceT) / max(topB - faceT, 1e-4), 0.0, 1.0);
  float topHalf = mix(halfW, halfW * 0.78, t);
  float dTop = max(max(p.y - topB, faceT - p.y), abs(p.x) - topHalf);
  float dFace = max(max(faceB - p.y, p.y - faceT), abs(p.x) - halfW);
  float d = min(dTop, dFace);
  float isTop = smoothstep(-0.014, 0.014, p.y - faceT);
  // Top plank: wavy fibres, a board seam and a bright front lip.
  float wob = p.y + 0.035 * sin(9.0 * p.x + 2.1 * p_grain) + 0.018 * sin(21.0 * p.x + 4.7 * p_grain);
  float fib = abs(fract(wob * 7.5 + p_grain * 1.7) - 0.5);
  vec3 top = mix(c0, c2, 0.20);
  top = mix(top, c2, 0.78 * (1.0 - smoothstep(0.03, 0.09, fib)));
  top = mix(top, mix(c0, c2, 0.5), 0.55 * smoothstep(0.16, 0.42, p.y));
  float seam = abs(p.x - 0.12 - 0.035 * sin(3.0 * p.y + 4.0 * p_grain));
  top = mix(top, c1, 0.72 * (1.0 - smoothstep(0.018, 0.05, seam)));
  top = mix(top, mix(c0, c2, 0.72), 0.72 * (1.0 - smoothstep(0.0, 0.10, p.y - faceT)));
  // Riser: horizontal end grain with a shaded foot.
  float wr = p.y + 0.03 * sin(13.0 * p.x + 3.0 * p_grain);
  float fr = abs(fract(wr * 9.0 + p_grain) - 0.5);
  vec3 face = mix(c1, c2, 0.30 * (1.0 - smoothstep(0.04, 0.11, fr)));
  face = mix(face, c0, 0.22 * smoothstep(faceT - 0.06, faceT, p.y));
  face = mix(face, c1, 0.45 * smoothstep(faceB + 0.14, faceB, p.y));
  vec3 pigment = mix(face, top, isTop);
  return vec4(inked(pigment, d), fillw(d, 0.22));
}`,
});
