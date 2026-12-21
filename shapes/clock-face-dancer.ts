// Shapes for the clock face dancer effect: a ballerina figure, applied dial markings, a stage spot beam and a
// floor pool of light. All colours come from the layer's role colours c0, c1 and c2.
import { defineShape } from '../core/define.ts';

/** A ballerina en pointe with one arm raised and one extended. `turn` twirls her about the vertical, `lean` tilts
 * the whole figure, and `flare` widens the tutu. */
export const clockDancer = defineShape({
  name: 'clock-dancer',
  about: 'A ballerina in a flared tutu, one arm raised, turning and leaning in a stage pose.',
  params: { turn: 0, lean: 0, flare: 1 },
  glsl: `float segd(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float elld(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_lean) * uv;
  float c = cos(p_turn);
  float flip = c >= 0.0 ? 1.0 : -1.0;
  float sx = max(0.32, abs(c));
  vec2 p = vec2(flip * q.x / sx, q.y);
  float fl = p_flare * mix(0.78, 1.0, sx);
  float dHead = length(p - vec2(0.0, 0.58)) - 0.155;
  float dBun = length(p - vec2(0.0, 0.8)) - 0.108;
  float dNeck = segd(p, vec2(0.0, 0.42), vec2(0.0, 0.48), 0.055, 0.06);
  float dBodice = segd(p, vec2(0.0, 0.05), vec2(0.0, 0.39), 0.115, 0.16);
  float dTutu = elld(p, vec2(0.0, -0.02), vec2(0.5 * fl, 0.17));
  float dLeg1 = segd(p, vec2(-0.04, -0.09), vec2(-0.03, -0.82), 0.08, 0.052);
  float dLeg2 = segd(p, vec2(0.06, -0.11), vec2(0.3, -0.25), 0.074, 0.052);
  float dShoe1 = elld(p, vec2(-0.03, -0.87), vec2(0.07, 0.1));
  float dShoe2 = elld(p, vec2(0.37, -0.28), vec2(0.09, 0.06));
  float dArmUp1 = segd(p, vec2(0.1, 0.36), vec2(0.23, 0.6), 0.062, 0.05);
  float dArmUp2 = segd(p, vec2(0.23, 0.6), vec2(0.11, 0.82), 0.05, 0.04);
  float dHandUp = length(p - vec2(0.1, 0.85)) - 0.056;
  float dArmOut1 = segd(p, vec2(-0.08, 0.37), vec2(-0.27, 0.46), 0.06, 0.048);
  float dArmOut2 = segd(p, vec2(-0.27, 0.46), vec2(-0.46, 0.52), 0.048, 0.038);
  float dHandOut = length(p - vec2(-0.49, 0.53)) - 0.054;
  float dSkin = min(dHead, min(dNeck, min(dLeg1, min(dLeg2, min(min(dArmUp1, dArmUp2),
    min(min(dArmOut1, dArmOut2), min(dHandUp, dHandOut)))))));
  float dDress = min(dBodice, min(dTutu, min(dShoe1, dShoe2)));
  float d = min(dDress, min(dBun, dSkin));
  vec3 rgb = c0;
  if (dBun == d) rgb = c2;
  else if (dDress == d) rgb = c1 * (0.84 + 0.16 * smoothstep(-0.17, 0.13, p.y));
  return vec4(inked(rgb, d), fillw(d, 0.3));
}`,
});

/** Applied dial furniture: a minute ring, twelve bold hour batons and a small inner rosette. */
export const clockDialMarks = defineShape({
  name: 'clock-dial-marks',
  about: 'A minute ring, twelve applied hour batons and an inner rosette on the clock dial.',
  params: { radius: 0.88, ticks: 12 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float dRing = abs(r - p_radius) - 0.02;
  float cell = 6.2831853 / p_ticks;
  float ca = abs(fract(a / cell + 0.5) - 0.5) * cell;
  float arc = r * sin(ca);
  float dTick = max(arc - 0.03, max(r - 0.85, 0.67 - r));
  float dRos = abs(r - 0.36) - 0.024;
  vec3 col = c0;
  float d = dTick;
  if (dRing < d) { d = dRing; col = c1; }
  if (dRos < d) { d = dRos; col = c2; }
  return vec4(col, fillw(d, 0.1));
}`,
});

/** A stage spotlight fanning down from above: a soft cone with a glowing pool in smooth styles, solid wedges and a
 * bright disc in flat styles. `solid` switches between them. */
export const clockSpotBeam = defineShape({
  name: 'clock-spot-beam',
  about: 'A stage spotlight fanning down behind the dancer: soft cone and halo, or solid rays in flat styles.',
  params: { solid: 0, rays: 5, cone: 0.72 },
  glsl: `float wedge(vec2 p, vec2 apex, float ang, float len, float w0, float w1) {
  vec2 v = p - apex;
  vec2 axis = vec2(sin(ang), -cos(ang));
  vec2 nrm = vec2(cos(ang), sin(ang));
  float along = dot(v, axis);
  float across = abs(dot(v, nrm));
  float halfW = mix(w0, w1, clamp(along / len, 0.0, 1.0));
  return max(max(across - halfW, -along), along - len);
}
vec4 shape(vec2 uv) {
  vec2 apex = vec2(0.0, 0.95);
  vec2 v = uv - apex;
  float down = -v.y;
  float across = v.x;
  float hw = (0.06 + 0.62 * clamp(down / 1.5, 0.0, 1.0)) * p_cone / 0.72;
  float inside = clamp(1.0 - abs(across) / max(hw, 0.001), 0.0, 1.0);
  float reach = clamp(1.0 - down / 1.55, 0.0, 1.0);
  float soft = pow(inside, 1.6) * pow(reach, 0.8) * step(0.0, down) * 0.52;
  float dPool = length((uv - vec2(0.0, -0.02)) / vec2(0.5, 0.44)) - 1.0;
  float halo = (1.0 - smoothstep(0.0, 1.0, dPool)) * 0.3;
  float dW = 10.0;
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_rays) {
      float fi = float(i) - (p_rays - 1.0) * 0.5;
      float ang = fi * 0.26 * p_cone / 0.72;
      float len = 1.3 + 0.22 * hash21(vec2(float(i) * 3.7, 5.0));
      dW = min(dW, wedge(uv, apex, ang, len, 0.05, 0.115));
    }
  }
  float hard = fillw(dW, 0.3);
  float a = mix(max(soft, halo), hard, step(0.5, p_solid));
  float hot = clamp(1.0 - length(uv - vec2(0.0, -0.05)) * 0.85, 0.0, 1.0);
  return vec4(mix(c1, c0, hot), a);
}`,
});

/** A pool of stage light lying on the floor, with a thin rim ring. `solid` picks the flat-theme hard edge. */
export const clockFloorPool = defineShape({
  name: 'clock-floor-pool',
  about: 'A soft pool of light on the floor with a thin rim ring, for a standing prop to rest in.',
  params: { solid: 0, power: 1.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = 0.72 * pow(clamp(1.0 - r / 0.72, 0.0, 1.0), p_power) + 0.85 * stroke(r - 0.76, 0.03);
  float hard = max(fillw(r - 0.72, 0.45), fillw(abs(r - 0.77) - 0.04, 0.1));
  float a = mix(soft, hard, step(0.5, p_solid));
  vec3 rgb = mix(c1, c0, clamp(1.0 - r * 1.3, 0.0, 1.0));
  rgb = mix(rgb, c2, 1.0 - smoothstep(0.02, 0.08, abs(r - 0.77)));
  return vec4(rgb, a);
}`,
});
