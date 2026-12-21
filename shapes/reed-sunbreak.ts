import { defineShape } from '../core/define.ts';

// Local y runs from the waterline to the plume. The light plane is shared by
// the whole stand, so a bent leaf can catch the sun before its own stem.
export const sunbreakRush = defineShape({
  name: 'sunbreak-rush',
  about: 'A bent rush with alternating sword leaves and a comb of seeds lit by a passing shaft.',
  params: { bow: 0.1, fan: 0.8, head: 1, side: 1, plane: 0, slope: 0.4, beam: 0.4, breadth: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float t = (uv.y + 0.96) / 1.88;
  float stem = p_bow * t*t;
  float x = uv.x - stem;
  float d = max(abs(x) - mix(0.067, 0.044, t), max(-t, t - 0.98));
  float vein = 0.0;
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    float side = (mod(f, 2.0)*2.0-1.0)*p_side;
    float s = (t - 0.018 - f*0.105) / (0.46 - 0.021*f + 0.095*side + 0.08*p_bow);
    float v = clamp(s, 0.0, 1.0);
    float reach = p_fan*(0.96 - 0.12*f);
    float across = x*side - reach*v*(0.34 + 0.66*v);
    float w = (0.15 - 0.012*f)*sin(3.14159*pow(v,0.79));
    float leaf = max(abs(across) - w, max(-s, s-1.0));
    vein = max(vein, (1.0-smoothstep(0.0, 0.023, abs(across + w*0.22)))*step(leaf,0.0));
    d = min(d,leaf);
  }
  float a = clamp((t-0.68)/0.32, 0.0, 1.0);
  float axis = x - p_side * 0.14*a*a;
  float barb = fract(a*10.0 - abs(axis)*2.2 + step(0.0,axis)*0.48);
  float plume = max(abs(axis) - p_head*(0.104 + 0.066*barb)*pow(max(0.0,sin(3.14159*a)),0.65), max(0.68-t,t-1.0));
  d = min(d,plume);
  float plane = abs(p_plane + p_breadth*uv.x + p_slope*uv.y);
  float sun = 1.0-smoothstep(0.18*p_beam,p_beam,plane);
  float grain = step(plume,0.0) * (0.29+0.45*barb);
  vec3 base = mix(c0,c1,clamp(0.08+0.36*t+0.28*vein+grain,0.0,1.0));
  vec3 lit = mix(base,c2,sun*(0.68+0.32*max(vein,barb*step(plume,0.0))));
  return vec4(inked(lit, d*3.4), fillw(d,0.10));
}`,
});

export const sunbreakShaft = defineShape({
  name: 'sunbreak-shaft',
  about: 'Split sunbeams with softly feathered ends and a narrow bright inner ray.',
  params: { split: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float cap = 1.0-smoothstep(0.46,0.98,abs(y));
  float x = uv.x/(1.0-0.19*y);
  float ray = abs(x+0.18);
  float splitRay = abs(x-p_split);
  float gloss = 1.0-smoothstep(0.0,0.18,ray);
  float light = (0.44*halo(ray,0.5)+0.24*halo(splitRay,0.12)+0.17*gloss)*cap;
  float spread = smoothstep(-0.84,-0.18,y)*(1.0-smoothstep(0.52,0.97,y));
  float strips = min(ray-0.18*spread,splitRay-0.052*spread);
  float coverage = EDGE > 0.2 ? light*smoothstep(-0.86,-0.38,y) : fillw(max(strips,max(-0.84-y,y-0.96)),0.05);
  return vec4(mix(c0,c1,gloss*0.6), coverage);
}`,
});

export const sunbreakWater = defineShape({
  name: 'sunbreak-water',
  about: 'Broken ribbons of sunlight on the water between reed roots.',
  params: { wave: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float row = floor(uv.y*3.0+0.5);
  float x = uv.x - 0.19*sin(3.7*row+p_wave);
  float w = (0.66-0.14*abs(row))*(0.88+0.12*cos(p_wave+row));
  float y = uv.y-row/3.0+0.031*sin(x*5.0+p_wave+row);
  float d = max(abs(y)-0.081*(1.0-abs(x)/w),abs(x)-w);
  return vec4(mix(c0,c1,1.0-smoothstep(0.0,0.5,abs(x))),fillw(max(d,abs(uv.y)-0.84),0.10));
}`,
});
