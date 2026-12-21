// A rounded UI button with one simple centred icon. All colour comes from c0 (face), c1 (bevel rim and side shade)
// and c2 (icon and top gloss); nothing is painted in a fixed colour.
import { defineShape } from '../core/define.ts';

/**
 * A rounded rectangular button of any aspect ratio. `icon` picks play (0), heart (1), star (2), check (3), arrow (4)
 * or pause (5); `corner` rounds the corners as a share of the button's half-height; `glint` from 0 to 1 sweeps a
 * diagonal highlight across the face (outside 0..1 there is none).
 */
export const buttonIcon = defineShape({
  name: 'ui-button-icon',
  about: 'A rounded UI button with a centred icon: face c0, bevel rim c1, icon and gloss c2. icon picks play, heart, star, check, arrow or pause; glint sweeps a highlight across.',
  params: { icon: 0, corner: 0.62, glint: -1 },
  glsl: `float segMeter(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 hb = vec2(ASPECT * 0.86, 0.84);
  float rad = clamp(p_corner, 0.05, 1.0) * min(hb.x, hb.y);
  vec2 bc = abs(q) - (hb - vec2(rad));
  float d = length(max(bc, vec2(0.0))) + min(max(bc.x, bc.y), 0.0) - rad;

  float vert = clamp((q.y + hb.y) / (2.0 * hb.y), 0.0, 1.0);
  vec3 face = mix(c0, c1, 0.14 + 0.30 * (1.0 - vert));
  float gloss = smoothstep(0.56, 0.92, vert) * (1.0 - smoothstep(0.35, 0.90, abs(q.x) / max(hb.x, 0.001)));
  face = mix(face, c2, 0.24 * gloss);

  // Bevel rim of c1 just inside the outline, and a fine top edge highlight in c2.
  float rimW = 0.15;
  float rim = smoothstep(-rimW - 0.03, -rimW + 0.03, d);
  vec3 col = mix(face, c1, 0.86 * rim);
  float inner = 1.0 - smoothstep(0.0, 0.045, abs(d + rimW + 0.035));
  col = mix(col, c2, 0.22 * inner * vert);

  // The icon in a square about the middle of the button.
  vec2 ip = q / 0.54;
  vec2 ap = abs(ip);
  float id = floor(p_icon + 0.5);
  float di = 1.0;
  if (id < 0.5) {
    // Play: a triangle pointing right.
    float dx = -0.58 - ip.x;
    float slant = 0.74 - 0.56 * (ip.x + 0.58);
    float dyTop = ip.y - slant;
    float dyBot = -ip.y - slant;
    di = max(dx, max(dyTop, dyBot));
  } else if (id < 1.5) {
    // Heart: two round lobes and a downward point.
    float dL = length(ip - vec2(-0.36, 0.26)) - 0.40;
    float dR = length(ip - vec2(0.36, 0.26)) - 0.40;
    float dTri = max((-0.80 + 1.108 * ap.x - ip.y) / 1.492, ip.y - 0.02);
    di = min(min(dL, dR), dTri);
  } else if (id < 2.5) {
    // Star: five slim diamonds around a filled centre.
    float sector = 6.2831853 / 5.0;
    float ang = atan(ip.y, ip.x);
    float k = floor(ang / sector + 0.5);
    float a = k * sector;
    vec2 lp = vec2(cos(a) * ip.x + sin(a) * ip.y, -sin(a) * ip.x + cos(a) * ip.y);
    float spike = (abs(lp.x - 0.44) / 0.56 + abs(lp.y) / 0.30 - 1.0) * 0.28;
    di = min(spike, length(ip) - 0.20);
  } else if (id < 3.5) {
    // Check mark: a short down stroke and a long up stroke.
    float s1 = segMeter(ip, vec2(-0.68, 0.06), vec2(-0.22, -0.44));
    float s2 = segMeter(ip, vec2(-0.22, -0.44), vec2(0.68, 0.56));
    di = min(s1, s2) - 0.155;
  } else if (id < 4.5) {
    // Arrow pointing right: rounded shaft and triangular head.
    vec2 shaft = abs(vec2(ip.x + 0.25, ip.y)) - vec2(0.62, 0.15);
    float dShaft = length(max(shaft, vec2(0.0))) + min(max(shaft.x, shaft.y), 0.0);
    float head = max(0.02 - ip.x, max(ip.x - 0.82, abs(ip.y) - 0.55 * (0.82 - ip.x) / 0.80));
    di = min(dShaft, head);
  } else {
    // Pause: two upright rounded bars.
    vec2 b1 = abs(vec2(ip.x - 0.33, ip.y)) - vec2(0.15, 0.58);
    vec2 b2 = abs(vec2(ip.x + 0.33, ip.y)) - vec2(0.15, 0.58);
    float d1 = length(max(b1, vec2(0.0))) + min(max(b1.x, b1.y), 0.0) - 0.05;
    float d2 = length(max(b2, vec2(0.0))) + min(max(b2.x, b2.y), 0.0) - 0.05;
    di = min(d1, d2);
  }
  float dIcon = di * 0.54;
  float iconCov = fillw(dIcon, 0.24) * fill(d);
  vec3 iconCol = mix(c2, c0, 0.10 * (1.0 - vert));
  col = mix(col, iconCol, iconCov);

  // A diagonal glint band when p_glint runs 0..1.
  float bandOn = step(0.0, p_glint) * step(p_glint, 1.0);
  float s = (q.x * 0.55 + q.y * 0.83) / max(hb.x * 0.55 + hb.y * 0.83, 0.001);
  float at = mix(-1.2, 1.2, clamp(p_glint, 0.0, 1.0));
  float band = bandOn * (1.0 - smoothstep(0.0, 0.20, abs(s - at)));
  col = mix(col, c2, 0.50 * band);

  float a = max(fill(d), EDGE * 0.30 * halo(max(d, 0.0), 0.07));
  return vec4(inked(col, d), a);
}`,
});
