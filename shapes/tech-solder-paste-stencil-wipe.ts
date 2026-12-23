// Shapes for tech.solder-paste-stencil-wipe: a perforated stainless-steel PCB stencil plate and a tilted rubber
// squeegee pushing a rolling bead of glossy solder paste across it.
// Both animate with exact 2*pi periodicity in U * p_speed, stay strictly inside their quads, and convert to valid WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Brushed steel PCB stencil plate with a neat grid of laser-cut square apertures that pack smoothly with paste as
 * the squeegee sweeps across.
 * c0 = secondary brushed steel foil, c1 = primary packed solder paste inside squares, c2 = accent laser-cut rim sheen.
 */
export const stencilPlate = defineShape({
  name: 'stencil-plate',
  about: 'A brushed steel stencil plate with rows of square PCB apertures that pack cleanly as the squeegee sweeps past.',
  thin: '',
  params: {
    speed: 1,
    sheen: 1,
    cols: 6,
    solid: 0,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ph = U * 6.2831853 * p_speed + p_phase * 6.2831853;
  // Exact periodic squeegee x position in plate uv (-0.44 .. +0.44); matches opening handoff at U = 0.
  float bladeX = -0.44 * cos(ph);
  float dir = sin(ph) >= 0.0 ? 1.0 : -1.0;

  // Sleek horizontal steel foil slab well inside the quad (no quad-edge clipping).
  vec2 q = abs(uv - vec2(0.0, -0.04)) - vec2(0.72, 0.28);
  float dPlate = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.04;

  // Brushed horizontal metal grain & moving overhead workshop sheen tracking near the blade.
  float brush = 0.5 + 0.5 * sin(uv.y * 55.0 + uv.x * 3.0);
  float sheenBand = exp(-pow(abs((uv.x - bladeX * 0.85) / (0.22 + 0.14 * p_sheen)), 2.0));

  // Neat 2-row grid of square laser-cut stencil apertures inside [-0.62..0.62, -0.22..0.14].
  float cols = max(3.0, floor(p_cols + 0.5));
  float gx = (uv.x + 0.62) / 1.24 * cols;
  float gy = (uv.y + 0.22) / 0.36 * 2.0;
  float inGrid = step(0.0, gx) * step(gx, cols) * step(0.0, gy) * step(gy, 2.0);
  vec2 cell = abs(fract(vec2(gx, gy)) - 0.5);
  float dHole = max(cell.x, cell.y) - 0.28;
  float holeMask = inGrid * (1.0 - smoothstep(-0.04, 0.04, dHole));
  float holeRim = inGrid * (1.0 - smoothstep(0.0, 0.09, abs(dHole)));

  // Apertures behind the moving blade are packed smoothly with paste; those ahead show bright edge glint.
  float behind = dir >= 0.0 ? smoothstep(bladeX + 0.08, bladeX - 0.12, uv.x) : smoothstep(bladeX - 0.08, bladeX + 0.12, uv.x);
  float packedAmt = clamp(0.28 + 0.72 * behind, 0.0, 1.0);

  if (p_solid > 0.5) {
    float plate = fill(dPlate);
    float bevel = clamp(plate - fill(dPlate + 0.055), 0.0, 1.0) * step(-0.04, uv.y);
    vec3 foil = mix(c0, c2, bevel * 0.75 + step(0.7, sheenBand) * 0.22);
    vec3 holeCol = mix(c2, c1, step(0.45, packedAmt));
    vec3 col = mix(foil, holeCol, holeMask);
    col = mix(col, c2, holeRim * 0.55);
    return vec4(inked(col, dPlate), plate);
  }

  float quadSafe = (1.0 - smoothstep(0.82, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.99, abs(uv.y)));
  float plateA = (1.0 - smoothstep(-0.03, 0.06, dPlate));
  float topBevel = exp(-pow(abs((uv.y - 0.25) / 0.05), 2.0)) * plateA;
  vec3 foil = mix(c0, c2, clamp(sheenBand * 0.42 * p_sheen + topBevel * 0.55 + brush * 0.08, 0.0, 1.0));
  vec3 holeCol = mix(c2 * 0.9, c1, packedAmt);
  vec3 col = mix(foil, holeCol, holeMask * 0.92);
  col = mix(col, c2, clamp(holeRim * (0.35 + 0.55 * sheenBand) * p_sheen, 0.0, 1.0));
  float a = clamp(plateA * 0.9 * quadSafe, 0.0, 0.94);
  return vec4(col, a);
}`,
});

/**
 * Tilted rubber squeegee blade gliding across the stencil and pushing a rolling bead of solder paste in front of its
 * lower edge. The bead thickens as the blade slows near turnarounds, and thins to a flat dull smear as p_seat drops
 * from 1 to 0 when the blade lifts away on release.
 * c0 = primary rolling solder-paste bead & smear, c1 = secondary tilted squeegee blade, c2 = accent glossy paste sheen.
 */
export const squeegeeRidge = defineShape({
  name: 'squeegee-ridge',
  about: 'A forward-tilting squeegee blade pushing a rolling glossy bead of solder paste that thickens as it slows and thins on lift.',
  thin: '',
  params: {
    ridge: 1,
    speed: 1,
    sheen: 1,
    tilt: 1,
    seat: 1,
    solid: 0,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ph = U * 6.2831853 * p_speed + p_phase * 6.2831853;
  // Smooth periodic back-and-forth pass along x (-0.44 .. +0.44) so even max ridgeHeight stays inside the stencil.
  float bladeX = -0.44 * cos(ph);
  // Velocity along stroke (-1..1): peaks at centre, slows to 0 at turnarounds (held steady when p_speed == 0).
  float vel = p_speed > 0.5 ? sin(ph) : (sin(ph) >= 0.0 ? 0.25 : -0.25);
  float dir = vel >= 0.0 ? 1.0 : -1.0;
  float slow = 1.0 - abs(vel);

  // p_seat 1 = blade pressed onto stencil, 0 = lifted smoothly away while the paste bead flattens into a dull smear.
  float lift = clamp(1.0 - p_seat, 0.0, 1.0);
  float liftY = lift * 0.36;
  float baseY = -0.26;
  float contactY = baseY + liftY;

  // Local coordinates relative to the squeegee's lower contact edge.
  vec2 bp = uv - vec2(bladeX, contactY);
  // Squeegee tilts forward into the stroke direction (steeper with p_tilt, gentler when slowing).
  float slant = dir * (0.28 + 0.24 * p_tilt) * (0.55 + 0.45 * abs(vel));
  vec2 bq = vec2(bp.x - bp.y * slant, bp.y - 0.25);
  vec2 bd = abs(bq) - vec2(0.065, 0.24);
  float dBlade = length(max(bd, vec2(0.0))) + min(max(bd.x, bd.y), 0.0) - 0.025;
  // Metallic holder grip bar at the top of the rubber squeegee blade.
  vec2 hq = vec2(bp.x - 0.44 * slant, bp.y - 0.48);
  vec2 hd = abs(hq) - vec2(0.11, 0.065);
  float dHolder = length(max(hd, vec2(0.0))) + min(max(hd.x, hd.y), 0.0) - 0.02;
  float dTool = min(dBlade, dHolder);

  // Rolling bead of solder paste right in front of the leading edge: thickens when slowing, thins on blade lift.
  float thinOnLift = max(0.2, 1.0 - 0.8 * lift);
  float beadR = (0.115 + 0.075 * p_ridge) * (0.76 + 0.44 * slow) * thinOnLift;
  float beadX = bladeX + dir * (0.095 + beadR * 0.86);
  float beadY = baseY + beadR * (0.68 - 0.36 * lift);
  vec2 pq = (uv - vec2(beadX, beadY)) / vec2(beadR * (1.3 + 0.48 * lift), beadR * (0.88 * thinOnLift + 0.12));
  // Subtle rolling surface ripple inside the bead as it tumbles forward.
  float rollRipple = 0.065 * sin(pq.x * 5.2 - dir * ph * 2.0) * (1.0 - lift);
  float dBead = (length(pq) - 1.0 + rollRipple) * beadR;
  // Flat contact underside against the steel stencil.
  dBead = max(dBead, baseY - 0.025 - uv.y);

  // Thin trailing dull smear left behind the blade's edge.
  float smearLen = 0.36 + 0.22 * lift;
  float smearCx = bladeX - dir * (smearLen * 0.48);
  vec2 sq = abs(uv - vec2(smearCx, baseY + 0.01)) - vec2(smearLen * 0.5, 0.032 * (1.0 - 0.35 * lift));
  float dSmear = length(max(sq, vec2(0.0))) + min(max(sq.x, sq.y), 0.0) - 0.015;

  // Glossy specular sheen band hugging the top-front curve of the rolling paste bead (dulls as blade lifts).
  float sheenArc = exp(-pow(abs(length(pq - vec2(dir * 0.24, 0.38)) / (0.34 + 0.2 * p_sheen)), 2.0))
    * (1.0 - 0.75 * lift) * clamp(p_sheen * 0.85, 0.25, 1.4);
  // Crisp highlight along the squeegee's contact edge & metal holder.
  float edgeGlint = exp(-pow(length(bp - vec2(dir * 0.04, 0.04)) / 0.08, 2.0)) * (1.0 - 0.6 * lift);

  if (p_solid > 0.5) {
    float smearM = fill(dSmear);
    float beadM = fill(dBead);
    float toolM = fill(dTool);
    float holderM = fill(dHolder);
    float allD = min(min(dSmear, dBead), dTool);
    float a = clamp(max(max(smearM, beadM), toolM), 0.0, 1.0);
    // Layer order: dull smear -> rolling paste bead with specular sheen -> tilted squeegee blade on top.
    vec3 col = mix(c0, c1, 0.28);
    vec3 beadCol = mix(c0, c2, step(0.42, sheenArc));
    col = mix(col, beadCol, beadM);
    vec3 toolCol = mix(c1, c2, holderM * 0.7 + step(0.55, edgeGlint) * 0.5);
    col = mix(col, toolCol, toolM);
    return vec4(inked(col, allD), a);
  }

  float quadSafe = (1.0 - smoothstep(0.82, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.99, abs(uv.y)));
  float smearA = (1.0 - smoothstep(-0.02, 0.05, dSmear)) * (0.52 - 0.15 * lift);
  float beadA = (1.0 - smoothstep(-0.025, 0.045, dBead)) * 0.94;
  float toolA = (1.0 - smoothstep(-0.02, 0.035, dTool)) * 0.96;
  float holderA = (1.0 - smoothstep(-0.02, 0.03, dHolder));

  vec3 col = mix(c0, c1, 0.22);
  float a = smearA;
  vec3 beadCol = mix(c0, c2, clamp(sheenArc * 0.9, 0.0, 1.0));
  col = mix(col, beadCol, clamp(beadA / max(a + beadA, 0.001), 0.0, 1.0));
  a = max(a, beadA);
  vec3 toolCol = mix(c1, c2, clamp(holderA * 0.55 + edgeGlint * 0.65, 0.0, 1.0));
  col = mix(col, toolCol, clamp(toolA / max(a + toolA, 0.001), 0.0, 1.0));
  a = clamp(max(a, toolA) * quadSafe, 0.0, 0.96);
  return vec4(col, a);
}`,
});
