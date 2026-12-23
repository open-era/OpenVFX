import { defineShape } from '../core/index.ts';

// The ground, pigment and pen lines share a coordinate system so the wash can
// cross the entire portrait without a seam between the separate colour passes.
export const facePaint = defineShape({
  name: 'face-paint',
  about: 'A tapered portrait with brush-painted wings and a tide line that bleaches the pigment.',
  params: { pass: 0, front: 1.5, tilt: 0.3, width: 1, band: 1, rough: 0.1, eyes: 1, grief: 0 },
  glsl: `float luminance(vec3 pigment) {
  return 0.299*pigment.r + 0.587*pigment.g + 0.114*pigment.b;
}
float oval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float dash(vec2 q, vec2 a, vec2 b, float w) {
  vec2 v = b - a;
  float h = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
  return length(q - a - v*h) - w * (1.0 - 0.72*h);
}
vec4 shape(vec2 uv) {
  vec2 pos = vec2(uv.x / p_width, uv.y);
  vec2 q = vec2(abs(pos.x), pos.y);
  float jaw = 0.69 - 0.21 * smoothstep(0.0, 0.89, -q.y);
  float face = oval(q, vec2(jaw, 0.895));
  float tooth = vnoise(pos * vec2(13.0, 6.0) + PLAY * 8.0) - 0.5;
  float grain = vnoise(pos * vec2(72.0, 29.0) + PLAY * 6.0) - 0.5;
  float tide = pos.y + pos.x*p_tilt + p_rough*(tooth*1.8 + 0.5*grain + 0.5*sin(13.0*pos.x)) - p_front;
  float dry = smoothstep(-0.095, 0.095, tide);
  float rim = 1.0 - smoothstep(0.0, 0.038, abs(tide));
  vec2 eye = q - vec2(0.286, 0.092);
  eye.y -= 0.15 * eye.x;
  float lid = 1.0 - pow(clamp(abs(eye.x) / 0.187, 0.0, 1.0), 1.65);
  float openEye = p_eyes * (1.0 - p_grief * 0.94);
  float paintY = eye.y;
  eye.y += p_grief * 0.046 * lid;
  float almond = max(abs(eye.x) - 0.187, abs(eye.y) - 0.087*lid*openEye);
  float mouthY = -0.465 + (0.06 - 0.11*p_grief) * pow(abs(min(q.x/0.19,1.0)), 2.0);
  float lip = abs(q.y - mouthY) - (0.047 + 0.022*sin(q.x*33.0)) * (1.0 - smoothstep(0.06, 0.2, q.x));
  float lips = max(lip, q.x - 0.193);
  float d = face;
  vec3 col = c0;
  if (p_pass < 0.5) {
    float shadow = smoothstep(0.29, 0.73, length(q * vec2(1.0,0.68)) + pos.x*0.14);
    float plane = smoothstep(-0.06, 0.04, pos.x - 0.025) * smoothstep(-0.34, -0.16, q.y) * (1.0-smoothstep(0.01,0.22,q.y));
    col = mix(c0,c1,0.52 + 0.24*shadow + 0.18*plane);
    float contour = smoothstep(-0.27, -0.075, face + 0.04*tooth);
    col = mix(col,c2,0.76*contour);
    float ground = luminance(col);
    col *= 1.0 + 1.12*(1.0-smoothstep(0.16,0.57,ground));
    col *= 1.0 - 0.36*shadow + 0.06*grain;
    col *= 0.42 + 0.58*smoothstep(-0.04,-0.018, -0.06-face);
  } else if (p_pass < 1.5) {
    // Loaded brush at the nose, split into dry bristles towards the temples.
    float bristle = 0.028*grain + 0.019*tooth;
    float wing = abs(paintY - 0.69*eye.x*eye.x - 0.027) - p_band*(0.205 - 0.30*eye.x);
    wing = max(wing, 0.092 - q.x - 0.18*paintY);
    float streak = dash(q,vec2(0.21,-0.124),vec2(0.65,0.002),0.064*p_band);
    float stripe = dash(q,vec2(0.225,-0.302),vec2(0.62,-0.138),0.074*p_band);
    float crest = q.x + abs(q.y-0.575)*0.92 - 0.229*p_band;
    float arc = abs(q.y - 0.54 - 0.25*q.x) - 0.073*p_band;
    arc = max(arc,0.1-q.x);
    float gilt = min(min(stripe,streak),min(arc,crest));
    float paint = min(wing,gilt) + bristle;
    d = max(face+0.034, min(paint,lips));
    col = mix(c0,c1,smoothstep(0.27,0.61,q.x) * 0.62);
    col = mix(col,c2,fillw(min(gilt,lips) + bristle*0.32,0.13));
    float cut = min(abs(q.x + abs(q.y-0.57)*0.54 - 0.074),abs(paintY - 0.36*eye.x - 0.1));
    col = mix(col,c2,0.86*fillw(cut-0.019,0.05));
    col *= 0.94 + grain*0.16 + 0.22*rim;
  } else {
    float brow = dash(q,vec2(0.146,0.299 + p_grief*0.083),vec2(0.364,0.379),0.034);
    brow = min(brow,dash(q,vec2(0.354,0.372),vec2(0.536,0.309),0.023));
    float lash = dash(q,vec2(0.435,0.132),vec2(0.577,0.241),0.027);
    float nostril = dash(q,vec2(0.054,-0.267),vec2(0.115,-0.245),0.019);
    float nose = dash(q,vec2(0.109,-0.219),vec2(0.067,0.045),0.015);
    float line = max(abs(q.y-mouthY)-0.014,q.x-0.19);
    d = min(min(almond-0.024,lash),min(brow,min(line,min(nostril,nose))));
    col = c0 * 0.14;
    float iris = length(eye) - 0.069;
    vec3 gaze = mix(c1,c2,fillw(iris,0.09));
    gaze = mix(gaze,c0*0.09,fillw(iris+0.023,0.065));
    gaze = mix(gaze,c1,fillw(length(eye-vec2(-0.021,0.023))-0.017,0.04));
    col = mix(col,gaze,fillw(almond,0.13)*smoothstep(0.12,0.46,openEye));
  }
  float value = luminance(col);
  float chalk = p_pass < 0.5 ? 1.03 : 0.72;
  col = mix(col,vec3(value*chalk),dry);
  if (p_pass < 0.5) return vec4(inked(col,d),fillw(d,0.26));
  return vec4(col,fillw(d,0.09));
}`,
});
