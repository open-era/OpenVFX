import { defineShape } from '../core/index.ts';

// Work in the cloth's own coordinates. All three passes see the same folds,
// including at the roots of the fringe, where loose threads start to lag.
export const ripplingRug = defineShape({
  name: 'rippling-rug',
  about: 'A woven runner in oblique view, with rolling folds, knotted ends and passing gusts.',
  params: { layer: 0, depth: 0.34, lift: 0.12, waves: 1.6, phase: 0, trim: 0.11, knots: 11, fringe: 0.1, breeze: 1,
    x0: -1, x1: 1, cut0: -2, cut1: 2 },
  glsl: `vec4 shape(vec2 uv) {
  // A panel of a folding curtain: gx is the slice of the whole drawing this panel carries, and cut0..cut1
  // keeps only its own slice, so panels tile the drawing seamlessly in 2D and fold in depth in 3D.
  float gx = mix(p_x0, p_x1, 0.5 * (uv.x + 1.0));
  if (step(p_cut0, gx) * (1.0 - step(p_cut1, gx)) < 0.5) return vec4(0.0);
  float t = p_phase + 6.2831853*PLAY;
  if (p_layer > 2.5) {
    float d = 2.0;
    for (int i = 0; i < 3; i++) {
      float n = float(i);
      float a = fract(t/6.2831853 + 0.36*n);
      float x = uv.x - mix(-0.71, 0.71, a);
      float side = i == 1 ? -1.0 : 1.0;
      float y = side*(p_depth + p_lift*1.05 + 0.085 + 0.065*n + 0.056*sin(4.3*uv.x - n + t));
      float endcap = x/(0.27 - n*0.035);
      float taper = max(0.0, 1.0-endcap*endcap)*sin(3.141593*a);
      float w = (0.026 - 0.003*n)*p_breeze*taper;
      d = min(d, max(abs(uv.y-y)-w, 0.15*(abs(endcap)-1.0)+0.022-0.1*taper));
    }
    return vec4(mix(c0,c1,0.5+0.45*uv.x), fillw(d,0.022));
  }
  float x = (gx - uv.y*0.2)/0.69;
  float beyond = max(0.0,abs(x)-1.0)*0.69;
  float anchor = clamp(x,-1.0,1.0);
  float angle = 3.141593*p_waves*anchor - t + 0.14*sin(t + anchor);
  float gust = 0.76 + 0.2*anchor + 0.13*sin(2.0*t - anchor);
  float h = sin(angle) + 0.22*sin(2.0*angle-0.7);
  float lift = p_lift*gust*h;
  float y = (uv.y - lift + 0.06*x)/p_depth;
  float endDist = (abs(x)-1.0)*0.69;
  float edge = max(endDist,(abs(y)-1.0)*p_depth);
  float light = 0.5 + 0.35*cos(angle) + 0.15*sin(angle);
  float shade = mix(0.56,1.0,light);
  if (p_layer < 0.5) {
    vec3 wool = mix(c0,c1,0.16+0.44*light);
    float hem = min(-endDist,(1.0-abs(y))*p_depth);
    wool = mix(wool,c0,fillw(hem-p_trim*0.67,0.055));
    wool = mix(wool,c2,fillw(abs(hem-p_trim*0.48)-0.009,0.018));
    wool = mix(wool,c2,fillw(abs(hem-p_trim*0.86)-0.016,0.025));
    return vec4(inked(wool*shade,edge),fillw(edge,0.065));
  }
  if (p_layer < 1.5) {
    vec2 q = abs(vec2(x*0.69,y*p_depth))/vec2(0.69-p_trim,p_depth-p_trim);
    float jewel = q.x*2.1 + q.y*1.07;
    float petals = abs(q.x-0.7)*3.9 + q.y*1.58;
    float r = min(jewel,petals);
    float diamond = (r-0.94)*(p_depth-p_trim)*0.69;
    vec3 yarn = mix(c0,c1,fillw((r-0.71)*0.18,0.035));
    yarn = mix(yarn,c2,fillw((r-0.48)*0.18,0.03));
    yarn = mix(yarn,c0,fillw((r-0.23)*0.18,0.025));
    float bead = abs(q.x-0.43)*6.0 + abs(q.y-0.65)*4.0;
    float mark = min(diamond,(bead-0.94)*0.065);
    return vec4(yarn*shade,fillw(mark,0.036));
  }
  float root = beyond / p_fringe;
  float v = y - root*(0.08*sin(angle*2.0+y*3.5) - 0.12);
  float thread = (v*0.5 + 0.5)*p_knots;
  float span = p_depth*2.0/p_knots;
  float strand = abs(fract(thread)-0.5)*span;
  float reach = p_fringe*(0.87+0.13*cos(3.141593*floor(thread)));
  float cord = strand - span*(0.21+0.14*smoothstep(0.38,0.88,root));
  float tassel = max(max(cord, (abs(v)-1.0)*p_depth), max(-endDist-0.008,beyond-reach));
  return vec4(mix(c0,c1,0.45+0.4*cos(3.141593*floor(thread)))*shade,fillw(tassel,0.024));
}`,
});
