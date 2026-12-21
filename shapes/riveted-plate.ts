// Shapes for a riveted cover plate on the floor: the plate itself, the dust that settles in the spaces
// between its rivet heads, and the flat stand-in for the rivet domes (used by hosts without the mesh renderer).
import { defineShape } from '../core/define.ts';

/** A beveled metal cover plate lying on the ground, brushed and lit from the upper left. */
export const rivetedPlate = defineShape({
  name: 'riveted-plate',
  about: 'A rounded metal plate with a raised beveled rim, fine brushed grain and a diagonal sheen.',
  params: { inset: 0.9, round: 0.07, bevel: 0.075, sheen: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float rr = p_round;
  vec2 q = abs(uv) - vec2(p_inset - rr);
  float sd = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - rr;
  // fine brushed metal grain, running along the plate's long axis
  float grain = vnoise(vec2(uv.x * 4.0 + 2.3, uv.y * 46.0)) * 0.58 + vnoise(vec2(uv.x * 13.0 - 4.1, uv.y * 96.0 + 7.0)) * 0.42;
  // light from the upper left: lit face toward the top left, deep shade toward the bottom right
  float dg = dot(uv, vec2(-0.58, 0.81));
  float shade = smoothstep(-1.1, 1.0, dg);
  vec3 face = mix(c0, c1, clamp(0.14 + 0.56 * shade + 0.26 * (grain - 0.5), 0.0, 1.0));
  // diagonal sheen band catching the light
  float sheen = smoothstep(-0.1, 0.95, dg) * 0.72 + smoothstep(-1.0, 0.35, uv.x - uv.y * 0.6) * 0.28;
  face = mix(face, c2, p_sheen * clamp(0.14 + 0.72 * sheen, 0.0, 1.0) * (0.62 + 0.38 * grain));
  // raised bevel rim, bright on the lit side and dark on the far side
  float rim = smoothstep(-p_bevel - 0.025, -p_bevel * 0.35, sd) * (1.0 - smoothstep(-0.012, 0.0, sd));
  float lit = clamp(0.5 + 0.72 * dg, 0.0, 1.0);
  vec3 bcol = mix(c1, c2, 0.2 + 0.75 * lit * lit);
  bcol = mix(bcol, c0, 0.55 * (1.0 - lit) * (1.0 - lit));
  face = mix(face, bcol, rim);
  // dark groove where the bevel meets the flat face
  float groove = 1.0 - smoothstep(0.0, 0.022, abs(sd + p_bevel + 0.012));
  face = mix(face, c0 * 0.55, groove * 0.7);
  // faint scratches across the face
  float scr = smoothstep(0.74, 0.96, vnoise(vec2(uv.x * 1.9 + uv.y * 8.5, uv.y * 4.3 - uv.x * 0.9)));
  face = mix(face, c2, scr * 0.2 * (1.0 - rim));
  // darkened outer lip
  face *= 1.0 - 0.4 * smoothstep(-0.035, 0.0, sd);
  return vec4(inked(face, sd), fillw(sd, 0.3));
}`,
});

/**
 * Dust gathered on the plate in the spaces between the rivet heads: a clear ring around every head,
 * thicker pockets between neighbouring heads and across the middle, grown by `cover`.
 */
export const rivetDust = defineShape({
  name: 'rivet-dust',
  about: 'Granular dust settled on a plate between a ring of rivet heads, thickest in the gaps between them.',
  params: { w: 1.44, d: 1.14, ring: 0.68, rivet: 0.22, count: 5, rot: -1.5708, cover: 1, pile: 1, scale: 8.5, roll: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_w, p_d);
  // nearest rivet head: the dust keeps its foot clear
  float gap = 1.0e3;
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_count - 0.5) {
      float phi = p_rot + 6.28318530718 * float(i) / p_count;
      vec2 c = vec2(cos(phi), sin(phi)) * p_ring;
      gap = min(gap, length(p - c) - p_rivet);
    }
  }
  float clear = smoothstep(-0.004, 0.016, gap);
  // thickest midway between the rivets and across the middle of the plate
  float ang = atan(p.y, p.x + 1.0e-5);
  float pocket = 0.5 - 0.5 * cos(p_count * (ang - p_rot));
  float radial = length(p) / max(p_ring, 0.01);
  float centre = 1.0 - smoothstep(0.25, 0.95, radial);
  // broad billows and a slow uneven drift over the plate
  vec2 q = p * p_scale + vec2(p_roll * 19.0, SEED * 31.0);
  float billow = fbm(q);
  float drift = fbm(q * 0.47 + vec2(7.3, -2.1));
  float thick = 0.42 + 0.30 * pocket + 0.22 * centre;
  float m = clear * thick * (0.38 + 0.85 * billow) + 0.30 * (drift - 0.42);
  float m2 = m * (0.55 + 0.45 * p_pile) * clamp(p_cover * 1.6, 0.0, 1.0);
  float floorT = mix(1.05, 0.50, clamp(p_cover, 0.0, 1.0));
  float band = max(0.012, EDGE * 0.045);
  float dep = smoothstep(0.0, band, m2 - floorT);
  // keep the deposit off the bevel rim
  vec2 iq = abs(uv) - vec2(0.755);
  float isd = length(max(iq, vec2(0.0))) + min(max(iq.x, iq.y), 0.0) - 0.06;
  float inside = fillw(isd, 0.4);
  // scattered loose grains around the drifts, thinning out as the dust arrives
  float sg = hash21(floor(p * 21.0) + vec2(11.0, p_roll * 13.0));
  float sparse = step(1.0 - 0.1 * clamp(p_cover, 0.0, 1.0), sg) * clear;
  // colour: pale fine dust flecked with darker grit and the odd bright grain
  float speck = hash21(floor(p * 52.0) + vec2(p_roll * 11.0, SEED * 7.0));
  float grit = hash21(floor(p * 29.0) + vec2(5.0, p_roll * 3.0));
  vec3 col = mix(c1, c0, clamp(0.45 + 0.32 * billow + 0.25 * speck - 0.18 * (m2 - floorT), 0.0, 1.0));
  col = mix(col, c2, clamp(0.45 * grit + 0.3 * speck + 0.25 * (drift - 0.42), 0.0, 1.0) * 0.55);
  col = mix(col, c0, sparse * 0.6);
  return vec4(col, max(dep, sparse) * inside);
}`,
});

/** Flat stand-in for the ring of rivet domes, for hosts that draw shapes instead of meshes. */
export const rivetHeads = defineShape({
  name: 'rivet-heads',
  about: 'A ring of domed rivet heads drawn as shaded discs with a rim highlight.',
  params: { w: 1.44, d: 1.14, ring: 0.68, rivet: 0.22, count: 5, rot: -1.5708 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_w, p_d);
  float best = 1.0e3;
  vec3 col = c1;
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_count - 0.5) {
      float phi = p_rot + 6.28318530718 * float(i) / p_count;
      vec2 c = vec2(cos(phi), sin(phi)) * p_ring;
      vec2 v = (p - c) / max(p_rivet, 0.001);
      float r = length(v);
      float d = (r - 1.0) * p_rivet;
      if (d < best) {
        best = d;
        float z = sqrt(max(0.0, 1.0 - r * r));
        vec3 n = vec3(v.x, v.y, z);
        float nl = clamp(dot(n, normalize(vec3(-0.42, 0.52, 0.74))), 0.0, 1.0);
        vec3 rc = mix(c1, c0, smoothstep(0.15, 0.9, nl));
        rc = mix(rc, c2, smoothstep(0.70, 0.99, r) * 0.6);
        col = rc;
      }
    }
  }
  return vec4(inked(col, best), fillw(best, 0.18));
}`,
});
