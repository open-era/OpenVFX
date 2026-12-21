import { defineShape } from '../core/define.ts';

// A projected blade, not a rigid sprite: the same wave bends the outline, the
// translucent midrib, the lateral veins and the short stalk together.
export const leafGobo = defineShape({
  name: 'rippling-leaf-gobo',
  about: 'A pointed leaf silhouette with light leaking through the veins and a soft penumbra.',
  params: { wave: 0, bend: 0.1, breadth: 0.36, curl: 0.08, focus: 0.5, veil: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float crest = sin(p_wave - 5.6*x + 1.8*uv.y);
  float bend = p_bend * (0.9-0.55*x*x);
  float y = uv.y - bend * (crest + 0.13*sin(2.0*p_wave-9.0*x)) - p_curl*(1.0-x*x);
  float t = clamp((x+0.56)/1.4, 0.0, 1.0);
  float blade = 4.0*t*(1.0-t);
  float r = p_breadth*blade*(1.31-0.65*t)*(1.0+0.055*sin(38.0*t+sign(y)));
  float leaf = max(abs(y)-r, max(-0.56-x,x-0.84));
  float stem = max(abs(y)-0.032, abs(x+0.67)-0.18);
  float d = min(leaf,stem);
  float rib = stroke(y, 0.044*(1.0-t)+0.009) * smoothstep(-0.58,-0.45,x);
  float branch = abs(fract((x-abs(y)*1.1+0.055*sign(y))*3.5+0.5)-0.5)/3.5;
  float veins = stroke(branch,0.032) * blade * (1.0-smoothstep(0.58,0.95,abs(y)/max(r,0.001)));
  float edge = 1.0-smoothstep(0.0,0.075+0.06*p_focus,abs(d));
  float light = max(rib,0.66*veins);
  vec3 pigment = mix(c0,c1,clamp(0.29+0.22*crest+0.3*y+p_veil,0.0,1.0));
  vec3 col = mix(pigment*(0.36+0.38*p_focus),c2,max(light*0.86,edge*0.28));
  float soft = 0.024+0.105*p_focus;
  float mask = fillw(d,0.25);
  if (EDGE > 0.2) {
    mask = mix(mask,1.0-smoothstep(-soft,soft,d),0.8);
    mask = max(mask,0.28*halo(max(d,0.0),0.18+soft));
    mask *= (0.92-0.18*crest-0.32*p_veil)*(1.0-0.42*light);
  }
  return vec4(inked(col,1.7*d),clamp(mask,0.0,1.0));
}`,
});

export const leafMist = defineShape({
  name: 'leaf-projection-mist',
  about: 'A bank of backlit mist with slanting shafts and nearer folds of vapour.',
  params: { wave: 0, drift: 0.12, depth: 0.7, front: 0, slant: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + p_drift*vec2(cos(p_wave),0.52*sin(p_wave));
  float haze = fbm(q*vec2(2.7,4.9)+PLAY*7.0);
  float wind = sin(p_wave-4.7*uv.x-2.0*uv.y);
  float fold = uv.y + 0.1*wind + 0.33*(haze-0.5);
  float line = uv.x - p_slant*uv.y + 0.12*(haze-0.5) + 0.04*wind;
  float shafts = 0.5+0.5*cos(16.0*line+0.8*sin(7.0*line));
  float ray = shafts*shafts*(0.65+0.35*uv.y);
  float bank = length(vec2(uv.x,uv.y*1.21)) - 0.74 + 0.48*(0.5-haze) + 0.068*wind;
  bank = max(bank, max(abs(uv.x),abs(uv.y))-0.98);
  float wisps = min(abs(fold+0.29),abs(fold-0.26+0.16*uv.x));
  float d = bank;
  if (p_front > 0.5) d = max(bank+0.04,wisps-0.055-0.07*haze+0.09*abs(uv.x));
  vec3 col = mix(c0,c1,smoothstep(0.18,0.8,haze+0.14*wind));
  col = mix(col,c2,clamp(0.12+0.95*ray+0.24*p_front,0.0,1.0));
  if (EDGE > 0.2) {
    float feather = mix(0.21,0.1,p_front);
    float a = 1.0-smoothstep(-feather-0.15,feather,d);
    a *= (0.32+0.6*haze+0.42*ray)*p_depth;
    return vec4(col,clamp(a,0.0,1.0));
  }
  float cut = d + (1.0-p_depth)*mix(0.18,0.066,p_front);
  if (p_front < 0.5) cut = max(cut,0.13+0.19*abs(uv.x)-haze-0.08*ray);
  else cut = max(cut,0.45-haze);
  return vec4(inked(col,cut*2.7),fillw(cut,0.24));
}`,
});
