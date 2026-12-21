import { defineShape } from '../core/define.ts';

// Contact shadow the padded quilt throws on the surface beneath its hem. It shares the cloth layout of quilt-focus,
// so the shadow registers with the wavy hem and spreads wider under the lifted folds.
export const quiltContact = defineShape({
  name: 'quilt-contact',
  about: 'Soft hem shadow under a padded quilt, wider beneath its lifted folds.',
  params: { folds: 2.4, loft: 0.88, phase: 0, framing: 0.96, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 point = uv / max(p_framing,0.001);
  float wave = (point.x + 0.13*point.y + 0.062*sin(4.3*point.y+p_phase))*3.14159*p_folds + p_phase;
  float ridge = sin(wave);
  float bend = p_loft*(0.067*ridge + 0.016*sin(2.0*wave+0.6));
  vec2 cloth = vec2(point.x + 0.024*sin(5.0*point.y+p_phase), point.y - bend - 0.048*point.x);
  vec2 edge = abs(cloth) - vec2(0.798,0.563);
  float outline = length(max(edge,vec2(0.0))) + min(max(edge.x,edge.y),0.0) - 0.087;
  float reach = p_spread*(0.036 + 0.062*p_loft*(0.62 + 0.38*ridge));
  float lifted = 0.72 + 0.28*smoothstep(-0.6,0.8,ridge);
  float shade = smoothstep(0.0, max(reach,0.001), outline);
  float spill = 1.0 - smoothstep(0.0, reach, outline);
  float flatCut = 1.0 - step(reach*0.82, outline);
  float soft = smoothstep(0.2,0.35,EDGE);
  float a = mix(flatCut, spill*lifted, soft);
  vec3 rgb = c0*(0.62 + 0.38*shade);
  return vec4(rgb, a);
}`,
});
