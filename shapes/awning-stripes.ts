import { defineShape } from '../core/define.ts';

// A striped shop awning seen from the front: pleated fabric with a scalloped valance, a grey front that
// washes the stripes out from left to right, and a rolling-up hem that furls the canopy back to its rail.
export const awningCanopy = defineShape({
  name: 'awning-canopy',
  about: 'A pleated striped fabric canopy with a scalloped valance, washed to grey by a sweeping front and rolling up to its rail.',
  params: { stripes: 9, scallops: 7, folds: 0.55, front: -1.12, retract: 0, breeze: 0.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = T;
  float fold = clamp(p_folds, 0.0, 1.0);
  float retract = clamp(p_retract, 0.0, 1.0);
  float halfW = 0.86;
  float yTop = 0.80;
  float depth = clamp((yTop - uv.y) / 1.52, 0.0, 1.0);
  // The hanging cloth swings from its pinned top rail.
  float x = uv.x - 0.075 * p_breeze * depth * sin(t * 1.9 + p_phase + uv.y * 1.15);
  // Pleats ripple through the fabric and pull the stripes sideways.
  float pleatFreq = 8.5 + 8.0 * fold;
  float pleatPhase = p_phase * 0.7 + 0.35 * sin(t * 1.2 + uv.y * 1.4);
  x += 0.022 * fold * depth * sin(x * pleatFreq + pleatPhase);
  float y = uv.y;
  float xc = clamp(x, -halfW, halfW);

  // Scalloped valance hem: rounded lobes hang between pointed cusps.
  float sc = clamp(floor(p_scallops + 0.5), 1.0, 15.0);
  float sn = (xc / halfW * 0.5 + 0.5) * sc;
  float cell = fract(sn);
  float lobe = sin(cell * 3.14159265);
  float yCusp = -0.42;
  float yLobe = -0.72;
  float yBot = mix(yCusp, yLobe, lobe);
  // Rolling up: the bottom hem rises to the rail and the cloth disappears.
  float yEdge = mix(yBot, yTop - 0.02, retract);
  float d = max(abs(x) - halfW, max(y - yTop, yEdge - y));
  if (retract > 0.992) d = max(d, 0.3);

  // Alternating wide stripes with a narrow accent pinstripe at each boundary.
  float stripes = clamp(floor(p_stripes + 0.5), 1.0, 24.0);
  float ss = (xc / halfW * 0.5 + 0.5) * stripes;
  float idx = floor(ss);
  float f = fract(ss);
  float even = 1.0 - mod(idx, 2.0);
  float edgeDist = min(f, 1.0 - f);
  float accentBand = 1.0 - smoothstep(0.05, 0.09, edgeDist);
  vec3 stripeCol = mix(c1, c0, even);
  vec3 rgb = mix(stripeCol, c2, accentBand);

  // The bottom valance is cut from the accent cloth.
  float valanceTop = -0.36;
  float valance = 1.0 - smoothstep(valanceTop - 0.015, valanceTop + 0.015, y);
  vec3 valCol = c2 * (0.84 + 0.20 * even);
  rgb = mix(rgb, valCol, valance);
  // Dark stitched seam where the valance joins the body.
  float seam = 1.0 - smoothstep(0.0, 0.028, abs(y - valanceTop));
  rgb = mix(rgb, rgb * 0.55, seam * 0.85);

  // Fabric shading: light from above, pleats and shaded sides.
  float lightGrad = 0.84 + 0.22 * clamp((y + 0.72) / 1.52, 0.0, 1.0);
  float pleatLight = 0.5 + 0.5 * cos(x * pleatFreq + pleatPhase);
  float foldLight = mix(1.0, 0.78 + 0.34 * pleatLight, fold);
  float sideLight = 1.0 - 0.16 * smoothstep(0.70, 0.92, abs(xc) / halfW);
  float topShade = 1.0 - 0.20 * smoothstep(0.64, 0.80, y);
  float crease = 1.0 - 0.11 * fold * (1.0 - smoothstep(0.0, 0.35, edgeDist));
  rgb = min(rgb * lightGrad * foldLight * sideLight * topShade * crease, vec3(1.0));

  // The draining front sweeps left to right and washes the cloth to a dull grey.
  float wob = 0.048 * sin(y * 4.2 + p_phase) + 0.015 * sin(y * 9.1 + p_phase * 1.7);
  float fxc = p_front + wob;
  float g = 1.0 - smoothstep(fxc - 0.07, fxc + 0.07, uv.x);
  float luma = 0.30 * rgb.r + 0.59 * rgb.g + 0.11 * rgb.b;
  vec3 greyed = vec3(luma * 0.92);
  rgb = mix(rgb, greyed, g);
  float lip = exp(-((uv.x - fxc) / 0.04) * ((uv.x - fxc) / 0.04));
  rgb = mix(rgb, vec3(min(1.0, luma * 1.15 + 0.10)), lip * 0.5 * (1.0 - retract));
  return vec4(inked(min(rgb, vec3(1.0)), d * 1.6), fillw(d, 0.2));
}`,
});

// The roller bar the awning hangs from: a shaded metal rail with round finials and two bracket tabs.
export const awningRail = defineShape({
  name: 'awning-rail',
  about: 'A shaded roller bar with round end finials and two mounting tabs that slides shut with the canopy.',
  params: { retract: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float retract = clamp(p_retract, 0.0, 1.0);
  float ax = SIZE.x / max(SIZE.y, 0.001);
  float x = uv.x;
  float y = uv.y;
  float rr = 0.42;
  float rx = rr / max(ax, 0.5);
  float L = 0.88 * (1.0 - retract);
  float barY = -0.06;
  float capC = max(L - rx, 0.0);
  float bx = max(abs(x) - capC, 0.0);
  float barD = (length(vec2(bx / rx, (y - barY) / rr)) - 1.0) * rr;
  float finD = (length(vec2((abs(x) - capC) / rx, (y - barY) / rr)) - 1.32) * rr;
  float tabX = abs(x) - 0.55 * L;
  float tabD = max(abs(tabX) - 0.045, max(y - 0.80, (barY - 0.05) - y));
  float d = min(barD, min(finD, tabD));
  if (L < 0.055) d = max(d, 0.3);

  float hy = (y - barY) / rr;
  vec3 bar = mix(c0 * 0.62, c0, smoothstep(-1.0, 0.3, hy));
  bar = mix(bar, c1, smoothstep(0.05, 0.85, hy) * 0.85);
  float glint = (1.0 - smoothstep(0.0, 0.16, abs(hy - 0.52))) * (1.0 - smoothstep(0.5, 0.95, abs(x) / max(L, 0.05)));
  bar = mix(bar, min(c1 * 1.45 + vec3(0.08), vec3(1.0)), glint * 0.75);
  vec3 fin = mix(c2 * 0.72, c2, smoothstep(-0.9, 0.6, hy));
  fin = mix(fin, min(c1 * 1.2 + vec3(0.05), vec3(1.0)), glint * 0.4);
  vec3 tab = mix(c0 * 0.70, c0 * 0.92, smoothstep(-0.4, 0.8, (y - barY) / 0.86));
  vec3 rgb = tab;
  rgb = mix(rgb, bar, fillw(barD, 0.1));
  rgb = mix(rgb, fin, fillw(finD, 0.14));
  return vec4(inked(min(rgb, vec3(1.0)), d * 1.6), fillw(d, 0.16));
}`,
});

// The front of the drain: a wavy crest of cool light with a short silver trail that travels over the canopy.
export const awningDrain = defineShape({
  name: 'awning-drain',
  about: 'A wavy crest of cool light with a short silver trail that sweeps across the canopy wiping its colours out.',
  params: { front: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float wob = 0.048 * sin(y * 4.2 + p_phase) + 0.015 * sin(y * 9.1 + p_phase * 1.7);
  float fx = p_front + wob;
  float d = x - fx;
  float trail = 0.10 + 0.025 * sin(y * 3.6 + p_phase * 2.1);
  float band = max(d - 0.034, -trail - d);
  band = max(band, abs(x) - 0.84);
  band = max(band, y - 0.80);
  band = max(band, -0.70 - y);
  float k = clamp((d + trail) / (trail + 0.034), 0.0, 1.0);
  vec3 rgb = mix(c0 * 0.82, c2, smoothstep(0.0, 0.45, k));
  rgb = mix(rgb, c1, smoothstep(0.55, 1.0, k));
  return vec4(rgb, fillw(band, 0.35));
}`,
});
