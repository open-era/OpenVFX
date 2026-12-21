import { defineShape } from '../core/define.ts';

// A cut length of stone. The chipped corners, bedding and faults rotate with the limb.
export const jointStone = defineShape({
  name: 'joint-stone',
  about: 'Bevelled block with a split along the bedding and a mineral seam that sets from one end.',
  params: { set: 0, grain: 0, flip: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = 1.16 * vec2(uv.x, uv.y * p_flip);
    float x = q.x;
    float y = q.y;
    float grit = vnoise(q*vec2(14.0,5.0)+p_grain*13.0);
    float cut = max(abs(x)-0.96, abs(y)-0.78+0.11*x);
    cut = max(cut, abs(x+0.036*y)+0.29*abs(y)-1.055);
    cut += 0.045*(grit-0.5);
    float ridge = 0.26 + 0.10*x + 0.05*abs(3.0*x+0.2);
    float fault = abs(x + 0.32 - p_grain*0.34 + 0.19*y - 0.34*abs(y-0.13) + 0.14*abs(y+0.33));
    float chip = min(fault,abs(x-0.63+0.13*y+0.18*abs(y+0.05)));
    float shade = step(y,-0.24-0.16*abs(x+0.42));
    vec3 rock = mix(c0,c1,0.12+0.8*shade);
    rock = mix(rock,c2,0.65*step(ridge,y));
    rock = mix(rock,c1,0.64*step(x+0.2*y, -0.68));
    rock *= 0.78 + 0.22*grit + 0.09*step(0.68,grit);
    float locked = 1.0-smoothstep(p_set-0.08,p_set+0.08,x);
    rock = mix(rock,c1,0.42*locked);
    rock = mix(rock,c1*0.45,fillw(chip-0.032,0.08));
    rock = mix(rock,c2,locked*fillw(chip-0.014,0.03));
    rock = mix(rock,c2,0.82*fillw(abs(x-p_set)-0.04,0.08));
    return vec4(inked(rock,cut),fillw(cut,0.28));
  }`,
});

export const jointSocket = defineShape({
  name: 'joint-socket',
  about: 'A cleft octagonal socket with stone jaws closing on a central key.',
  params: { gap: 0.1, heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 a = abs(uv);
    float oct = max(max(a.x,a.y),0.7071*(a.x+a.y));
    float lip = oct-0.84;
    float crack = abs(uv.x+0.38*uv.y-0.56*abs(uv.y-0.04)+0.62*abs(uv.y+0.23)-0.10);
    float split = crack-p_gap;
    float d = max(lip,-split);
    vec3 face = mix(c0,c1,step(0.62,oct));
    face = mix(face,c2,0.72*step(0.61,oct)*step(0.03,uv.y-uv.x));
    face = mix(face,c1,0.65*step(uv.y+0.35*uv.x,-0.12));
    face = mix(face,c2,fillw(oct-0.32,0.16));
    face = mix(face,c2,fillw(split-0.035,0.06)*(0.45+0.55*p_heat));
    return vec4(inked(face,d),fillw(d,0.18));
  }`,
});
