import { defineShape } from '../core/define.ts';

// The mill horse walking in profile: jointed legs swing with a four-beat walk, the head nods and the tail
// swishes with the stride. Local zero is the middle of the box; the hooves rest near uv.y -0.88 and the
// box is a little wider than it is tall (ASPECT), so the horse is drawn in square units p = (uv.x * ASPECT, uv.y).
export const millHorseWalk = defineShape({
  name: 'mill-horse-walk',
  about: 'A heavy mill horse in profile with a harness collar and trace, walking with jointed legs, a nodding head and a swishing tail.',
  params: { gait: 0, flip: 1, lift: 1 },
  glsl: `float horseSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * t) - mix(ra, rb, t);
}
float horseOval(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}
float horseLeg(vec2 p, float hx, float front, float phase, float farSide) {
  float fore = step(0.5, front);
  float swing = cos(phase);
  float lift = max(0.0, -sin(phase)) * p_lift;
  float reach = mix(0.15, 0.19, fore);
  float thin = mix(1.0, 0.82, farSide);
  vec2 hip = vec2(hx, mix(-0.05, -0.03, fore));
  vec2 foot = vec2(hx + reach * swing + 0.01, -0.83 + lift * 0.15);
  vec2 fet = foot + vec2(0.0, 0.115);
  vec2 knee = mix(hip, fet, 0.5) + vec2(mix(-0.085, 0.085, fore), mix(-0.01, 0.03, fore) + lift * mix(-0.035, 0.055, fore));
  float d = horseSeg(p, hip, knee, 0.15 * thin, 0.1 * thin);
  d = min(d, horseSeg(p, knee, fet, 0.08 * thin, 0.066 * thin));
  d = min(d, horseSeg(p, fet, foot, 0.06 * thin, 0.072 * thin));
  return min(d, horseSeg(p, foot, foot + vec2(0.062, -0.032), 0.066 * thin, 0.058 * thin));
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT * p_flip, uv.y);
  float hang = 0.08 * sin(2.0 * p_gait + 0.6);
  float ch = cos(hang), sh = sin(hang);
  vec2 poll = vec2(0.60, 0.52);
  vec2 h = p - poll;
  h = vec2(ch * h.x - sh * h.y, sh * h.x + ch * h.y) + poll;

  // Far legs behind the barrel.
  float dFar = min(horseLeg(p, -0.42, 0.0, p_gait + 3.141593, 1.0), horseLeg(p, 0.30, 1.0, p_gait + 4.712389, 1.0));
  // Coat: barrel, rump and chest.
  vec2 nod = vec2(0.0, 0.012 * sin(2.0 * p_gait));
  float dCoat = horseOval(p - nod, vec2(-0.06, 0.035), vec2(0.43, 0.21));
  dCoat = min(dCoat, horseOval(p - nod, vec2(-0.44, 0.05), vec2(0.245, 0.25)));
  dCoat = min(dCoat, horseOval(p - nod, vec2(0.35, 0.035), vec2(0.205, 0.245)));
  float dNeck = horseSeg(p - nod, vec2(0.35, 0.19), poll - nod + vec2(0.0, 0.02), 0.17, 0.115);
  dCoat = min(dCoat, dNeck);
  // Head, muzzle and ears follow the nod about the poll.
  float dHead = horseSeg(h, vec2(0.635, 0.51), vec2(0.845, 0.33), 0.115, 0.07);
  dHead = min(dHead, horseOval(h, vec2(0.745, 0.415), vec2(0.125, 0.085)));
  dHead = min(dHead, horseOval(h, vec2(0.88, 0.295), vec2(0.082, 0.064)));
  dHead = min(dHead, horseSeg(h, vec2(0.605, 0.635), vec2(0.59, 0.79), 0.04, 0.008));
  dHead = min(dHead, horseSeg(h, vec2(0.665, 0.635), vec2(0.70, 0.77), 0.034, 0.008));
  dCoat = min(dCoat, dHead);
  // Near legs in front of the barrel.
  float dNear = min(horseLeg(p, -0.47, 0.0, p_gait, 0.0), horseLeg(p, 0.35, 1.0, p_gait + 1.570796, 0.0));
  // Mane along the crest and a forelock, plus the tail streaming behind.
  float dMane = horseSeg(p, vec2(0.625, 0.615), vec2(0.47, 0.455), 0.062, 0.05);
  dMane = min(dMane, horseSeg(p, vec2(0.47, 0.455), vec2(0.305, 0.315), 0.05, 0.034));
  dMane = min(dMane, horseSeg(h, vec2(0.635, 0.55), vec2(0.71, 0.49), 0.036, 0.012));
  float sw = 0.11 * sin(p_gait + 0.7) + 0.035 * sin(2.0 * p_gait + 0.3);
  vec2 t1 = vec2(-0.93 + sw * 0.35, -0.10);
  vec2 t2 = vec2(-0.97 + sw, -0.40);
  vec2 t3 = vec2(-0.88 + sw * 1.2, -0.63);
  float dTail = horseSeg(p, vec2(-0.67, 0.20), vec2(-0.85, 0.13), 0.062, 0.046);
  dTail = min(dTail, horseSeg(p, vec2(-0.85, 0.13), t1, 0.046, 0.05));
  dTail = min(dTail, horseSeg(p, t1, t2, 0.05, 0.046));
  dTail = min(dTail, horseSeg(p, t2, t3, 0.046, 0.012));
  float dHair = min(dMane, dTail);
  // Harness: collar round the base of the neck, trace strap back along the flank.
  float dHarness = horseSeg(p, vec2(0.255, 0.365), vec2(0.565, 0.125), 0.046, 0.046);
  dHarness = min(dHarness, horseSeg(p, vec2(0.30, 0.19), vec2(-0.52, 0.155), 0.028, 0.028));
  // Eye and nostril.
  float dEye = min(length(h - vec2(0.745, 0.455)) - 0.024, length(h - vec2(0.895, 0.315)) - 0.016);

  float dHooves = min(
    min(horseOval(p, vec2(-0.47 + 0.15 * cos(p_gait) + 0.01, -0.865 + max(0.0, -sin(p_gait)) * p_lift * 0.15), vec2(0.075, 0.04)),
        horseOval(p, vec2(0.35 + 0.19 * cos(p_gait + 1.570796) + 0.01, -0.865 + max(0.0, -sin(p_gait + 1.570796)) * p_lift * 0.15), vec2(0.07, 0.038))),
    min(horseOval(p, vec2(-0.42 + 0.15 * cos(p_gait + 3.141593) + 0.01, -0.865 + max(0.0, -sin(p_gait + 3.141593)) * p_lift * 0.15), vec2(0.07, 0.038)),
        horseOval(p, vec2(0.30 + 0.19 * cos(p_gait + 4.712389) + 0.01, -0.865 + max(0.0, -sin(p_gait + 4.712389)) * p_lift * 0.15), vec2(0.065, 0.036))));

  float d = min(min(dFar, dNear), min(dCoat, min(dHair, dHarness)));
  vec3 rgb = mix(c1, c0, clamp(0.42 + 0.52 * p.y + 0.16 * p.x, 0.0, 1.0));
  rgb = mix(rgb, mix(c1, c0, 0.55), fillw(dNear, 0.14));
  rgb = mix(rgb, mix(c1, c0, 0.12) * 0.72, fillw(dFar, 0.12));
  rgb = mix(rgb, mix(c1, c0, 0.42) * 0.62, fillw(dHooves, 0.05));
  rgb = mix(rgb, mix(c2, c1, 0.3), fillw(dHair, 0.12));
  rgb = mix(rgb, c2, fillw(dHarness, 0.07));
  rgb = mix(rgb, c1 * 0.18, fillw(dEye, 0.03));
  return vec4(inked(rgb, d * 0.5), fillw(d, 0.18));
}`,
});

// The horse's cast shadow stretched across the floor by a low sun: long barrel, reach of neck and a four-beat
// stride in the splayed legs. The penumbra feathers out in soft styles; flat styles draw a crisp silhouette.
export const millHorseShadow = defineShape({
  name: 'mill-horse-shadow',
  about: 'A long stretched horse silhouette lying on the floor with jointed legs walking and a soft feathered penumbra.',
  params: { gait: 0, soft: 1, seed: 0, lift: 1 },
  glsl: `float castSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * t) - mix(ra, rb, t);
}
float castOval(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}
float castLeg(vec2 p, float hx, float front, float phase, float farSide) {
  float fore = step(0.5, front);
  float swing = cos(phase);
  float lift = max(0.0, -sin(phase)) * p_lift;
  float reach = mix(0.11, 0.15, fore);
  float thin = mix(1.0, 0.82, farSide);
  vec2 hip = vec2(hx, -0.22);
  vec2 foot = vec2(hx + reach * swing, -0.80 + lift * 0.12);
  vec2 fet = foot + vec2(0.0, 0.14);
  vec2 knee = mix(hip, fet, 0.5) + vec2(mix(-0.07, 0.07, fore), lift * mix(-0.03, 0.05, fore));
  float d = castSeg(p, hip, knee, 0.20 * thin, 0.125 * thin);
  d = min(d, castSeg(p, knee, fet, 0.09 * thin, 0.078 * thin));
  return min(d, castSeg(p, fet, foot, 0.072 * thin, 0.086 * thin));
}
vec4 shape(vec2 uv) {
  vec2 p = uv * 1.32;
  float dFar = min(castLeg(p, -0.42, 0.0, p_gait + 3.141593, 1.0), castLeg(p, 0.30, 1.0, p_gait + 4.712389, 1.0));
  float dBody = castOval(p, vec2(-0.02, 0.10), vec2(0.60, 0.42));
  dBody = min(dBody, castOval(p, vec2(-0.50, 0.11), vec2(0.26, 0.42)));
  dBody = min(dBody, castOval(p, vec2(0.43, 0.08), vec2(0.22, 0.40)));
  float dNeck = castSeg(p, vec2(0.48, 0.28), vec2(0.75, 0.48), 0.19, 0.13);
  float dHead = castSeg(p, vec2(0.78, 0.50), vec2(0.90, 0.36), 0.125, 0.078);
  dHead = min(dHead, castSeg(p, vec2(0.74, 0.60), vec2(0.73, 0.71), 0.045, 0.012));
  dHead = min(dHead, castSeg(p, vec2(0.80, 0.60), vec2(0.83, 0.70), 0.036, 0.012));
  float dNear = min(castLeg(p, -0.47, 0.0, p_gait, 0.0), castLeg(p, 0.35, 1.0, p_gait + 1.570796, 0.0));
  float dMane = castSeg(p, vec2(0.77, 0.60), vec2(0.58, 0.50), 0.07, 0.055);
  dMane = min(dMane, castSeg(p, vec2(0.58, 0.50), vec2(0.36, 0.38), 0.055, 0.04));
  float sw = 0.08 * sin(p_gait + 0.7);
  float dTail = castSeg(p, vec2(-0.70, 0.28), vec2(-0.82, 0.20), 0.085, 0.07);
  dTail = min(dTail, castSeg(p, vec2(-0.82, 0.20), vec2(-0.86 + sw * 0.3, -0.06), 0.07, 0.065));
  dTail = min(dTail, castSeg(p, vec2(-0.86 + sw * 0.3, -0.06), vec2(-0.82 + sw * 0.8, -0.38), 0.062, 0.028));
  float d = min(min(min(dFar, dNear), min(dBody, dNeck)), min(min(dHead, dMane), dTail));

  float n = vnoise(p * vec2(4.2, 5.6) + p_seed * 5.3);
  float softT = smoothstep(0.15, 0.35, EDGE);
  float edge = 0.28 * p_soft;
  float feather = 1.0 - smoothstep(-edge * 0.35, edge * (0.9 + 1.1 * n), d);
  float crisp = fillw(d, 0.22);
  float a = mix(crisp, feather, softT);
  vec3 rgb = mix(c0, c1, clamp(0.10 + 0.16 * n + 0.42 * d / max(edge, 1e-4), 0.0, 1.0));
  return vec4(inked(rgb, d * 0.42), a);
}`,
});

// The worn circular mill floor: packed earth with radial flagstone joints, the trodden ring the horse walks
// and the fluted stone apron round the foot of the shaft. Coordinates are floor units: q = uv * size.
export const millFloor = defineShape({
  name: 'mill-floor-ring',
  about: 'A circular worn mill floor with a trodden horseshoe ring, radial joints and a fluted stone apron round the shaft foot.',
  params: { size: 2.2, track: 0.7, seed: 0, wear: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * p_size;
  float r = length(q);
  float ang = atan(q.y, q.x);
  float grain = vnoise(q * 1.7 + p_seed * 4.1);
  float fine = vnoise(q * 6.5 + p_seed * 2.7);
  float edgeN = vnoise(vec2(cos(ang), sin(ang)) * 2.4 + p_seed) * 0.5 + fine * 0.14;
  float outer = p_size * (0.82 + 0.07 * edgeN);
  float d = r - outer;

  // Packed earth: a foot-worn dark ground, deeper toward the verge, dusted lighter in its hollows.
  vec3 col = mix(c1, c0, clamp(0.20 + 0.32 * grain + 0.08 * fine - 0.18 * r / max(p_size, 1e-4), 0.0, 1.0)) * 0.5;
  // Radial joints between stone wedges, curving a little with the grain.
  float sector = fract(ang / 6.2831853 * 12.0 + 0.055 * grain);
  float jd = (0.5 - abs(sector - 0.5)) * (6.2831853 * r / 12.0) - 0.016;
  col = mix(col, c1 * 0.20, fillw(jd, 0.02) * 0.78 * smoothstep(0.22, 0.5, r / max(p_size, 1e-4)));
  // Trodden track ring: a narrow smoothed dusty band with two worn grooves.
  float tr = p_track * p_size;
  float band = abs(r - tr) - 0.125 * (0.85 + 0.25 * grain);
  col = mix(col, c2 * 0.78, fillw(band, 0.2) * 0.52 * p_wear);
  float groove = abs(abs(r - tr) - 0.085) - 0.024 + 0.007 * fine;
  col = mix(col, c1 * 0.26, fillw(groove, 0.03) * 0.68 * p_wear);
  // Fluted stone apron round the foot of the shaft.
  float apron = r - 0.54 - 0.016 * grain;
  vec3 stone = mix(c1, c0, 0.24 + 0.22 * fine + 0.14 * grain) * 0.68;
  float flutes = fract(ang / 6.2831853 * 16.0 + 0.12 * grain);
  stone = mix(stone, c1 * 0.24, fillw(abs(flutes - 0.5) * (6.2831853 * r / 16.0) - 0.014, 0.02) * 0.72);
  col = mix(col, stone, fillw(apron, 0.2));
  col = mix(col, c2 * 0.9, stroke(r - 0.565, 0.022) * 0.78);
  col = mix(col, c1 * 0.22, fillw(r - 0.29 - 0.012 * grain, 0.2) * 0.88);
  return vec4(inked(col, d * 0.55), fillw(d, 0.18));
}`,
});

// Cast shadow of the mill itself: the shaft's contact shadow and the long bar of the turning sweep beam,
// thrown along the same low-sun direction as the horse's shadow. Coordinates are floor units: q = uv * size.
export const millCast = defineShape({
  name: 'mill-shaft-shadow',
  about: 'The mill shaft contact shadow and the long shadow bar of the turning sweep beam lying on the floor.',
  params: { size: 2.2, span: 1.55, angle: 0, beamHeight: 0.58, shaft: 1.8, soft: 0.6 },
  glsl: `float beamSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * t) - mix(ra, rb, t);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * p_size;
  vec2 sun = vec2(0.62, -0.48);
  // Long streak thrown by the upright shaft.
  float dShaft = beamSeg(q, vec2(0.0), sun * (0.48 * p_shaft), 0.20, 0.09);
  // Bar thrown by the horizontal sweep beam, offset by its height along the sun.
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  vec2 off = sun * (p_beamHeight * 0.92);
  float dBeam = beamSeg(q, off, off + dir * (p_span * 0.94), 0.075, 0.058);
  float d = min(dShaft, dBeam);
  // Soft contact pool at the foot of the shaft.
  d = min(d, length(q) - 0.30);
  float n = vnoise(q * 3.6 + SEED * 4.0);
  float softT = smoothstep(0.15, 0.35, EDGE);
  float edge = 0.13 * p_soft;
  float feather = 1.0 - smoothstep(-edge * 0.35, edge * (0.9 + 1.1 * n), d);
  float crisp = fillw(d, 0.22);
  float a = mix(crisp, feather, softT);
  vec3 rgb = mix(c0, c1, clamp(0.10 + 0.14 * n + 0.35 * d / max(edge, 1e-4), 0.0, 1.0));
  return vec4(inked(rgb, d * 0.42), a);
}`,
});
