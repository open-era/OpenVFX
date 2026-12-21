import { defineShape } from '../core/define.ts';

export const silkWings = defineShape({
  name: 'silk-calligraphy-wings',
  about: 'Paired silk panels gathering at their waists, with scalloped hems and moving satin highlights.',
  params: { gap: 0, pleats: 4, gather: 0.1, phase: 0, shine: 0.8, sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float y = uv.y;
    float side = sign(uv.x);
    float wave = sin(5.2*y + p_phase + side * 0.65);
    float waist = 1.0 - (y + 0.16)*(y + 0.16);
    float lip = -0.012 + p_gap*(0.62 + p_gather*waist + 0.014*wave) + p_sway*wave;
    float rail = 0.925 + 0.021*wave - 0.032*p_gap*waist;
    float s = clamp((x-lip)/max(0.08,rail-lip),0.0,1.0);
    float roll = 6.2831853 * (s*p_pleats + 0.065*wave + 0.13*sin(y*2.1+p_phase+s*7.0) + p_sway*4.0);
    float ridge = cos(roll + 0.42*sin(roll));
    float hem = 0.836 + (0.043-0.029*p_gap)*ridge - 0.052*p_gap*(1.0-s) + 0.02*sin(s*8.0+p_phase+side);
    float end = hem-abs(y);
    float d = max(max(lip-x,x-rail),-end);
    float sheen = pow(max(0.0, cos(roll-0.82+0.42*sin(4.0*y+side))), 4.0);
    float gleam = 0.62+0.38*pow(0.5+0.5*cos(6.0*y+3.0*s+side+p_phase),3.0);
    float lightness = 0.5+0.47*ridge;
    vec3 cloth = mix(c1*(0.63+0.37*lightness),c0,smoothstep(0.18,0.93,lightness));
    cloth = mix(cloth,c2,p_shine*sheen*gleam);
    float seam = min(abs(x-lip-0.022), abs(end-0.044));
    float braid = max(fillw(seam-max(0.009,0.55*PIXEL),0.035),fillw(abs(x-lip-0.048)-0.003,0.018));
    cloth = mix(cloth,c2*(0.74+0.24*lightness),braid);
    return vec4(inked(cloth,d*3.0),fillw(d,0.09));
  }`,
});

export const silkMount = defineShape({
  name: 'silk-calligraphy-mount',
  about: 'Mounted writing silk with a double woven border and a faint roundel behind the brushwork.',
  params: { grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv)-vec2(0.812,0.803);
    float d = max(q.x,q.y);
    float fiber = vnoise(vec2(uv.x*19.0,uv.y*106.0)+p_grain);
    vec3 weave = mix(c0,c1,0.16+0.09*fiber+0.09*uv.y);
    vec3 ground = pow(max(weave,vec3(0.0)),vec3(0.55));
    float sun = length((uv-vec2(0.09,0.10))*vec2(0.84,1.0))-0.48;
    ground = mix(ground,c2,0.37*fillw(sun,0.18));
    float trim = max(fillw(-d-0.066,0.04),fillw(abs(d+0.097)-0.007,0.02));
    vec3 band = mix(c1,c2,fillw(abs(d+0.034)-0.009,0.025));
    return vec4(inked(mix(ground,band,trim),d*2.3),fillw(d,0.075));
  }`,
});

export const eternityBrush = defineShape({
  name: 'silk-eternity-brush',
  about: 'The eight brush techniques of 永, with weighted turns, a returning hook and a split dry tip.',
  params: { weight: 1, lean: 0 },
  glsl: `float bristle(vec2 p, vec2 a, vec2 b, float r, float t) {
    vec2 v = b-a;
    float h = clamp(dot(p-a,v)/dot(v,v),0.0,1.0);
    return length(p-a-h*v)-mix(r,t,h)*p_weight;
  }
  vec4 shape(vec2 uv) {
    vec2 p = vec2(uv.x-uv.y*p_lean,uv.y);
    float d = bristle(p,vec2(-0.16,0.87),vec2(0.055,0.725),0.012,0.089);
    d = min(d,bristle(p,vec2(-0.42,0.425),vec2(0.015,0.525),0.036,0.064));
    d = min(d,bristle(p,vec2(0.015,0.525),vec2(0.09,0.46),0.063,0.081));
    d = min(d,bristle(p,vec2(0.09,0.46),vec2(0.038,0.17),0.078,0.058));
    d = min(d,bristle(p,vec2(0.038,0.17),vec2(0.054,-0.582),0.058,0.084));
    d = min(d,bristle(p,vec2(0.054,-0.582),vec2(-0.022,-0.769),0.084,0.066));
    d = min(d,bristle(p,vec2(-0.022,-0.769),vec2(-0.292,-0.547),0.066,0.004));
    d = min(d,bristle(p,vec2(-0.735,0.045),vec2(-0.244,0.165),0.039,0.072));
    d = min(d,bristle(p,vec2(-0.244,0.165),vec2(-0.376,-0.15),0.072,0.055));
    d = min(d,bristle(p,vec2(-0.376,-0.15),vec2(-0.572,-0.378),0.055,0.038));
    d = min(d,bristle(p,vec2(-0.572,-0.378),vec2(-0.908,-0.578),0.038,0.004));
    d = min(d,bristle(p,vec2(0.657,0.403),vec2(0.48,0.185),0.079,0.048));
    d = min(d,bristle(p,vec2(0.48,0.185),vec2(0.17,0.012),0.048,0.007));
    d = min(d,bristle(p,vec2(0.084,0.15),vec2(0.33,-0.21),0.027,0.05));
    d = min(d,bristle(p,vec2(0.33,-0.21),vec2(0.643,-0.506),0.05,0.098));
    d = min(d,bristle(p,vec2(0.643,-0.506),vec2(0.947,-0.559),0.098,0.004));
    d = min(d,bristle(p,vec2(0.494,-0.469),vec2(0.834,-0.671),0.016,0.003));
    float grain = vnoise(p*vec2(72.0,23.0));
    vec3 dye = mix(c0,c1,0.24*grain)*(0.16+0.22*grain);
    return vec4(dye,fillw(d+0.014*(grain-0.5),0.065));
  }`,
});

export const silkChop = defineShape({
  name: 'silk-calligraphy-chop',
  about: 'Small square signature seal with a meandering cut through the stamp.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv * 2.0;
    vec2 a = abs(p);
    float d = max(a.x,a.y)-0.91;
    float edge = abs(d+0.23)-0.064;
    float cut = min(abs(p.x+0.18*sign(p.y))-0.082,max(abs(p.y)-0.078,a.x-0.39));
    return vec4(mix(c0,c1,fillw(min(edge,cut)*0.5,0.06)),fillw(d*0.5,0.09));
  }`,
});
