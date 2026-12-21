import { defineShape } from '../core/define.ts';

// The diagonal cut and turned corner share a crease. Feed holes stay punched
// through both the fibre shading and the darker edge of the carbon copy.
export const fanfold = defineShape({
  name: 'typewritten-stock',
  about: 'Continuous stationery with punched tractor margins and a folded corner.',
  params: { height: 0.68, holes: 8, fold: 0.24, seed: 0, trim: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float h = p_height;
    float pitch = 2.0*h / p_holes;
    vec2 edge = vec2(0.91,h) - uv;
    float tooth = hash21(vec2(floor(uv.x*54.0), p_seed)) * 0.009;
    float d = max(abs(uv.x)-0.91,abs(uv.y)-h+tooth);
    d = max(d,(p_fold-edge.x-edge.y)*0.7071);
    float feed = length(vec2(abs(uv.x)-0.837,mod(uv.y+h,pitch)-0.5*pitch));
    d = max(d, min(pitch*0.23,0.036)-feed);
    float flap = max(edge.x,edge.y)-p_fold;
    float rail = abs(uv.x)-0.765;
    if (p_trim > 0.5) {
      float seam = max(abs(rail)-0.006,abs(mod(uv.y,0.067)-0.0335)-0.019);
      float bar = max(abs(uv.y-0.46*h)-0.011,max(abs(uv.x)-0.59,0.36-abs(uv.x)));
      float line = max(abs(uv.y+0.59*h)-0.009,max(abs(uv.x)-0.62,0.47-abs(uv.x)));
      float rule = min(seam,min(bar,line));
      float band = 0.735*h-abs(uv.y);
      float mark = min(min(rule,flap),min(band,-rail));
      vec3 dye = mix(c0,c2,0.13+0.12*(uv.y/h));
      dye = mix(dye,c1,step(0.0,rail));
      dye = mix(dye,c1,step(rule,0.0));
      dye = mix(dye,mix(c2,c0,0.38),step(flap,0.0));
      return vec4(dye,fillw(max(d,mark),0.022));
    }
    float fuzz = hash21(floor(uv*vec2(87.0,254.0))+p_seed);
    float fibre = vnoise(uv*vec2(6.0,56.0)+p_seed);
    float shade = 0.12 + 0.09*fibre + 0.095*fuzz + 0.065*(1.0-uv.y/h);
    vec3 stock = mix(c1,c0,shade);
    stock = mix(stock,sqrt(max(stock,vec3(0.0))),0.78*(1.0-smoothstep(0.2,0.72,stock.g)));
    stock = mix(stock,c0,0.62*step(0.0,rail));
    stock = mix(stock,c2,0.24*step(0.0,rail)+0.19*step(uv.y,-h*0.68));
    stock *= 1.0-0.26*max(0.0,1.0-abs(flap)*12.0);
    return vec4(inked(stock,d*2.7),fillw(d,0.09));
  }`,
});

// One type slug occupies a cell two units high. A chipped edge retreats into
// each stroke before its remaining pigment bleaches into the stock.
export const typeSlugs = defineShape({
  name: 'typewritten-slugs',
  about: 'Fixed-pitch slab serif capitals struck with a worn typewriter ribbon.',
  params: { heading: 0, pitch: 0.217, cap: 0.157, baseline: -0.1, weight: 0.14, fade: 0, lag: 0.25, seed: 0, tone: 0.32 },
  glsl: `float barDist(vec2 q, float x, float y, float w, float h) {
    vec2 b = abs(q-vec2(x,y))-vec2(w,h);
    return min(max(b.x,b.y),0.0)+length(max(b,vec2(0.0)));
  }
  float arcDist(vec2 q, vec2 centre, vec2 r) {
    return (length((q-centre)/r)-1.0)*min(r.x,r.y);
  }
  vec4 shape(vec2 uv) {
    float n = p_heading > 0.5 ? 4.0 : 6.0;
    float cell = uv.x/p_pitch + n*0.5;
    float i = floor(cell);
    if (i < 0.0 || i >= n) return vec4(c0,0.0);
    float bias = hash21(vec2(i+p_seed,3.0+p_heading));
    vec2 q = vec2((fract(cell)-0.5)*1.93, (uv.y-p_baseline)/p_cap + 0.095*(bias-0.5));
    float x = q.x;
    float y = q.y;
    float d = 3.0;
    float top = barDist(q,0.0,0.86,0.66,0.0);
    float foot = barDist(q,0.0,-0.86,0.66,0.0);
    float spine = barDist(q,-0.43,0.0,0.0,0.86);
    float heel = barDist(q,-0.40,-0.86,0.26,0.0);
    float beak = barDist(q,0.60,0.69,0.0,0.17);
    float crossbar = barDist(q,-0.08,0.03,0.35,0.0);
    float e = min(min(spine,top),min(beak,min(crossbar,barDist(q,0.27,0.03,0.0,0.15))));
    float l = min(foot,barDist(q,0.61,-0.67,0.0,0.19));
    if (p_heading > 0.5 && i < 0.5) {
      d = min(e,heel);
    } else if (p_heading > 0.5 && i < 1.5) {
      d = min(abs(x)+max(abs(y)-0.85,0.0),barDist(vec2(x,abs(y)),0.0,0.86,0.49,0.0));
    } else if (p_heading > 0.5 && i < 2.5) {
      d = min(l,min(spine,barDist(q,-0.42,0.86,0.25,0.0)));
    } else if (p_heading > 0.5 || i == 1.0 || i == 4.0) {
      d = min(l,e);
    } else if (i == 0.0) {
      vec2 a = y < 0.0 ? -q : q;
      float roundEnd = abs(arcDist(a,vec2(0.0,0.44),vec2(0.55,0.43)));
      d = min(max(roundEnd,min(0.44-a.y,a.x)),barDist(a,0.52,0.62,0.0,0.19));
      d = min(d,barDist(q,0.0,0.0,0.16,0.0));
    } else if (i == 2.0) {
      d = max(abs(arcDist(q,vec2(0.0),vec2(0.60,0.87))),min(x,0.43-abs(y)));
      d = min(d,barDist(q,0.50,0.64,0.0,0.18));
    } else if (i == 3.0) {
      float bowl = max(abs(arcDist(q,vec2(0.10,0.45),vec2(0.45,0.41))),0.10-x);
      float leg = max(abs(x+0.56*y-0.07)*0.87,abs(y+0.42)-0.44);
      d = min(min(spine,heel),min(bowl,leg));
      d = min(d,min(barDist(q,-0.28,0.86,0.38,0.0),barDist(q,-0.14,0.04,0.31,0.0)));
      d = min(d,barDist(q,0.59,-0.86,0.11,0.0));
    } else {
      d = min(top,min(barDist(q,0.0,0.0,0.0,0.86),barDist(q,0.0,-0.86,0.40,0.0)));
      d = min(d,barDist(vec2(abs(x),y),0.63,0.68,0.0,0.18));
    }
    float fleck = hash21(floor(q*vec2(16.0,22.0))+p_seed+i);
    float fade = smoothstep(0.0,1.0-p_lag,p_fade-p_lag*(i+0.5)/n);
    float worn = fade*(0.74+0.55*fleck+0.26*bias);
    float sd = (d-p_weight*(0.92+0.19*bias+0.18*fleck-worn))*p_cap;
    float a = fillw(sd,0.021)*(1.0-fade);
    if (EDGE < 0.2) a = fillw(sd,0.021)*step(worn+0.24*fade,0.94);
    return vec4(mix(c0,c1,0.18*fleck)*p_tone,a);
  }`,
});
