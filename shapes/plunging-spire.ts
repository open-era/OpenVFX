import { defineShape } from '../core/define.ts';

/** A cluster of three prismatic points sharing a fracture front. */
export const plungingSpire = defineShape({
  name: 'plunging-spire',
  about: 'A faceted central spire with two shorter points, split from the foot up by a jagged break.',
  params: { fracture: -1.4, seam: 0, glint: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float spine = x - p_seam * (0.95 - y);
  float roof = 0.95 - abs(spine) * 0.88;
  float edge = max(abs(spine) - (0.48 - 0.082*y), y - roof);
  float shoulder = abs(x) - 0.61 - y*0.11;
  float spur = 0.065 - 0.17*sign(x);
  float side = max(abs(shoulder) - 0.21, y - spur + 1.58*abs(shoulder));
  float d = max(min(edge, side), -0.94 - y);
  float a = abs(fract(1.58*x + PLAY) - 0.5);
  float b = abs(fract(3.2*x - PLAY) - 0.5);
  float split = y - p_fracture + 0.37*a + 0.15*b - 0.13;
  d = max(d, -split);
  float face = spine + 0.13*(0.95-y);
  float bevel = abs(spine) - 0.33 + 0.03*y;
  float cap = y - 0.37 - abs(face)*0.38;
  vec3 glass = mix(c0, c1, step(0.0, face));
  glass = mix(glass, mix(c1, c0, step(0.0, face)), step(0.0, bevel));
  glass = mix(glass, mix(c2, c0, step(0.0, spine)), step(0.0, cap));
  float shine = 1.0 - smoothstep(0.02, 0.083, abs(y - p_glint - x*0.38));
  glass = mix(glass, c2, 0.48*shine);
  glass = mix(glass, c2, 1.0-smoothstep(0.006,0.038,abs(face)));
  if (side < 0.0) {
    glass = mix(c0, c1, step(0.0, shoulder));
    glass = mix(glass, c2, step(spur-0.43+abs(shoulder)*0.65,y));
  }
  float line = abs(fract(1.63*y - a*0.61 + b*0.28 + PLAY) - 0.5);
  float cracks = (1.0-smoothstep(0.018,0.072,line)) * (1.0-smoothstep(0.32,1.18,split)) * smoothstep(-1.08,-0.84,p_fracture);
  d = max(d, (cracks - 0.84)*0.11);
  glass = mix(glass, c2, max(cracks,1.0-smoothstep(0.01,0.084,split)));
  return vec4(inked(glass, d), fillw(d, 0.26));
}`,
});
