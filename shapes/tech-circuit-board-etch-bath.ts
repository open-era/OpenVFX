// Custom shape for tech.circuit-board-etch-bath: a shallow rocking lab tray holding a printed circuit board
// with etched copper traces, solder via pads, and a smooth sloshing liquid etchant pool with a bright surface sheen.
import { defineShape } from '../core/define.ts';

/**
 * Shallow rocking etch tray containing a detailed circuit board submerged under a smoothly sloshing liquid pool.
 * - c0: circuit board substrate and tray rail body (primary)
 * - c1: sloshing liquid etchant pool and deep bath meniscus (secondary)
 * - c2: exposed copper traces, circular via pads and bright specular liquid sheen (accent)
 * Clean on flat themes (EDGE < 0.2): crisp inked tray wall, solid PCB traces & liquid pool, clean close cutoff.
 */
export const etchTray = defineShape({
  name: 'etch-tray',
  about: 'A shallow rocking etch tray with a printed circuit board (c0), sloshing etchant pool (c1) and gleaming copper traces (c2).',
  params: {
    slosh: 0.0,
    sloshH: 1.0,
    depth: 0.62,
    traces: 6.0,
    aspect: 1.62,
    open: 1.0,
    bloom: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float aspect = max(p_aspect, 1.0);
  float scale = clamp(p_open, 0.0, 1.2);
  float halfW = 0.86 * scale;
  float halfH = 0.76 * scale;

  // Shallow lab tray outer rim SDF in isotropic coordinates.
  vec2 iso = vec2(uv.x * aspect, uv.y);
  vec2 box = vec2(halfW * aspect, halfH);
  float cornerR = min(halfH * 0.16, 0.13);
  vec2 q = abs(iso) - max(box - vec2(cornerR), vec2(0.0));
  float dOuter = (length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - cornerR) / aspect;

  // Inner bath basin inside the bevelled tray wall.
  float wall = 0.075;
  vec2 innerBox = max(box - vec2(wall * aspect * 0.85, wall * 1.1), vec2(0.02));
  vec2 qi = abs(iso) - max(innerBox - vec2(cornerR * 0.55), vec2(0.0));
  float dInner = (length(max(qi, vec2(0.0))) + min(max(qi.x, qi.y), 0.0) - cornerR * 0.55) / aspect;

  // Clean cutoff on flat themes during release close so no 1px hairline lingers.
  float flatAlive = step(max(0.75 * px, 0.08), halfH);
  float alive = mix(flatAlive, 1.0, step(0.2, EDGE));
  float bodyCov = fill(dOuter) * alive;

  // Soft outer bath reflection glow on soft themes only.
  float outerFade = (1.0 - smoothstep(0.9, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float haloAmt = EDGE * p_bloom * 0.34 * halo(max(dOuter, 0.0), 0.17) * outerFade * step(0.04, halfH);
  float cover = max(bodyCov, haloAmt);

  // ---- Printed Circuit Board geometry inside the basin: orthogonal buses, 45-degree routing and via pads.
  float gridN = max(3.0, floor(p_traces + 0.5));
  vec2 boardUv = uv * vec2(aspect, 1.0) * (gridN * 0.52);
  vec2 cellId = floor(boardUv);
  vec2 cellF = fract(boardUv) - 0.5;
  float hCell = hash21(mod(cellId + 17.0, 31.0));

  // Horizontal & vertical copper bus traces plus 45-degree dogleg jumpers.
  float hLine = (1.0 - smoothstep(0.05, 0.115, abs(cellF.y))) * step(0.28, hCell);
  float vLine = (1.0 - smoothstep(0.05, 0.115, abs(cellF.x))) * step(0.55, hCell);
  float diagLine = (1.0 - smoothstep(0.045, 0.105, abs(cellF.x - cellF.y * (hCell > 0.5 ? 1.0 : -1.0)))) * step(0.35, fract(hCell * 3.7));
  // Circular copper solder via pads with tiny drilled centres.
  float padR = length(cellF);
  float viaPad = (1.0 - smoothstep(0.16, 0.23, padR)) * smoothstep(0.05, 0.09, padR) * step(0.45, fract(hCell * 5.3));
  float copper = clamp(max(max(hLine, vLine), max(diagLine * 0.9, viaPad)), 0.0, 1.0);

  // ---- Smooth continuous sloshing liquid pool rolling left <-> right with zero discontinuity at zero crossing.
  float amp = clamp(p_sloshH, 0.35, 1.75);
  float waveRipple = 0.05 * amp * sin(uv.y * 3.2 + p_slosh * 2.2);
  float crestX = p_slosh * 0.48 * min(amp, 1.4) + waveRipple;
  float crestDist = abs(uv.x - crestX);
  float crestLine = exp(-pow(crestDist / (0.12 + 0.06 * amp), 2.0) * 2.2);
  float meniscusEdge = (1.0 - smoothstep(0.012, 0.065, crestDist));

  // Smooth depth gradient pooling deeper toward the low end (x * p_slosh > 0) and draining thin on the high end.
  float tide = clamp(p_depth * (0.58 + 0.72 * (uv.x * p_slosh) * min(amp, 1.35)) + 0.16 * crestLine, 0.0, 1.0);
  float poolMask = smoothstep(0.22, 0.82, tide);

  // Board base (c0) with bright exposed copper traces (c2).
  vec3 boardBase = c0 * (0.72 + 0.28 * smoothstep(-0.8, 0.8, uv.y));
  vec3 copperCol = mix(c2 * 0.92, clamp(c2 * 1.25 + c0 * 0.12, vec3(0.0), vec3(1.0)), 0.35 + 0.65 * crestLine);
  vec3 pcbRgb = mix(boardBase, copperCol, copper * 0.94);

  // Liquid etchant bath (c1) visibly pools on the low end while leaving the high-end copper exposed and gleaming.
  vec3 bathTint = mix(c1 * 0.68, c1 * 1.05, 0.3 + 0.7 * crestLine);
  vec3 submerged = mix(pcbRgb, bathTint, poolMask * (0.82 - 0.32 * copper));
  // Thin bright specular sheen sweeps over exposed copper along the moving meniscus wave crest.
  vec3 sheenCol = clamp(mix(c2, c1, 0.24) * (1.16 + 0.26 * EDGE), vec3(0.0), vec3(1.0));
  submerged = mix(submerged, sheenCol, clamp(meniscusEdge * 0.52 + crestLine * copper * 0.8 + crestLine * 0.22, 0.0, 1.0));

  // Bevelled lab tray rim & rail guide tabs on left/right ends.
  float railTab = (1.0 - smoothstep(0.18, 0.24, abs(uv.y))) * smoothstep(halfW * 0.86, halfW * 0.93, abs(uv.x));
  vec3 rimCol = mix(c0 * 0.55, c2, 0.3 + 0.62 * railTab);

  float inside = (1.0 - smoothstep(-0.012, 0.012, dInner));
  vec3 bodyRgb = mix(rimCol, submerged, inside);

  float inkScale = max(1.0, 0.08 / max(halfH, 1e-4));
  vec3 inkedRgb = inked(bodyRgb, dOuter * inkScale);

  vec3 haloCol = mix(c1, c2, 0.45);
  vec3 finalRgb = mix(haloCol, inkedRgb, clamp(bodyCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
