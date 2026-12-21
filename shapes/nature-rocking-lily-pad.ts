import { defineShape } from '../core/define.ts';

// Front slit, shallow scallops between the veins and a rolled lip on the high side.
export const lilyBlade = defineShape({
  name: 'lily-blade',
  about: 'A split floating leaf with a radial vein fan, forked capillaries and a curling edge.',
  params: { slit: 0.28, rock: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(0.84, 0.68);
  q.y += p_rock * q.x;
  float r = length(q);
  float a = atan(q.y + 0.00001, q.x) + 1.5707963;
  float ribs = 5.0 * a + 0.19 * sin(3.0*a + p_phase) + 0.26*r*r;
  float edge = 0.97 - 0.024*cos(2.0*ribs) + 0.025*sin(3.0*a + p_phase) + 0.009*sin(19.0*a);
  float slit = -(q.y + 0.055)*p_slit - abs(q.x - 0.055*q.y*q.y) - 0.075*pow(r, 6.0);
  float d = max(r - edge, slit);
  float face = 0.61 + 0.22*q.y - 0.22*q.x + p_rock*q.x + 0.09*sin(2.0*ribs);
  face += 0.1*sin(r*13.0 + 0.5*cos(2.0*ribs)) + 0.11*smoothstep(0.72,0.94,r);
  vec3 col = mix(c1, c0, clamp(face,0.0,1.0));
  float vein = abs(sin(ribs))*r*0.2;
  float fork = abs(fract(5.4*r - vein*3.2 + 0.12*sin(ribs*2.0)) - 0.5)*0.16;
  float net = fillw(vein - (0.038 - 0.028*r), 0.04)*(1.0-smoothstep(0.71,0.96,r));
  net = max(net, 0.44*fillw(fork - 0.004, 0.04)*smoothstep(0.2,0.5,r)*(1.0-smoothstep(0.66,0.86,r)));
  // Broad wet facets catch the sky on the uphill side, even at thumbnail size.
  float glint = smoothstep(-0.45,0.85,0.73*q.y - q.x + p_rock*q.x + 0.25*cos(2.0*ribs));
  col = mix(col, c2, 0.48*glint + 0.15*smoothstep(0.62,0.93,r));
  col = mix(col, c2, 0.82*net);
  col = mix(col, c1, 0.64*(1.0-fillw(d+0.065,0.08)));
  col = mix(col, c2, 0.8*stroke(d+0.045,0.024)*(0.66 + 0.32*sin(3.0*a+q.x)));
  col = mix(col, c2, fillw(r-0.074,0.08));
  return vec4(inked(col,d*2.6),fillw(d,0.24));
}`,
});

export const lilyPearl = defineShape({
  name: 'lily-pearl',
  about: 'A bead with a refracted lower crescent and a pin of reflected sky.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - 0.83;
  vec3 col = mix(c1,c0,smoothstep(-0.5,0.7,-uv.y));
  col = mix(col,c2,0.8*stroke(d+0.14,0.105));
  col = mix(col,c2,fillw(length(uv-vec2(-0.24,0.29))-0.24,0.3));
  return vec4(inked(col,d),fill(d));
}`,
});
