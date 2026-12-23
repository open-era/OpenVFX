import { defineShape } from '../core/define.ts';

// The grip runs along local x. The guard curves back towards the pommel at both ends.
export const wrappedHilt = defineShape({
  name: 'wrapped-hilt',
  about: 'A bound grip with a faceted pommel, swept quillons and the root of a blade.',
  params: { girth: 0.18, guard: 0.52 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = abs(uv.y);
  float h = p_girth * (0.93 + 0.07*cos(5.0*x + 1.4));
  float grip = max(abs(x + 0.09) - 0.645, y - h);
  float wrap = fract(7.5*x + uv.y*2.9);
  float seam = smoothstep(0.02, 0.16, wrap) * (1.0-smoothstep(0.87, 1.0, wrap));
  float lit = clamp(0.54 + 0.32*uv.y/h - 0.26*y/h, 0.0, 1.0);
  vec3 leather = mix(c0, c1, lit) * (0.45 + 0.54*seam);
  leather = mix(leather, c2, 0.34*(1.0-smoothstep(0.01,0.08,abs(wrap-0.2))));
  float arch = y/p_guard;
  float bar = x - 0.57 + 0.17*arch*arch;
  float guard = max(abs(bar) - 0.052 - 0.038*pow(abs(min(1.0,arch)),4.0), y-p_guard);
  float collar = max(abs(x-0.55)-0.11, y-h-0.044 + 0.36*abs(x-0.55));
  float butt = max(abs(x+0.69)-0.045, y-h-0.024);
  float cap = max(abs(x+0.815)*0.94+y*0.52-0.144, max(y-0.17,abs(x+0.815)-0.12));
  float blade = max(abs(x-0.79)-0.17, y-0.103 + max(0.0,x-0.8)*0.39);
  float metal = min(min(guard,collar),min(butt,cap));
  float d = min(min(grip,metal),blade);
  float bevel = smoothstep(-0.037,-0.014,metal);
  vec3 brass = mix(c2, c1, bevel*0.65 + 0.22*step(0.0,bar));
  brass *= 0.74 + 0.26*step(0.0,uv.y) + 0.27*(1.0-smoothstep(0.0,0.018,abs(bar+0.02)));
  if (cap < 0.0) brass = mix(c0,c2,0.28+0.68*step(abs(x+0.815)+0.5*y,0.077));
  vec3 rgb = blade < 0.0 ? mix(c0,c1,0.30+0.7*step(0.0,uv.y)) : leather;
  if (metal < 0.0) rgb = brass;
  return vec4(inked(rgb, d*3.5),fillw(d,0.12));
}`,
});

export const hiltSap = defineShape({
  name: 'hilt-sap',
  about: 'A winding vein that feeds staggered side channels and swells into beads at their advancing tips.',
  params: { front: 0, phase: 0, thickness: 0.049, spread: 0.18, forks: 6, bead: 1, tint: 0.04, pearls: 0, flow: 0 },
  glsl: `float spine(float x) {
  return 0.043*sin(9.4*x+p_phase) + 0.017*sin(21.0*x-1.3*p_phase);
}
float joinSap(float a, float b, float r) {
  float k = max(r - abs(a-b),0.0);
  return min(a,b)-0.25*k*k/r;
}
vec4 shape(vec2 uv) {
  float w = p_thickness;
  float lead = min(0.59,-0.76+1.35*p_front);
  float x = clamp(uv.x,-0.76,lead);
  float ridge = spine(x);
  float rad = w*(1.0+0.18*sin(29.0*x-p_flow)+0.10*sin(48.0*x+p_phase));
  float d = length(uv-vec2(x,ridge)) - rad;
  vec2 lens = (uv-vec2(lead,spine(lead)))/max(0.001,1.38*w*p_bead);
  float beads = length(uv-vec2(lead,spine(lead)))-1.38*w*p_bead;
  for (int i=0; i<8; i++) {
    float j = float(i);
    if (j < p_forks) {
      float seed = sin(17.3*j+p_phase);
      float side = mod(j,2.0)*2.0-1.0;
      float root = -0.715+(j+0.24+0.12*seed)*1.12/p_forks;
      float run = 0.217 + 0.062*seed;
      float a = clamp((p_front*1.35-0.76-root)/(run*1.25),0.0,1.0);
      float start = spine(root);
      float reach = side*max(0.045,p_spread*(0.82+0.16*cos(j*9.1+p_phase))-side*start);
      float t = clamp((uv.x-root)/run,0.0,a);
      float off = reach*(t+0.13*sin(6.28*t+seed)*t+0.10*sin(5.4*t));
      vec2 pt = vec2(root+t*run,start+off);
      float r = w*(0.85-0.45*t)*smoothstep(0.0,0.2,a);
      if (a > 0.0) {
        d = joinSap(d,length(uv-pt)-r,0.013);
        float endY = start+reach*(a+0.13*sin(6.28*a+seed)*a+0.10*sin(5.4*a));
        vec2 delta = uv-vec2(root+run*a,endY);
        float drop = w*(0.76+0.16*seed)*p_bead*smoothstep(0.0,0.4,a);
        if (length(delta)-drop < beads) {
          beads = length(delta)-drop;
          lens = delta/max(0.001,drop);
        }
      }
    }
  }
  if (p_pearls > 0.5) d = beads;
  float radius = w*mix(1.0,0.68,p_pearls);
  float z = clamp(-d/radius,0.0,1.0);
  float film = 1.0-smoothstep(0.0,0.27,z);
  float glint = (1.0-smoothstep(0.04,0.19,abs(z-0.35))) * smoothstep(-0.5,0.72,sin(26.0*uv.x+11.0*uv.y-p_flow));
  vec3 oil = mix(c0*p_tint,c1,0.48*film);
  if (p_pearls > 0.5) {
    float shine = length((lens-vec2(-0.26,0.38))*vec2(0.76,1.12));
    glint = 1.0-smoothstep(0.18,0.41,shine);
    oil = mix(oil,c1,0.35*smoothstep(0.48,0.94,-lens.y));
  }
  oil = mix(oil,c2,glint*(0.66+0.29*p_pearls));
  return vec4(oil,fillw(d,0.045));
}`,
});
