import { defineShape } from '../core/define.ts';

// Side view. All three passes sample the same root line, even when the crown folds down.
export const mossCushion = defineShape({
  name: 'moss-cushion',
  about: 'A compressible moss bank with overlapping fans of leaves and crooked spore stalks.',
  params: { press: 0, lag: 0, spread: 0.48, seed: 3, fans: 13, height: 0.16, stems: 7, pass: 0 },
  glsl: `float weightAt(float x) {
  return 1.0 - smoothstep(0.04, p_spread, abs(x));
}
float crown(float x) {
  return 0.31 - 0.35*x*x - 0.47*p_press*weightAt(x)
    + 0.019*sin(x*14.0+p_seed) + 0.012*sin(x*27.0-p_seed);
}
float bottomAt(float x) { return -0.435 + 0.32*x*x; }
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float top = crown(x);
  float bottom = bottomAt(x);
  float shade = max(0.0, p_press)*weightAt(x);
  if (p_pass < 0.5) {
    float grit = vnoise(uv*22.0 + vec2(p_seed,0.0));
    float edge = abs(x)-0.83 + 0.10*pow(min(1.0,abs(y+0.053)*4.1),3.0);
    float d = max(edge, max(y-top, bottom-y)) + 0.048*(grit-0.5);
    vec3 soil = mix(c0, c1, 0.07 + 0.29*grit) * (0.59 + 0.31*grit);
    return vec4(inked(soil, d*1.7), fillw(d,0.22));
  }
  vec3 rgb = c0;
  float coverage = 0.0;
  if (p_pass < 1.5) {
    // Each row overlaps the feet of the one behind it. Short paired leaves flank a taller tip.
    float stepX = 1.64/p_fans;
    for (int i=0; i<5; i++) {
      float row = float(i);
      float offset = row*0.47 + 0.22*sin(row*3.4+p_seed+x*6.0);
      float cell = floor(x/stepX + 0.5 + offset);
      float h = hash21(vec2(cell+p_seed,row+5.0));
      float root = (cell-offset)*stepX;
      float dx = x-root;
      float stalk = mix(crown(root),bottomAt(root),0.19*row+0.085*(h-0.5));
      float lift = p_height*(0.73+0.55*h)*(1.0-0.58*shade);
      float dy = y-stalk;
      float z = clamp(dy/lift,0.0,1.0);
      float lean = (h-0.5)*0.38 + 0.2*root + 0.8*p_press*root*weightAt(root);
      float leaf = (dx-lean*z*lift)/stepX;
      float a = length(vec2(leaf*3.18,(dy/lift-0.37)*1.85));
      float b = length(vec2((abs(leaf)-0.15-z*0.32)*3.8,(dy/lift-0.19)*1.9));
      float lobe = min(a,b);
      float d = min((lobe-1.0)*stepX*0.27, dy-0.005);
      float skirt = bottom + 0.055 + 0.042*h + 0.044*abs(leaf);
      d = max(d, skirt-y);
      d = max(d, abs(x)-0.84+0.025*sin(y*36.0)+0.09*pow(min(1.0,abs(y+0.04)*3.1),3.0));
      float coat = fillw(d,0.065);
      vec3 tuft = mix(c1,c0,0.12+0.56*h+0.15*z);
      tuft = mix(tuft,c2, smoothstep(0.1,0.73,z)*(0.66+0.33*h));
      tuft *= (0.74+0.28*z-0.063*row)*(1.0-0.56*shade);
      rgb = mix(rgb,tuft,coat);
      coverage = max(coverage,coat);
    }
  } else {
    for (int i=0; i<8; i++) {
      float enabled = 1.0 - step(p_stems,float(i));
      float h = hash21(vec2(p_seed,float(i)+2.0));
      float root = ((float(i)+0.31+0.38*h)/p_stems-0.5)*1.51;
      float w = weightAt(root);
      float dy = y-crown(root)+0.026;
      float len = (0.21+0.16*h+p_height*0.32)*(1.0-0.67*p_press*w);
      float f = clamp(dy/len,0.0,1.0);
      float tilt = 0.14*(h-0.48)+0.08*root+0.46*root*w*p_lag;
      float dx = x-root-tilt*f*f;
      float thread = max(abs(dx)-max(0.012,0.57*PIXEL), max(-dy,dy-len));
      vec2 tip = vec2(x-root-tilt,dy-len);
      float pod = length(vec2(tip.x-tip.y*(0.38+tilt*3.0),tip.y*0.56))-0.024;
      float coat = enabled*fillw(min(thread,pod),0.045);
      vec3 sprig = mix(c1,c0,f);
      sprig = mix(sprig,mix(c0,c2,smoothstep(-0.015,0.03,tip.y)),fillw(pod,0.04));
      rgb = mix(rgb,sprig,coat);
      coverage = max(coverage,coat);
    }
  }
  return vec4(rgb,coverage);
}`,
});
