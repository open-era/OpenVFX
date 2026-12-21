import { defineShape } from '../core/define.ts';

/** A fountain relief cut into a block, with the eye channels at (+/- span, .16). */
export const weepingStone = defineShape({
  name: 'weeping-stone',
  about: 'A weathered shrine face with hollow eyes, a stepped diadem and a fluted pedestal.',
  params: { span: .29, wear: 1, mute: .65, vein: .4, rise: 1 },
  glsl: `vec4 shape(vec2 uv) {
  uv.y += 1.92 * (1. - p_rise);
  float x = abs(uv.x);
  float y = uv.y;
  float side = step(0., uv.x);
  float grit = vnoise(uv * 34. + p_vein * 9.) - .5;
  float pore = vnoise(uv * 89. - p_vein * 14.);
  float chip = p_wear * (.025 * grit + .04 * max(0., .28 - pore));
  // Three courses of masonry, an inset neck and clipped corners on the jaw.
  float base = max(x - .88, abs(y + .86) - .085);
  float course = max(x - .8, abs(y + .736) - .055);
  float mantle = max(max(x - .77, y + .35 + .52 * x), -.71 - y);
  float neck = max(x - .34, abs(y + .4) - .23);
  float jaw = max(max(x - .61, abs(y - .07) - .58), x - .25 - .87 * (y + .51));
  float ear = max(abs(x - .63) - .102, abs(y - .044) - .207 + .38 * abs(x - .63));
  float crown = max(max(x - .706, abs(y - .653) - .236), x + y - 1.39);
  float band = max(x - .755, abs(y - .487) - .09);
  float stone = min(min(min(base, course), min(mantle, neck)), min(min(jaw, ear), min(crown, band)));
  float d = stone + chip;
  vec3 low = c1 * .42;
  vec3 mid = mix(c0, c1, .39);
  vec3 high = mix(c2, c0, .42);
  vec3 col = mix(low, mid, .36 + .35 * (1. - side));
  if (mantle < .01) {
    float groove = fract(8. * x + y * 1.5);
    col = mix(low, mid, .24 + .48 * step(.21, groove) + .24 * step(.86, groove));
  }
  if (course < .01 || base < .01) {
    col = mix(low, mid, .27 + .52 * step(-.875, y) - .5 * step(-.806, y) + .36 * step(-.757, y));
    if (abs(y + .79) < .014 || abs(y + .7) < .014) col = high;
  }
  if (ear < .01) col = mix(low, high, .22 + .56 * step(.058, abs(x - .63)));
  if (jaw < .01) {
    float plane = step(.49 + .14 * y, x);
    col = mix(mid, high, .19 + .22 * (1. - side));
    col *= 1. - (.14 + .26 * side) * plane;
    if (y < -.12 - .42 * x) col *= .74;
    if (y < -.42) col = mix(mid, low, .4);
    if (y < -.03 && y > -.1 - .52 * x && x > .18) col *= 1.14;
    // Recessed almond sockets beneath sloping stone brows.
    float a = (x - p_span) / .225;
    float lid = y - .16 - .063 * a * a + .03 * a;
    float socket = max(abs(a) - 1., abs(lid - .025) - .081 * (1. - a * a));
    if (socket < .016) col = low * .39;
    if (abs(lid - .076) < .023 && abs(a) < .91) col = high * 1.14;
    if (abs(lid + .052) < .014 && abs(a) < .8) col = mid * .72;
    float brow = y - .358 + .197 * x;
    if (x < .555 && x > .048 && abs(brow) < .047) col = brow > .006 ? high * 1.2 : low;
    // A wedge nose and two lip planes above the chin.
    if (x < .094 - .22 * y && y > -.135 + .19 * x && y < .32) col = side > .5 ? mid * .65 : high * 1.12;
    if (abs(y + .122 - .26 * x) < .035 && x < .15) col = low * .53;
    float lip = y + .276 + .077 * x + .34 * abs(x - .065);
    if (abs(lip) < .067 - .21 * x && x < .228) col = lip > .014 ? mid * .57 : high;
    if (abs(lip) < .016 && x < .206) col = low * .28;
  }
  if (crown < .01 || band < .01) {
    float flute = fract(7.5 * x);
    col = mix(low, mid, .34 + .6 * step(.19, flute) - .24 * step(.7, flute));
    if (band < .01) col = mix(low, high, .21 + .37 * step(.443, y) + .32 * step(.54, y));
    float seal = x + .88 * abs(y - .581);
    if (seal < .198) col = low;
    if (seal < .16) col = mix(high, mid, side);
    if (seal < .09) col = low * .62;
    if (seal < .05) col = high * 1.25;
    if (y > .83) col = high * .93;
  }
  float seam = abs(uv.x + .41 + .19 * (y - .5) + .038 * abs(fract(y * 6.) - .5) + .02 * grit);
  if (y > .245 && seam < .011 * p_wear) col *= .31;
  col *= 1. + p_wear * (.27 * grit - .26 * (1. - step(.18, pore)));
  float luminance = col.r * .28 + col.g * .58 + col.b * .14;
  col = mix(col, vec3(luminance), p_mute);
  return vec4(inked(col, d * 1.8), fillw(d, .12));
}`,
});
