// Shapes for the runway spotlight (light.fashion): the dark hall with a lit hole in it, the cone of the beam, and a
// gown that turns to face the crowd.
import { defineShape } from '../core/define.ts';

/**
 * The dark hall: a screen tint with a hole where the spotlight is. The hole is a cone (a trapezoid wider at its foot)
 * standing on a flat pool, both in effect units from the effect's origin, so it follows the beam the effect draws.
 * Paint it with `color: 'secondary'`, `color2: 'accent'`: the hall is those colours darkened, and a recolour reaches it.
 */
export const hallDim = defineShape({
  name: 'hall-dim',
  about: 'The dark hall around a spotlight: the screen tinted with c0 darkened (shading to c1 darkened higher up), except a cone of light standing on a pool. hx is the beam\'s foot x and w its half-width there, both in effect units; top is the cone\'s top width as a share of w and h its height.',
  params: { hx: 0, w: 1, top: 0.5, h: 4, dim: 0.8, units: 4.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  // Effect units: UNIT is the length of one unit in these coordinates; a host that gives none gets the preview framing.
  float unit = UNIT > 0.0 ? UNIT : 1.0 / p_units;
  vec2 e = q / unit - vec2(p_hx, 0.0);
  float dx = abs(e.x);
  float hw = mix(p_w, p_w * p_top, clamp(e.y / p_h, 0.0, 1.0));
  // The cone, then the pool at its foot (a flat oval); the hole is whichever is nearer.
  float cone = max(dx - hw, max(-e.y - 0.15, e.y - p_h));
  float rw = p_w * 1.25;
  float pool = (length(vec2(dx, e.y / 0.4)) - rw) * 0.4;
  float d = min(cone, pool);
  float soft = (0.08 + 0.55 * EDGE) * max(p_w, 0.3);
  float a = mix(step(0.0, d), smoothstep(0.0, soft, d), smoothstep(0.1, 0.4, EDGE));
  // Darkened c0 down at the floor, shading to darkened c1 up in the rafters, so the hall is washed in both.
  return vec4(mix(c0, c1, smoothstep(-1.5, 3.0, e.y)) * 0.5, a * p_dim);
}`,
});

/**
 * The beam: a cone from a narrow top to a wide foot on the floor, in a quad whose bottom edge is the floor and whose top
 * is the lamp. Soft themes fill it with light that brightens toward the foot and the middle; flat themes draw its
 * two edges as lines and a bright line down the middle of the foot, since flat paint cannot be see-through.
 */
export const lightCone = defineShape({
  name: 'light-cone',
  about: 'A cone of light from a narrow top to a wide foot at the bottom of the quad: c0 at the edges, c1 between, c2 down the middle (flat themes draw the edge lines in c0 and the middle line in c1). w is the foot half-width and top the top half-width, both as shares of the quad\'s half-width; soft themes fill it, flat ones draw its edges as lines.',
  params: { w: 0.5, top: 0.3, line: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float hw = max(mix(p_w, p_top, t), 0.0001);
  float d = max(abs(uv.x) - hw, abs(uv.y) - 1.0);
  float mid = 1.0 - clamp(abs(uv.x) / hw, 0.0, 1.0);
  if (EDGE < 0.2) {
    // Flat: the two edges as lines, and the middle as a bright core line that dies away toward the lamp.
    float side = abs(abs(uv.x) - hw);
    float lines = stroke(side, p_line) * step(abs(uv.y), 1.0) * step(0.0001, p_w);
    float core = stroke(uv.x, p_line * 0.7) * step(abs(uv.y), 1.0) * step(t, 0.55) * step(0.0001, p_w);
    float a = max(lines, core);
    return vec4(inked(mix(c0, c1, core), side - p_line), a);
  }
  float body = fill(d) * (0.35 + 0.65 * mid) * mix(0.45, 1.0, 1.0 - t);
  return vec4(mix(mix(c0, c1, smoothstep(0.0, 0.7, mid)), c2, smoothstep(0.55, 1.0, mid)), body);
}`,
});

/**
 * A model in a gown, drawn as a silhouette in cloth: head, bodice and a flaring skirt, hem at the bottom of the quad
 * and the head at the top. It turns about its own axis: `turn` is the angle in radians, 0 side-on (narrow) and half a
 * pi facing the crowd (full width, trim on the front); further round it shows its back, plain. c0 is the cloth, c1 the
 * shade toward the hem and c2 the trim.
 */
export const gown = defineShape({
  name: 'gown',
  about: 'A model in a long gown seen as it turns: turn 0 side-on, half a pi facing the viewer with a trim down the front, a pi side-on the other way. c0 cloth, c1 the shade toward the hem, c2 the trim. flare widens the skirt.',
  params: { turn: 1.5707963, flare: 0, sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float face = sin(p_turn);
  float wide = mix(0.3, 1.0, abs(face));
  float y = uv.y;
  // Body width at height y (half-widths in uv): shoulders, a narrow waist, a skirt that opens toward the hem.
  float skirtT = clamp((0.08 - y) / 1.06, 0.0, 1.0);
  float skirt = mix(0.2, 0.72 + 0.2 * p_flare, pow(skirtT, 0.8));
  float bodice = mix(0.2, 0.3, smoothstep(0.08, 0.6, y));
  float half_ = (y < 0.08 ? skirt : bodice) * wide;
  float x = uv.x + p_sway * (1.0 - y) * 0.5;
  // Hem: the bottom edge of the cloth, slightly scalloped as it turns.
  float hem = -0.93 + 0.03 * sin(x * 9.0 + p_turn * 3.0) * abs(cos(p_turn));
  float body = max(abs(x) - half_, max(hem - y, y - 0.62));
  // Neck and head.
  float neck = max(abs(x) - 0.05 * wide - 0.02, max(0.6 - y, y - 0.72));
  float head = (length(vec2(x * 0.95, y - 0.82)) - 0.12);
  float d = min(body, min(neck, head));
  // Cloth shades from c0 at the waist to c1 at the hem; a sheen runs down the side the light comes from.
  vec3 col = mix(c0, c1, (1.0 - smoothstep(-0.95, -0.65, y)));
  float sheen = (1.0 - smoothstep(0.0, 0.35, abs(x - half_ * 0.45 * sign(0.0001 + cos(p_turn))))) * step(y, 0.58);
  col = mix(col, mix(col, vec3(1.0), 0.45), 0.5 * sheen * (1.0 - smoothstep(-0.9, -0.2, -y)));
  // Head in the lit cloth colour; trim: a front panel and neckline, seen only from the front.
  float front = smoothstep(0.15, 0.7, face);
  float panel = stroke(abs(x) - 0.1 * wide, 0.09) * step(y, 0.55) * step(hem + 0.04, y) * front;
  float waist = stroke(y - 0.08, 0.035) * step(abs(x), half_) * front;
  float neckline = stroke(length(vec2(x, y - 0.6)) - 0.15 * wide, 0.03) * step(y, 0.6) * front;
  float hemTrim = stroke(y - hem - 0.07, 0.03) * step(abs(x), half_ + 0.02);
  float trim = max(max(max(panel, waist), neckline), hemTrim);
  col = mix(col, c2, trim);
  return vec4(inked(col, d), fill(d));
}`,
});
