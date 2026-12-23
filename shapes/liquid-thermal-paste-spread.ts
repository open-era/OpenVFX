// Bespoke processor chip die, syringe nozzle tip, and viscous rounding/settling paste bead shapes for liquid.thermal-paste-spread.
import { defineShape } from '../core/define.ts';

/**
 * Small square processor chip / integrated heat-spreader with bevelled corners, an inner metallic lid step,
 * edge contact pads, and a pin-1 corner triangle marker. Keeps all geometry inside uv [-0.84, 0.84].
 */
export const chipDie = defineShape({
  name: 'chip-die',
  about: 'A small bevelled square processor chip die with an inner heat-spreader step and pin-1 corner mark.',
  params: {
    half: 0.72,
    bevel: 0.08,
    rim: 0.055,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(p_half - p_bevel);
  float dOuter = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_bevel;

  float innerHalf = p_half * 0.76;
  vec2 qi = abs(uv) - vec2(innerHalf - p_bevel * 0.6);
  float dInner = length(max(qi, 0.0)) + min(max(qi.x, qi.y), 0.0) - p_bevel * 0.6;

  // Pin-1 triangle mark in the bottom-left corner of the heat-spreader.
  vec2 corner = uv + vec2(p_half * 0.65, p_half * 0.65);
  float dPin = max(max(-corner.x, -corner.y), (corner.x + corner.y) * 0.7071 - 0.12);

  // Subtle side contact pads around the outer substrate border.
  float edgeBand = step(0.0, dInner) * step(dOuter, 0.0);
  float ticks = step(0.32, abs(sin(uv.x * 20.0))) * step(0.32, abs(sin(uv.y * 20.0)));

  float a = fill(dOuter);
  if (EDGE > 0.2) {
    a = max(a, EDGE * 0.22 * halo(max(dOuter, 0.0), 0.065));
  }

  float innerRim = stroke(dInner, p_rim * 0.55);
  float pinMask = fillw(dPin, 0.15);
  float shade = clamp(0.55 - (uv.x * 0.22 + uv.y * 0.28), 0.2, 0.85);

  // Deeper recessed metallic substrate so the brighter paste bead stands out crisply against the square chip.
  vec3 deepSub = c0 * (0.48 + 0.2 * shade);
  vec3 padCol = mix(deepSub, c2, 0.42 * edgeBand * ticks);
  vec3 lidCol = mix(padCol, c0 * (0.64 + 0.18 * shade), step(dInner, 0.0));
  vec3 rimCol = mix(lidCol, c1, 0.85 * innerRim);
  vec3 col = mix(rimCol, c2, 0.92 * pinMask);

  return vec4(inked(col, dOuter), a);
}`,
});

/**
 * Thin tapered plastic syringe nozzle tip entering from above, with a collar flange and extruded tip meniscus.
 * Oriented pointing downward (-y) with the nozzle exit near uv.y = -0.70 so nothing clips the quad border.
 */
export const syringeNozzle = defineShape({
  name: 'syringe-nozzle',
  about: 'A thin tapered plastic syringe nozzle tip pointing downward with a collar band and tip meniscus.',
  params: {
    tipWidth: 0.11,
    topWidth: 0.29,
    drip: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Nozzle shaft spans y from -0.70 (tip) to +0.70 (upper barrel).
  float t = clamp((uv.y + 0.70) / 1.40, 0.0, 1.0);
  float halfW = mix(p_tipWidth, p_topWidth, t * t * 0.5 + t * 0.5);
  float dSide = abs(uv.x) - halfW;
  float dCap = max(uv.y - 0.70, -0.70 - uv.y);
  float dTube = max(dSide, dCap);

  // Flange collar ring near the upper third of the syringe tip.
  vec2 qc = abs(uv - vec2(0.0, 0.42)) - vec2(p_topWidth * 1.35, 0.085);
  float dCollar = length(max(qc, 0.0)) + min(max(qc.x, qc.y), 0.0) - 0.025;

  // Small extruded paste meniscus clinging to the nozzle exit while squeezing.
  float menR = p_tipWidth * (0.65 + 0.65 * p_drip);
  float dMeniscus = p_drip > 0.02 ? (length(uv - vec2(0.0, -0.72 - 0.04 * p_drip)) - menR) : 10.0;

  float dBody = min(dTube, dCollar);
  float d = min(dBody, dMeniscus);
  float a = fill(d);
  if (EDGE > 0.2) {
    a = max(a, EDGE * 0.26 * halo(max(d, 0.0), 0.06));
  }

  // Cylindrical specular highlight running along the left side of the tapered plastic tip.
  float cylLight = exp(-pow(abs((uv.x + halfW * 0.35) / max(halfW * 0.46, 0.02)), 2.0));
  vec3 barrelCol = mix(c1, c0, 0.42 + 0.58 * cylLight);
  float collarPick = step(dCollar, dTube);
  vec3 tipCol = mix(barrelCol, c2, 0.65 * collarPick + 0.32 * cylLight * (1.0 - collarPick));
  float menPick = step(dMeniscus, dBody);
  vec3 col = mix(tipCol, mix(c0, c2, 0.4), menPick);

  return vec4(inked(col, d), a);
}`,
});

/**
 * Viscous bead of thermal paste that extrudes, rounds up into a glossy dome with a curved crescent highlight,
 * and settles flat under its own weight with gentle organic viscous creep.
 */
export const pasteBead = defineShape({
  name: 'paste-bead',
  about: 'A viscous paste bead that rounds up with a curved dome highlight and settles flat under its own weight.',
  params: {
    radius: 0.42,
    stretch: 0,
    creep: 0.03,
    sheen: 0.85,
    flatness: 0,
    bloom: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Subtle vertical stretch as the bead detaches from the syringe tip, relaxing into a round/settled mound.
  vec2 q = vec2(uv.x * (1.0 + 0.28 * p_stretch), uv.y / (1.0 + 0.35 * p_stretch));
  float r = length(q);
  float ang = atan(q.y, q.x);
  // Gentle organic viscous edge ripple as the compound settles outward onto the square chip.
  float lobe = cos(ang * 5.0 + PLAY * 6.2831853) * p_creep * (0.35 + 0.65 * p_flatness)
    + sin(ang * 3.0 - PLAY * 4.1) * p_creep * 0.5;
  float targetR = p_radius + lobe;
  float d = r - targetR;

  float a = fill(d);
  if (EDGE > 0.2) {
    a = max(a, EDGE * 0.35 * p_bloom * halo(max(d, 0.0), 0.065));
  }

  // 3D viscous dome shading: bright crown near upper-left, soft viscous shadow toward lower-right edge.
  vec2 domePos = q / max(targetR, 0.01);
  float rNorm = clamp(length(domePos), 0.0, 1.0);
  float domeZ = sqrt(max(0.0, 1.0 - rNorm * rNorm));
  vec3 nrm = normalize(vec3(domePos * mix(1.0, 0.42, p_flatness), domeZ + 0.14));
  vec3 lightDir = normalize(vec3(-0.48, 0.56, 0.68));
  float ndl = clamp(dot(nrm, lightDir), 0.0, 1.0);

  // Curved crescent specular highlight hugging the upper-left shoulder of the rounded bead.
  float hiAng = atan(domePos.y, domePos.x);
  float arcDiff = abs(atan(sin(hiAng - 2.35), cos(hiAng - 2.35)));
  float arcMask = (1.0 - smoothstep(0.25, 1.05, arcDiff));
  float ringDist = abs(rNorm - mix(0.56, 0.64, p_flatness));
  float bandW = mix(0.14, 0.24, p_flatness);
  float specSoft = exp(-ringDist * ringDist / max(0.006, bandW * bandW)) * arcMask * p_sheen * mix(1.0, 0.48, p_flatness);
  float specFlat = step(ringDist, bandW * 0.72) * step(arcDiff, 0.78) * clamp(p_sheen * 0.85, 0.0, 1.0) * mix(1.0, 0.52, p_flatness);
  float spec = mix(specFlat, specSoft, smoothstep(0.1, 0.35, EDGE));

  float rimShade = smoothstep(0.6, 1.0, rNorm);
  vec3 bodyCol = mix(c1, c0, 0.38 + 0.62 * ndl * (1.0 - 0.32 * rimShade));
  vec3 col = mix(bodyCol, c2, clamp(spec, 0.0, 0.92));

  return vec4(inked(col, d), a);
}`,
});
