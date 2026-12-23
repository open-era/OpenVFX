// Shapes for rotating warning and alarm lamps: a sweeping volumetric/cel light beam (`alarmBeam`), a mounted beacon
// dome with an internal rotating reflector and protective cage (`alarmDome`), and a segmented floor hazard stencil
// (`alarmPad`) that brightens as the beam sweeps across it. All turn by `spin` whole turns per layer period (read
// from U) plus `turn` and `phase`, so loops are seamless and `close.p.turn` smoothly winds the rotor down on stop().
import { defineShape } from '../core/define.ts';

/**
 * Rotating light beam(s) sweeping from the origin. On soft themes (`EDGE > 0.2`) it renders a volumetric searchlight
 * cone with a hot inner axis (`c1`), saturated main beam (`c0`) and a sweeping atmospheric wash (`c2`). On flat
 * themes (`EDGE <= 0.2`) it draws one sleek solid conical light wedge with cel-shaded core/trailing bands and a
 * crisp swept speed arc, avoiding semi-transparent ghosts or pixel-art checker dithering.
 */
export const alarmBeam = defineShape({
  name: 'alarm-beam',
  about:
    'Sweeping rotating light beam(s) radiating from a central lamp: c0 main cone, c1 hot inner axis, c2 trailing wash. ' +
    'Turn with spin (whole turns per period), turn (for wind-down) and phase.',
  params: {
    /** Number of evenly spaced sweeping beams (1..3, rounded to a whole number). */
    beams: 1,
    /** Half-angle of each light cone in radians. */
    spread: 0.48,
    /** Whole turns per layer period, read from U. */
    spin: 1,
    /** Extra turn offset in turns; keep at 1 on a standing loop so close.p.turn can decelerate it smoothly. */
    turn: 0,
    /** Constant per-play starting angle in turns. */
    phase: 0,
    /** Radius where the beam starts inside the lamp dome, as a fraction of the quad half-size. */
    inner: 0.1,
    /** Outer reach of the beam inside the quad (keep <= 0.94 so soft falloff never clips the quad edge). */
    reach: 0.94,
    /** Strength of the trailing sweep wash (soft) or swept motion arc (flat), 0..1. */
    trail: 0.72,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6);
  float count = max(1.0, floor(p_beams + 0.5));
  float sector = 6.2831853 / count;
  float rot = 6.2831853 * (p_spin * U + p_turn + p_phase);
  // Signed angular distance to the nearest beam axis, wrapped cleanly to [-sector/2, +sector/2].
  float rel = mod(ang - rot + sector * 0.5, sector) - sector * 0.5;
  float dirSign = p_spin < 0.0 ? -1.0 : 1.0;
  // Positive behind the sweeping beam (trailing side).
  float lag = -rel * dirSign;

  // Keep multi-beam modes clearly separated with dark gaps between cones.
  float halfAng = min(p_spread, sector * 0.37);
  float span = max(p_reach - p_inner, 0.08);
  float rn = clamp((r - p_inner) / span, 0.0, 1.0);

  // ---- Soft-light volumetric searchlight (neon and soft generated styles)
  // Smooth falloff reaches 0 cleanly before r = p_reach (<= 0.94) so the quad edge never clips.
  float radialSoft = smoothstep(p_inner * 0.5, p_inner * 1.25, r) * pow(clamp(1.0 - rn, 0.0, 1.0), 0.95);
  float coneAngle = halfAng * (0.64 + 0.52 * rn);
  float coneSoft = smoothstep(coneAngle * 1.42, coneAngle * 0.16, abs(rel)) * radialSoft;
  float spineSoft = smoothstep(coneAngle * 0.58, 0.0, abs(rel)) * smoothstep(p_inner * 0.45, p_inner * 1.15, r)
    * pow(clamp(1.0 - (r - p_inner) / max(span * 0.86, 0.06), 0.0, 1.0), 1.05);
  // Wide sweeping atmospheric wash in c2 trailing behind the beam and bordering its cone.
  float lagSpan = min(sector * 0.49, halfAng * (1.48 + p_trail * 1.65));
  float washLag = smoothstep(-halfAng * 0.25, halfAng * 0.45, lag) * smoothstep(lagSpan, halfAng * 0.2, lag);
  float fringeSoft = smoothstep(coneAngle * 1.85, coneAngle * 0.72, abs(rel)) * smoothstep(coneAngle * 0.22, coneAngle * 0.92, abs(rel));
  float washSoft = max(washLag * 0.86 * p_trail, fringeSoft * 0.65) * radialSoft;
  float softA = clamp(max(coneSoft * 0.98, washSoft), 0.0, 1.0);
  vec3 softCol = mix(c2, c0, clamp(coneSoft / max(softA, 0.001), 0.0, 1.0));
  softCol = mix(softCol, c1, clamp(spineSoft * 0.82, 0.0, 1.0));

  // ---- Crisp hard-edged searchlight (toon, pixel and flat generated styles: solid alpha, zero ghosting)
  float reachCrisp = p_reach * 0.96;
  // One unified conical beam silhouette: flares cleanly from the lamp housing out to a curved searchlight rim.
  float flareAng = halfAng * (0.48 + 0.56 * smoothstep(p_inner, reachCrisp, r));
  float dArc = (abs(rel) - flareAng) * max(r, 0.14);
  float dRad = max(p_inner * 0.8 - r, r - reachCrisp);
  float dCone = max(dArc, dRad);

  // Hot inner core cone (c1) centred along the leading axis of the beam.
  float dCoreArc = (abs(rel + dirSign * flareAng * 0.08) - flareAng * 0.36) * max(r, 0.14);
  float dCore = max(dCoreArc, max(p_inner * 0.75 - r, r - (p_inner + span * 0.78)));

  // Cel-shaded trailing-side band inside the cone (c2), giving strong c2 visibility without breaking the silhouette.
  float bandMask = step(flareAng * 0.28, lag);

  // Sleek detached swept motion-arc streaking behind the outer beam edge in c2 (only when trail > 0.15).
  float arcR = p_inner + span * 0.82;
  float arcW = max(0.074, PIXEL * 1.5);
  float arcStart = flareAng * 1.12;
  float arcEnd = min(sector * 0.44, flareAng + halfAng * (0.35 + 0.75 * p_trail));
  float arcMid = 0.5 * (arcStart + arcEnd);
  float arcHalf = max(0.01, 0.5 * (arcEnd - arcStart));
  float dMotionArc = max(abs(r - arcR) - arcW * 0.5, (abs(lag - arcMid) - arcHalf) * arcR);
  float hasTrail = step(0.15, p_trail);
  float dUnion = hasTrail > 0.5 ? min(dCone, dMotionArc) : dCone;

  float crispA = fill(dUnion);
  float coneMask = fill(dCone);
  float coreMask = fill(dCore);
  vec3 coneCol = mix(c0, c2, bandMask * 0.92);
  coneCol = mix(coneCol, c1, coreMask);
  vec3 crispCol = mix(c2, coneCol, coneMask);
  // Scale ink distance on the narrow motion-arc so toon's outline stays a crisp sliver around its c2 fill.
  float inkArc = dMotionArc * max(1.0, 0.1 / max(arcW * 0.5, 1e-4));
  float inkD = hasTrail > 0.5 ? min(dCone, inkArc) : dCone;
  crispCol = inked(crispCol, inkD);

  float isCrisp = 1.0 - smoothstep(0.15, 0.25, EDGE);
  return vec4(mix(softCol, crispCol, isCrisp), mix(softA, crispA, isCrisp));
}`,
});

/**
 * Central mounted alarm lamp dome: outer hazard bezel collar (`c2`), glowing glass dome (`c0`), rotating internal
 * parabolic reflector highlight (`c1`), and protective guard cage ribs. Soft themes add a warm bloom halo outside the
 * bezel; flat themes draw a crisp inked/pixelated solid dome.
 */
export const alarmDome = defineShape({
  name: 'alarm-dome',
  about:
    'A mounted circular alarm lamp: c2 outer bezel and guard cage, c0 glowing dome, c1 rotating internal reflector.',
  params: {
    /** Outer bezel radius as a share of the quad half-size (keep <= 0.72 so soft bloom stays inside the quad). */
    radius: 0.66,
    /** Number of protective guard cage bars across the dome (0 for smooth glass, 3..6 for industrial ribs). */
    cage: 4,
    /** Whole turns per layer period, matching alarmBeam. */
    spin: 1,
    /** Extra turn offset in turns, matching alarmBeam for wind-down. */
    turn: 0,
    /** Constant per-play starting angle in turns, matching alarmBeam. */
    phase: 0,
    /** Glow/brightness level 0..1. */
    level: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6);
  float rot = 6.2831853 * (p_spin * U + p_turn + p_phase);
  vec2 dir = vec2(cos(rot), sin(rot));

  float outerR = p_radius;
  float domeR = p_radius * 0.72;
  float dOuter = r - outerR;
  float dDome = r - domeR;

  // Rotating internal reflector hotspot offset along the sweeping beam direction.
  vec2 spotPos = dir * (domeR * 0.28);
  float dSpot = length(uv - spotPos) - domeR * 0.4;

  // Protective radial guard cage bars across the bezel and dome rim.
  float ribs = floor(p_cage + 0.5);
  float hasCage = step(0.5, ribs);
  float ribStep = 6.2831853 / max(ribs, 1.0);
  float ribAng = abs(mod(ang + ribStep * 0.5, ribStep) - ribStep * 0.5);
  float ribW = max(p_radius * 0.09, PIXEL * 1.0);
  float dRib = max(ribAng * max(r, 0.05) - ribW * 0.5, max(domeR * 0.36 - r, r - outerR * 0.96));
  float cageMask = hasCage * fillw(dRib, 0.16);

  // Bezel collar (c2), glass dome (c0) and hot spinning reflector (c1).
  float bodyA = fill(dOuter);
  float domeMask = fillw(dDome, 0.2);
  float spotSoft = smoothstep(domeR * 0.7, 0.0, length(uv - spotPos));
  float spotCrisp = fillw(dSpot, 0.18);
  float isCrisp = 1.0 - smoothstep(0.15, 0.25, EDGE);
  float spotMask = mix(spotSoft, spotCrisp, isCrisp) * domeMask;

  // Clean bright bezel collar in c2 so yellow/gold bezels stay vivid while framing the glowing glass dome.
  vec3 bezelCol = c2 * (0.86 + 0.14 * smoothstep(domeR, outerR, r));
  vec3 domeCol = mix(c0 * (0.86 + 0.14 * p_level), c1, clamp(spotMask * (0.75 + 0.25 * p_level), 0.0, 1.0));
  vec3 bodyCol = mix(bezelCol, domeCol, domeMask);
  bodyCol = mix(bodyCol, c2 * 0.74, cageMask * 0.88);
  bodyCol = inked(bodyCol, dOuter);

  // Soft outer bloom on glowing themes only; smoothly cut before quad border (r = 0.96).
  float edgeFade = 1.0 - smoothstep(0.84, 0.97, r);
  float bloom = EDGE * 0.72 * p_level * halo(max(dOuter, 0.0), 0.25) * edgeFade;
  float alpha = max(bodyA, bloom);
  vec3 outCol = mix(c0, bodyCol, clamp(bodyA / max(alpha, 0.001), 0.0, 1.0));
  return vec4(outCol, alpha);
}`,
});

/**
 * Segmented industrial hazard pad on the floor around the alarm lamp (draw with `space: 'ground'`). Four curved
 * caution brackets brighten as the rotating beam sweeps across each quadrant. Uses `c0` for the brackets and `c1`
 * for the illuminated flash when swept over; `c2` is unused so `color3` can register a role if needed.
 */
export const alarmPad = defineShape({
  name: 'alarm-pad',
  about:
    'Four segmented hazard floor brackets around a rotating alarm lamp: c0 caution arcs, c1 highlight where the sweeping beam passes.',
  params: {
    /** Bracket arc radius as a fraction of quad half-size. */
    radius: 0.74,
    /** Bracket stroke width as a fraction of quad half-size. */
    width: 0.08,
    /** Number of segmented brackets around the circle (default 4). */
    segments: 4,
    /** Whole turns of the sweeping beam per period, read from U. */
    spin: 1,
    /** Extra turn offset, matching alarmBeam. */
    turn: 0,
    /** Constant per-play starting angle in turns, matching alarmBeam. */
    phase: 0,
    /** Number of beams illuminating the brackets (1..3). */
    beams: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6);
  float segs = max(2.0, floor(p_segments + 0.5));
  float cell = 6.2831853 / segs;
  // Offset by half a cell so 4 brackets sit cleanly at the 4 diagonal corners.
  float segAng = abs(mod(ang + cell * 0.25, cell) - cell * 0.5);
  float halfArc = cell * 0.31;

  float w = max(p_width, PIXEL * 1.35);
  float dRad = abs(r - p_radius) - w * 0.5;
  float dAng = (segAng - halfArc) * max(p_radius, 0.2);
  float d = max(dRad, dAng);

  // Measure proximity to the sweeping beam(s) so each bracket lights up as the beam passes over it.
  float bCount = max(1.0, floor(p_beams + 0.5));
  float bSector = 6.2831853 / bCount;
  float rot = 6.2831853 * (p_spin * U + p_turn + p_phase);
  float bRel = abs(mod(ang - rot + bSector * 0.5, bSector) - bSector * 0.5);
  float lit = (1.0 - smoothstep(0.15, 0.95, bRel));

  float body = fill(d);
  float edgeFade = 1.0 - smoothstep(0.88, 0.98, r);
  float bloom = EDGE * 0.52 * (0.45 + 0.55 * lit) * halo(max(d, 0.0), w * 1.6 + 0.04) * edgeFade;
  float alpha = max(body, bloom);

  vec3 col = mix(c0 * (0.78 + 0.22 * lit), c1, lit * 0.52);
  float inkD = d * max(1.0, 0.09 / max(w * 0.5, 1e-4));
  vec3 bodyCol = inked(col, inkD);
  vec3 outCol = mix(c0, bodyCol, clamp(body / max(alpha, 0.001), 0.0, 1.0));
  return vec4(outCol, alpha);
}`,
});
