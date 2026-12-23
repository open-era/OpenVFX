// Silkscreen mesh emulsion frame and UV exposure lamp wash shapes for tech.silkscreen-label-print.
import { defineShape } from '../core/define.ts';

/**
 * A framed silkscreen emulsion sheet with a woven thread grid and a central PCB legend stencil emblem that
 * hardens into crisp bright lines as the UV exposure wave sweeps across it. Uses c0 (exposed emulsion & bright
 * hardened legend), c1 (covered unexposed emulsion & outer screen frame) and c2 (woven mesh threads & crisp
 * registration/legend highlights).
 */
export const silkscreenMesh = defineShape({
  name: 'silkscreen-mesh',
  about: 'A framed silkscreen mesh sheet whose photosensitive emulsion hardens into a sharp circuit legend under UV exposure.',
  params: { sweep: 0.5, mesh: 10, sharp: 1, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_open <= 0.01) return vec4(0.0);
  // Rectangular silkscreen frame inside the quad, scaled by p_open so flat themes open/close cleanly by size.
  vec2 halfBox = vec2(0.86, 0.62) * p_open;
  vec2 q = abs(uv) - halfBox;
  float frameD = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0);

  // Outer screen frame border vs inner emulsion field.
  float borderD = abs(frameD + 0.055) - 0.055;
  float innerMask = step(frameD, -0.09);

  // Woven silkscreen mesh cross-hatch grid.
  float density = max(floor(p_mesh + 0.5), 3.0);
  vec2 gridUv = uv * density * vec2(1.0, 0.72);
  vec2 cell = abs(fract(gridUv) - 0.5);
  float thread = 1.0 - smoothstep(0.32, 0.46, min(cell.x, cell.y));

  // Procedural PCB legend stencil emblem: central IC package box, pin-1 dot, lead bars & corner fiducials.
  vec2 s = uv / max(p_open, 0.001);
  vec2 icQ = abs(s) - vec2(0.34, 0.22);
  float icBox = abs(length(max(icQ, vec2(0.0))) + min(max(icQ.x, icQ.y), 0.0)) - 0.034 * p_sharp;
  float pin1 = length(s - vec2(-0.22, 0.11)) - 0.058 * p_sharp;
  vec2 leadQ = abs(vec2(abs(s.x) - 0.5, mod(s.y + 0.075, 0.15) - 0.075)) - vec2(0.11, 0.024 * p_sharp);
  float leads = max(length(max(leadQ, vec2(0.0))) + min(max(leadQ.x, leadQ.y), 0.0), abs(s.y) - 0.18);
  vec2 corner = abs(s) - vec2(0.68, 0.44);
  float fiducial = abs(max(corner.x, corner.y)) - 0.026 * p_sharp;
  fiducial = max(fiducial, -min(abs(s.x) - 0.52, abs(s.y) - 0.28));
  float stencilD = min(min(icBox, pin1), min(leads, fiducial));

  // UV exposure front sweeping left (-0.86) to right (+0.86).
  float sweepX = mix(-0.96, 1.0, p_sweep) * p_open;
  float exposed = smoothstep(sweepX + 0.15, sweepX - 0.1, uv.x);
  float cureWidth = mix(0.065, 0.008, exposed);
  float stencilMask = smoothstep(cureWidth, -cureWidth, stencilD) * innerMask;

  if (EDGE < 0.2) {
    float cov = fill(frameD);
    // Unexposed emulsion is deep c1, exposed emulsion brightens toward c0, threads catch c0/c2.
    vec3 fieldCol = mix(c1 * 0.55, c0 * 0.88, exposed * 0.72);
    vec3 col = mix(fieldCol, c0, thread * 0.35 * innerMask);
    // Crisp solid outer frame border in c1.
    col = mix(col, c1, step(0.0, frameD + 0.095));
    // Stencil pattern hardens sharply from soft muted c0 into bright high-contrast c2 once UV passes over it.
    float hardStencil = step(stencilD, 0.018 * p_sharp) * innerMask;
    vec3 legendCol = mix(c0 * 0.72, c2, step(0.45, exposed));
    col = mix(col, legendCol, hardStencil);
    return vec4(inked(col, frameD), cov);
  }

  float body = fill(frameD);
  vec3 softEmulsion = mix(c1 * 0.32, mix(c1, c0, 0.42) * 0.65, exposed);
  vec3 meshCol = mix(softEmulsion, mix(c2, c0, 0.4) * 0.82, thread * (0.38 + 0.24 * exposed) * innerMask);
  float borderCov = fillw(borderD, 0.08);
  vec3 col = mix(meshCol, mix(c1, c2, 0.35), borderCov);
  // Hardened sharp pale legend emerges brightly where UV light passed through.
  vec3 legendCol = mix(c0, c2, 0.28 + 0.55 * exposed);
  col = mix(col, legendCol, stencilMask * (0.32 + 0.68 * exposed));
  float edgeGlow = EDGE * 0.32 * exposed * halo(max(stencilD, 0.0), 0.075) * innerMask;
  float frameGlow = EDGE * 0.18 * halo(max(frameD, 0.0), 0.1);
  float a = clamp(max(body, max(edgeGlow, frameGlow)), 0.0, 1.0);
  return vec4(inked(col, frameD), a);
}`,
});

/**
 * Overhead UV exposure lamp beam sweeping across the silkscreen mesh. On soft themes it casts a luminous elliptical
 * UV cone centred on the scan line; on flat themes (EDGE < 0.2) it draws a crisp, solid rectangular UV exposure
 * aperture frame matching the stencil height, with zero grey haze.
 */
export const uvLampWash = defineShape({
  name: 'uv-lamp-wash',
  about: 'An overhead UV lamp exposure beam sweeping across a silkscreen mesh.',
  params: { sweep: 0.5, spread: 1.0, strength: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  float cx = mix(-0.54, 0.54, p_sweep);
  float halfW = clamp(0.18 * p_spread, 0.07, 0.42);

  if (EDGE < 0.2) {
    // Crisp UV exposure shutter window aligned flush to the mesh height, thinning cleanly to zero at end.
    vec2 boxQ = abs(uv - vec2(cx, 0.0)) - vec2(halfW, 0.48);
    float dBox = length(max(boxQ, vec2(0.0))) + min(max(boxQ.x, boxQ.y), 0.0);
    float bandW = max(0.072 * p_strength, 0.001);
    float stepUv = min(length(dFdx(uv)), length(dFdy(uv)));
    float vis = step(0.75 * max(stepUv, PIXEL), bandW);
    float d = abs(dBox) - bandW * 0.5;
    float cov = stroke(dBox, max(bandW * 0.5, 0.75 * PIXEL)) * vis;
    vec3 col = mix(c1, c0, step(dBox, 0.0));
    return vec4(inked(col, d * 2.0), cov);
  }

  vec2 q = (uv - vec2(cx, 0.0)) / vec2(max(0.28 * p_spread, 0.12), max(0.52 * p_spread, 0.24));
  float r = length(q);
  float beam = pow(clamp(1.0 - r * 0.85, 0.0, 1.0), 1.8) * p_strength;
  float rim = exp(-pow(abs((r - 0.62) / 0.22), 2.0)) * 0.45 * p_strength;
  float a = clamp(beam * 0.72 + rim, 0.0, 1.0);
  vec3 col = mix(c2, c1, (1.0 - smoothstep(0.25, 0.9, r)));
  col = mix(col, c0, (1.0 - smoothstep(0.0, 0.55, r)));
  return vec4(col, a);
}`,
});
