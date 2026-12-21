import { defineShape } from '../core/define.ts';

/** A crowing bird in profile. The sickles sweep out behind the saddle, not up from the head. */
export const moltenRooster = defineShape({
  name: 'molten-rooster',
  about: 'A rooster with a notched comb, curling sickle feathers and moving seams of liquid metal.',
  params: { tail: 1, crown: 1, heat: 1, call: 0, phase: 0, cool: 0 },
  glsl: `float roosterOval(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
float roosterStroke(vec2 p, vec2 a, vec2 b, float base, float tip) {
  vec2 line = b - a;
  float f = clamp(dot(p - a, line) / dot(line, line), 0.0, 1.0);
  return length(p - a - line * f) - mix(base, tip, f);
}
float roosterPlume(vec2 q, vec2 centre, vec2 radii, float turn) {
  vec2 v = (q - centre) / radii;
  float a = atan(v.y, v.x);
  if (a < -1.1) a += 6.283185;
  float band = (length(v) - 1.0) * min(radii.x, radii.y);
  float w = 0.075 * (1.0 - smoothstep(1.25, turn, a));
  return max(abs(band) - w, max(-a - 0.84, a - turn) * 0.2);
}
vec4 shape(vec2 uv) {
  float beat = sin(U * 6.283185 + p_phase);
  vec2 q = uv;
  q.x -= 0.045;
  vec2 tail = vec2((q.x + 0.28) / p_tail - 0.28, q.y);
  tail.y -= (0.046 * beat + 0.085 * p_call) * smoothstep(0.29, 0.83, -q.x);
  float sickle = roosterPlume(tail, vec2(-0.60,0.19), vec2(0.306,0.373), 3.62);
  float middle = roosterPlume(tail, vec2(-0.60,0.043), vec2(0.248,0.315), 4.00);
  float low = roosterPlume(tail, vec2(-0.566,-0.092), vec2(0.178,0.238), 4.28);
  float plume = min(sickle, min(middle, low));
  plume = min(plume, roosterStroke(tail, vec2(-0.24,-0.07), vec2(-0.47,0.23), 0.15,0.055));
  // A broad breast, ankle spurs and two splayed feet.
  float body = roosterOval(q - vec2(0.012,-0.12),vec2(0.453,0.339));
  body = min(body, roosterStroke(q,vec2(0.17,-0.15),vec2(0.36,0.456),0.286,0.126));
  float feet = 1.0;
  for (int i=0; i<2; i++) {
    float side = float(i) * 2.0 - 1.0;
    vec2 ankle = vec2(0.034 + side * 0.184, -0.699 + side * 0.019);
    vec2 knee = vec2(side * 0.168 - 0.013, -0.504);
    feet = min(feet, roosterStroke(q,knee+vec2(0.043,0.168),knee,0.102,0.039));
    feet = min(feet, roosterStroke(q,knee,ankle,0.036,0.024));
    feet = min(feet, roosterStroke(q,ankle,ankle+vec2(0.169,-0.028),0.032,0.005));
    feet = min(feet, roosterStroke(q,ankle,ankle+vec2(-0.093,-0.046),0.031,0.006));
    feet = min(feet, roosterStroke(q,ankle,ankle+vec2(0.082,-0.084),0.023,0.004));
  }
  vec2 h = q - vec2(0.388 - 0.043*p_call,0.452 + 0.076*p_call);
  h = rot2(-0.28*p_call) * h;
  float skull = roosterOval(h,vec2(0.167,0.162));
  float beak = roosterStroke(h,vec2(0.137,0.019),vec2(0.347,-0.004),0.066,0.004);
  beak = min(beak, roosterStroke(h,vec2(0.128,-0.048),vec2(0.291,-0.066-0.066*p_call),0.042,0.003));
  vec2 c = vec2(h.x,(h.y-0.094)/p_crown);
  float comb = roosterStroke(c,vec2(0.083,0.022),vec2(-0.161,0.066),0.058,0.071);
  comb = min(comb, roosterStroke(c,vec2(-0.13,0.051),vec2(-0.232,0.14),0.076,0.016));
  comb = min(comb, roosterStroke(c,vec2(-0.065,0.06),vec2(-0.125,0.202),0.061,0.018));
  comb = min(comb, roosterStroke(c,vec2(0.015,0.054),vec2(0.001,0.211),0.056,0.016));
  comb = min(comb, roosterStroke(c,vec2(0.091,0.046),vec2(0.109,0.153),0.044,0.014));
  float wattle = roosterStroke(h,vec2(0.122,-0.065),vec2(0.163,-0.186),0.032,0.06);
  float d = min(min(body, feet),min(plume,min(min(comb,wattle),min(beak,skull))));
  // A raised wing, cut with three curved feather grooves.
  vec2 w = q - vec2(-0.074,-0.095);
  w.y -= 0.075*p_call;
  w.y += w.x * (0.24 + 0.29*p_call);
  float wing = roosterOval(w,vec2(0.309,0.196));
  float groove = 1.0;
  for (int i=0; i<3; i++) {
    float f = float(i);
    float y = w.y + 0.098 - 0.082*f - 1.22*w.x*w.x;
    groove = min(groove,max(abs(y)-0.012,abs(w.x+0.116)-0.159+0.037*f));
  }
  vec2 flow = q * vec2(4.9,3.8) + vec2(p_phase,-U*1.72);
  float ore = vnoise(flow + 0.57*vnoise(flow*2.45));
  float seam = 1.0 - smoothstep(0.011,0.076*p_heat,abs(ore-0.48));
  float molten = clamp(0.24 + 0.65*(q.y+0.4) + 0.29*ore,0.0,1.0);
  if (plume < body) molten = 0.23 + 0.72*smoothstep(-0.063,-0.01,plume);
  if (wing < 0.0) molten = 0.21 + 0.42*smoothstep(-0.16,0.15,w.y);
  vec3 col = mix(c1*0.53,c0,molten) * (0.62+0.38*smoothstep(0.24,0.62,ore));
  float rim = 1.0-smoothstep(0.0,0.03,abs(wing+0.012));
  float etch = max(rim,fillw(groove,0.07)*fillw(wing,0.15));
  float heat = max(etch, max(0.85*seam,0.72*smoothstep(-0.053,-0.005,d)));
  col = mix(col,c2,clamp(heat*p_heat,0.0,1.0));
  if (min(comb,wattle) < skull && min(comb,wattle) < 0.0) col = mix(c1,c0,0.18+0.68*seam);
  if (beak < skull && beak < 0.0) col = c2;
  float eye = length(h-vec2(0.068,0.041));
  col = mix(col,c2,fillw(eye-0.052,0.08));
  col = mix(col,c1*0.18,fillw(eye-max(0.027,PIXEL*0.52),0.045));
  float burn = p_cool * 1.55 - (0.68 + 0.33*ore + 0.48*q.y);
  d = max(d,burn*0.38);
  col = mix(col,c2,smoothstep(-0.085,0.0,burn));
  return vec4(inked(col,d*2.8),fillw(d,0.14));
}`,
});
