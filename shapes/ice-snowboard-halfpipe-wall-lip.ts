// Curved snowboard halfpipe transition wall and sharp coping lip shape for ice.snowboard-halfpipe-wall-lip.
import { defineShape } from '../core/define.ts';

/**
 * A side-view cross-section of a packed snowboard halfpipe wall: flat snow trough on the left curving smoothly up
 * along a transition radius (p_tight) to a sharp sculpted coping lip and deck shelf on the right (p_swell).
 * Painted with c0 (packed snow transition face), c1 (deep glacial shadow bank & shaded underside), and c2 (razor
 * coping lip & sun-caught corduroy grooming ribs).
 */
export const halfpipeWall = defineShape({
  name: 'halfpipe-wall',
  about: 'A curved snowboard halfpipe snow wall rising from a flat trough to a sharp groomed coping lip.',
  params: { swell: 1.0, tight: 2.2, ribs: 6.0, lip: 0.85, open: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_open <= 0.01) return vec4(0.0);
  vec2 q = uv / p_open;

  // Horizontal span: flat floor on left (-0.86..-0.42), curved transition (-0.42..+0.54),
  // sharp coping lip at x = +0.54, flat upper snow deck (+0.54..+0.86).
  float floorY = -0.58;
  float crestY = clamp(-0.18 + 0.62 * p_swell, -0.05, 0.78);
  float baseY = -0.82;
  float t = clamp((q.x + 0.42) / 0.96, 0.0, 1.0);
  // Subtle wind-shaping wave along the transition curve (seamless over U).
  float windWave = 0.03 * sin(U * 6.2831853 - t * 4.2) * t * (1.0 - t * 0.4);
  float curve = pow(t, clamp(p_tight, 1.1, 3.8));
  float surfY = mix(floorY, crestY, curve) + windWave;

  // Smooth signed distance to the sculpted snow bank silhouette.
  float dx = abs(q.x) - 0.86;
  float topD = q.y - surfY;
  float botD = baseY - q.y;
  float wallD = max(dx, max(topD, botD));
  if (dx > 0.0 && topD > 0.0) wallD = length(vec2(dx, topD));
  if (dx > 0.0 && botD > 0.0) wallD = length(vec2(dx, botD));

  // Depth below the curved snow surface for strata shading, corduroy ribs and coping lip.
  float depth = max(0.0, surfY - q.y);
  float lipDist = length(q - vec2(0.54, crestY));
  float surfaceRim = exp(-pow(depth / 0.08, 2.0));
  float lipHighlight = exp(-pow(lipDist / 0.24, 2.0)) * p_lip;

  // Crisp groomed corduroy ribs curving cleanly parallel to the snow transition face.
  float ribN = max(floor(p_ribs + 0.5), 3.0);
  float ribPhase = (depth * ribN * 2.6 + t * 1.4 - U * 1.0) * 6.2831853;
  float corduroy = (0.5 + 0.5 * sin(ribPhase)) * (1.0 - smoothstep(0.05, 0.52, depth));
  float grain = vnoise(q * vec2(12.0, 14.0) + vec2(PLAY * 17.0, 4.3));

  // Depth-shaded snow bank: c0 packed snow face, c1 glacial shade below, c2 sharp lip & bright corduroy ridges.
  float shadeBand = smoothstep(0.1, 0.58, depth);
  vec3 snowFace = mix(c0 * (0.86 + 0.14 * grain), c1 * 0.66, shadeBand * 0.88);
  snowFace = mix(snowFace, mix(c0, c2, 0.68), corduroy * 0.52);

  if (EDGE < 0.2) {
    float cov = fill(wallD);
    vec3 col = mix(c0, c1 * 0.78, step(0.24, depth));
    float flatRib = step(0.65, corduroy) * step(0.06, depth) * step(depth, 0.42);
    float flatLip = clamp(step(depth, 0.068) + step(lipDist, 0.14) * step(0.4, p_lip), 0.0, 1.0);
    col = mix(col, mix(c0, c2, 0.6), flatRib);
    col = mix(col, c2, flatLip);
    return vec4(inked(col, wallD), cov);
  }

  float body = fill(wallD);
  vec3 col = mix(snowFace, c2, clamp(surfaceRim * (0.48 + 0.4 * p_lip) + lipHighlight * 0.68, 0.0, 1.0));
  float crestGlow = EDGE * 0.48 * p_lip * halo(max(wallD, 0.0), 0.12) * smoothstep(-0.3, 0.6, q.y);
  float a = clamp(max(body, crestGlow), 0.0, 1.0);
  return vec4(inked(col, wallD), a);
}`,
});
