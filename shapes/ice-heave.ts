import { defineShape } from '../core/define.ts';

// All passes use the same bent cross-section. The back edge rises further than the
// front, so the reflection has room to stretch as the sheet turns towards us.
export const iceHeave = defineShape({
  name: 'ice-heave',
  about: 'A bowed lens of ice with a cut edge, folded facets and a moving reflection.',
  params: { rise: 0.8, span: 0.7, depth: 0.2, pitch: 7, seed: 0, sweep: 0, gloss: 0.13, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.94;
  float y = uv.y + 0.34;
  float rim = sqrt(max(0.0, 1.0 - x*x));
  float foot = max(0.0, 1.0 - x*x / (p_span*p_span));
  float h = p_rise * foot*foot;
  float top = p_depth*rim + h;
  float lip = -p_depth*rim + 0.12*h;
  float low = lip - 0.105*rim;
  float d = max(abs(x)-1.0, max(y-top, low-y));
  float z = clamp((y-lip) / max(0.001, top-lip), 0.0, 1.0);
  float slope = x*foot*p_rise/p_span;
  float plane = 0.28 + 0.55*z - 0.48*slope;
  float face = fillw(lip-y, 0.12);
  if (p_pass < 0.5) {
    vec3 side = mix(c0, c1, 0.36*rim + 0.17*sin(15.0*x+p_seed)) * (0.56 + 0.23*rim);
    vec3 body = mix(c0, c1, smoothstep(0.0, 0.71, plane));
    body = mix(body, c2, smoothstep(0.48, 1.08, plane));
    return vec4(inked(mix(side,body,face),d*1.8), fillw(d,0.17));
  }
  float inside = fillw(d+0.012, 0.09);
  if (p_pass < 1.5) {
    float a = (x + 0.21*y - 0.15*h)*p_pitch + p_seed;
    float b = (x - 0.49*y + 0.07*h)*p_pitch*0.72 - p_seed;
    float tile = hash21(vec2(floor(a),floor(b)));
    float cut = min(abs(fract(a)-0.5), abs(fract(b)-0.5));
    float seam = fillw(cut / p_pitch - 0.006, 0.04);
    float facet = step(0.52,tile);
    vec3 tint = mix(c0,c1,smoothstep(0.53,0.94,tile - 0.25*slope));
    float vein = PIXEL > 0.0 ? 0.0 : seam*step(0.58,fract(floor(a+0.5)*0.37+p_seed))*face;
    tint *= 0.67 + 0.32*tile;
    float strength = EDGE > 0.2 ? 0.55 : 1.0;
    return vec4(mix(tint,c2,vein),inside*max(vein,facet*strength));
  }
  float band = x + 0.32*y + 0.34*slope - p_sweep;
  float stripe = stroke(band,p_gloss) + stroke(band-1.1*p_gloss,0.29*p_gloss);
  float glimmer = 0.5+0.5*cos(8.0*x+1.7);
  float bevel = stroke(y-lip,0.033) * (EDGE > 0.2 ? glimmer : step(0.55,glimmer));
  float crest = stroke(y-top+0.037,0.04) * smoothstep(-0.83,-0.33,x) * (1.0-smoothstep(0.0,0.72,x));
  float gleam = min(1.0,stripe)*face*smoothstep(0.05,0.33,z);
  float edge = max(crest,bevel);
  return vec4(mix(c0,c1,max(crest,gleam*z)),inside*max(edge,gleam));
}`,
});

export const iceHeaveGlint = defineShape({
  name: 'ice-heave-glint',
  about: 'A needle-point reflection with a crystalline centre.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float d = sqrt(q.x*1.2)+sqrt(q.y)-0.96;
  float diamond = fillw(d,0.22);
  return vec4(mix(c0,c1,smoothstep(0.0,0.45,length(uv))),max(diamond,EDGE*0.52*halo(length(uv),0.48)*(1.0-smoothstep(0.72,0.98,length(uv)))));
}`,
});
