// Shapes for a hovering liquid drop that falls and flattens on the ground:
//   `hoverDropBody`: a glossy suspended drop that tapers into a tail as it falls and wobbles on its surface.
//   `hoverDropPuddle`: the flattened puddle with rounded lobes, a deep centre, wet meniscus rim and travelling rings.
//   `hoverDropShadow`: the soft pool of shadow the hovering drop casts on the ground.
import { defineShape } from '../core/define.ts';

export const hoverDropBody = defineShape({
  name: 'hoverdrop-body',
  about:
    'A glossy suspended liquid drop: a round body that tapers into a tail toward the top as it falls, wobbling on ' +
    'its surface, lit from the upper left with a catch light along the lower edge. c0 is the body, c1 the highlight, c2 the shade.',
  params: {
    /** Body radius as a fraction of the quad half-size (keep <= 0.74 for the wobble and halo). */
    radius: 0.72,
    /** How far the top pulls into a falling tail (0 round, 1 a long teardrop). */
    tail: 0,
    /** Surface slosh strength (0 still and round, 2 strongly wobbling). */
    wobble: 0,
    /** Wobble phase, 0..1 of a full turn (animate it while the drop hovers). */
    phase: 0,
    /** Strength of the glossy highlight and catch light (0..1). */
    gloss: 1,
    /** Soft outer glow in soft themes (0..1). */
    halo: 0.42,
  },
  glsl: `vec4 shape(vec2 uv) {
  float top = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float taper = 1.0 - p_tail * 0.62 * top * top;
  vec2 q = vec2(uv.x / max(taper, 0.2), uv.y);
  float ang = atan(q.y, q.x);
  float ph = p_phase * 6.2831853;
  float lobe = 1.0 + p_wobble * (0.055 * sin(ang * 3.0 + ph) + 0.035 * sin(ang * 5.0 - ph * 1.7));
  float R = max(p_radius * lobe, 0.05);
  float rr = length(q) / R;
  float d = length(q) - R;
  float inner = min(1.0, rr);
  float zc = sqrt(max(0.0, 1.0 - inner * inner));
  vec3 n = normalize(vec3(q / R, zc + 0.002));
  float lam = dot(n, normalize(vec3(-0.44, 0.58, 0.68))) * 0.5 + 0.5;
  vec3 body = mix(c2, c0, smoothstep(0.12, 0.74, lam));
  float catchL = smoothstep(0.58, 1.0, rr) * (1.0 - smoothstep(0.12, 0.62, lam));
  body = mix(body, c1, catchL * 0.26 * p_gloss);
  vec2 hl = (q - vec2(-0.25, 0.30) * R) * vec2(0.82, 1.35);
  float spec = (1.0 - smoothstep(0.05, 0.44, length(hl) / R));
  body = mix(body, c1, spec * 0.82 * p_gloss);
  float glint = (1.0 - smoothstep(0.0, 0.14, length(q - vec2(-0.33, 0.40) * R) / R));
  body = mix(body, c1, glint * p_gloss);
  float a = max(fill(d), EDGE * p_halo * halo(max(d, 0.0), R * 0.3));
  return vec4(inked(body, d), a);
}`,
});

export const hoverDropPuddle = defineShape({
  name: 'hoverdrop-puddle',
  about:
    'A flattened puddle of liquid on the ground: rounded lobes, a deep centre shading to a brighter body, a bright ' +
    'meniscus rim, a curved wet specular and surface rings running outward. c0 the body, c1 the wet highlight, c2 the deep centre.',
  params: {
    /** Mean puddle radius as a fraction of the quad half-size (keep <= 0.62 for lobes and halo). */
    radius: 0.58,
    /** Organic lobe count (3..8, rounded). */
    lobes: 5,
    /** Lobe lumpiness amplitude (0..0.3). */
    lump: 0.15,
    /** Horizontal stretch multiplier around 1 (overshoots and recoils after impact). */
    stretch: 1,
    /** Surface ring strength (0..2). */
    shiver: 0,
    /** Wet meniscus and specular strength (0..1). */
    gloss: 0.88,
    /** Surface ring phase, in turns (animate it to push the rings outward). */
    wave: 0,
    /** Soft outer glow in soft themes (0..1). */
    halo: 0.42,
  },
  glsl: `vec4 shape(vec2 uv) {
  float lobes = max(3.0, floor(p_lobes + 0.5));
  float ang = atan(uv.y, uv.x);
  float phA = PLAY * 6.2831853;
  float phB = fract(PLAY * 5.37) * 6.2831853;
  float lob = 1.0 + p_lump * (0.7 * sin(ang * lobes + phA) + 0.3 * sin(ang * (lobes - 1.0) - phB));
  vec2 q = vec2(uv.x / max(p_stretch, 0.12), uv.y);
  float R = max(p_radius * lob, 0.05);
  float d = length(q) - R;
  float rr = clamp(length(q) / R, 0.0, 1.5);
  vec3 body = mix(c2, c0, smoothstep(0.0, 0.88, rr));
  float ring = sin(rr * 6.2 - p_wave * 6.0) * (1.0 - smoothstep(0.28, 0.96, rr)) * smoothstep(0.04, 0.24, rr);
  body = mix(body, c1, clamp(ring, 0.0, 1.0) * 0.26 * p_shiver);
  body = mix(body, c2, clamp(-ring, 0.0, 1.0) * 0.2 * p_shiver);
  float meniscus = (1.0 - smoothstep(0.01, 0.11, abs(rr - 0.89)));
  body = mix(body, c1, meniscus * 0.78 * p_gloss);
  vec2 sp = (q - vec2(-0.27, 0.16) * p_radius) * vec2(0.82, 1.35);
  float spec = (1.0 - smoothstep(0.04, 0.34, length(sp) / max(p_radius, 0.05)));
  body = mix(body, c1, spec * 0.72 * p_gloss);
  float a = max(fill(d), EDGE * p_halo * halo(max(d, 0.0), max(p_radius, 0.05) * 0.34));
  return vec4(inked(body, d), a);
}`,
});

export const hoverDropShadow = defineShape({
  name: 'hoverdrop-shadow',
  about:
    'A soft round pool of shadow lying on the ground, c0 at the edge and c1 at the centre. Its edge takes the ' +
    'theme edge softness, so it is soft in glowing themes and a hard flat shape in flat ones.',
  params: {
    /** Shadow radius as a fraction of the quad half-size. */
    radius: 0.72,
  },
  glsl: `vec4 shape(vec2 uv) {
  float R = max(p_radius, 0.05);
  float rr = length(uv) / R;
  float d = (rr - 1.0) * R;
  vec3 body = mix(c1, c0, smoothstep(0.15, 1.0, rr));
  return vec4(inked(body, d), fill(d));
}`,
});
