import { defineShape } from '../core/define.ts';

// The narrow shoulder is at (-.86, 0). Work across the width of the fabric
// after subtracting the travelling bend, so the piping follows every fold.
export const wetMantle = defineShape({
  name: 'wet-mantle',
  about: 'A gathered cloak with a scalloped bias-cut hem and a wet travelling shine.',
  params: { bend: 0.15, phase: 0, breadth: 0.5, folds: 4, shine: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp((uv.x + 0.86) / 1.72, 0.0, 1.0);
  float wave = 7.2*s - p_phase;
  float spine = p_bend*s*(sin(wave) + 0.22*sin(2.0*wave+0.8));
  float radius = 0.105 + p_breadth*pow(s,0.82)*(0.92 + 0.08*cos(wave));
  float v = (uv.y-spine)/radius;
  float f = 3.141593*p_folds*(v+1.0) + 0.7*sin(wave+3.0*v)*s;
  float ridge = 0.5 + 0.5*cos(f);
  float edge = 0.83 - 0.19*v*v + 0.068*cos(f-0.5) + 0.045*v;
  float hem = uv.x-edge;
  float side = abs(uv.y-spine)-radius;
  float neck = -0.86-uv.x + 0.045*v*v;
  float d = max(max(side,hem*0.64),neck);
  float face = smoothstep(0.19,0.91,ridge + 0.12*v);
  vec3 cloth = mix(c1*0.62,c0,face*(0.65+0.35*ridge));
  float crest = smoothstep(0.76,0.9,ridge)*smoothstep(-0.4,0.25,sin(10.0*s-2.3*v-p_phase));
  float piping = max(stroke(hem+0.088,0.035),stroke(side+0.043,0.019));
  float stitch = stroke(hem+0.148,0.013)*smoothstep(0.0,0.25,sin(6.0*f));
  float gloss = smoothstep(0.96,0.995,ridge)*smoothstep(0.18,0.6,sin(16.0*s+v-p_phase));
  cloth = mix(cloth,c2,max(max(piping,stitch),crest*p_shine));
  cloth = mix(cloth,c2,gloss);
  return vec4(inked(cloth,d*1.8),fillw(d,0.21));
}`,
});

export const rainCowl = defineShape({
  name: 'rain-cowl',
  about: 'An empty folded hood with a rolled lip above the shoulder fastening.',
  params: { curl: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= 0.26*q.y + p_curl*q.y*q.y;
  float crown = length((q-vec2(-0.04,0.11))*vec2(1.42,1.16))-0.8;
  float collar = length((uv-vec2(0.04,-0.45))*vec2(1.0,2.5))-0.86;
  float d = min(crown,collar);
  float opening = length((q-vec2(-0.21,0.09))*vec2(1.65,1.14))-0.54;
  vec3 fabric = mix(c0,c1,smoothstep(0.18,0.24,q.x-0.25*q.y));
  fabric = mix(fabric,c1*0.24,fillw(opening,0.3));
  fabric = mix(fabric,c2,stroke(opening-0.05,0.08));
  float seam = uv.y+0.5-0.23*uv.x*uv.x-0.15*uv.x;
  fabric = mix(fabric,c2,stroke(seam,0.085));
  return vec4(inked(fabric,d),fillw(d,0.4));
}`,
});
