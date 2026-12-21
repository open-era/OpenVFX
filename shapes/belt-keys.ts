// Shape of ambient.belt-keys: a leather belt with a key ring hanging from its buckle, and a fan of keys that swing
// together around the belt loop.
import { defineShape } from '../core/define.ts';

/**
 * A belt section seen from the front with a key ring hanging from the buckle loop. `part` 0 draws the belt (leather
 * in c0, keeper and underside in c1, buckle and stitching in c2); `part` 1 draws the strap link, the ring and its
 * fan of `keys` keys (metal in c0, shine in c1, shade and link in c2). The whole cluster swings by `swing` radians,
 * `swingRate` whole times per period, while each key trails by `lag` of the swing. `fan` is how widely the keys
 * spread either side of straight down, `keyLength` their length from the ring, `ringDrop` how far the ring hangs
 * below the belt, and `beltReach` the belt's half width. All distances are in quad height units (the quad is 2 high).
 */
export const beltKeys = defineShape({
  name: 'belt-keys',
  about: 'A leather belt with a key ring hanging from its loop: part 0 is the belt, part 1 the ring and fan of swinging keys.',
  params: {
    part: 0, keys: 4, swing: 0.45, swingRate: 2, fan: 0.46, keyLength: 0.52, ringDrop: 0.22, lag: 0.08, beltReach: 0.68, beltY: 0.46, beltThick: 0.125,
  },
  glsl: `vec4 over(vec4 base, vec3 c, float a) {
  float na = a + base.a * (1.0 - a);
  return vec4((c * a + base.rgb * base.a * (1.0 - a)) / max(na, 0.0001), na);
}
vec2 spin(vec2 v, float a) {
  float s = sin(a);
  float c = cos(a);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float tau = 6.2831853;
  float beat = tau * U * p_swingRate;
  float y0 = p_beltY + 0.016 * sin(beat);
  vec4 acc = vec4(0.0);
  if (p_part < 0.5) {
    float bx = p_beltReach;
    float sx = clamp(q.x / max(bx, 0.001), -1.0, 1.0);
    float yb = y0 - 0.04 * (1.0 - sx * sx);
    float th = p_beltThick;
    float dBelt = max(abs(q.y - yb) - th * 0.5, abs(q.x) - bx);
    // Leather: the main colour, shaded toward the underside and with a rolled highlight along the top.
    vec3 leather = mix(c1, c0, smoothstep(yb - th * 0.5, yb + th * 0.46, q.y));
    float dTop = abs(q.y - (yb + th * 0.28)) - th * 0.06;
    leather = mix(leather, c2, 0.55 * fillw(dTop, 0.03) * step(abs(q.x), bx * 0.97));
    // Stitching dashes along the lower half.
    float dash = step(0.45, fract(q.x * 11.0));
    float dSt = abs(q.y - (yb - th * 0.26)) - th * 0.05;
    leather = mix(leather, c2, 0.8 * fillw(dSt, 0.025) * dash * step(abs(q.x), bx * 0.93));
    // Thin details scale the ink distance so the leather keeps its colour in the flat themes.
    float inkS = max(1.0, 0.22 / max(th, 0.01));
    acc = over(acc, inked(leather, dBelt * inkS), fillw(dBelt, 0.07));
    // The keeper holding the belt at centre, in the shade colour.
    float dKeep = max(abs(q.x) - 0.085, abs(q.y - (yb + 0.006)) - th * 0.68);
    acc = over(acc, inked(mix(c1, c0, 0.3), dKeep * 2.4), fillw(dKeep, 0.06));
    // A rectangular buckle plate in the highlight colour, with its window and pin.
    float by = yb - th * 0.12;
    float dPlate = max(abs(q.x) - 0.12, abs(q.y - by) - 0.095);
    float dHole = max(abs(q.x) - 0.052, abs(q.y - by) - 0.042);
    acc = over(acc, inked(c2, dPlate * 3.2), fillw(dPlate, 0.09) * (1.0 - fillw(dHole, 0.08)));
    float dBar = max(abs(q.x) - 0.048, abs(q.y - by) - 0.014);
    acc = over(acc, c1, fillw(dBar, 0.05));
    return acc;
  }
  vec2 pivot = vec2(0.0, y0 - p_beltThick * 0.42);
  float phase = tau * fract(PLAY * 5.37);
  float theta = p_swing * sin(beat + phase);
  vec2 lp = spin(q - pivot, -theta);
  float rr = 0.085;
  float tube = 0.016;
  vec2 rc = vec2(0.0, -p_ringDrop);
  // The leather tab and clasp linking the belt loop to the ring.
  float linkLen = max(p_ringDrop - rr, 0.01);
  float dLink = max(abs(lp.x) - 0.026, max(lp.y, -linkLen - lp.y));
  acc = over(acc, c2, fillw(dLink, 0.05));
  float dClasp = max(abs(lp.x) - 0.048, abs(lp.y + 0.024) - 0.030);
  acc = over(acc, inked(c0, dClasp * 2.8), fillw(dClasp, 0.06));
  // The keys, fanned around the lower half of the ring and trailing a little behind the swing.
  float keys = max(p_keys, 1.0);
  float denom = max(keys - 1.0, 1.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, keys);
    float t = fi / denom;
    float h1 = hash21(vec2(fi + 1.0, fract(PLAY * 7.0) * 13.0 + 2.0));
    float h2 = hash21(vec2(fi + 4.0, fract(PLAY * 11.0) * 17.0 + 6.0));
    float len = p_keyLength * (0.80 + 0.38 * h1);
    float side = step(0.5, h2) * 2.0 - 1.0;
    float psi = -1.5708 + p_fan * (t - 0.5) * 1.1;
    vec2 att = rc + rr * vec2(cos(psi), sin(psi));
    float lagAng = p_swing * p_lag * 0.9 * sin(beat + phase - 2.1 * fi);
    float ang = p_fan * (t - 0.5) * 2.0 + lagAng;
    vec2 kd = spin(lp - att, -ang);
    // Round bow with its hole, shaft and two teeth near the tip.
    vec2 bc = kd - vec2(0.0, -0.078);
    float br = length(bc);
    float dBow = max(br - 0.080, 0.035 - br);
    float shaftHalf = 0.032;
    float dShaft = max(abs(kd.x) - shaftHalf, max(kd.y + 0.14, -len - kd.y));
    float kx = kd.x * side;
    float dT1 = max(max(0.024 - kx, kx - 0.105), abs(kd.y + len - 0.045) - 0.032);
    float dT2 = max(max(0.024 - kx, kx - 0.080), abs(kd.y + len - 0.130) - 0.028);
    float dTeeth = min(dT1, dT2);
    float dKey = min(min(dBow, dShaft), dTeeth);
    vec3 metal = mix(c0, c2, 0.55 * smoothstep(-shaftHalf, shaftHalf, kx));
    // A bright strip down one edge and a spot on the bow, catching the light.
    float stripe = 1.0 - smoothstep(0.006, 0.015, abs(kx + 0.017));
    metal = mix(metal, c1, 0.72 * stripe);
    float gleam = 1.0 - smoothstep(0.0, 0.038, length(bc - vec2(-0.022, 0.026)));
    metal = mix(metal, c1, 0.8 * gleam);
    metal = mix(metal, mix(c2, c0, 0.25), 0.65 * fillw(dTeeth, 0.06));
    acc = over(acc, inked(metal, dKey * 4.0), fillw(dKey, 0.06) * on);
  }
  // The ring passes in front of the bows.
  vec2 rv = lp - rc;
  float rlen = length(rv);
  float dRing = abs(rlen - rr) - tube;
  vec3 ringRgb = mix(c0, c2, 0.35 * smoothstep(-0.2, 0.7, rv.y / rr));
  ringRgb = mix(ringRgb, c1, 0.7 * (1.0 - smoothstep(0.0, 0.05, length(rv - vec2(-0.050, 0.045)))));
  acc = over(acc, inked(ringRgb, dRing * 3.2), fillw(dRing, 0.05));
  return acc;
}`,
});
