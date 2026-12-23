// Black fabric floor wave shapes: a 3D-shaded undulating black cloth sheet and its grounded floor shadow.
import { defineShape } from '../core/define.ts';

/**
 * Draped black silk/velvet fabric sheet lying on the floor with deep rolling wave folds, obsidian troughs,
 * crisp satin crest sheen, woven cloth grain and billowing fluttering hems.
 * c0 is the deep velvet trough colour (secondary), c1 is the rising cloth flank (primary),
 * c2 is the satin wave crest highlight & hem sheen (accent).
 */
export const fabricFloorSheet = defineShape({
  name: 'fabric-floor-sheet',
  about: 'A billowing black fabric sheet lying on the floor with deep travelling wave folds, velvet troughs and satin crest highlights; c0 troughs, c1 flanks, c2 crests.',
  params: { waves: 3, amp: 1, speed: 2, sheen: 1, recol: 0, solid: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  float ph = U * tau * p_speed + p_phase * tau;
  float kFreq = p_waves * 3.1415926;
  float ampClamped = clamp(p_amp, 0.25, 2.0);

  // Flowing S-curve drapery bow across the cloth depth so folds sweep organically like real fabric.
  float crossCurve = 0.24 * sin(uv.y * 2.8 + p_phase * tau) + 0.16 * uv.y * uv.y;
  float ang = uv.x * kFreq - ph + crossCurve * 2.2;
  // Secondary diagonal silk pinch fold travelling in exact phase sync (wraps cleanly over U in 0..1).
  float ang2 = uv.x * kFreq * 2.0 - ph * 2.0 + uv.y * 2.8 + p_phase * tau;

  // Rolling fabric heightfield and analytical slope for dramatic 3D silk/velvet lighting.
  float h = 0.74 * sin(ang) + 0.26 * sin(ang2);
  float dhdx = (0.74 * cos(ang) * kFreq + 0.26 * cos(ang2) * kFreq * 2.0) * 0.16 * ampClamped;
  float dCrossDy = 0.672 * cos(uv.y * 2.8 + p_phase * tau) + 0.32 * uv.y;
  float dhdy = (0.74 * cos(ang) * dCrossDy * 2.2 + 0.26 * cos(ang2) * 2.8) * 0.13 * ampClamped;

  // Fluid, scalloped fabric silhouette: raised crests visually lift upward (+y) and hems flutter softly.
  float hemScale = min(ampClamped, 1.55);
  float liftY = (0.068 * h + 0.024 * sin(uv.x * 4.8 - ph)) * hemScale;
  float billowX = (0.048 * sin(uv.y * 3.8 + ph) + 0.024 * h) * hemScale;
  // Gentle tapered drapery flare toward the front/back corners so the sheet feels draped, not boxy.
  float cornerPinch = 0.045 * (uv.y * uv.y);
  vec2 p = vec2(uv.x - billowX, uv.y - liftY);
  vec2 halfBox = vec2(0.83 - cornerPinch, 0.68);
  vec2 q = abs(p) - (halfBox - vec2(0.14));
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.14;

  float edgeMask = (1.0 - smoothstep(0.90, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.90, 0.99, abs(uv.y)));
  float bodyFill = fill(d) * edgeMask;
  float rimHalo = (1.0 - p_solid) * EDGE * 0.22 * halo(max(d, 0.0), 0.09) * edgeMask;
  float cover = max(bodyFill, rimHalo);
  if (cover <= 0.0005) return vec4(c0, 0.0);

  // Grazing directional silk/velvet lighting (scalar normal components avoid literal vec3s): flat cloth stays deep obsidian velvet; tilted wave slopes catch crisp satin sheen.
  float invN = inversesqrt(dhdx * dhdx + dhdy * dhdy + 1.0);
  float nx = -dhdx * invN;
  float ny = -dhdy * invN;
  float nz = invN;
  float dotL1 = nx * -0.7429 + ny * 0.3815 + nz * 0.5522;
  float dotL2 = nx * 0.7023 - ny * 0.2608 + nz * 0.6621;
  float dotH1 = nx * -0.4215 + ny * 0.2165 + nz * 0.8806;
  float ndl1 = clamp((dotL1 - 0.18) / 0.82, 0.0, 1.0);
  float ndl2 = clamp((dotL2 - 0.35) / 0.65, 0.0, 1.0);

  float sheenGain = clamp(p_sheen, 0.2, 2.0);
  // Tight, glossy satin specular highlight riding the rising wave slopes.
  float specRaw = pow(clamp(dotH1, 0.0, 1.0), 10.0) * (0.48 + 0.58 * sheenGain);
  float crest = smoothstep(0.18, 0.90, h);
  float valley = (1.0 - smoothstep(-0.78, 0.18, h));

  // Subtle silk twill micro-weave that distorts over the cloth billows.
  float weave = 0.5 + 0.5 * sin((p.x + p.y * 0.8) * 46.0 + h * 3.4) * sin((p.x - p.y * 0.8) * 46.0 - h * 2.2);
  float weaveBoost = (1.0 - p_solid) * 0.065 * (weave - 0.5);

  // Crisp stitched hem rim along the outer border so black fabric reads sharply on dark AND light floors.
  float hemRim = smoothstep(-0.095, -0.035, d) * (1.0 - smoothstep(-0.025, 0.0, d));

  // Flat themes (toon/pixel): 3 crisp cel drapery steps — deep obsidian trough, dark charcoal flank, gleaming crest.
  float flatMode = max(p_solid, step(EDGE, 0.2));
  float rawShade = clamp(ndl1 * 0.68 + ndl2 * 0.14 + crest * 0.24 + weaveBoost, 0.0, 1.0);
  float celShade = smoothstep(0.36, 0.42, rawShade) * 0.50 + smoothstep(0.70, 0.76, rawShade) * 0.50;
  float shade = mix(rawShade, celShade, flatMode);
  float spec = mix(specRaw, smoothstep(0.32, 0.40, specRaw) * 0.92, flatMode);

  // Default (p_recol = 0): rich obsidian-black velvet cloth with moody dark flanks and crisp satin sheen crests.
  // Recoloured (p_recol = 1): full vivid fabric palette so 1-colour and 3-colour game recolours shine cleanly.
  float troughScale = mix(0.08, 0.34, p_recol) + mix(0.08, 0.22, p_recol) * (1.0 - valley);
  float flankScale = mix(0.28, 0.92, p_recol);
  float crestScale = mix(0.78, 1.0, p_recol) * clamp(0.72 + 0.28 * sheenGain, 0.62, 1.15);

  vec3 troughCol = c0 * troughScale;
  vec3 flankCol = c1 * flankScale;
  vec3 crestCol = c2 * crestScale;

  // Keep deep black velvet dominant (~60-70%) by default, widening colour spread when recoloured.
  float midLow = mix(0.32, 0.18, p_recol);
  float midHigh = mix(0.72, 0.58, p_recol);
  float midMix = smoothstep(midLow, midHigh, shade);
  float crestMix = clamp(spec * 0.94 + crest * smoothstep(0.56, 0.94, shade) * 0.64 + hemRim * 0.52, 0.0, 1.0);

  vec3 fabricCol = mix(troughCol, flankCol, midMix);
  fabricCol = mix(fabricCol, crestCol, crestMix);

  vec3 filledCol = inked(fabricCol, d);
  vec3 glowCol = mix(c1 * mix(0.45, 0.9, p_recol), c2 * mix(0.75, 1.0, p_recol), 0.55);
  vec3 rgb = mix(glowCol, filledCol, clamp(bodyFill / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Grounded contact shadow cast onto the floor under the billowing fabric sheet.
 * Shifts subtly beneath raised crests to anchor the cloth to the ground plane.
 * c0 is shadow core (secondary), c1 is penumbra (primary), c2 is outer wave edge (accent).
 */
export const fabricFloorShadow = defineShape({
  name: 'fabric-floor-shadow',
  about: 'A grounded undulating floor contact shadow beneath a waving fabric sheet; c0 shadow core, c1 penumbra, c2 outer rim.',
  params: { waves: 3, amp: 1, speed: 2, recol: 0, solid: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  float ph = U * tau * p_speed + p_phase * tau;
  float kFreq = p_waves * 3.1415926;

  float h = sin(uv.x * kFreq - ph + 0.35);
  float hemScale = min(clamp(p_amp, 0.25, 2.0), 1.55);
  float ripY = 0.052 * h * hemScale;
  float ripX = 0.040 * sin(uv.y * 3.8 + ph + 0.25) * hemScale;
  vec2 p = vec2(uv.x - ripX, uv.y - ripY);

  vec2 halfBox = vec2(0.84, 0.70);
  vec2 q = abs(p) - (halfBox - vec2(0.16));
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.16;

  float edgeMask = (1.0 - smoothstep(0.90, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.90, 0.99, abs(uv.y)));
  float bodyFill = fill(d) * edgeMask;
  float penumbra = (1.0 - p_solid) * EDGE * 0.36 * halo(max(d, 0.0), 0.12) * edgeMask;
  float cover = max(bodyFill, penumbra);
  if (cover <= 0.0005) return vec4(c0, 0.0);

  float rim = smoothstep(-0.20, -0.02, d);
  float waveBand = 0.5 + 0.5 * h;
  float darkCore = mix(0.08, 0.44, p_recol);
  float darkRim = mix(0.18, 0.68, p_recol);
  float accentRim = mix(0.28, 0.78, p_recol);

  vec3 col = mix(c0 * darkCore, c1 * darkRim, rim * 0.70);
  col = mix(col, c2 * accentRim, rim * waveBand * 0.45);

  // Skip heavy ink outline on the flat shadow itself so it stays a clean cast ground shadow behind the cloth.
  vec3 rgb = mix(c1 * darkRim, col, clamp(bodyFill / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
