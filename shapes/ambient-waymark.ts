// Shapes for the carved waymark effect: a granite post, a scallop shell carved in relief that a low sun rakes across,
// and a slanted shaft of sunlight.
import { defineShape } from '../core/define.ts';

/**
 * A granite post seen from the front: a speckled upright box, brighter on the side the sun comes from, with a bright
 * worn edge on that side. Sizes are in units. c0 is the stone, c1 its lit grains and c2 the worn edge.
 */
export const granitePost = defineShape({
  name: 'granite-post',
  about: 'An upright block of speckled granite lit from one side: a waymark post, a gatepost, a standing stone.',
  params: { hw: 0.7, hh: 1.2, sun: 0.5, grain: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float k = max(SIZE.x, SIZE.y);
  vec2 a = abs(q) - vec2(p_hw, p_hh);
  float box = length(max(a, 0.0)) + min(max(a.x, a.y), 0.0);
  float chip = (vnoise(q * 11.0 + PLAY * 13.0) - 0.5) * 0.035;
  float d = (box + chip) / k;

  vec2 toSun = vec2(-cos(p_sun), sin(p_sun));
  float bright = 0.5 + 0.5 * clamp(dot(q / vec2(p_hw, p_hh), toSun), -1.0, 1.0);
  float blotch = vnoise(q * 4.0 + PLAY * 5.0);
  float speck = step(0.8, vnoise(q * 20.0 + PLAY * 7.0 + 3.0)) * p_grain;
  vec3 col = mix(c0, c1, 0.02 + 0.17 * bright + 0.08 * blotch + 0.16 * speck);

  // The edge nearest the sun catches a little light.
  float rim = 1.0 - smoothstep(0.0, 0.07, -box);
  float facing = clamp(dot(normalize(q / vec2(p_hw, p_hh) + vec2(0.0001)), toSun), 0.0, 1.0);
  col = mix(col, c2, clamp(rim * facing * 0.8, 0.0, 1.0));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A scallop shell carved in relief, hinge at the bottom, ridges fanning up. The light rakes across it from a side: every
 * ridge is brighter on the side that faces the sun and dark in the groove behind it, and the worn rim glows. c0 is the
 * shadow side, c1 the lit side and c2 the glow of the worn edges. `wear` smooths the ridges and pits the stone.
 */
export const scallopRelief = defineShape({
  name: 'scallop-relief',
  about: 'A carved scallop shell in raking light: fanning ridges that throw fine shadows and a rim that glows where worn.',
  params: { radius: 0.62, ridges: 9, depth: 1, sun: 0.5, wear: 0.35, glow: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float k = max(SIZE.x, SIZE.y);
  float R = p_radius;
  vec2 p = q - vec2(0.0, -0.5 * R);
  float r = length(p);
  float span = 0.98;
  float th = atan(p.x, p.y);
  float phi = th / (2.0 * span) + 0.5;
  float t = phi * p_ridges;
  float crest = 0.5 - 0.5 * cos(6.2831853 * t);

  // The scalloped rim: crests reach a little further than grooves.
  float rEdge = R * (0.93 + 0.07 * crest);
  float side = min(phi, 1.0 - phi) * 2.0 * span * max(r, 0.0001);
  float fan = max(r - rEdge, -side);
  float hinge = 0.08 * R - r;
  float dShell = max(fan, hinge);

  // The two small ears at the hinge.
  vec2 e = abs(q - vec2(0.0, -0.5 * R - 0.04 * R)) - vec2(0.3 * R, 0.1 * R);
  float dEar = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
  float dd = min(dShell, dEar);
  float chip = (vnoise(q * 14.0 + PLAY * 11.0) - 0.5) * 0.02 * (1.0 + 2.0 * p_wear);
  float d = (dd + chip) / k;

  // The slope of the ridges and of the shell's low dome, and the raking light on them.
  float worn = vnoise(q * 9.0 + PLAY * 21.0);
  float soften = 1.0 - 0.7 * p_wear * (0.4 + 0.6 * worn);
  float tilt = 0.02 * p_depth * soften * 3.14159 * p_ridges * sin(6.2831853 * t) / (2.0 * span * max(r, 0.25 * R));
  vec2 eT = vec2(cos(th), -sin(th));
  vec2 eR = p / max(r, 0.0001);
  float dome = -0.5 * (r / R) * 0.6;
  vec2 g = tilt * eT + dome * eR;
  vec3 n = normalize(vec3(-g, 1.0));
  vec2 toSun = vec2(-cos(p_sun), sin(p_sun));
  vec3 l = normalize(vec3(toSun * 0.95, 0.3));
  float shade = clamp(dot(n, l), 0.0, 1.0);
  float lit = smoothstep(0.08, 0.85, shade);
  lit *= 1.0 - 0.45 * p_wear * smoothstep(0.62, 0.85, worn);
  vec3 col = mix(c0, c1, lit);
  // An ear is plain stone, lit by the face alone.
  float inEar = step(dEar, dShell);
  col = mix(col, mix(c0, c1, 0.4), inEar);

  // The worn rim glows, most on the edges that face the sun.
  float rim = 1.0 - smoothstep(0.0, 0.09 * R, -dd);
  float facing = 0.35 + 0.65 * clamp(dot(eR, toSun) * 0.5 + 0.5, 0.0, 1.0);
  float shine = clamp(rim * facing * (0.35 + 0.9 * p_wear) * p_glow, 0.0, 1.0);
  col = mix(col, c2, shine);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A shaft of sunlight along the quad's x axis, narrowing toward both ends. Soft themes draw a broad streaked beam; flat
 * themes draw a few thin rays instead, since they have no see-through paint. c0 is the beam's heart, c1 its edge.
 */
export const sunShaft = defineShape({
  name: 'sun-shaft',
  about: 'A slanted shaft of sunlight: a soft streaked beam, or a few thin rays in a flat style.',
  params: { rays: 3, gap: 0.55 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float along = (1.0 - smoothstep(0.45, 1.0, abs(uv.x)));
  float across = 1.0 - abs(uv.y);
  float body = across * across * (3.0 - 2.0 * across);
  float streak = 0.55 + 0.45 * vnoise(vec2(uv.y * 5.0 + PLAY * 13.0, uv.x * 0.6 + 3.0));
  float softA = body * along * streak * 0.55;
  vec3 softC = mix(c1, c0, body * body);

  float r = max(p_rays, 2.0);
  float gapStep = p_gap * 2.0 / (r - 1.0);
  float i = floor((uv.y + p_gap) / gapStep + 0.5);
  float yc = clamp(i, 0.0, r - 1.0) * gapStep - p_gap;
  float w = 0.09 * along * (1.0 - 0.25 * abs(yc));
  float lines = fillw(abs(uv.y - yc) - w, 0.05);
  vec3 lineC = mix(c0, c1, abs(yc));

  float s = smoothstep(0.2, 0.5, EDGE);
  return vec4(mix(lineC, softC, s), mix(lines, softA, s));
}`,
});
