import { defineShape } from '../core/index.ts';

// The leading edge pushes up a lip. All three passes use the same warped
// coordinates, so the reflection stays on the raised side of each furrow.
export const claySlip = defineShape({
  name: 'wet-clay-slip',
  about: 'A trowelled swatch of wet slip with a rolled edge and broken specular bands.',
  params: { pass: 0, advance: 1, ridges: 5, bend: 0.15, grit: 0.04, gleam: 0.2, gloss: 1, breadth: 1, tinted: 0, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_breadth);
  q.y -= p_bend * (0.42 - 1.55*q.x*q.x) + 0.034*sin(6.0*q.x + PLAY*5.0);
  vec2 grainUV = q * vec2(6.0, 10.0) + PLAY * 14.0;
  float lumps = vnoise(grainUV) - 0.5;
  float grain = vnoise(grainUV * 4.2) - 0.5;
  float y = q.y + p_grit * (lumps + 0.3*grain);
  float widthY = 0.39 + 0.062*cos(3.8*q.x + 0.6) - 0.062*q.x;
  float endX = -0.56 + 1.16*p_advance + 0.055*sin(y*31.0 + PLAY)*p_advance;
  float x = q.x - clamp(q.x, -0.56, endX);
  float dist = length(vec2(x*1.43, y)) - widthY + p_grit*(0.91*lumps + 0.14*grain);
  float h = y / widthY;
  float phase = (h + 0.13*sin(q.x*3.3 + 1.9*h) + 0.045*lumps) * p_ridges * 3.14159;
  float crest = cos(phase);
  float face = sin(phase);
  float rim = 1.0-smoothstep(0.0, 0.125, -dist);
  float press = smoothstep(0.0, 0.1, -dist);
  float lightSide = clamp(0.56 + 0.42*h - 0.65*x, 0.0, 1.0);
  if (p_pass < 0.5) {
    float value = 0.63 + 0.18*lightSide + 0.085*face + 0.06*crest + 0.065*grain;
    value *= 1.0-rim*(0.67-0.48*lightSide);
    vec3 body = mix(c0, c1, 0.13 + 0.18*lightSide + 0.07*lumps);
    if (p_tinted > 0.5) {
      float shoulder = smoothstep(0.16,0.64,face + 0.28*h);
      float trough = 1.0-smoothstep(-0.67,-0.13,face + 0.17*h);
      body = mix(mix(c0,c1,shoulder),c2,trough);
    }
    if (p_layer > 0.0) {
      float ridge = 0.66 + 0.36*cos(phase - 0.54) + 0.05*lumps;
      float roll = 1.03 - 9.0*abs(dist + 0.062);
      float profile = max(roll, ridge * press);
      float section = max(dist + 0.052*p_layer*p_layer, (p_layer - profile)*0.13);
      return vec4(body*value,fillw(section,0.05));
    }
    return vec4(inked(body*value,dist),fillw(dist,0.19));
  }
  float valley = 0.5 - 0.5*cos(phase + 0.78);
  float line = abs(h + 0.07) + 0.23*lumps;
  if (p_pass < 1.5) {
    float groove = (0.76-valley)*0.085 + 0.012*lumps;
    float fold = max(groove,dist+0.048);
    vec3 clay = mix(c0,c1,0.28 + 0.17*lightSide);
    clay = mix(clay,c2,0.13 + 0.08*face);
    return vec4(clay*(0.39 + 0.16*lightSide + 0.12*face + 0.08*grain),fillw(fold,0.03));
  }
  float glintX = q.x - p_gleam + 0.18*h + 0.13*sin(h*10.0 + PLAY*3.0);
  float beam = abs(glintX) + 0.09*lumps + 0.065*grain;
  float shine = (0.91 - cos(phase - 0.54))*0.084 + 0.014*grain;
  float band = max(shine-0.012*p_gloss, (beam-0.245*p_gloss)*0.17);
  float lip = max(abs(dist+0.062)-0.014*p_gloss, 0.24*(0.62-lightSide+0.21*lumps));
  float wet = max(dist+0.028, min(band,lip));
  vec3 reflection = mix(c0,c1,clamp(0.48 + beam,0.0,0.8));
  return vec4(mix(reflection,c2,0.12*line)*(1.85-0.8*beam),fillw(wet,0.022));
}`,
});
