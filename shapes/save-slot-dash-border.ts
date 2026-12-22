import { defineShape } from '../core/define.ts';

/**
 * The solid save-slot frame rail as flat hosts draw it: a beveled rounded-rectangle ring with thicker corner bosses.
 * All geometry parameters are in effect units (uv * SIZE gives units). c0 is the lit rail face, c1 its shaded bevel
 * and c2 the bright rim accent.
 */
export const slotFrameFlat = defineShape({
  name: 'save-slot-dash-frame',
  about: 'A beveled rounded-rectangle frame rail with corner bosses: c0 is the lit face, c1 the shaded bevel and c2 the rim accent.',
  params: {
    hw: 1.2,
    hh: 0.88,
    rOut: 0.3,
    hwIn: 1.0,
    hhIn: 0.68,
    rIn: 0.08,
    bevel: 0.033,
    bloom: 0.85,
  },
  glsl: `float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r, r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 pt = uv * SIZE;
  float dOut = sdRoundRect(pt, vec2(p_hw, p_hh), p_rOut);
  float dIn = sdRoundRect(pt, vec2(p_hwIn, p_hhIn), p_rIn);
  float d = max(dOut, -dIn);

  // Edge distance drives the bevel: the crown is the lit face, the slopes fall into the shaded colour.
  float edge = min(-dOut, dIn);
  float crown = smoothstep(0.0, p_bevel, edge);
  float rim = smoothstep(p_bevel * 1.55, 0.0, edge);
  float lit = smoothstep(-SIZE.y, SIZE.y, pt.y);

  vec3 col = mix(c1 * 0.5, c0 * 0.86, crown);
  col = mix(col, c0, 0.14 * lit * crown);
  col = mix(col, c2, rim * 0.62);

  float body = fillw(d, p_bevel * 1.5);
  float ga = clamp(EDGE * p_bloom * halo(max(d, 0.0), p_bevel * 2.0), 0.0, 1.0);
  float a = max(body, ga);
  vec3 rgb = inked(col, d / max(SIZE.x, SIZE.y));
  return vec4(mix(mix(c1, c2, 0.4), rgb, body), a);
}`,
});

/**
 * The crawling dashed save-slot border, drawn on an upright quad in the frame's own plane. Dashes march clockwise
 * around the four edges and wrap the rounded corners (arc length around the rounded rectangle, not a circle), with
 * rounded caps, a bright leading tip and a chase glow sweeping around the border.
 * c0 is the leading head colour, c1 the trailing tail and c2 the hot tip and chase highlight.
 * Geometry parameters are in effect units (uv * SIZE gives units).
 */
export const slotDashBorder = defineShape({
  name: 'save-slot-dash-border',
  about: 'Crawling dashes around a rounded-rectangle border, wrapping its edges and corners; c0 head, c1 tail, c2 hot tip.',
  params: {
    hw: 1.1,
    hh: 0.78,
    corner: 0.2,
    thick: 0.0475,
    count: 16,
    duty: 0.55,
    speed: 5.3,
    offset: 0,
    chase: 0.9,
    chaseOffset: 0.3,
    chaseSpeed: 0.7,
    bloom: 0.95,
  },
  thin: 'thick',
  glsl: `float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r, r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float borderS(vec2 p, float A, float B, float c) {
  // Clockwise arc length from the middle of the top edge around the rounded rectangle.
  vec2 a = abs(p);
  float s;
  if (a.y >= B && a.x <= A) {
    s = a.x;
  } else if (a.x > A && a.y > B) {
    float phi = atan(a.y - B, a.x - A);
    s = A + c * (1.5707963 - phi);
  } else {
    s = A + c * 1.5707963 + (B - a.y);
  }
  float P = 4.0 * (A + B + c * 1.5707963);
  if (p.y >= 0.0) {
    return p.x >= 0.0 ? s : P - s;
  }
  return p.x >= 0.0 ? 0.5 * P - s : 0.5 * P + s;
}
vec4 shape(vec2 uv) {
  vec2 pt = uv * SIZE;
  float A = max(p_hw - p_corner, 0.0001);
  float B = max(p_hh - p_corner, 0.0001);
  float P = 4.0 * (A + B + p_corner * 1.5707963);
  float d = sdRoundRect(pt, vec2(p_hw, p_hh), p_corner);
  float s = borderS(pt, A, B, p_corner);

  float pitch = P / max(p_count, 1.0);
  float q = fract(s / pitch - p_offset - p_speed * T);
  float along = (q - 0.5 * p_duty) * pitch;
  float halfL = max(0.5 * p_duty * pitch, 0.0001);
  float r = min(p_thick, halfL) * 0.9;
  vec2 dq = vec2(abs(along) - max(halfL - r, 0.0001), abs(d) - max(p_thick - r, 0.0001));
  float sd = length(max(dq, vec2(0.0))) + min(max(dq.x, dq.y), 0.0) - r;

  // Fraction along the dash, tail (0) to leading tip (1), and the bright chase band.
  float f = clamp(q / max(p_duty, 0.0001), 0.0, 1.0);
  float ch = fract(s / P - p_chaseOffset - p_chaseSpeed * T);
  float chaseD = min(ch, 1.0 - ch);
  float chaseB = p_chase * pow(max(0.0, 1.0 - chaseD * 8.0), 2.0);

  float body = fillw(sd, p_thick);
  float glowLine = halo(max(sd, 0.0), p_thick * 2.8);
  float ga = clamp(EDGE * p_bloom * glowLine * (0.55 + 0.75 * chaseB), 0.0, 1.0);

  vec3 dashCol = mix(c1, c0, smoothstep(0.0, 0.9, f));
  dashCol = mix(dashCol, c2, clamp(smoothstep(0.8, 1.0, f) * 0.9 + chaseB * 0.72, 0.0, 1.0));
  vec3 glowCol = mix(c0, c2, clamp(0.25 + 0.5 * f + 0.35 * chaseB, 0.0, 1.0));

  float a = max(body, ga);
  return vec4(mix(glowCol, dashCol, body), a);
}`,
});
