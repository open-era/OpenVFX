import { defineShape } from '../core/index.ts';

// One half of a soft clay pipe, lying along the x axis. dir +1 puts the fresh cut face on the +x side of the quad,
// dir -1 on the -x side. Before the cut opens (open 0) the body stretches a little past the cut plane and paints no
// joint ink, so two halves meet seamlessly; as open rises the cut face swings into view showing the hollow bore.
export const clayPipeHalf = defineShape({
  name: 'clay-pipe-half',
  about: 'A half of a hollow clay tube with a rounded outer rim and a fresh cut face around a dark bore.',
  params: { radius: 0.56, half: 0.68, dir: 1, open: 0, sag: 0.8, lip: 0.3, hollow: 0.58, grain: 1, phase: 0.3 },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float R = max(p_radius, 0.001);
  float h = max(p_half, 0.001);
  float dir = p_dir >= 0.0 ? 1.0 : -1.0;
  float u = w.x * dir;
  float y = w.y;
  float along = clamp((u + h) / (2.0 * h), 0.0, 1.0);
  float openMask = smoothstep(0.02, 0.45, clamp(p_open, 0.0, 1.0));
  float droop = openMask * p_sag * R * 0.30 * smoothstep(0.05, 1.0, along);
  float yv = y + droop;
  float Rr = R * (1.0 + openMask * 0.05 * p_sag * smoothstep(0.2, 1.0, along));
  float phase = p_phase * 6.2831853;
  // World-axis coordinate: both halves share the same texture across the closed joint.
  float xw = (u - h) * dir;
  float grain = vnoise(vec2(xw * 2.6, yv * 4.4) + vec2(phase, phase * 0.37));
  float mottle = (grain - 0.5) * 0.030 * p_grain;

  float over = (1.0 - openMask) * R * 0.22;
  float uEnd = h + over;
  float rc = R * 0.36;
  vec2 bc = vec2(0.5 * (uEnd - h), 0.0);
  vec2 bh = vec2(0.5 * (uEnd + h), Rr);
  vec2 qr = abs(vec2(u, yv) - bc) - bh + rc;
  float dBody = length(max(qr, 0.0)) + min(max(qr.x, qr.y), 0.0) - rc - mottle * R;

  float lip = clamp(p_lip, 0.08, 0.48);
  vec2 c = vec2(uEnd - lip * R, 0.0);
  vec2 e = vec2(lip * R, R * 0.995);
  vec2 q = vec2(u - c.x, yv - c.y) / e;
  float er = length(q);
  float faceScale = min(e.x, e.y);
  float dFace = (er - 1.0) * faceScale;
  float hollow = clamp(p_hollow, 0.3, 0.8);
  vec2 qb = q / hollow;
  float dBore = (length(qb) - 1.0) * faceScale * hollow;

  // The outer end is an open rim too, seen slightly from the side.
  float lipO = lip * 0.95;
  vec2 cO = vec2(-h + lipO * R, 0.0);
  vec2 eO = vec2(lipO * R, R * 0.995);
  vec2 qO = vec2(u - cO.x, yv - cO.y) / eO;
  float erO = length(qO);
  float dFaceO = (erO - 1.0) * faceScale;
  vec2 qbO = qO / hollow;
  float dBoreO = (length(qbO) - 1.0) * faceScale * hollow;

  float lit = clamp(0.50 + 0.42 * (yv / Rr) + 0.14 * (clamp((xw + h) / (2.0 * h), 0.0, 1.0) - 0.5), 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.12, 0.86, lit));
  float streak = vnoise(vec2(xw * 1.1 + phase, yv * 9.5)) * 0.16 * p_grain;
  body = body * (0.88 + 0.26 * grain) * (1.0 - 0.18 * streak);
  float rimLight = smoothstep(0.42, 0.86, yv / Rr) * smoothstep(-0.2, 0.5, along);
  body = mix(body, c2, 0.66 * rimLight * (0.7 + 0.3 * grain));
  float under = 1.0 - smoothstep(-0.95, -0.35, yv / Rr);
  body = mix(body, c1 * 0.62, under * 0.55);
  float bounce = 1.0 - smoothstep(-0.98, -0.7, yv / Rr);
  body = mix(body, c2, 0.24 * bounce * (0.7 + 0.3 * grain));
  float groove = 1.0 - smoothstep(0.0, 0.12 * R, abs(u - (-h + rc * 0.85)));
  body = mix(body, c1 * 0.72, groove * 0.4);

  float faceTone = clamp(0.50 + 0.44 * (yv / Rr) - 0.18 * q.x, 0.0, 1.0);
  vec3 face = mix(c1, c0, smoothstep(0.08, 0.62, faceTone));
  face = mix(face, c2, 0.8 * smoothstep(0.6, 0.95, faceTone));
  face *= 0.9 + 0.18 * vnoise(vec2(er * 7.0, phase));
  face *= 0.78 + 0.22 * abs(sin(er * 9.0 + 0.6));
  float wall = clamp(0.15 + 0.75 * (0.5 - 0.5 * qb.x) + 0.25 * smoothstep(-1.0, 0.2, -qb.y), 0.0, 1.0);
  vec3 bore = mix(c1 * 0.16, c0 * 0.42, wall);
  bore = mix(bore, c1 * 0.10, 0.55 * (1.0 - smoothstep(-0.95, -0.2, qb.y)));
  float oTone = clamp(0.48 + 0.40 * (yv / Rr) - 0.22 * qO.x, 0.0, 1.0);
  vec3 ring = mix(c1 * 0.85, c0, smoothstep(0.1, 0.7, oTone));
  ring = mix(ring, c2, 0.6 * smoothstep(0.62, 0.95, oTone));
  ring = mix(ring, c1 * 0.62, 1.0 - smoothstep(-0.98, -0.72, qO.x));
  float wallO = clamp(0.15 + 0.75 * (0.5 + 0.5 * qbO.x) + 0.25 * smoothstep(-1.0, 0.2, -qbO.y), 0.0, 1.0);
  vec3 boreO = mix(c1 * 0.14, c0 * 0.36, wallO);
  boreO = mix(boreO, c1 * 0.10, 0.55 * (1.0 - smoothstep(-0.95, -0.2, qbO.y)));

  float toUv = 1.0 / max(SIZE.y, 0.001);
  vec3 rgb = body;
  rgb = mix(rgb, ring, fillw(dFaceO * toUv, 0.16));
  rgb = mix(rgb, boreO, fillw(dBoreO * toUv, 0.14));
  rgb = mix(rgb, face, fillw(dFace * toUv, 0.16) * openMask);
  rgb = mix(rgb, bore, fillw(dBore * toUv, 0.14) * openMask);
  float tCut = smoothstep(uEnd - 0.16 * R, uEnd, u);
  float dInk = mix(dBody, -Rr - 0.5, (1.0 - openMask) * tCut);
  return vec4(inked(rgb, dInk * toUv), fill(dBody * toUv));
}`,
});

// A ragged patch of clay dust spread on the ground with a rougher outer ring, laid with space: 'ground'.
export const clayDustRing = defineShape({
  name: 'clay-dust-ring',
  about: 'A ragged pool of clay dust with a broken outer ring, laid flat on the floor.',
  params: { radius: 0.8, width: 0.11, rag: 0.55, phase: 0.2, grain: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float n = vnoise(uv * 2.4 + vec2(p_phase * 5.1, p_phase * 2.7));
  float fine = vnoise(uv * 6.2 + vec2(p_phase * 3.3, 1.7));
  float rag = 1.0 + p_rag * (0.42 * (n - 0.5) + 0.22 * (fine - 0.5));
  float R = max(p_radius, 0.02);
  float dPool = r - R * rag * 0.90;
  float ringR = R * (0.92 + 0.05 * (n - 0.5));
  float dRing = abs(r - ringR) - p_width * (0.55 + 0.9 * fine);
  float d = min(dPool, dRing);
  float rim = clamp(r / R, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.0, 0.55, rim));
  rgb = mix(rgb, c2, 0.85 * smoothstep(0.48, 0.96, rim));
  rgb *= 0.82 + 0.34 * n * p_grain;
  float toUv = 1.0 / max(min(SIZE.x, SIZE.y), 0.001);
  return vec4(rgb, fill(d * toUv));
}`,
});

// A hot vertical seam of light: the slit the wire burns through the pipe, a lens-shaped streak with pointed ends.
export const cutStreak = defineShape({
  name: 'cut-streak',
  about: 'A slim vertical slit of hot light, widest at the middle and pointed at both ends.',
  params: { width: 0.18, glow: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  float w = max(p_width, 0.01);
  float d = abs(uv.x) / w + (uv.y * uv.y) / 0.72 - 1.0;
  float core = fillw(d * 0.5, 0.5);
  float border = (1.0 - smoothstep(0.84, 0.98, abs(uv.y))) * (1.0 - smoothstep(0.9, 0.99, abs(uv.x)));
  float haloA = EDGE * 0.5 * p_glow * halo(max(d, 0.0) * 0.5, 0.7) * border;
  float centre = clamp(1.0 - abs(uv.x) / w, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.0, 0.75, centre));
  return vec4(inked(rgb, d * 0.5), max(core, haloA));
}`,
});
