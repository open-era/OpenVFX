import { defineShape } from '../core/define.ts';

/** View-facing section of a piped strand. The front half-turn bows down
 * with its depth, while the return stroke is hidden by the next fold. */
export const whippedFold = defineShape({
  name: 'whipped-fold', about: 'A scalloped curl of foam with a rolled lip and trapped bubbles.',
  params: { phase: 0, radius: 0.58, width: 0.25, pitch: 0.4, tip: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = clamp(uv.x / p_radius, -1.0, 1.0);
  float depth = sqrt(max(0.0, 1.0 - x*x));
  float a = asin(x);
  float turn = a + p_phase;
  float lift = 0.16 * sin(p_phase) + 0.32 * x;
  float y = uv.y + 0.25*p_radius*depth - p_pitch*lift;
  float r = p_width * (0.94 - 0.12*x + 0.047*sin(turn*5.0) + 0.028*cos(turn*9.0));
  r *= 1.0 - p_tip*0.92*smoothstep(-0.36,1.0,x);
  y -= p_tip*p_width*0.87*x*x*max(0.0,x);
  vec2 q = vec2(uv.x - x*p_radius, y);
  float d = length(q) - r;
  float v = y / max(0.001, r);
  float floss = 0.08 * sin(3.0*turn+1.3*v) + 0.046 * cos(8.0*turn+v);
  float lip = v + floss;
  vec3 col = mix(c1, c0, smoothstep(-0.79,-0.24,lip));
  col = mix(col, c2, smoothstep(-0.12,0.43,lip));
  col = mix(col, c0, 0.6*smoothstep(0.63,0.95,lip));
  vec2 cell = vec2((uv.x + p_phase*p_radius*0.33) / p_width * 2.4, v*2.4);
  vec2 tile = floor(cell);
  float seed = hash21(tile + vec2(1.8, 4.5));
  vec2 bead = fract(cell)-vec2(0.5,0.32+0.35*seed);
  float bubble = length(bead)-(0.12+0.24*seed);
  float visible = smoothstep(0.18,0.48,seed) * (1.0-smoothstep(0.54,0.9,abs(v)));
  col = mix(col, c1, visible*0.78*fillw(bubble*p_width*0.41,0.025));
  col = mix(col, c2, visible*fillw((length(bead+vec2(0.05,-0.06))-0.21*seed)*p_width*0.41,0.018));
  return vec4(inked(col, d*1.8), fillw(d,0.21));
}`,
});
