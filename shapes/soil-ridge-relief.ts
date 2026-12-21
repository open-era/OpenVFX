// Shape for `earth.soil-ridges-heave`: a patch of parallel tilled soil ridges that swell up out of the ground,
// lit on one flank and shaded on the other, with bulging clods and fissures opening along their feet.
import { defineShape } from '../core/define.ts';

/** Parallel soil ridges rising and settling on the ground plane, shaded as raised relief. */
export const soilRidgeRelief = defineShape({
  name: 'soil-ridge-relief',
  about: 'Parallel soil ridges rising from the ground in a ragged patch, with lit crests, shaded troughs, lumpy clods and fissures at their feet.',
  params: {
    /** Half-length of the soil patch along the ridges, in effect units. */
    halfX: 1.45,
    /** Half-depth of the soil patch across the ridges, in effect units. */
    halfY: 1.2,
    /** Number of parallel ridges; rounded to a whole number. */
    ridges: 5,
    /** Breadth of each ridge as a share of its spacing (0.25..0.92). */
    breadth: 0.78,
    /** Contrast of the lit and shaded flanks (0..1). */
    relief: 0.8,
    /** Heave envelope: 0 is flat and gone, 1 is fully risen. */
    heave: 1.0,
    /** Sideways wobble of the ridge lines in ridge widths (0..1). */
    warp: 0.35,
    /** Wave phase of the heave running along the ridges, in radians. */
    phase: 0.0,
    /** Depth of the fissures opening along the ridge feet (0..1). */
    crack: 0.75,
    /** Seed offset for noise and wobble, in radians. */
    offset: 0.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.985 || abs(uv.y) > 0.985) return vec4(0.0);
  vec2 q = uv * SIZE;
  float R = max(1.0, floor(p_ridges + 0.5));
  float spacing = 2.0 * p_halfY / R;
  float halfCell = 0.5 * spacing;

  // Which ridge line this point lies on and where across that ridge.
  float fy = (q.y + p_halfY) / spacing;
  float k = floor(fy);
  float cy = -p_halfY + (k + 0.5) * spacing;
  float wob = p_warp * spacing * 0.34 * (sin(q.x * 1.9 + k * 1.7 + p_offset) + 0.5 * sin(q.x * 3.9 - k * 2.3 + PLAY * 2.4));
  float dy = q.y - cy - wob;
  float broad = halfCell * clamp(p_breadth, 0.2, 0.94);

  // The swell travels along each ridge at its own slight lag.
  float sw = 0.86 + 0.14 * sin(q.x * 1.6 - p_phase + k * 0.7 + p_offset);
  float h = p_heave * sw;
  float vv = clamp(abs(dy) / broad, 0.0, 1.0);
  float prof = pow(cos(vv * 1.5708), 0.85);
  float H = h * prof;
  float cut = 0.15;

  // Ragged, lumpy outline of the soil ridges and their ends.
  vec2 off = vec2(PLAY * 11.3 + p_offset, fract(PLAY * 3.17) * 8.7 + SEED * 5.3);
  float edgeN = vnoise(q * 4.4 + off) - 0.5;
  float ragged = mix(0.22, 1.0, smoothstep(0.15, 0.75, h));
  float patchX = (abs(q.x) / max(p_halfX, 0.05) + edgeN * 0.2 * ragged - (0.88 + 0.08 * sin(k * 1.9 + p_offset * 1.7))) * p_halfX;
  float patchY = (abs(q.y) / max(p_halfY, 0.05) + edgeN * 0.1 * ragged - 0.97) * p_halfY;
  float dBody = (cut - H) * halfCell / max(h * 1.1, 0.03) + edgeN * halfCell * 0.28 * ragged;
  float dSil = max(max(dBody, patchX), patchY);
  float dUv = dSil / max(max(SIZE.x, SIZE.y), 0.01);
  float a = fill(dUv);
  if (a < 0.004) return vec4(0.0);

  // Light the mound from its upper flank: bright crown, lit slope, shaded lee and dark foot.
  float rel = clamp(dy / max(broad, 0.001), -1.0, 1.0);
  float lit = smoothstep(0.12, 0.9, rel);
  float lee = smoothstep(0.12, 0.9, -rel);
  float crest = 1.0 - smoothstep(0.0, 0.5, abs(rel));
  float foot = smoothstep(0.68, 0.98, abs(rel));

  float lumpN = vnoise(q * 4.6 + off * 1.3) * 0.55 + vnoise(q * 10.5 - off * 0.8) * 0.45;
  float grain = vnoise(q * 15.0 + off) * 0.6 + vnoise(q * 32.0 - off * 1.4) * 0.4;
  float lumpHi = smoothstep(0.6, 0.9, lumpN);

  // Fissures creeping along the foot of each ridge.
  float fissN = vnoise(vec2(q.x * 2.7 + k * 3.1, q.y * 5.4) + off * 0.7);
  float fiss = smoothstep(0.56, 0.84, fissN) * smoothstep(0.4, 0.9, abs(rel)) * p_crack * p_heave;

  vec3 col = c0;
  col = mix(col, c2, lit * (0.26 + 0.4 * p_relief));
  col = mix(col, c1, lee * (0.5 + 0.4 * p_relief));
  col = mix(col, c2, crest * (0.28 + 0.36 * p_relief));
  col = mix(col, c1, foot * (0.36 + 0.42 * p_relief));
  col *= 0.84 + 0.3 * grain;
  col = mix(col, c2, 0.46 * lumpHi * (0.35 + 0.55 * (1.0 - lee)));
  col = mix(col, c1, 0.24 * (1.0 - lumpHi) * lee);
  col = mix(col, c1 * 0.5, 0.72 * fiss);
  // Drop the ink outline as the ridges sink thin, so they do not settle into dark blobs.
  vec3 outCol = mix(col, inked(col, dUv), smoothstep(0.32, 0.55, h));
  return vec4(outCol, a);
}`,
});
