import { defineShape } from '../core/define.ts';

export const countdownWorld = defineShape({
  name: 'countdown-world',
  about: 'A tilted gas giant with bent jet streams, a storm eye and a sunward limb.',
  params: { drift: 0, bands: 4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.83;
  float r = length(q);
  float z = sqrt(max(0.0, 1.0 - r*r));
  float lon = atan(q.x, z + 0.001) + p_drift;
  vec2 storm = (q - vec2(0.34*cos(p_drift), -0.23)) * vec2(0.64, 1.45);
  float eye = length(storm);
  float lat = q.y + 0.13*z + 0.026*sin(5.0*lon + 8.0*q.y)
            + 0.08*sin(storm.x*14.0)*(1.0-smoothstep(0.08,0.36,eye));
  float w = p_bands * 3.14 * lat;
  float clouds = 0.5 + 0.36*sin(w) + 0.14*sin(2.7*w + 0.45*cos(3.0*lon));
  clouds = mix(clouds, 0.92 - 0.72*smoothstep(0.04,0.1,eye), 1.0-smoothstep(0.12,0.17,eye));
  float day = dot(vec3(q,z), vec3(-0.64,0.63,0.44));
  float sun = smoothstep(-0.3,0.68,day);
  if (EDGE < 0.2) {
    sun = 0.32*step(-0.15,day) + 0.68*step(0.31,day);
    clouds = 0.28*step(0.34,clouds) + 0.72*step(0.63,clouds);
  }
  vec3 gas = mix(c0, c1, clouds);
  gas = mix(gas, c2, 0.72*smoothstep(0.62,0.9,clouds));
  vec3 col = gas*(0.3 + 0.7*sun) + c1*0.12*(1.0-z);
  float rim = smoothstep(0.82,0.99,r) * (0.28 + 0.72*sun);
  col = mix(col,c2,rim);
  float d = length(uv)-0.83;
  float body = fillw(d,0.2);
  float haze = EDGE*0.46*halo(max(d,0.0),0.11);
  return vec4(mix(c1,inked(col,d),body), max(body,haze));
}`,
});

export const orbitalNumeral = defineShape({
  name: 'orbital-numeral',
  about: 'An upright seven-segment number with hot filaments and a coloured corona.',
  params: { digit: 3, tube: 0.095, light: 1 },
  glsl: `float tubeDist(vec2 p, float span) {
  return length(vec2(max(abs(p.x)-span,0.0),p.y));
}
vec4 shape(vec2 uv) {
  int n = int(p_digit + 0.5);
  vec2 q = uv;
  if (n == 1) q.x += 0.33;
  float d = 2.0;
  if (n != 1 && n != 4) d = min(d,tubeDist(q - vec2(0.0,0.62),0.27));
  if (n != 0 && n != 1 && n != 7) d = min(d,tubeDist(q,0.27));
  if (n != 1 && n != 4 && n != 7) d = min(d,tubeDist(q + vec2(0.0,0.62),0.27));
  if (n != 1 && n != 2 && n != 3 && n != 7) d = min(d,tubeDist(q.yx - vec2(0.31,-0.33),0.23));
  if (n != 5 && n != 6) d = min(d,tubeDist(q.yx - vec2(0.31,0.33),0.23));
  if (n == 0 || n == 2 || n == 6 || n == 8) d = min(d,tubeDist(q.yx - vec2(-0.31,-0.33),0.23));
  if (n != 2) d = min(d,tubeDist(q.yx + vec2(0.31,-0.33),0.23));
  if (n == 1) {
    d = min(d,tubeDist(uv + vec2(0.0,0.62),0.24));
    d = min(d,tubeDist(vec2(dot(uv,vec2(0.8,0.6))-0.22,dot(uv,vec2(-0.6,0.8))-0.5),0.15));
  }
  float wire = max(p_tube + (EDGE < 0.2 ? 0.033 : 0.0),min(0.18,0.61*PIXEL));
  float edge = d-wire;
  float body = fillw(edge,0.12);
  float light = halo(max(edge,0.0),0.16)*p_light*(1.0-smoothstep(0.82,0.97,abs(uv.y)));
  vec3 face = mix(c0,c1,1.0-smoothstep(wire*0.26,wire,d));
  vec3 col = mix(c2,inked(face,edge*0.85),body);
  return vec4(col,max(body,EDGE*0.75*light));
}`,
});
