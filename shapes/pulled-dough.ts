import { defineShape } from '../core/define.ts';

/** A folded piece pulled from both ends. The bridge pinches down to a ragged strand before it parts. */
export const pulledDough = defineShape({
  name: 'pulled-dough',
  about: 'Floured folds with an elastic waist and two recoiling torn edges.',
  params: { reach: 0.56, girth: 0.19, pull: 0, split: 0, retreat: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float side = sign(uv.x);
  float x = abs(uv.x);
  float h = p_girth;
  float l = p_reach;
  float f = x/l;
  float y = uv.y + h * (0.34 * (1.0-p_pull) * (1.0-smoothstep(0.0,1.0,f)) + 0.09*sin(uv.x*9.0+p_phase));
  float grain = vnoise(uv * 29.0 + p_phase);
  float neck = mix(0.86,0.14,p_pull) + 0.28*p_split;
  float bulge = smoothstep(0.05,1.08,f);
  float thick = h * mix(neck,1.0,bulge) * (1.0 + 0.045*sin(uv.x*23.0+p_phase) + 0.065*(grain-0.5));
  float outer = length(vec2(max(0.0,x-l),y)) - thick;
  float rough = h * p_split * (0.13*sin(45.0*y+side) + 0.08*sin(83.0*y));
  float tip = l * ((0.82+0.18*p_retreat)*p_split - 0.24*(1.0-p_split));
  float roll = smoothstep(0.72,1.0,p_split);
  float corner = length(vec2(max(0.0,tip-x+0.51*thick+rough),y*0.55))-0.56*thick;
  float cut = mix(tip-x+rough,corner-max(0.0,x-tip-0.51*thick),roll);
  float d = max(outer,cut);
  float height = y/max(thick,0.001);
  float crease = height - 0.38 + 0.27*sin(f*4.7+side*0.7) + 0.24*(1.0-f);
  float fold = smoothstep(0.1,0.65,f) * (1.0-smoothstep(0.8,1.16,f));
  float shade = smoothstep(-0.68,-0.43,height + 0.12*sin(f*6.0)) * smoothstep(0.0,0.28,-d/h);
  vec3 pastry = mix(c1,c0,0.13 + 0.87*shade);
  pastry = mix(pastry,c1,fold * (1.0-smoothstep(0.02,0.12,abs(crease))) * 0.72);
  float ridge = fold * (1.0-smoothstep(0.03,0.17,abs(crease-0.18)));
  float dust = smoothstep(0.69,0.89,vnoise(uv*83.0+p_phase)) * smoothstep(-0.35,0.55,height);
  pastry = mix(pastry,c2,max(max(ridge,dust),0.48*smoothstep(0.45,0.84,height)));
  return vec4(inked(pastry, d*2.7),fillw(d,0.1));
}`,
});
