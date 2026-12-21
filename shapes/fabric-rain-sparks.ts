import { defineShape } from '../core/index.ts';

// Work in cloth coordinates so the checks, selvedge and stitches bend together.
export const rainCloth = defineShape({
  name: 'rain-cloth',
  about: 'A draped swatch with alternating warp and weft and a running stitch along each hem.',
  params: { fold: 0.18, weave: 12, phase: 0, open: 1, hem: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x / 0.91;
    float wave = 3.7*x + p_phase;
    float ridge = p_fold * (sin(wave) + 0.32*sin(2.0*wave+0.6));
    float y = (uv.y-ridge)/0.59;
    float across = abs(x-0.075*y);
    float edge = max(across-0.91, abs(y)-0.78);
    float closeEdge = abs(x-0.075*y) - 1.06*p_open + 0.018*sin(y*4.0);
    float d = max(edge,closeEdge)*0.59;
    vec2 yarn = vec2((x-0.075*y)*1.6,y)*p_weave;
    vec2 f = abs(fract(yarn)-0.5)*2.0;
    float over = mod(floor(yarn.x)+floor(yarn.y),2.0);
    float thread = mix(f.x,f.y,over);
    float under = mix(f.y,f.x,over);
    float relief = (1.0-thread*thread)*(1.0-0.62*under*under);
    float lightFold = 0.5+0.5*cos(wave+0.5);
    vec3 cloth = mix(c0,c1,0.045+0.46*relief+0.21*lightFold);
    cloth = mix(cloth,c2,0.24*over*relief);
    cloth *= 0.6+0.32*lightFold;
    float seam = abs(abs(y)-0.607);
    float stitch = fillw(max(seam-0.026,abs(fract(yarn.x*0.48)-0.5)-0.32),0.025);
    vec3 border = mix(c0,c1,0.12+0.24*relief)*(0.74+0.26*lightFold);
    border = mix(border,c2,stitch);
    float trim = min(seam-0.092,abs(seam-0.14)-0.016);
    return vec4(mix(inked(cloth,d),border,p_hem),fillw(d,0.22)*mix(1.0,fillw(trim,0.07),p_hem));
  }`,
});

export const rainGlint = defineShape({
  name: 'rain-thread-glint',
  about: 'A four-point glint pulled out along a wet strand with two shorter cross rays.',
  params: { stretch: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv)*vec2(1.14,1.45);
    float star = (sqrt(q.x)+sqrt(q.y)) - 0.98;
    vec2 diag = abs(vec2(uv.x+uv.y,uv.x-uv.y));
    float rays = min(diag.x,diag.y)+0.14*max(diag.x,diag.y)-0.085*p_stretch;
    float d = min(star*0.48,rays);
    vec3 col = mix(c0,c1,smoothstep(0.04,0.49,length(uv)));
    return vec4(col,fillw(d,0.14));
  }`,
});
