import { defineShape } from '../core/define.ts';

export const orchardApple = defineShape({
  name: 'orchard-apple',
  about: 'A double-shouldered apple with a hooked stem, a folded leaf and a polished cheek.',
  params: { flare: 0.6, leaf: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.115);
  float x = q.x - 0.055*q.y;
  float cleft = 1.0 - smoothstep(0.0, 0.31, abs(x));
  float y = q.y + cleft * (0.25*smoothstep(0.0, 0.58, q.y) - 0.11*smoothstep(0.0, 0.65, -q.y));
  vec2 skin = vec2(x/(1.0 + 0.22*q.y), y*1.115);
  float d = length(skin*skin);
  d = sqrt(mix(d, length(skin)*length(skin), 0.58)) - 0.706;
  float lightness = 1.0 - smoothstep(0.05, 0.91, length(skin + vec2(0.15, -0.04)));
  float rim = 1.0 - smoothstep(0.0, 0.105, abs(d+0.063));
  float heat = clamp(0.12 + lightness*0.89 + rim*0.46, 0.0, 1.0);
  if (EDGE < 0.2) heat = floor(heat*4.0 + 0.5)*0.25;
  vec3 body = mix(c1, c0, heat);
  body = mix(body, c2, lightness*lightness*p_flare);
  vec2 spec = q - vec2(-0.39, 0.32);
  float shine = fillw(length(vec2(spec.x - spec.y*0.58, spec.y*0.58))-0.073, 0.12);
  shine = max(shine, fillw(length(q - vec2(-0.49,0.105))-0.036, 0.06));
  body = mix(body, c2, shine);
  float h = clamp(uv.y - 0.29, 0.0, 0.56);
  float stem = length(vec2(uv.x + 0.73*h*h - 0.08*h, uv.y-0.29-h)) - 0.041 - 0.035*h;
  vec2 leaf = (uv - vec2(-0.026,0.535))/p_leaf;
  float s = dot(leaf,vec2(0.899,0.438));
  float v = dot(leaf,vec2(-0.438,0.899)) - 0.053*sin(s*4.7);
  float blade = (length(vec2(s-0.34, abs(v)+0.267))-0.436)*p_leaf;
  vec3 green = mix(c1,c0, v > 0.0 ? 0.92 : 0.42);
  green = mix(green,c2,0.82*fillw(abs(v) + 0.024*s - 0.019, 0.042));
  vec3 col = mix(inked(c1,stem*1.85),inked(green,blade),fillw(blade,0.25));
  col = mix(col,inked(body,d),fillw(d,0.35));
  return vec4(col,max(fillw(d,0.32),max(fillw(stem,0.1),fillw(blade,0.2))));
}`,
});

export const orchardFog = defineShape({
  name: 'orchard-fog',
  about: 'A low rolling bank with outward flowing eddies and a ragged evaporating edge.',
  params: { flow: 0, offset: 0, curl: 1, thin: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float a = abs(x);
  float t = p_flow;
  vec2 field = vec2(3.2*a - t, 2.15*uv.y + 0.54*x) + vec2(p_offset, 0.33*x);
  float swirl = vnoise(field*1.29 + vec2(0.0,t*0.36)) - 0.5;
  field.y += p_curl*swirl*0.93;
  float mist = fbm(field + vec2(0.2*sin(uv.y*4.0+t), 0.0));
  float bend = 0.11*sin(9.0*x+p_offset-1.7*t*sign(x))*smoothstep(0.0,0.23,a);
  float y = uv.y - bend - 0.16*p_curl*swirl;
  float edge = length(vec2(0.94*x, y*1.32));
  float depth = 0.88 - edge + (mist-0.46)*0.46*p_curl;
  depth = min(depth, min(1.0-a, 1.0-abs(uv.y))*3.0-0.11);
  // Let the trailing edge thin first so the bank keeps travelling outward as it breaks up.
  depth -= p_thin*(1.54 - 0.91*a - 0.46*swirl + 0.36*sin(x*13.0+p_offset));
  depth = min(depth, 0.94 - p_thin);
  float lightness = clamp(0.74 + y*0.36 - a*0.27 + (mist-0.5)*1.08, 0.0, 1.0);
  float roll = smoothstep(0.13,0.19,depth) - smoothstep(0.19,0.36,depth);
  if (EDGE < 0.2) lightness = floor(lightness*4.0+0.5)*0.25;
  vec3 fog = mix(c1,c0,lightness);
  fog = mix(fog,c2,clamp(0.38*roll + 0.56*lightness*lightness,0.0,1.0));
  float opacity = EDGE > 0.2 ? smoothstep(-0.06,0.52,depth)*(0.52+0.39*mist) : fillw(-depth,0.38);
  return vec4(inked(fog,-depth*1.9),opacity);
}`,
});
