// Shapes for the sea giants: a whale seen from the side, and the swell it breaks out of.
import { defineShape } from '../core/define.ts';

/**
 * A humpback whale in side view, head toward +x, its length 1.64 of the quad (tail at -0.78, head at +0.86), its
 * flukes reaching to -0.98. The body is turned about its own axis by `roll` (radians): 0 shows the back and the belly
 * is hidden below, pi/2 shows the pale pleated throat full on, pi shows the belly uppermost. c0 is the back, c1 the
 * pale belly, c2 the flippers and the light along the top edge. `ns`, `nc` and `lim` cut the whale off below the
 * water line: a point of the quad is drawn when ns * x + nc * y > lim, which the effect works out from the whale's
 * own place and turn so that it surfaces and dives through the water instead of floating over it.
 */
export const whale = defineShape({
  name: 'whale',
  about: 'A humpback whale seen from the side: c0 back, c1 pale pleated belly, c2 flippers and rim light. roll turns it about its length; bend arches the back; fluke opens the tail; ns, nc and lim cut it off below a water line.',
  params: { roll: 1.57, bend: 0.5, pleats: 9, fluke: 0.8, flip: 1, ns: 0, nc: 1, lim: -4 },
  glsl: `
float segD(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}
float girth(float x) {
  float s = clamp((x + 0.78) / 1.64, 0.0, 1.0);
  float grow = mix(0.035, 1.0, smoothstep(0.0, 0.62, s));
  float q = max(0.0, (s - 0.72) / 0.28);
  return 0.27 * grow * sqrt(max(0.0, 1.0 - q * q));
}
float spine(float x) {
  float s = clamp((x + 0.78) / 1.64, 0.0, 1.0);
  return p_bend * 0.5 * (0.2 - (s - 0.5) * (s - 0.5));
}
vec4 shape(vec2 uv) {
  float R = p_roll + 3.14159;
  float x = uv.x;
  float s = clamp((x + 0.78) / 1.64, 0.0, 1.0);
  float t = girth(x);
  float yc = spine(x);
  float dBody = max((abs(uv.y - yc) - t) * 0.85, -0.8 - x);
  // Flukes: two swept lobes at the tail.
  float yt = spine(-0.8);
  float spread = 0.26 * p_fluke;
  float dFluke = min(segD(uv, vec2(-0.78, yt), vec2(-0.96, yt + spread), 0.075, 0.03),
                     segD(uv, vec2(-0.78, yt), vec2(-0.96, yt - spread), 0.075, 0.03));
  // Flippers hang from the belly side, which the roll turns round the body.
  float yb = spine(0.25);
  float nu1 = 4.712389 - R + 1.0472;
  float nu2 = 4.712389 - R - 1.0472;
  vec2 b1 = vec2(0.25, yb + 0.25 * sin(nu1));
  vec2 b2 = vec2(0.25, yb + 0.25 * sin(nu2));
  float fl = 0.34 * p_flip;
  float dF1 = segD(uv, b1, b1 + vec2(-0.5 * p_flip, fl * sin(nu1)), 0.09, 0.03);
  float dF2 = segD(uv, b2, b2 + vec2(-0.5 * p_flip, fl * sin(nu2)), 0.09, 0.03);
  bool near1 = cos(nu1) > cos(nu2);
  float dNear = near1 ? dF1 : dF2;
  float dFar = near1 ? dF2 : dF1;
  float dAll = min(min(dBody, dFluke), min(dNear, dFar));
  // The surface of the body: v runs from the lower edge to the upper edge, alpha is the angle round the body that
  // faces the viewer at that height.
  float v = clamp((uv.y - yc) / max(t, 0.02), -1.0, 1.0);
  float al = asin(v);
  float psi = al + R - 1.5708;
  float bd = sin(al + R);
  float aa = fwidth(bd) * 0.75 + 0.0005;
  float belly = smoothstep(aa, -aa, bd + 0.3) * smoothstep(0.08, 0.3, s);
  vec3 col = mix(c0, c1, belly);
  // Pleats: grooves along the throat at even steps round the body.
  float q = (psi - 3.14159) * p_pleats / 3.14159;
  float groove = abs(fract(q + 0.5) - 0.5) * (3.14159 / p_pleats) * t * max(cos(al), 0.3);
  float throat = smoothstep(0.42, 0.52, s) * (1.0 - smoothstep(0.94, 0.99, s)) * belly;
  col = mix(col, mix(c1, c0, 0.8), stroke(groove, max(0.007, PIXEL * 0.8)) * throat);
  // Light along the top edge.
  col = mix(col, c2, smoothstep(0.3, 0.9, v) * (1.0 - belly) * 0.85);
  // The eye, on whichever side faces the viewer.
  float ex = 0.58;
  float et = girth(ex);
  float a1 = 1.8708 + 1.5708 - R;
  float a2 = -1.8708 + 1.5708 - R;
  float eyeD = 1.0;
  if (cos(a1) > 0.15) eyeD = min(eyeD, length(uv - vec2(ex, spine(ex) + et * sin(a1))) - 0.024);
  if (cos(a2) > 0.15) eyeD = min(eyeD, length(uv - vec2(ex, spine(ex) + et * sin(a2))) - 0.024);
  // Painted from the back forward: the far flipper, the tail, the body, then the near flipper.
  float cut = fill(-(p_ns * uv.x + p_nc * uv.y - p_lim));
  float aFar = fill(dFar);
  float aTail = fill(dFluke);
  float aBody = fill(dBody);
  float aNear = fill(dNear);
  float alpha = aFar;
  vec3 rgb = c2 * 0.7;
  rgb = mix(rgb, c0, aTail); alpha = max(alpha, aTail);
  rgb = mix(rgb, col, aBody); alpha = max(alpha, aBody);
  rgb = mix(rgb, c2, aNear); alpha = max(alpha, aNear);
  rgb = mix(rgb, INK, fillw(eyeD, 0.04) * aBody);
  rgb = inked(rgb, dAll);
  return vec4(rgb, alpha * cut);
}`,
});

/**
 * The sea surface as a single line across the quad, with a swell that rises at `left` and a trough that opens at
 * `right` (both in units from the quad's centre). `up` and `dip` are how far each has risen, 0 to 1, over time; `amp`
 * is the greatest height in units. The line tapers to nothing toward both ends of the quad, so it never ends in a cut.
 */
export const swellLine = defineShape({
  name: 'swell-line',
  about: 'A sea surface line with a swell at one point and a trough at another: c0 the surface, c1 the foam on the swell, c2 a second line below. up and dip, 0 to 1, raise and open them.',
  params: { left: -2, right: 2, amp: 0.5, up: 0, dip: 0, width: 1, chop: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 size = SIZE;
  float X = uv.x * size.x;
  float Y = uv.y * size.y;
  float gl = exp(-pow(abs((X - p_left) / 1.5), 2.0));
  float gr = exp(-pow(abs((X - p_right) / 2.0), 2.0));
  float wave = p_chop * 0.07 * sin(X * 1.7 + T * 2.2) + p_chop * 0.04 * sin(X * 3.1 - T * 3.0);
  float ys = p_amp * (p_up * gl - p_dip * gr) + wave * (0.5 + 0.5 * (p_up * gl + p_dip * gr));
  float taper = 1.0 - smoothstep(0.55, 1.0, abs(uv.x));
  float w = 0.1 * p_width * taper / size.y;
  float d = (Y - ys) / size.y;
  float line = stroke(d, w);
  float foam = stroke(d - w * 0.25, w * 0.55) * clamp(p_up * gl * 1.4, 0.0, 1.0);
  float lower = stroke((Y - ys + 0.55 + 0.25 * gl * p_up) / size.y, w * 0.55) * (1.0 - smoothstep(0.35, 0.8, abs(uv.x)));
  vec3 rgb = c0;
  float a = line;
  rgb = mix(rgb, c1, foam);
  rgb = mix(c2, rgb, line);
  a = max(a, lower);
  return vec4(rgb, a);
}`,
});
