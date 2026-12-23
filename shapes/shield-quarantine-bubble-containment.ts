// Shapes for shield.quarantine-bubble-containment (Quarantine Amber Seam Pulse).
// All shapes are pure SDF GLSL ES 3.00 written to convert cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * A foreshortened octagonal cyberspace coordinate grid floor pad that pulses from its centre
 * whenever an upward quarantine seam pulse launches from the base.
 * c0: lit coordinate grid lines and perimeter track; c1: void floor tint; c2: launch pulse and seal collar.
 */
export const quarantineGridFloor = defineShape({
  name: 'quarantine-grid-floor',
  about: 'A foreshortened octagonal cyberspace grid floor pad pulsing under a quarantine bubble.',
  params: { open: 1, density: 6, cycles: 1, depth: 1 },
  thin: '',
  glsl: `float octSdf(vec2 p, float r) {
  vec2 a = abs(p);
  return max(max(a.x, a.y), (a.x + a.y) * 0.70710678) - r;
}

vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0);
  if (open < mix(0.02, 0.14, hard)) return vec4(0.0);

  // Round octagonal pad comfortably inside 0.72 of the quad so soft glow never clips the border; the host's
  // ground plane lays it flat in space while the flat view shows it from above.
  float sc = open * 0.72;
  vec2 e = uv / sc;
  float dOct = octSdf(e, 1.0) * sc;
  float bodyA = fillw(dOct, 0.36);
  float softHalo = EDGE * 0.32 * halo(max(dOct, 0.0), 0.09 * open);
  float a = max(bodyA, softHalo);
  if (a < 0.002) return vec4(0.0);

  // Seamless periodic upward launch wave over U using integer cycles.
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float ph = fract(U * cyc);
  float launchWave = exp(-pow(abs((length(e) - ph * 1.15) / 0.18), 2.0)) * (1.0 - smoothstep(0.55, 0.95, ph));

  // Crisp cyberspace orthogonal coordinate grid inside the floor pad.
  float dens = max(3.0, floor(p_density + 0.5));
  vec2 gp = abs(fract(e * dens * 0.5 + 0.5) - 0.5);
  float lineW = mix(0.068, 0.10, hard);
  float gx = smoothstep(lineW, lineW * 0.25, gp.x);
  float gy = smoothstep(lineW, lineW * 0.25, gp.y);
  float gridLine = max(gx, gy);

  // Inner circular seal collar where the containment bubble locks into the grid.
  float sealRing = (1.0 - smoothstep(0.015, 0.085, abs(length(e) - 0.64)));
  // Outer octagonal hazard perimeter rim.
  float outerRim = (1.0 - smoothstep(0.012, 0.085, abs(octSdf(e, 0.96))));

  float padAlpha = mix(clamp(0.28 + 0.28 * p_depth * 0.5 + 0.66 * gridLine + 0.80 * max(sealRing, outerRim), 0.0, 1.0), 1.0, hard);
  float finalA = max(bodyA * padAlpha, softHalo);

  vec3 baseCol = mix(c1, c0, clamp(0.20 + 0.68 * gridLine + 0.58 * outerRim, 0.0, 1.0));
  float highlight = clamp(sealRing * (0.68 + 0.32 * launchWave) + launchWave * (0.48 + 0.45 * gridLine), 0.0, 1.0);
  float hiBand = mix(highlight, step(0.40, highlight), hard);
  vec3 col = mix(baseCol, c2, hiBand * 0.90);

  float inkD = dOct * 1.3;
  vec3 finalRgb = mix(c0, inked(col, inkD), (bodyA * padAlpha) / max(finalA, 1e-4));
  return vec4(finalRgb, finalA);
}`,
});

/**
 * A translucent cyberspace quarantine bubble resting on a sealed base collar:
 * features latitude/longitude wireframe arcs, a thin warning seam line running around its perimeter,
 * and a slow warning pulse climbing from base to crown that flares brightly on boundary tests.
 * Shrinks cleanly down toward its base seal collar on release so it never floats off the grid pad.
 * c0: glowing perimeter seam and wireframe; c1: translucent interior warning tint; c2: rising pulse crest and test flares.
 */
export const quarantineDomeShell = defineShape({
  name: 'quarantine-dome-shell',
  about: 'A translucent quarantine containment bubble with cyberspace ribs and an upward-pulsing warning seam.',
  params: { open: 1, seam: 1, depth: 1, cycles: 1, density: 6, probe: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0);
  if (open < mix(0.02, 0.14, hard)) return vec4(0.0);

  // Anchor shrink toward the bottom seal collar (-0.459 in uv) so the dome collapses down onto the grid pad!
  float baseY = -0.4588;
  vec2 anchored = vec2(uv.x, (uv.y - baseY) / max(open, 0.01) + baseY);
  vec2 pUv = vec2(uv.x / max(open, 0.01), anchored.y);

  // Keep sphere well inside 0.74 of the quad so outer seam glow never clips against quad borders.
  float rad = 0.74;
  float r = length(pUv);
  float nr = r / rad;

  // Flattened quarantine seal base at y = -0.62 * rad (-0.4588) so the dome seats onto the cyberspace grid pad.
  float baseCut = (-0.62 * rad) - pUv.y;
  float dSphere = r - rad;
  float dDome = max(dSphere, baseCut) * open;

  float bodyA = fillw(dDome, 0.32);
  float seamW = (0.044 + 0.036 * p_seam) * open;
  float seamMask = stroke(dDome, max(seamW * 0.5, 0.75 * PIXEL));

  // Seamless upward pulse climbing from base (-0.62) to crown (+1.0) over U using integer cycles.
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float ph = fract(U * cyc);
  float hNorm = clamp((pUv.y / rad + 0.62) / 1.62, 0.0, 1.0);
  float wavePos = ph * 1.24 - 0.12;
  float upwardPulse = exp(-pow(abs((hNorm - wavePos) / 0.16), 2.0));
  // Thin curved scan-ring line riding the upward wave in flat themes (keeps dome hollow & crisp!).
  float scanRing = (1.0 - smoothstep(0.012, 0.055, abs(hNorm - wavePos)));

  // Localized boundary-test flare spots brightening the seam when tested by the rogue tenant.
  float testAng1 = 0.55 + PLAY * 1.1;
  float testAng2 = 2.45 - PLAY * 0.85;
  vec2 tp1 = vec2(cos(testAng1), sin(testAng1)) * rad;
  vec2 tp2 = vec2(cos(testAng2), sin(testAng2)) * rad;
  float tBeat1 = pow(max(0.0, sin(ph * 3.14159265)), 3.0);
  float tBeat2 = pow(max(0.0, sin(fract(ph + 0.5) * 3.14159265)), 3.0);
  float testFlare = (exp(-length(pUv - tp1) / 0.24) * tBeat1
    + exp(-length(pUv - tp2) / 0.24) * tBeat2) * clamp(p_probe, 0.0, 1.8);

  // Soft outer aura scaled by EDGE and seam width + rising pulse.
  float glowR = (0.11 + 0.045 * p_seam) * open;
  float softHalo = EDGE * (0.36 + 0.24 * upwardPulse + 0.20 * testFlare) * halo(max(dDome, 0.0), glowR);

  // Spherical cyberspace latitude & longitude wireframe projection inside the dome.
  vec2 nq = pUv / rad;
  float z = sqrt(max(0.001, 1.0 - min(dot(nq, nq), 0.999)));
  float lon = atan(nq.x, z) / 3.14159265;
  float lat = asin(clamp(nq.y, -0.999, 0.999)) / 1.5707963;
  float ribN = max(3.0, floor(p_density * 0.6 + 0.5));
  float ribLon = (1.0 - smoothstep(0.018, 0.065, abs(fract(lon * ribN + 0.5) - 0.5)));
  float ribLat = (1.0 - smoothstep(0.020, 0.075, abs(fract(lat * ribN * 0.65 + 0.5) - 0.5)));
  float wire = max(ribLon, ribLat) * (1.0 - smoothstep(0.90, 1.02, nr));

  // Translucent fresnel glass shell: clear centre, richer amberDepth warning rim & bottom seal glow.
  float fresnel = pow(clamp(nr, 0.0, 1.0), 2.1);
  float baseBand = smoothstep(0.14 + 0.14 * p_depth, 0.0, hNorm);
  float softFillAlpha = clamp(0.15 * p_depth + 0.46 * fresnel * (0.62 + 0.38 * p_depth) + 0.30 * wire + 0.36 * upwardPulse * (0.35 + 0.65 * fresnel) + baseBand * 0.38, 0.0, 0.96);

  // Flat themes: keep the interior hollow and transparent! Draw crisp solid perimeter seam, solid cyberspace ribs,
  // thin rising curved scan-ring, and amberDepth-scaled inner rim & base seal band (no solid opaque mid-block!).
  float flatRim = step(0.90 - 0.12 * clamp(p_depth, 0.2, 1.8), nr);
  float flatBase = step(hNorm, 0.04 + 0.11 * clamp(p_depth, 0.2, 1.8));
  float flatMask = step(0.15, max(seamMask, max(wire, max(scanRing, max(flatRim, flatBase)))));
  float shellA = mix(max(bodyA * softFillAlpha, seamMask), bodyA * flatMask, hard);
  float a = max(shellA, softHalo);
  if (a < 0.002) return vec4(0.0);

  // Colour architecture across all themes & recolours:
  // - Interior tint & base containment collar: c1 (secondary)
  // - Cyberspace wireframe & steady warning seam: c0 (primary)
  // - Rising upward scan-ring, illuminated seam wave & boundary-test flares: c2 (accent)
  vec3 shellCol = mix(c1, c0, clamp(0.24 + 0.56 * fresnel + 0.52 * wire + 0.72 * seamMask - 0.35 * flatBase * hard, 0.0, 1.0));
  float pulseAccent = clamp(upwardPulse * (0.45 + 0.55 * max(seamMask, wire)) + scanRing * 0.95 + testFlare * 0.95 + baseBand * 0.35, 0.0, 1.0);
  float accentBand = mix(pulseAccent, step(0.45, pulseAccent), hard);
  vec3 col = mix(shellCol, c2, accentBand * 0.92);

  // Specular curved glass glint near upper-left shoulder (soft themes).
  float glint = (1.0 - smoothstep(0.04, 0.24, length(nq - vec2(-0.36, 0.40)))) * (1.0 - hard);
  col = mix(col, c2, glint * 0.55);

  float inkD = dDome * 1.35;
  vec3 finalRgb = mix(c0, inked(col, inkD), shellA / max(a, 1e-4));
  return vec4(finalRgb, a);
}`,
});

/**
 * A crisp cyberspace boundary-test probe flare: a small diamond core with curved impact chevrons
 * pulsing where the rogue tenant tests the containment bubble seam.
 * c0: bright impact chevron; c1: hot test core; c2: outer warning arc.
 */
export const quarantineProbeFlare = defineShape({
  name: 'quarantine-probe-flare',
  about: 'A cyberspace diamond and impact chevron flare marking a boundary test on the containment seam.',
  params: { open: 1, pulse: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0) * clamp(p_pulse, 0.0, 1.5);
  if (open < mix(0.03, 0.16, hard)) return vec4(0.0);

  vec2 q = uv / max(open * 0.70, 0.02);
  // Crisp diamond core.
  float dDia = (abs(q.x) + abs(q.y)) * 0.70710678 - 0.34;
  // Concentric curved shock ring hugging the test contact point.
  float dRing = abs(length(q) - 0.68) - 0.085;
  float dAll = min(dDia, dRing) * open * 0.70;

  float bodyA = fillw(dAll, 0.25);
  float softHalo = EDGE * 0.48 * halo(max(dAll, 0.0), 0.16 * open);
  float a = max(bodyA, softHalo);
  if (a < 0.002) return vec4(0.0);

  float isCore = (1.0 - smoothstep(-0.05, 0.05, dDia));
  vec3 col = mix(c2, mix(c0, c1, isCore), (1.0 - smoothstep(-0.02, 0.08, min(dDia, dRing))));
  float inkD = dAll * 1.4;
  vec3 finalRgb = mix(c0, inked(col, inkD), bodyA / max(a, 1e-4));
  return vec4(finalRgb, a);
}`,
});
