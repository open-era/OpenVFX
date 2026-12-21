import { defineShape } from '../core/index.ts';

// A side-on fish: a teardrop body pinched at the tail stalk, a long forked tail fanning out from
// it, a swept dorsal fin, an anal fin, a small pectoral fin, a curved gill line and a large eye.
// `sway` bends the tail with the body's beat, and `ghost` turns the body into a see-through
// afterimage with a soft spine and no pupil.
export const echoFish = defineShape({
  name: 'echo-fish',
  about: 'A sleek side-on fish with a long forked tail, swept fins and a ghostly spine for afterimages.',
  params: { sway: 0, fin: 1, ghost: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 suv = uv * 1.16;
  float x = suv.x;
  float back = max(0.0, -x - 0.12);
  float y = suv.y - p_sway * back * back * 0.34;
  float ay = abs(y);

  // Body: deep at the shoulder, pinched at the tail stalk, soft snout.
  float q = (x - 0.12) / 0.80;
  float h = 0.44 * pow(max(0.0, 1.0 - q * q), 0.56) * (1.0 + 0.16 * q);
  float body = max(ay - h, (abs(q) - 1.0) * 0.80);

  // Long forked tail: two lobes hinged at the stalk, fanning out with fin.
  float tt = clamp((-x - 0.42) / 0.55, 0.0, 1.0);
  float fan = 0.08 + 0.55 * p_fin * tt * tt;
  float lobe = length(vec2((x + 0.42 + 0.55 * tt) * 0.88, ay - fan)) - (0.070 + 0.170 * sin(tt * 3.14159) - 0.050 * tt);

  // Swept dorsal fin, anal fin and a small pectoral fin on the flank.
  vec2 dd = vec2(x + 0.02, y - 0.40);
  float du = dot(dd, vec2(-0.50, 0.87));
  float dv = dot(dd, vec2(0.87, 0.50));
  float dorsal = (length(vec2(du / 0.38, dv / 0.120)) - 1.0) * 0.120;
  vec2 ad = vec2(x + 0.16, y + 0.32);
  float au = dot(ad, vec2(0.33, -0.94));
  float av = dot(ad, vec2(0.94, 0.33));
  float anal = (length(vec2(au / 0.34, av / 0.105)) - 1.0) * 0.105;
  vec2 pd = vec2(x - 0.16, y + 0.09);
  float pu = dot(pd, vec2(-0.76, -0.65));
  float pv = dot(pd, vec2(0.65, -0.76));
  float pect = (length(vec2(pu / 0.25, pv / 0.080)) - 1.0) * 0.080;

  float fins = min(dorsal, min(anal, pect));
  float d = min(body, min(lobe, fins));
  float bodyMask = fillw(body, 0.6);

  // Belly shade below, main colour along the back, a bright band along the upper flank.
  vec3 paint = mix(c1, c0, smoothstep(-0.24, 0.10, y + 0.05 * x));
  float backBand = smoothstep(0.15, 0.30, y + 0.04 * x);
  paint = mix(paint, c2, 0.58 * backBand * bodyMask);
  float spine = 1.0 - smoothstep(0.016, 0.062, abs(y - 0.02 + 0.03 * x));
  paint = mix(paint, c2, (0.14 + 0.26 * p_ghost) * spine * bodyMask);

  // Gill line curved behind the eye.
  float ring = length(vec2(x - 0.02, y * 0.95));
  float gill = (1.0 - smoothstep(0.018, 0.050, abs(ring - 0.34))) * smoothstep(0.16, 0.24, x);
  paint = mix(paint, c1, 0.62 * gill * bodyMask);

  // Fins lighter at the tips.
  vec3 tailPaint = mix(c1, c2, smoothstep(0.10, 0.56, ay + 0.30 * tt));
  vec3 finPaint = mix(c1, c2, smoothstep(0.24, 0.52, ay));
  vec3 col = paint;
  col = mix(col, tailPaint, fillw(lobe, 0.26));
  col = mix(col, finPaint, fillw(fins, 0.20));

  // Eye: bright ring around a dark pupil that ghosts lose.
  float eye = length(vec2(x - 0.56, y - 0.13)) - 0.120;
  col = mix(col, c2, fillw(eye, 0.18));
  float pupil = length(vec2(x - 0.575, y - 0.13)) - 0.062;
  col = mix(col, c1 * 0.22, fillw(pupil, 0.10) * (1.0 - clamp(p_ghost, 0.0, 1.0)));

  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});
