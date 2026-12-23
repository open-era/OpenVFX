// Shapes for glassblowing: the steel blowpipe and the hot gather that hangs on its end.
import { defineShape } from '../core/define.ts';

/**
 * A blowpipe seen from the side, lying along the quad's x axis with the working end at +x. It turns on its own axis:
 * a bright reflection slides across its width and faint bands run along it. `heat` tints the working end in c2, and the
 * far end has a mouthpiece. The quad's half-height is the pipe's half-width over `thick`.
 */
export const blowpipe = defineShape({
  name: 'blowpipe',
  about: 'A steel pipe along x with a mouthpiece at -x; c0 steel, c1 its turning reflection, c2 the heat at the +x end.',
  params: { thick: 0.55, turn: 0, heat: 0, bands: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // The mouthpiece is a swelling at the far end.
  float lip = (1.0 - smoothstep(-0.86, -0.8, uv.x)) * 0.45;
  float th = p_thick * (1.0 + lip);
  float body = abs(uv.y) - th;
  // The quad is much longer than it is wide, so the end cut is measured in its own length.
  float d = max(body, max(-0.97 - uv.x, uv.x - 0.97) * 0.2);
  float across = clamp(uv.y / th, -1.0, 1.0);

  // Light turns round the pipe: a reflection that slides across the width, and a second, fainter one half a turn behind.
  float ph = p_turn;
  float r1 = exp(-pow(abs((across - 0.62 * sin(ph)) / 0.2), 2.0)) * (0.5 + 0.5 * cos(ph));
  float r2 = exp(-pow(abs((across + 0.55 * sin(ph)) / 0.3), 2.0)) * (0.5 - 0.5 * cos(ph)) * 0.45;
  // Bands round the pipe, drifting along it as it turns.
  float band = smoothstep(0.35, 0.5, abs(fract(uv.x * 5.0 + across * 0.12 + ph / 6.2831853) - 0.5));

  vec3 rgb = mix(c0, c1, clamp(r1 + r2, 0.0, 1.0) * 0.8);
  rgb = mix(rgb, c1, band * 0.22 * p_bands);
  float hot = p_heat * smoothstep(0.1, 1.0, uv.x);
  rgb = mix(rgb, c2, clamp(hot * 1.2, 0.0, 1.0));
  // The ink outline is a fixed share of the quad, so on a long thin quad it is drawn on the sides only lightly.
  rgb = inked(rgb, body * 6.0);
  float bloom = EDGE * hot * 0.35 * halo(max(body, 0.0), 0.3) * (1.0 - smoothstep(0.8, 0.97, uv.x)) * smoothstep(-0.97, -0.8, uv.x);
  return vec4(rgb, max(fill(d), bloom));
}`,
});

/**
 * A gather of molten glass hanging from a point on the pipe (the origin of the quad is at uv (0, 0.35)). With sag 0 it is
 * a ball; as sag grows the weight runs down into a bulb, narrow at the pipe, which hangs from a thinning neck. Hot glass
 * is c1 at its heart and c0 toward its skin; as `heat` falls it settles to c0 with a cooling skin of c2. Streaks of
 * colour (c2) turn through it, and a small reflection sits on the bulb.
 */
export const gather = defineShape({
  name: 'gather',
  about: 'A blob of molten glass that sags into a teardrop: c0 body, c1 white heart and reflection, c2 cooling skin and streaks.',
  params: { radius: 0.42, sag: 0, heat: 1, swirl: 0.5, turn: 0, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float sg = clamp(p_sag, 0.0, 1.25);
  vec2 a = vec2(0.0, 0.35);
  vec2 b = a - vec2(0.0, sg * 0.72);
  float ra = p_radius * (1.0 - 0.5 * min(sg, 1.0));
  float rb = p_radius * (1.0 - 0.1 * min(sg, 1.0));
  // An uneven capsule: a narrow neck at the pipe running down to a heavy bulb.
  vec2 pa = uv - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0004), 0.0, 1.0);
  h = h * h * (3.0 - 2.0 * h);
  float d = length(pa - ba * h) - mix(ra, rb, h);

  float depth = clamp(-d / max(rb, 0.05), 0.0, 1.0);
  vec2 hc = mix(a, b, 0.7);
  float heart = clamp(1.0 - length((uv - hc) / vec2(1.0, 1.15)) / (rb * 1.1), 0.0, 1.0);
  float hot = clamp(p_heat * (0.25 + 0.95 * heart) , 0.0, 1.0);

  vec3 rgb = mix(c0, c1, hot);
  // Colour wound into the glass: bands along the pipe's axis that drift as it turns.
  float wob = vnoise(uv * 3.2 + vec2(0.0, T * 0.6));
  float st = sin(uv.y * 11.0 + p_turn + 2.2 * wob);
  float streak = smoothstep(0.5, 0.85, st) * p_swirl * smoothstep(0.02, 0.2, -d) * (1.0 - 0.7 * p_heat * heart);
  rgb = mix(rgb, c2, streak * 0.8);
  // A skin cools first at the edge.
  rgb = mix(rgb, c2, (1.0 - p_heat) * (1.0 - depth) * (1.0 - depth) * 0.7);
  // Reflection of the furnace on the bulb.
  float spec = fillw(length((uv - (b + vec2(-0.2, 0.17) * rb)) / vec2(1.0, 0.6)) - 0.075 * rb / 0.42, 0.05);
  rgb = mix(rgb, c1, spec * 0.7);

  rgb = inked(rgb, d);
  float bloom = EDGE * p_bloom * 0.6 * halo(max(d, 0.0), 0.14 + 0.12 * p_heat);
  return vec4(rgb, max(fill(d), bloom));
}`,
});

/**
 * The mouth of a furnace seen from the front: an arch with a glowing opening and a frame round it. The opening is c1 at
 * its hot floor and c0 toward its edges, as `heat` says; the frame is c2. The arch fills the quad from its floor to its
 * crown.
 */
export const furnaceMouth = defineShape({
  name: 'furnace-mouth',
  about: 'An arched furnace opening: c0 glowing opening, c1 its hot floor, c2 the frame; heat is how white-hot it is.',
  params: { heat: 0.6, frame: 0.2, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float d = uv.y > 0.0 ? length(vec2(uv.x, uv.y)) - 0.7 : max(abs(uv.x) - 0.7, -0.8 - uv.y);
  float inner = d + p_frame;
  // The glow gathers on the floor of the opening and rolls up its walls.
  float g = clamp(1.0 - length((uv - vec2(0.0, -0.6)) / vec2(0.8, 1.1)), 0.0, 1.0);
  vec3 open = mix(c0, c1, clamp(p_heat * (0.35 + 1.1 * g), 0.0, 1.0));
  vec3 rgb = mix(c2, open, fillw(inner, 0.4));
  rgb = inked(rgb, d);
  float bloom = EDGE * p_bloom * 0.6 * halo(max(d, 0.0), 0.28);
  return vec4(rgb, max(fill(d), bloom));
}`,
});
