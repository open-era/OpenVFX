import { defineShape } from '../core/define.ts';

export const boundBroom = defineShape({
  name: 'bound-broom',
  about: 'Seven curved bundles of straw cinched to a knotted, upturned handle.',
  params: { fan: 0.18, curl: 0, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.4);
  float x = q.x;
  float t = clamp((x + 0.36) / 1.23, 0.0, 1.0);
  float y = q.y - 0.044*sin(5.7*t) - 0.094*t*t*t*t;
  float knob = smoothstep(0.88, 0.98, t);
  float wood = length(vec2(x - clamp(x, -0.36, 0.87), y)) - (0.051 + 0.019*knob);
  vec3 col = mix(c1, c0, smoothstep(-0.019, 0.017, y));
  col = mix(col, c2, 0.74*fillw(abs(y-0.025)-0.009, 0.04));
  float d = wood;
  float s = clamp((-x - 0.265)/0.64, 0.0, 1.0);
  float spine = -0.08*s*s + p_curl*s*s*s;
  for (int i = 0; i < 7; ++i) {
    float f = float(i) - 3.0;
    float noise = fract(0.618*float(i) + p_grain);
    float tip = -0.93 + 0.083*noise + 0.042*abs(f/3.0);
    float axis = spine + f * (0.014 + p_fan * s * (1.5 - 0.6*s)/3.0);
    float strand = q.y - axis - 0.014*s*sin(5.0*s + f);
    float w = (0.027 + 0.19*p_fan*s) * (0.27 + 0.73*smoothstep(tip, tip+0.155, x));
    float straw = max(abs(strand) - w, max(tip - x, x + 0.265));
    vec3 strawCol = mix(c1, c0, 0.29 + 0.42*noise + 0.084*f);
    strawCol = mix(strawCol, c2, (0.28+0.38*noise)*fillw(abs(strand-0.28*w)-0.009,0.04));
    col = mix(col, strawCol, fillw(straw,0.1));
    d = min(d, straw);
  }
  float tie = max(abs(x+0.292+0.1*q.y)-0.068, abs(q.y)-0.083) - 0.006;
  float wrap = abs(fract((x+0.36+0.22*q.y)*21.0)-0.5);
  col = mix(col, mix(c2,c1,0.72*smoothstep(0.29,0.47,wrap)), fillw(tie,0.12));
  d = min(d, tie);
  return vec4(inked(col,d*3.7), fillw(d,0.15));
}`,
});

export const dormerRoof = defineShape({
  name: 'dormer-roof',
  about: 'A tiled ridge in perspective with a capped chimney and a round attic window.',
  params: { pitch: 1, tiles: 7 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = (uv.y+0.59)/p_pitch - 0.59;
  float rise = (y + 0.59)/1.04;
  float gable = abs(x+0.32) - 0.54*(1.0-rise);
  float wall = max(gable, -y-0.59);
  float edge = x + 0.32 - 0.54*(1.0-rise);
  float tiles = max(abs(edge-0.36)-0.36, abs(y+0.07)-0.52);
  float stack = max(abs(x-0.43)-0.085, abs(y-0.47)-0.28);
  float cap = max(abs(x-0.43)-0.116, abs(y-0.776)-0.066);
  float d = min(min(wall,tiles), min(cap,stack));
  vec3 col = mix(c1*0.64, c0*0.83, step(x,0.41));
  col = mix(col, c0, fillw(cap,0.12));
  col = mix(col, c1*0.53, fillw(wall,0.24));
  vec2 pane = vec2((x+0.32)*2.65, y+0.235);
  float r = length(pane);
  col = mix(col, c0, fillw(r-0.25,0.24));
  col = mix(col, c2, fillw(max(r-0.197,0.025-min(abs(pane.x),abs(pane.y))),0.1));
  float row = floor(rise*4.0);
  float colX = fract(edge*p_tiles/0.72 + 0.5*row);
  float course = fract(rise*4.0) - 0.16*pow(abs(2.0*colX-1.0),2.0);
  float seam = min(min(colX,1.0-colX)*0.85, abs(course));
  vec3 tileCol = mix(c1*0.6, c0*0.81, 0.27 + 0.4*rise + 0.18*colX);
  tileCol *= 0.56 + 0.44*smoothstep(0.025,0.11,seam);
  col = mix(col,tileCol,fillw(tiles,0.23));
  float trim = min(max(abs(gable)-0.033, abs(y+0.07)-0.55), max(abs(y-0.45)-0.035, abs(x-0.04)-0.36));
  trim = min(trim, max(abs(y+0.59)-0.048, abs(x-0.58)-0.385));
  col = mix(col,c0,fillw(trim,0.07));
  d = min(d,trim);
  return vec4(inked(col,d*2.9),fillw(d,0.16));
}`,
});

export const charmGlint = defineShape({
  name: 'broom-charm-glint',
  about: 'A four-point pinprick of light with bowed edges.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv) * 1.55;
  float d = a.x*1.3+a.y+3.4*a.x*a.y-0.86;
  return vec4(mix(c0,c1,fillw(d+0.48,0.4)),max(fillw(d,0.45), EDGE*0.38*halo(length(a),0.92)));
}`,
});
