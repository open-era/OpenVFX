import { defineShape } from '../core/define.ts';

// Angular sections share a petiole. Narrow teeth sit between the main lobe tips.
export const turningMaple = defineShape({
  name: 'turning-maple',
  about: 'A palmate blade with branching ribs and a colour front following the sap outward.',
  params: { breadth: 1, cut: 0.6, rib: 0.014, phase: 0, reach: 0, band: 0.1, coat: 0 },
  glsl: `float mapleEdge(float a, float lo, float hi, float r, float s) {
  return r*s*sin(hi-lo) / max(0.001, s*sin(hi-a) + r*sin(a-lo));
}
vec4 shape(vec2 uv) {
  vec2 v = vec2(uv.x / p_breadth, uv.y + 0.395);
  v.x -= 0.036 * sin(v.y * 3.1) * sin(p_phase);
  float side = sign(v.x);
  vec2 q = vec2(abs(v.x), v.y);
  float a = atan(q.x, q.y + 0.00001);
  float r = length(q);
  float notch = p_cut;
  float rim = 0.0;
  if (a < 0.21) rim = mapleEdge(a, 0.0, 0.21, 1.30, 0.88);
  else if (a < 0.31) rim = mapleEdge(a, 0.21, 0.31, 0.88, 0.96);
  else if (a < 0.47) rim = mapleEdge(a, 0.31, 0.47, 0.96, notch);
  else if (a < 0.65) rim = mapleEdge(a, 0.47, 0.65, notch, 0.90);
  else if (a < 0.72) rim = mapleEdge(a, 0.65, 0.72, 0.90, 0.84);
  else if (a < 0.93) rim = mapleEdge(a, 0.72, 0.93, 0.84, 1.09);
  else if (a < 1.12) rim = mapleEdge(a, 0.93, 1.12, 1.09, 0.74);
  else if (a < 1.22) rim = mapleEdge(a, 1.12, 1.22, 0.74, 0.79);
  else if (a < 1.34) rim = mapleEdge(a, 1.22, 1.34, 0.79, notch * 0.74);
  else if (a < 1.61) rim = mapleEdge(a, 1.34, 1.61, notch * 0.74, 0.76);
  else if (a < 1.88) rim = mapleEdge(a, 1.61, 1.88, 0.76, 0.43);
  else if (a < 2.12) rim = mapleEdge(a, 1.88, 2.12, 0.43, 0.48);
  else if (a < 2.48) rim = mapleEdge(a, 2.12, 2.48, 0.48, 0.06);
  rim *= 1.0 + 0.022 * side * sin(7.0*a + p_phase);
  float stalkWidth = (0.016 + p_rib) * (1.0 + 0.79*min(v.y, 0.0));
  float stalk = max(abs(v.x + 0.45 * min(v.y, 0.0) * min(v.y, 0.0)) - max(stalkWidth, PIXEL*0.64), abs(v.y+0.235)-0.26);
  float d = min((r-rim)*0.66, stalk);
  float angle = a < 0.47 ? 0.0 : (a < 1.34 ? 0.93 : 1.61);
  float run = r*cos(a-angle);
  float across = r*sin(a-angle);
  float span = angle < 0.1 ? 1.30 : (angle < 1.0 ? 1.09 : 0.76);
  float along = run/span;
  float branch = fract((run-abs(across)*0.78)/span*5.0 + 0.09*side);
  float rib = abs(across) - p_rib * (1.45 - along);
  float fork = min(branch, 1.0-branch)*span*0.16 - 0.45*p_rib;
  float ribs = max(fillw(rib, 0.046), fillw(fork, 0.026)*smoothstep(0.13,0.27,along)*0.74);
  float grain = vnoise(v*26.0 + p_phase);
  float time = along + 0.94*abs(across) + 0.09*(grain-0.5) - 0.035*ribs;
  if (a > 2.48) time = 0.0;
  float delta = time - p_reach;
  float fold = 0.74 + 0.13 * side * sign(across) + 0.105*grain + 0.055*cos(branch*6.283);
  vec3 paint = c0*fold;
  // Each ridge catches the accent on its sunward face, fading into the blade.
  float ridge = (1.0 - smoothstep(0.0, 0.19, abs(across))) * (0.62 + 0.38*side*sign(across));
  float veinLight = 0.59*ribs + 0.29*ridge + 0.17*smoothstep(0.64,1.0,along);
  paint = mix(paint, c1, min(veinLight, 0.94));
  paint = mix(paint, c2, 0.18*fillw(abs(d)-0.012,0.03));
  if (p_coat > 0.5) {
    paint = mix(paint, c1, 0.94*smoothstep(-p_band,0.0,delta));
    paint = mix(paint, c2, 0.35*fillw(abs(delta)-0.014,0.04));
  }
  float mask = p_coat > 0.5 ? fillw(delta,0.16) : 1.0;
  return vec4(inked(paint, 2.5*d), fillw(d,0.22)*mask);
}`,
});
