// Shapes for a highlight circling a glass ring mounted on a solid metal dial.
import { defineShape } from '../core/define.ts';

/** Flat stand-in for the solid metal dial: a brushed plate with a chamfered bezel and a raised centre boss. */
export const dialPlate = defineShape({
  name: 'glass-dial-plate',
  about: 'A round brushed metal dial with a chamfered bezel and a raised centre boss.',
  params: { hub: 0.205 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float edge = r - 0.982;
  float cov = fillw(edge, 0.35);
  vec2 keyDir = vec2(-0.55, 0.78);
  float key = clamp(0.5 + 0.5 * dot(uv / max(r, 1e-4), keyDir), 0.0, 1.0);
  float keySoft = key * key * (3.0 - 2.0 * key);
  // Face: dark metal catching light toward the upper left.
  vec3 col = mix(c0, c1, 0.1 + 0.72 * keySoft);
  float brush = 0.5 + 0.5 * sin(r * 74.0 + a * 2.0);
  col = mix(col, c1, 0.08 * brush * smoothstep(0.18, 0.62, r) * (1.0 - smoothstep(0.76, 0.865, r)));
  // Chamfered bezel between face and rim.
  float rimBand = max(r - 0.982, 0.868 - r);
  float bevel = fillw(rimBand, 0.16);
  float facet = 0.5 + 0.5 * cos(a * 2.0 - 0.9);
  vec3 rim = mix(c0, c1, 0.28 + 0.52 * keySoft);
  rim = mix(rim, c2, 0.72 * pow(max(0.0, cos(a - 2.25)), 9.0) * facet);
  rim = mix(rim, c1, 0.45 * pow(max(0.0, cos(a + 1.05)), 12.0));
  col = mix(col, rim, bevel);
  col = mix(col, c0, 0.8 * stroke(r - 0.868, 0.02));
  col = mix(col, c2, 0.5 * stroke(r - 0.962, 0.012) * key);
  // Raised centre boss.
  float hubEdge = r - p_hub;
  float hubCov = fillw(hubEdge, 0.18);
  vec3 hubCol = mix(c0, c1, 0.45 + 0.45 * keySoft);
  hubCol = mix(hubCol, c2, 0.55 * stroke(r - max(p_hub - 0.045, 0.01), 0.012) * keySoft);
  col = mix(col, hubCol, hubCov);
  col = mix(col, c0, 0.75 * stroke(hubEdge, 0.014));
  return vec4(inked(col, edge), cov);
}`,
});

/** Flat stand-in for the clear glass ring: a shaded annulus with bright walls, a polished crest and fixed reflections. */
export const glassRingArt = defineShape({
  name: 'glass-ring-art',
  about: 'A clear glass ring drawn flat: shaded annulus, bright refracted walls, a polished crest and fixed reflections.',
  params: { inner: 0.72, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float outer = 0.982;
  float edge = max(p_inner - r, r - outer);
  float cov = fill(edge);
  float width = outer - p_inner;
  float mid = 0.5 * (outer + p_inner);
  float rad = clamp((r - mid) / max(width * 0.5, 1e-4), -1.0, 1.0);
  float key = 0.5 + 0.5 * dot(vec2(cos(a), sin(a)), vec2(-0.55, 0.78));
  // Clear glass body, deeper toward the inner wall and the shaded side.
  vec3 col = c0;
  col = mix(col, c1, 0.34 * (1.0 - clamp(rad * 0.5 + 0.5, 0.0, 1.0)));
  col = mix(col, c1, 0.24 * (1.0 - key) * (1.0 - key));
  col = mix(col, c0, 0.2 * key * key);
  // Bright refracted walls along both edges of the glass tube.
  float wall = 1.0 - smoothstep(0.0, max(width * 0.3, 1e-3), abs(edge));
  col = mix(col, c2, 0.66 * wall);
  // Thin polished crest running round the middle of the tube.
  float crest = stroke(r - mid, 0.022 * width + 0.008);
  col = mix(col, c2, 0.44 * crest * (0.35 + 0.65 * key));
  // Fixed soft reflections on the upper left and lower right.
  float ref1 = pow(max(0.0, cos(a - 2.3)), 10.0);
  col = mix(col, c2, 0.52 * p_sheen * ref1 * smoothstep(-0.6, 0.15, rad));
  float ref2 = pow(max(0.0, cos(a + 1.05)), 12.0);
  col = mix(col, c0, 0.28 * p_sheen * ref2 * (1.0 - smoothstep(0.0, 0.55, rad)));
  return vec4(inked(col, edge), cov);
}`,
});

/** Engraved dial markings: concentric grooves and fine tick marks on the metal face, drawn over both the solid dial and its flat stand-in. */
export const dialMarks = defineShape({
  name: 'glass-dial-marks',
  about: 'Engraved dial markings: concentric grooves and fine tick marks, every fourth one longer.',
  params: { ticks: 24, hub: 0.205, groove: 0.66 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float g1 = stroke(r - p_groove, 0.019);
  float g2 = stroke(r - (p_groove - 0.08), 0.013);
  float g3 = stroke(r - (p_hub + 0.06), 0.015);
  float grooves = max(max(g1, g2), g3);
  float turn = a / 6.2831853 * p_ticks;
  float idx = floor(turn + 0.5);
  float frac = turn - idx;
  float arc = abs(frac) * (6.2831853 / p_ticks) * max(r, 0.2);
  float major = step(mod(idx + 1024.0, 4.0), 0.5);
  float inner = mix(0.8, 0.7, major);
  float tickD = max(arc - 0.024, max(r - 0.88, inner - r));
  float ticks = fillw(tickD, 0.12);
  float alpha = clamp(max(grooves, ticks), 0.0, 1.0);
  vec3 col = c0;
  col = mix(col, c1, ticks);
  col = mix(col, c2, major * ticks * 0.8);
  return vec4(col, alpha);
}`,
});

/** The orbiting glint on the dial: a four-rayed star with a hot core, short diagonal rays and an aura in soft styles. */
export const glintStar = defineShape({
  name: 'glass-ring-glint',
  about: 'A four-rayed orbiting glint with a hot core, short diagonal rays and a soft aura.',
  params: { spin: 0, core: 0.21, thin: 0.085, diag: 0.42, aura: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float S = 0.8; // rays stop at 0.8 of the quad and the aura fades before the edge
  float cs = cos(p_spin), sn = sin(p_spin);
  vec2 q = vec2(uv.x * cs + uv.y * sn, -uv.x * sn + uv.y * cs) / S;
  vec2 a = abs(q);
  float r = length(q);
  float rx = max(a.y - p_thin * (1.0 - a.x), a.x - 1.0);
  float ry = max(a.x - p_thin * (1.0 - a.y), a.y - 1.0);
  float crossRay = min(rx, ry);
  vec2 dq = abs(vec2(q.x + q.y, q.y - q.x)) * 0.70710678;
  float dx = max(dq.y - p_thin * 0.62 * (1.0 - dq.x / max(p_diag, 1e-3)), dq.x - p_diag);
  float dy = max(dq.x - p_thin * 0.62 * (1.0 - dq.y / max(p_diag, 1e-3)), dq.y - p_diag);
  float diagRay = min(dx, dy);
  float star = min(crossRay, diagRay);
  float coreD = r - p_core;
  float body = min(star, coreD);
  float bodyUv = body * S;
  float cov = fillw(bodyUv, 0.16);
  vec3 col = mix(c1, c0, clamp(1.0 - r / max(p_core * 2.4, 1e-3), 0.0, 1.0));
  col = mix(col, c2, clamp((r - p_core) / 0.55, 0.0, 1.0) * 0.6);
  float soft = smoothstep(0.22, 0.7, EDGE);
  float aura = soft * p_aura * halo(max(bodyUv, 0.0), 0.17);
  vec3 rgb = mix(col, c0, 0.3 * aura);
  float alpha = clamp(max(cov, aura * 0.65), 0.0, 1.0);
  return vec4(rgb, alpha);
}`,
});
