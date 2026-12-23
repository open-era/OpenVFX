import { defineShape } from '../core/index.ts';

// Shapes for beam.underwater-rope-scan. Every quad sits at the effect origin with SIZE in effect units, so
// q = uv * SIZE is already in effect units (x right, y up; on the seabed plane y is depth across the floor).
// The floor runs through the origin at height 0 in 3D, and the rope and its sinker hang in the water above it.

/** A twisted mooring rope arcs up from its seabed sinker; the strands light up where the scan beam crosses. */
export const ropeScan = defineShape({
  name: 'underwater-rope-scan-rope',
  about: 'A twisted mooring rope tied to a seabed sinker, lit along the span where a scanning beam crosses it.',
  params: { span: 2.35, gauge: 0.105, sag: 0.3, twist: 3.2, scan: 0, spread: 0.36, power: 1 },
  thin: 'gauge',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float span = max(0.6, p_span);
  float gg = max(0.035, p_gauge);
  float t = clamp((q.x + span) / (2.0 * span), 0.0, 1.0);
  float yc = mix(0.42, 1.15, t) - p_sag * sin(3.14159265 * t);
  float dy = 0.73 / (2.0 * span) - p_sag * (3.14159265 / (2.0 * span)) * cos(3.14159265 * t);
  float across = (q.y - yc) / sqrt(1.0 + dy * dy);
  float outX = max(abs(q.x) - span, 0.0);
  float ropeD = sqrt(across * across + outX * outX) - gg;
  float along = t * 2.0 * span;
  float side = clamp(across / gg, -1.0, 1.0);
  float round = sqrt(max(0.0, 1.0 - side * side));
  float lay = along * p_twist + side * 0.55 + PLAY * 0.37;
  float ridge = 0.5 + 0.5 * cos(6.2831853 * lay);
  float fibre = 0.5 + 0.5 * sin(6.2831853 * lay * 3.0 + side * 2.1 + PLAY * 5.0);
  float crest = round * (0.26 + 0.62 * ridge + 0.12 * fibre);
  float bx = (q.x - p_scan) / max(0.06, p_spread);
  float lit = exp(-bx * bx) * clamp(p_power, 0.0, 1.0);
  float cell = floor(along * 7.0 + PLAY * 11.0);
  float glint = step(0.68, hash21(vec2(cell, 5.3))) * lit * smoothstep(0.12, 0.55, round);
  vec3 col = mix(c1, c0, clamp(0.18 + 0.82 * crest, 0.0, 1.0));
  col = mix(col, c2, clamp(lit * (0.28 + 0.78 * ridge) * round + glint * 0.9, 0.0, 1.0));
  float d = ropeD;
  // Sinker block at the left end, resting on the seabed, with a tie eye on top.
  vec2 blk = q - vec2(-span - 0.1, 0.24);
  vec2 be = abs(blk) - vec2(0.28, 0.23) + 0.08;
  float blockD = length(max(be, 0.0)) + min(max(be.x, be.y), 0.0) - 0.08;
  vec2 eye = q - vec2(-span, 0.43);
  float eyeD = abs(length(eye) - 0.11) - 0.03;
  if (blockD < d || eyeD < d) {
    vec3 acol;
    if (eyeD <= blockD) {
      acol = mix(c1, c0, 0.55);
    } else {
      float top = clamp((blk.y + 0.23) / 0.46, 0.0, 1.0);
      float grain = vnoise(q * vec2(11.0, 17.0) + PLAY * 9.0);
      acol = mix(c1, c0, clamp(0.2 + 0.55 * top + 0.25 * grain, 0.0, 1.0));
    }
    acol = mix(acol, c2, clamp(lit * 0.75, 0.0, 1.0));
    if (blockD <= eyeD) { d = blockD; col = acol; } else { d = eyeD; col = acol * 0.92; }
  }
  float du = d / max(0.2, min(SIZE.x, SIZE.y));
  return vec4(inked(col, du * 3.0), fillw(du, 0.14));
}`,
});

/** A leaning fan of scan light from above the water onto the rope, with a hot impact flare at the rope. */
export const scanBeam = defineShape({
  name: 'underwater-rope-scan-beam',
  about: 'A leaning fan of scan light falling from above onto the rope with a bright impact lens.',
  params: { scan: 0, power: 1, width: 0.42, span: 2.35, sag: 0.3, baseY: 1.5 },
  thin: 'power',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * SIZE.x, uv.y * SIZE.y + p_baseY);
  float span = max(0.6, p_span);
  float t = clamp((p_scan + span) / (2.0 * span), 0.0, 1.0);
  float yImp = mix(0.42, 1.15, t) - p_sag * sin(3.14159265 * t);
  float topY = 3.15;
  float h = max(0.25, topY - yImp);
  float k = clamp((topY - q.y) / h, 0.0, 1.0);
  float cx = p_scan + 0.42 * (1.0 - k);
  float halfW = mix(0.06, max(0.1, p_width * 1.15), pow(k, 0.85));
  float dx = q.x - cx;
  vec2 imp = vec2(p_scan, yImp);
  float pw = clamp(p_power, 0.0, 1.0);
  if (EDGE < 0.2) {
    float sf = max(0.2, min(SIZE.x, SIZE.y));
    float sp = clamp(pw / 0.95, 0.0, 1.0);
    float hw = halfW * 0.52 * sp;
    float dBeam = max(abs(dx) - hw, max(yImp - q.y, q.y - (topY - 0.35)));
    float aBeam = fillw(dBeam / sf, 0.22);
    float spine = fillw((abs(dx) - hw * 0.36) / sf, 0.12);
    vec2 qd = (q - imp) / (vec2(0.58, 0.19) * max(0.06, sp));
    float dFlare = (length(qd) - 1.0) * 0.19 * sp;
    float aFlare = fillw(dFlare / sf, 0.16);
    vec3 col = mix(c0, c1, clamp(1.0 - abs(dx) / max(0.01, hw), 0.0, 1.0));
    col = mix(col, c2, clamp(spine + aFlare, 0.0, 1.0));
    return vec4(col, max(aBeam, aFlare) * step(0.02, sp));
  }
  float body = 1.0 - smoothstep(halfW * 0.55, halfW, abs(dx));
  float core = exp(-dx * dx / max(1e-4, halfW * halfW * 0.16));
  float capTop = 1.0 - smoothstep(topY - 0.75, topY - 0.1, q.y);
  float capBot = smoothstep(-0.05, 0.03, q.y - yImp);
  float reach = body * capTop * capBot;
  vec2 fd = (q - imp) / vec2(0.72, 0.23);
  float flare = exp(-dot(fd, fd) * 1.8);
  float ry = (q.y - yImp) / 0.05;
  float rx = (q.x - p_scan) / 0.72;
  float ray = exp(-ry * ry) * exp(-rx * rx);
  vec3 col = mix(c0, c1, clamp(k * 0.55 + 0.2, 0.0, 1.0));
  col = mix(col, c2, clamp(core * 0.85 + flare * 0.8 + ray * 0.45, 0.0, 1.0));
  float a = clamp(reach * (0.26 + 0.52 * core) + flare * 0.65 + ray * 0.4, 0.0, 1.0) * pw;
  return vec4(col, a);
}`,
});

/** A pool of scan light on the seabed with sonar rings spreading from the beam foot. */
export const scanRipple = defineShape({
  name: 'underwater-rope-scan-ripple',
  about: 'A pool of light on the seabed with expanding sonar rings centred on the beam foot.',
  params: { scan: 0, power: 1, rings: 1, phase: 0 },
  thin: 'power',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float dx = q.x - p_scan;
  float u2 = length(vec2(dx / 1.05, q.y / 0.5));
  float pw = clamp(p_power, 0.0, 1.0);
  float pool = exp(-u2 * u2 * 2.2) * pw;
  float band = 0.0;
  float ringD = 1.0;
  for (int i = 0; i < 3; ++i) {
    float fi = float(i);
    float r = fract(U * 3.0 * max(0.25, p_rings) + fi * 0.3333333 + p_phase);
    float rr = 0.16 + 0.84 * r;
    float w = mix(0.085, 0.016, r);
    float d = abs(u2 - rr);
    band = max(band, (1.0 - smoothstep(w * 0.35, w, d)) * (1.0 - r * 0.72));
    ringD = min(ringD, (d - w * 0.55) * 0.5);
  }
  float rim = (1.0 - smoothstep(0.9, 1.45, u2));
  band *= rim;
  ringD += (1.0 - rim) * 0.4;
  if (EDGE < 0.2) {
    float sp = clamp(pw / 0.95, 0.0, 1.0);
    float edge = step(0.02, sp);
    float ringOuter = abs(u2 - 0.66 * sp) * 0.5 - 0.04 * sp;
    float dRing = min(ringOuter, ringD);
    float dCore = (u2 - 0.2 * sp) * 0.5;
    float aRing = fillw(dRing / SIZE.y, 0.22) * edge;
    float aCore = fillw(dCore / SIZE.y, 0.2) * edge;
    vec3 col = mix(c0, c1, step(ringD, ringOuter));
    col = mix(col, c2, clamp(aCore * 1.5, 0.0, 1.0));
    return vec4(col, max(aRing, aCore));
  }
  vec3 col = mix(c0, c2, clamp(pool * 1.15 + (1.0 - smoothstep(0.0, 0.8, u2)) * pw * 0.65, 0.0, 1.0));
  col = mix(col, c1, clamp(band * 0.9, 0.0, 1.0));
  float a = clamp(pool * 0.78 + band * 0.95, 0.0, 1.0) * pw;
  return vec4(col, a);
}`,
});

/** A shifting net of caustic light across the seabed area around the mooring. */
export const seaCaustics = defineShape({
  name: 'underwater-rope-scan-caustics',
  about: 'A shifting web of caustic light rippling over a seabed area.',
  params: { strength: 1, drift: 1, phase: 0 },
  thin: 'strength',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float t = 6.2831853 * (U * 1.4 + p_phase);
  vec2 g = q * vec2(2.0, 4.8) + vec2(0.18 * p_drift * t, 0.35 * sin(t * 0.7));
  float w1 = vnoise(g + vec2(0.8 * sin(g.y * 1.3 + t), 0.0));
  float w2 = vnoise(g * 1.6 + vec2(3.7 - 0.5 * t, 1.3) + vec2(0.6 * cos(g.x * 1.1 - t), 0.0));
  float ridge = abs(w1 - 0.5) + abs(w2 - 0.5);
  float web = (1.0 - smoothstep(0.04, 0.2, ridge));
  float area = length(q / vec2(2.7, 0.62));
  float inside = 1.0 - smoothstep(0.55, 1.0, area);
  float st = clamp(p_strength, 0.0, 2.0);
  if (EDGE < 0.2) {
    float rmax = 0.88 * clamp(p_strength, 0.0, 1.0);
    float cut = step(0.44, web) * step(area, rmax) * step(0.02, p_strength);
    float sd = (area - rmax) * 0.62;
    vec3 col = mix(c1, c0, cut);
    col = mix(col, c2, cut * step(0.62, web));
    return vec4(inked(col, sd / SIZE.y), fillw(sd / SIZE.y, 0.32) * cut);
  }
  vec3 col = mix(c1, c0, clamp(web * 0.9 + 0.1, 0.0, 1.0));
  col = mix(col, c2, clamp(web * web * 0.85, 0.0, 1.0));
  float a = clamp(0.16 + web * 0.78, 0.0, 1.0) * st * inside * 0.55;
  return vec4(col, a);
}`,
});
