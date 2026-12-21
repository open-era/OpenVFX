import { defineShape } from '../core/define.ts';

// Keep the three strokes in one distance field so there is no seam once they touch.
export const mergingLetters = defineShape({
  name: 'merging-letters',
  about: 'Rounded FOG strokes swell together, rolling into one bank and fraying into shreds.',
  params: { seed: 1, time: 0, swell: 0, weight: 0.11, spacing: 1.16, curl: 1, spread: 0.42, fray: 0 },
  glsl: `float fogLine(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q-a,v) / dot(v,v), 0.0, 1.0));
}
float fogOval(vec2 q) {
  vec2 b = vec2(0.35, 0.51);
  vec2 t = q / b;
  return (length(t)-1.0) * mix(b.x,b.y,abs(t.y)/max(length(t),0.001));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(2.48, 1.48);
  float s = p_swell;
  vec2 st = q * 2.45 + vec2(p_seed, -p_time);
  vec2 flow = vec2(fbm(st), fbm(st.yx + vec2(7.31,2.23))) - 0.5;
  vec2 eddy = st + (1.1 + s) * flow;
  float roll = fbm(eddy * 1.55 + vec2(p_time*0.45,0.0));
  float lace = vnoise(eddy * 5.3);
  vec2 x = q + flow * (0.065 + 0.35*s) * p_curl;
  float stepX = mix(p_spacing, 1.01, s);
  vec2 f = x + vec2(stepX,0.0);
  float left = min(fogLine(f,vec2(-0.29,-0.51),vec2(-0.29,0.51)),
    min(fogLine(f,vec2(-0.29,0.51),vec2(0.32,0.51)),fogLine(f,vec2(-0.29,0.045),vec2(0.19,0.045))));
  float middle = abs(fogOval(x));
  vec2 g = x - vec2(stepX,0.0);
  float arc = max(abs(fogOval(g)),min(g.x-0.105,min(g.y+0.04,0.32-g.y)) + 0.08);
  float right = min(arc,min(fogLine(g,vec2(0.35,-0.22),vec2(0.35,-0.045)),
    fogLine(g,vec2(0.35,-0.045),vec2(0.08,-0.045))));
  float d = min(left,min(middle,right));
  float bank = length(vec2(max(abs(x.x)-1.02,0.0),x.y*0.83)) - 0.28;
  d = mix(d, bank, s*s*0.86) - p_weight - s*p_spread;
  d += (roll-0.5) * (0.09+0.57*s) * p_curl + (lace-0.5)*(0.035+0.08*s);
  d += p_fray * (0.41 + 1.25*roll + 0.42*lace);
  float light = 0.46 + (roll-0.5)*1.25 + (lace-0.5)*0.27 + q.y*0.22 - d*0.17;
  vec3 paint = mix(c1,c0,smoothstep(0.19,0.56,light));
  paint = mix(paint,c2,smoothstep(0.55,0.84,light));
  float coverage = fillw(d,0.23+s*0.31);
  if (EDGE > 0.2) {
    float haze = halo(max(d,0.0), 0.12+0.19*s);
    coverage = mix(coverage,haze,0.36) * (0.65+0.35*roll) * (1.0-p_fray);
  }
  return vec4(inked(paint,d*1.5), coverage);
}`,
});
