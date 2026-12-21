import { defineShape } from '../core/define.ts';

// The loop rolls back at the broad end. The slit is the inside of the fold,
// not a hole through the silk: the far side is still visible there.
export const silkLoops = defineShape({
  name: 'seal-silk-loops',
  about: 'Two pinched silk loops with a turned lip and a travelling satin reflection.',
  params: { tilt: 0, sweep: 0.4, arch: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y - x * (p_arch + sign(uv.x) * p_tilt);
  float w = 0.125 + 0.47 * x;
  float end = max(0.0, (x - 0.69) / 0.235);
  float h = y / w;
  float d = (length(vec2(end, h)) - 1.0) * min(w, 0.28);
  float pocket = length(vec2((x - 0.613) * 0.64, y + 0.179 + 0.17 * (x - 0.613))) - 0.128 - 0.16 * (x - 0.613);
  float fold = h + 0.19 + 0.19 * sin(4.0*x);
  float sheen = exp(-80.0 * pow(abs(x - p_sweep - 0.085*h), 2.0));
  float crease = exp(-40.0 * fold * fold) * (1.0-smoothstep(0.12,0.69,x));
  vec3 col = mix(c1, c0, 0.24 + 0.72*smoothstep(-0.68,0.4,h));
  col = mix(col, c2, (0.16 + 0.46*sheen) * smoothstep(-0.64,0.23,h));
  col *= 1.0 - 0.47*crease - 0.27*(1.0-smoothstep(0.1,0.4,x));
  col = mix(col, c1 * 0.46, fillw(pocket,0.14));
  col = mix(col, c2, 0.68*stroke(pocket,0.024)*smoothstep(-0.23,-0.1,y));
  col = mix(col, c2, 0.58*stroke(d+0.043,0.016));
  return vec4(inked(col, d*1.7), fillw(d,0.22));
}`,
});

export const silkTails = defineShape({
  name: 'seal-silk-tails',
  about: 'Two fluttering fishtail cuts with rolled edges and woven borders.',
  params: { flare: 0.54, breadth: 0.16, bend: 0.06, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float side = sign(uv.x);
  float t = (0.91 - uv.y) / 1.79;
  float wave = sin(6.1*t + p_phase + side*0.45);
  float axis = 0.055 + t*p_flare + p_bend*wave*t;
  float w = p_breadth*(0.62 + 0.44*t + 0.085*wave);
  float x = abs(uv.x)-axis;
  float s = x/max(w,0.01);
  float cut = (t - 0.935 + side*0.032)*1.79 + 0.94*(w-abs(x)) - 0.31*x;
  float d = max(max(abs(x)-w,cut),-t);
  float shine = 0.5+0.5*sin(10.0*t - 1.35*s + p_phase + side*0.8);
  vec3 cloth = mix(c1,c0,0.16 + 0.77*shine);
  cloth *= 0.56+0.44*smoothstep(0.02,0.57,t);
  cloth = mix(cloth,c2,0.36*pow(shine,5.0));
  cloth = mix(cloth,c2,0.73*stroke(abs(x)-w*0.78,0.014));
  return vec4(inked(cloth,d*1.9),fillw(d,0.16));
}`,
});

export const silkKnot = defineShape({
  name: 'seal-silk-knot',
  about: 'A tucked wrap of silk crossing over itself at the neck of the bow.',
  params: { slant: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.57 + 0.09*uv.y, 0.61 - 0.09*uv.x);
  float d = length(max(q,vec2(0.0))) + min(max(q.x,q.y),0.0) - 0.22;
  float crossFold = uv.y + p_slant*uv.x + 0.09;
  float roll = uv.x + 0.29*uv.y - 0.07*cos(4.0*uv.y);
  vec3 col = mix(c1,c0,0.24 + 0.76*smoothstep(-0.18,0.42,-crossFold));
  col = mix(col,c2,0.62*exp(-7.0*(roll+0.26)*(roll+0.26)));
  col *= 1.0 - 0.53*exp(-32.0*crossFold*crossFold);
  col = mix(col,c2,0.65*stroke(crossFold+0.17,0.052));
  return vec4(inked(col,d),fillw(d,0.48));
}`,
});

export const pressedWax = defineShape({
  name: 'seal-bow-wax',
  about: 'Softly spilled wax with a pressed circular channel and embossed flower.',
  params: { petals: 5, turn: 0, press: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y,uv.x+0.00001) + p_turn;
  float spill = 0.83 + 0.04*sin(5.0*a) + 0.032*cos(8.0*a+0.6) + 0.021*sin(13.0*a);
  float d = r-spill;
  float key = dot(uv,vec2(-0.64,0.76));
  vec3 wax = c0 * (0.76+0.26*key);
  wax = mix(wax,c1,0.48*smoothstep(-0.16,-0.02,d));
  wax = mix(wax,c2,0.72*stroke(d+0.093,0.043)*smoothstep(0.0,0.5,key));
  float channel = abs(r-0.595)-0.046;
  wax = mix(wax,c1*0.48,fillw(channel,0.07)*p_press);
  wax = mix(wax,c2,stroke(r-0.524,0.037)*p_press*0.85);
  float bloom = r - 0.306 - 0.108*cos(p_petals*a);
  float emblem = max(bloom,0.094-r);
  wax = mix(wax,c1*0.5,fillw(emblem-0.037,0.16)*p_press);
  wax = mix(wax,c2,fillw(emblem,0.14)*p_press);
  wax = mix(wax,c2,fillw(r-0.059,0.05)*p_press);
  return vec4(inked(wax,d),fillw(d,0.4));
}`,
});
