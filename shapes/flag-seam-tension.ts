import { defineShape } from '../core/define.ts';

export const tensionFlag = defineShape({
  name: 'tension-flag',
  about: 'A hoisted banner with independent courses of running stitch and a common moving fly edge.',
  params: { layer: 0, rows: 4, depth: 0.46, span: 1.64, slack: 0.28, phase: 0, sweep: 0, gauge: 0.024, stitches: 14, notch: 0.12, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x + 0.78;
  float y = uv.y - 0.12;
  if (p_layer < 0.5) {
    float staff = max(abs(x+0.036)-0.029,max(-0.92-uv.y,y-p_depth-0.125));
    float cap = length(vec2(x+0.036, y-p_depth-0.125))-0.063;
    float collar = max(abs(x+0.036)-0.05, abs(y-p_depth-0.052)-0.023);
    float ties = max(abs(x+0.014)-0.06,abs(abs(y)-p_depth+0.062)-0.032);
    float d = min(min(staff,ties),min(cap,collar));
    vec3 brass = mix(c1,c0,smoothstep(-0.066,-0.025,x));
    brass = mix(brass,c2,fillw(abs(x+0.028)-0.008,0.03));
    return vec4(inked(brass,3.4*d),fillw(d,0.08));
  }

  float s = clamp(x/p_span,0.0,1.0);
  float pitch = 2.0*p_depth/p_rows;
  // Each loose course hangs below its chord. Straightening the upper course first
  // opens the panel below it; the two courses can never exchange places.
  float billow = sin(s*9.0+p_phase) + 0.25*sin(17.0*s+p_phase);
  float sag = min(p_slack,(1.04-p_depth)/1.47)*s*(1.0+0.37*billow+0.65*(1.0-s));
  float prev = p_depth;
  float row = 0.0;
  float nearest = 2.0;
  float pull = 0.0;
  float top = 0.0;
  float base = 0.0;
  float beat = 0.0;
  for (int i=0; i<6; i++) {
    float j = float(i);
    if (j < p_rows) {
      float t = p_sweep-j;
      float tight = smoothstep(0.0,1.0,t);
      float snap = smoothstep(0.36,0.95,t)*(1.0-smoothstep(0.95,1.34,t));
      float line = p_depth-(j+0.5)*pitch-sag*(1.0-tight)+0.016*snap*s*(1.0-p_calm);
      if (i == 0) top = line+0.5*pitch;
      if (i > 0 && y <= prev && y > line) row = j-1.0+(prev-y)/(prev-line);
      if (y <= line) row = j;
      if (abs(y-line) < nearest) {
        nearest = abs(y-line);
        pull = tight;
        beat = snap;
      }
      base = line-0.5*pitch;
      prev = line;
    }
  }
  float index = floor(row);
  float lift = mix(smoothstep(0.0,1.0,p_sweep-index),smoothstep(1.0,2.0,p_sweep-index),fract(row));
  float cut = 1.0-abs(2.0*clamp((top-y)/(top-base),0.0,1.0)-1.0);
  float fly = p_span - p_notch*cut - 0.78*p_slack*(1.0-lift);
  float edge = max(max(-x,x-fly),max(y-top,base-y));
  float cloth = fillw(edge,0.1);
  if (p_layer < 1.5) {
    float fold = sin(13.0*s+p_phase+0.7*row);
    float shade = (0.45+0.36*fold)*(1.0-0.84*lift);
    vec3 dye = mix(c0,c1,shade);
    float stripe = abs(x-0.28-0.36*abs(y-0.5*(top+base)));
    dye = mix(dye,c2,fillw(stripe-0.093,0.15));
    dye = mix(dye,c1,fillw(abs(stripe-0.115)-0.016,0.05));
    dye = mix(c1,dye,fillw(edge+0.036,0.06));
    return vec4(inked(dye,edge*2.8),cloth);
  }
  float thread = min(p_gauge,0.19*pitch);
  float inset = max(0.038-x,x-fly+0.038);
  if (p_layer < 2.5) {
    float ridge = max(nearest-thread*1.67,inset);
    vec3 seam = mix(c1,c0,0.1+0.9*pull);
    seam = mix(seam,c2,0.48*beat);
    seam = mix(c1,seam,fillw(nearest-thread*1.28,0.024));
    return vec4(seam,cloth*fillw(ridge,0.055));
  }
  float cell = (fly-0.076)/p_stitches;
  float dash = (abs(fract((x-0.038)/cell)-0.5)-0.32)*cell;
  float d = max(inset,max(dash,nearest-max(0.53*PIXEL,thread*0.68)));
  return vec4(mix(c0,c1,beat),cloth*fillw(d,0.03));
}`,
});
