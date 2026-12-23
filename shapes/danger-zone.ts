// Floor telegraph shapes for ui.danger-zone: perimeter outline, progressive fill, and impact flash.
// All three shapes share one exact SDF over circle (0), forward cone (1), and forward lane (2) in ground space.
import { defineShape } from '../core/define.ts';

/**
 * Shared WGSL-portable GLSL SDF and progress coordinate for the three danger-zone footprints.
 * - shape 0 (circle): centred at (0, 0), radius 0.82 in uv.
 * - shape 1 (cone): apex at (-0.74, 0), opening along +x out to radius 1.48 in uv, half-angle from `spread`.
 * - shape 2 (line): rectangular lane from x = -0.82 to +0.82, half-height from `spread`, rounded corners.
 * Returns vec3(signedDist, rimInwardProg, outwardProg) where signedDist < 0 inside the footprint and
 * both progress values run 0..1 across the interior.
 */
const FOOTPRINT = `vec3 zoneMetrics(vec2 uv, float kind, float spread) {
  if (kind < 0.5) {
    float rad = 0.82;
    float r = length(uv);
    float d = r - rad;
    float inward = clamp(-d / rad, 0.0, 1.0);
    float outward = clamp(r / rad, 0.0, 1.0);
    return vec3(d, inward, outward);
  }
  if (kind < 1.5) {
    // Exact circular sector (cone) with apex at (-0.74, 0) pointing along +x.
    float ang = mix(0.28, 0.86, clamp((spread - 0.25) / 0.75, 0.0, 1.0));
    float rad = 1.48;
    vec2 p = uv - vec2(-0.74, 0.0);
    vec2 q = vec2(p.x, abs(p.y));
    vec2 sc = vec2(cos(ang), sin(ang));
    float l = length(q) - rad;
    float proj = clamp(dot(q, sc), 0.0, rad);
    float m = length(q - sc * proj);
    float side = q.y * sc.x - q.x * sc.y;
    float d = max(l, m * sign(side));
    float maxIn = max(0.08, rad * sc.y / (1.0 + sc.y));
    float inward = clamp(-d / maxIn, 0.0, 1.0);
    float outward = clamp(length(p) / rad, 0.0, 1.0);
    return vec3(d, inward, outward);
  }
  // Forward lane (rounded box along x).
  float halfL = 0.82;
  float halfH = mix(0.22, 0.56, clamp((spread - 0.25) / 0.75, 0.0, 1.0));
  float cr = min(0.08, halfH * 0.35);
  vec2 b = vec2(halfL - cr, halfH - cr);
  vec2 q = abs(uv) - b;
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - cr;
  float inward = clamp(-d / max(0.08, halfH), 0.0, 1.0);
  float outward = clamp((uv.x + halfL) / (2.0 * halfL), 0.0, 1.0);
  return vec3(d, inward, outward);
}
`;

/**
 * Bright perimeter outline + cardinal/directional telegraph ticks shown immediately at t = 0.
 * Uses c0 (bad), c1 (core), c2 (accent).
 */
export const dangerOutline = defineShape({
  name: 'danger-outline',
  about: 'A bright floor telegraph outline (circle, cone or lane) with warning ticks along its rim.',
  params: { kind: 0, spread: 0.55, width: 0.055, flash: 0, shrink: 1, ticks: 1 },
  glsl: `${FOOTPRINT}
vec4 shape(vec2 uv) {
  float s = max(0.001, p_shrink);
  vec2 su = uv / s;
  vec3 m = zoneMetrics(su, p_kind, p_spread);
  float d = m.x * s;
  float w = max(p_width * s, PIXEL * 1.25) * step(0.02, p_shrink);
  float lineD = abs(d) - w * 0.5;
  float edgeMask = (1.0 - smoothstep(0.91, 0.99, max(abs(uv.x), abs(uv.y))));

  // Crisp warning brackets/ticks around the rim: cardinal arcs for circle, side notches for cone/lane.
  float tick = 0.0;
  if (p_kind < 0.5) {
    float a = atan(su.y, su.x);
    float sector = abs(fract(a / 1.5707963 + 0.5) - 0.5) * 2.0;
    float span = mix(0.24, 0.62, clamp((p_spread - 0.25) / 0.75, 0.0, 1.0));
    float inTick = smoothstep(span + 0.04, span - 0.04, sector);
    float td = abs(d + w * 1.38) - w * 0.42;
    tick = fillw(td, max(w * 2.0, 0.04)) * inTick * p_ticks;
  } else {
    float stride = abs(fract(su.x * 3.5 + 0.5) - 0.5) * 2.0;
    float inTick = (1.0 - smoothstep(0.28, 0.42, stride)) * step(-0.74, su.x) * step(su.x, 0.74);
    float td = abs(d + w * 1.32) - w * 0.38;
    tick = fillw(td, max(w * 2.0, 0.04)) * inTick * p_ticks;
  }

  float body = fillw(lineD, max(w * 2.0, 0.04)) * step(0.004, w);
  float soft = smoothstep(0.15, 0.45, EDGE);
  float rimGlow = soft * halo(max(lineD, 0.0), w * 2.0 + 0.025) * (0.42 + 0.28 * p_flash);

  float solidMask = max(body, tick);
  float a = max(solidMask, rimGlow) * edgeMask;
  // Rim stays danger-red (c0) flaring warmly toward c1 on impact; only the rim body gets inked so brackets stay vivid.
  vec3 rimCol = mix(c0, c1, clamp(0.12 + 0.52 * p_flash, 0.0, 1.0));
  vec3 inkedRim = w > 0.068 ? inked(rimCol, lineD) : rimCol;
  vec3 tickCol = mix(c2, c1, clamp(0.15 + 0.45 * p_flash, 0.0, 1.0));
  vec3 baseCol = mix(inkedRim, tickCol, clamp(tick * (1.0 - body), 0.0, 1.0));
  vec3 glowCol = mix(c0, c2, 0.35 + 0.25 * p_flash);
  vec3 col = mix(glowCol, baseCol, clamp(solidMask / max(a, 0.001), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Progressive interior fill: marches from the rim inward (mode 0) or from the centre/origin outward (mode 1)
 * over the warning time, with a crisp advancing frontier line and two-tone diagonal hazard stripes.
 * On flat themes (toon/pixel, EDGE <= 0.2), draws solid full-alpha two-tone hazard bands + solid advancing frontier
 * with transparent gaps instead of a translucent wash, eliminating grey ghosts and checkerboards.
 * Uses c0 (bad), c1 (secondary), c2 (accent).
 */
export const dangerFill = defineShape({
  name: 'danger-fill',
  about: 'A progressive floor telegraph fill with two-tone hazard stripes and an advancing frontier line.',
  params: { kind: 0, mode: 0, spread: 0.55, fill: 0, width: 0.045, stripes: 1, flash: 0, shrink: 1, scroll: 1 },
  glsl: `${FOOTPRINT}
vec4 shape(vec2 uv) {
  float s = max(0.001, p_shrink);
  vec2 su = uv / s;
  vec3 m = zoneMetrics(su, p_kind, p_spread);
  float d = m.x * s;
  float edgeMask = (1.0 - smoothstep(0.90, 0.99, max(abs(uv.x), abs(uv.y))));
  float inside = fillw(d, 0.05) * step(0.02, p_shrink);
  if (inside <= 0.001 || p_fill <= 0.001) return vec4(c0, 0.0);

  float prog = p_mode < 0.5 ? m.y : m.z;
  // Bias the frontier slightly past 1 as fill approaches 1 so the exact centre closes completely with no dark pinhole.
  float closeBias = 0.08 * smoothstep(0.90, 1.0, p_fill);
  float frontDiff = prog - (p_fill + closeBias);
  float soft = smoothstep(0.15, 0.45, EDGE);

  // Crisp advancing frontier band right at prog == p_fill.
  float fw = max(p_width * 1.15 * s, PIXEL * 1.35);
  float frontA = fillw(abs(prog - p_fill) - fw * 0.52, max(fw * 2.0, 0.05)) * step(0.02, p_fill) * step(p_fill, 0.985);

  // Filled region behind the advancing frontier.
  float filled = fillw(frontDiff, 0.05);

  // Two-tone diagonal hazard stripes: alternating bad (c0) and secondary (c1) bands so both colour roles read clearly.
  float freq = mix(4.2, 6.2, clamp(p_stripes * 0.5, 0.0, 1.0));
  float diag = fract((su.x + su.y) * freq - T * 0.42 * p_scroll);
  float altBand = fract((su.x + su.y) * freq * 0.5 - T * 0.21 * p_scroll);
  float stripeDuty = mix(0.36, 0.56, clamp(p_stripes * 0.5, 0.0, 1.0));
  float stripeBand = smoothstep(0.04, 0.09, diag) * smoothstep(stripeDuty + 0.05, stripeDuty, diag);
  float isSecond = step(0.5, altBand);
  // Flat themes draw solid full-alpha hazard bars (or concentric rings when stripes == 0) with crisp transparent gaps.
  float flatStripe = p_stripes > 0.05 ? step(0.45, stripeBand) : step(0.48, fract(prog * 4.0));
  float flatFillA = max(frontA, filled * max(flatStripe, step(0.68, p_flash)));

  // Soft themes use a rich translucent warning wash boosted by two-tone hazard stripes and a glowing frontier.
  float wash = filled * (0.26 + 0.22 * p_fill + 0.22 * stripeBand * clamp(p_stripes, 0.0, 1.0) + 0.18 * p_flash);
  float frontGlow = halo(max(abs(prog - p_fill) - fw * 0.38, 0.0), fw * 2.0) * 0.48 * step(0.02, p_fill) * step(p_fill, 0.985);
  float softFillA = clamp(max(wash, max(frontA, frontGlow)), 0.0, 1.0);

  float a = mix(flatFillA, softFillA, soft) * inside * edgeMask;

  // Two-tone hazard fill: primary bands in bad (c0), alternating bands in secondary (c1), advancing frontier in accent (c2).
  float secMix = p_stripes > 0.05 ? mix(0.35, 0.92, isSecond) : mix(0.25, 0.85, step(0.5, fract(prog * 2.0)));
  vec3 flatCol = mix(c0, c1, secMix);
  vec3 softCol = mix(mix(c0, c1, 0.32), mix(c1, c0, 0.22), stripeBand * clamp(p_stripes, 0.0, 1.0));
  vec3 bodyCol = mix(flatCol, softCol, soft);
  vec3 frontCol = mix(c0, c2, 0.78);
  vec3 col = mix(bodyCol, frontCol, clamp(frontA * 0.92, 0.0, 1.0));
  col = mix(col, mix(c0, c1, 0.45) * 1.15, clamp(p_flash * 0.40, 0.0, 0.40));
  return vec4(clamp(col, 0.0, 1.0), a);
}`,
});

/**
 * One-beat impact flash / shock ring across the footprint when the telegraph finishes filling.
 * Uses c0 (core), c1 (bad), c2 (secondary). Kept crisp on the expanding rim with a restrained interior pulse so
 * even five overlapping telegraphs firing 0.2 s apart stay WCAG flash-safe.
 */
export const dangerFlash = defineShape({
  name: 'danger-flash',
  about: 'A brief impact flash and expanding rim shockwave matching the danger-zone footprint.',
  params: { kind: 0, spread: 0.55, grow: 0, width: 0.14, coreA: 0.45 },
  glsl: `${FOOTPRINT}
vec4 shape(vec2 uv) {
  float scale = 1.0 + 0.14 * p_grow;
  vec2 su = uv / scale;
  vec3 m = zoneMetrics(su, p_kind, p_spread);
  float d = m.x * scale;
  float edgeMask = (1.0 - smoothstep(0.90, 0.99, max(abs(uv.x), abs(uv.y))));

  float w = max(p_width * (1.0 - 0.85 * p_grow), PIXEL * 1.2) * step(p_grow, 0.96);
  float ringD = abs(d) - w * 0.5;
  float ringA = fillw(ringD, max(w * 2.0, 0.04)) * step(0.004, w);
  float soft = smoothstep(0.15, 0.45, EDGE);
  float inner = fillw(d, 0.06) * p_coreA * mix(step(0.32, p_coreA), 0.52, soft);
  float glowA = soft * halo(max(ringD, 0.0), w * 1.6 + 0.025) * 0.40 * (1.0 - p_grow);

  float a = max(max(ringA, inner), glowA) * edgeMask;
  vec3 hot = mix(c1, c0, clamp(p_coreA * 0.72, 0.0, 0.65));
  vec3 col = mix(c2, hot, clamp(max(ringA, inner), 0.0, 1.0));
  return vec4(col, a);
}`,
});
