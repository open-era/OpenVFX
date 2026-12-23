// Shapes for ambient.runway-heat-mirage: a receding perspective hot tarmac runway strip with shimmering
// dashed centreline markings, and a flat still sheet of mirage water that gleams without a ripple while
// thinning toward the horizon as the air warms.
import { defineShape } from '../core/define.ts';

/**
 * A receding perspective trapezoid of hot airfield tarmac with dashed runway centreline and shoulder bars.
 * The painted markings and surface grain shimmer subtly beneath the heat layer with exact periodic U cycles.
 * `cycles` = integer shimmer cycles per period; `wobble` = heat-shimmer distortion strength; `sheen` = surface glare.
 * c0 = dark heated tarmac, c1 = runway centreline & edge markings, c2 = heated shimmer reflection on the asphalt.
 */
export const tarmacRunway = defineShape({
  name: 'tarmac-runway',
  about: 'A receding hot tarmac runway strip with shimmering centreline dashes and shoulder bars.',
  params: { cycles: 2, wobble: 1, sheen: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 sz = max(SIZE, vec2(0.01));
  vec2 p = uv * sz;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Generous quad margins so soft halos and outlines never clip the quad border.
  float hx = sz.x * 0.80;
  float hy = sz.y * 0.72;

  // Perspective depth coordinate ty: 0 at near foreground bottom, 1 at far horizon top.
  float ty = clamp((p.y + hy) / max(2.0 * hy, 1e-4), 0.0, 1.0);
  // Subtle heat shimmer bends the tarmac edges more strongly toward the hot horizon.
  float phase = U * 6.2831853 * max(p_cycles, 1.0);
  float shimmer = sin(ty * 14.0 - phase) * 0.032 * p_wobble * smoothstep(0.15, 0.95, ty) * hx;

  // Trapezoid half-width narrows smoothly from foreground to a generous far horizon strip.
  float halfW = hx * mix(0.96, 0.44, pow(ty, 0.84));
  float dx = abs(p.x + shimmer) - halfW;
  float dy = abs(p.y) - hy;
  float dTrap = max(dx, dy);
  if (dx > 0.0 && dy > 0.0) dTrap = length(vec2(dx, dy));
  float dNorm = dTrap / sz.y;
  float bodyA = fill(dNorm);

  // Subtle perspective asphalt texture & depth shading (slightly darker near, sun-washed near horizon).
  float grain = vnoise(vec2((p.x + shimmer) / max(halfW, 0.05) * 6.0, ty * 12.0));
  vec3 asphalt = mix(mix(c0, INK, 0.24), c0, 0.45 + 0.55 * ty);
  asphalt = mix(asphalt, mix(c0, c2, 0.35), grain * 0.25 + smoothstep(0.55, 1.0, ty) * clamp(0.28 * p_sheen, 0.0, 0.6));

  // Perspective-foreshortened dashed runway centreline and side shoulder stripes.
  float nx = abs(p.x + shimmer * 1.25) / max(halfW, 1e-4);
  float dashCoord = log(1.0 + ty * 4.5) * 5.0;
  float dash = step(0.35, fract(dashCoord)) * step(0.05, ty) * step(ty, 0.93);
  float centerW = mix(0.068, 0.096, ty);
  float centerMask = fill(((nx - centerW) * halfW) / sz.y) * dash;

  float edgeDist = abs(nx - 0.84) * halfW;
  float edgeLine = fill((edgeDist - max(0.030, 0.7 * px * sz.y)) / sz.y) * step(0.04, ty) * step(ty, 0.95);

  // Near-foreground threshold piano keys (4 clean painted bars across the near end for unmistakable runway read).
  float keyBand = step(0.05, ty) * step(ty, 0.19);
  float keyGrid = step(0.42, fract(nx * 4.0)) * step(0.14, nx) * step(nx, 0.78);
  float marks = max(max(centerMask, edgeLine * 0.90), keyBand * keyGrid * 0.94);

  vec3 col = mix(asphalt, c1, marks * 0.92);

  // Underlying shimmering refraction band trembling beneath where the mirage pool sits.
  float underWave = 0.5 + 0.5 * sin(ty * 22.0 - phase * 2.0 + nx * 4.0);
  float underZone = smoothstep(0.25, 0.55, ty) * (1.0 - smoothstep(0.75, 0.98, ty)) * (1.0 - smoothstep(0.55, 0.95, nx));
  col = mix(col, c2, underZone * underWave * clamp(0.25 * p_sheen, 0.0, 0.55));

  vec3 rgb = inked(col, dNorm);
  float glowA = EDGE * 0.22 * halo(max(dNorm, 0.0), 0.14);
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(c0, rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});

/**
 * A flat, still glassy sheet of mirage water lying over the hot runway, gleaming without a ripple
 * across its mirror face while its lower edge shimmers and the pool thins toward the horizon.
 * `cycles` = integer shimmer cycles per period; `sheen` = mirror brightness; `thin` = horizon thinning; `wobble` = edge shimmer.
 * c0 = glassy mirage sheet, c1 = shimmering edge refraction fringe, c2 = bright still mirror reflection band.
 */
export const mirageSheet = defineShape({
  name: 'mirage-sheet',
  about: 'A flat gleaming mirage pool of false water with a calm mirror interior and shimmering horizon edges.',
  params: { cycles: 2, sheen: 1, thin: 0.55, wobble: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 sz = max(SIZE, vec2(0.01));
  vec2 p = uv * sz;
  float phase = U * 6.2831853 * max(p_cycles, 1.0);
  // Slow periodic warming breath that thins the pool slightly toward the horizon and restores it cleanly.
  float breath = 0.5 - 0.5 * cos(U * 6.2831853);
  float thinAmt = clamp(p_thin, 0.1, 0.98);

  // Generous quad margins so soft halos and outlines never clip the quad border.
  float hx = sz.x * 0.78;
  float hy = sz.y * 0.66;

  // Perspective pool silhouette: lies flat on the mid-to-far tarmac, matching the runway's taper
  // so the false water stays nestled on the asphalt and thins cleanly toward the horizon.
  float ty = clamp((p.y + hy) / max(2.0 * hy, 1e-4), 0.0, 1.0);
  float edgeRipple = sin(p.x * 5.0 + phase) * 0.042 * p_wobble * (1.0 - ty * 0.55) * hy;
  float shoreY = p.y + edgeRipple;

  // As the air warms (breath), the pool's near shore creeps upward, thinning the sheet toward the horizon.
  float poolBot = -hy * mix(0.90, 0.24, thinAmt * 0.65 + breath * 0.24);
  float poolTop = hy * 0.84;
  float midY = 0.5 * (poolBot + poolTop);
  float radY = max(0.5 * (poolTop - poolBot), 0.05);

  // Perspective foreshortening: wider near the viewer, smoothly narrowing to a thin gleaming band at the horizon.
  float yNorm = (shoreY - midY) / radY;
  float horizonPinch = mix(1.0, 0.56, smoothstep(-0.75, 0.95, yNorm));
  float radX = hx * horizonPinch * mix(1.0, 0.88, thinAmt * 0.30 + breath * 0.14);

  // Smooth perspective-flat sheet SDF (superellipse-like flat water sheet with crisp tapered tips).
  vec2 q = vec2(p.x / max(radX, 0.05), yNorm);
  float rSheet = pow(pow(abs(q.x), 2.4) + pow(abs(q.y), 2.0), 0.46);
  float dPool = (rSheet - 1.0) * min(radX, radY);
  float dNorm = dPool / sz.y;
  float bodyA = fill(dNorm);

  // Inside the pool: a flat, still sheet of glassy sky reflection (no interior ripples!).
  float coreBand = exp(-pow(abs((yNorm - 0.18) * 2.3), 2.0)) * (1.0 - smoothstep(0.15, 1.0, abs(q.x)));
  float horizonGlare = smoothstep(0.30, 0.94, yNorm) * (1.0 - smoothstep(0.12, 0.96, abs(q.x)));
  float sheenAmt = clamp(p_sheen, 0.0, 2.2);

  // Shimmering shoreline & outer refraction rim where the false water meets the hot tarmac.
  float shoreRim = smoothstep(0.24, 0.95, rSheet);
  float fringeShimmer = 0.5 + 0.5 * sin(p.x * 7.5 - phase * 2.0);

  vec3 water = mix(c0, c1, shoreRim * (0.50 + 0.38 * fringeShimmer));
  // Bright still mirror core band (in flat themes crisp stepped reflection, in soft themes silky glare).
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float mirror = mix(coreBand * 0.88 + horizonGlare * 0.45, step(0.40, coreBand * 0.88 + horizonGlare * 0.35), hard);
  water = mix(water, c2, clamp(mirror * clamp(0.50 + 0.40 * sheenAmt, 0.0, 1.0), 0.0, 1.0));

  // Crisp subtle ink outline in toon/pixel, silky horizon mirage halo in soft themes.
  float inkScale = max(1.0, 0.16 / max(radY / sz.y, 0.04));
  vec3 rgb = inked(water, dNorm * inkScale);
  float glowA = EDGE * 0.45 * clamp(0.45 + 0.35 * sheenAmt, 0.0, 1.0) * halo(max(dNorm, 0.0), 0.22);
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(mix(c0, c1, 0.55), rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});
