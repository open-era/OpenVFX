import { defineShape } from '../core/define.ts';

/** A wooden crate in three-quarter view, with slatted faces and a warm band of sun whose leading edge creeps over it. */
export const creepingBox = defineShape({
  name: 'creeping-box',
  about: 'A wooden crate in three-quarter view with a front, a receding flank and a lid, staves and battens, and a warm sun band that creeps across it.',
  params: { edge: -4, slope: 0.34, band: 3, phase: 0, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Front face, right flank and receding lid of a box seen from the front left.
  float dF = max(abs(q.x + 0.25) - 0.55, abs(q.y + 0.36) - 0.64);
  float sx = q.x - 0.30;
  float sy = q.y - 0.8 * sx;
  float dS = max(max(-sx, sx - 0.40), max(-sy - 1.0, sy - 0.28));
  float ly = q.y - 0.28;
  float lx = q.x - 1.25 * ly;
  float dL = max(max(-ly, ly - 0.32), max(-lx - 0.80, lx - 0.30));
  float sil = min(dF, min(dS, dL));
  vec2 f;
  float face = 0.0;
  if (dF <= dS && dF <= dL) {
    f = vec2((q.x + 0.80) / 1.10, (q.y + 1.0) / 1.28);
  } else if (dL <= dS) {
    face = 2.0;
    f = vec2((q.y - 0.28) / 0.32, (q.x - 1.25 * (q.y - 0.28) + 0.80) / 1.10);
  } else {
    face = 1.0;
    f = vec2((q.x - 0.30) / 0.40, (q.y - 0.8 * (q.x - 0.30) + 1.0) / 1.28);
  }
  // Staves across each face, a crossed brace on the front and a raised border frame.
  float rows = face < 0.5 ? 4.0 : (face < 1.5 ? 3.0 : 2.0);
  float across = f.y * rows;
  float gap = min(fract(across + p_grain * 0.07), 1.0 - fract(across + p_grain * 0.07));
  float groove = 1.0 - smoothstep(0.0, 0.06, gap);
  float streak = sin(f.x * 21.0 + p_grain + 2.4 * sin(f.y * 4.0 + p_grain * 1.7));
  float border = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float frame = 1.0 - smoothstep(0.055, 0.12, border);
  float wood = 0.82 + 0.08 * streak;
  wood *= 1.0 - 0.32 * groove;
  wood *= 0.88 + 0.18 * frame;
  if (face < 0.5) wood *= 1.0 - 0.28 * (1.0 - smoothstep(0.0, 0.045, abs(abs(f.x - 0.5) - abs(f.y - 0.5))));
  wood *= 1.0 - 0.34 * (1.0 - smoothstep(0.0, 0.022, border));

  // The creeping sun front: a slanted, gently wavering line with a bright leading edge.
  float line = p_edge - p_slope * q.y + 0.05 * sin(q.y * 6.0 + p_phase) + 0.03 * sin(q.y * 12.0 + p_phase * 1.7);
  float t = q.x - line;
  float soft = EDGE > 0.2 ? 0.22 : 0.03;
  float lit = (1.0 - smoothstep(-soft, soft, t)) * smoothstep(-p_band - soft, -p_band + soft, t);
  float rim = 1.0 - smoothstep(0.0, 0.08, abs(t));

  float facing = face < 0.5 ? 1.0 : (face < 1.5 ? 0.72 : 1.12);
  vec3 base = face > 0.5 && face < 1.5 ? mix(c1, c2, 0.42) : mix(c1, c0, 0.26);
  vec3 shade = base * wood * facing * (0.88 + 0.16 * f.y);
  vec3 sun = c0 * wood * facing * (1.08 + 0.16 * f.y);
  vec3 rgb = mix(shade, sun, lit);
  rgb = mix(rgb, mix(c0, c1, 0.12) * 1.10, 0.72 * rim * (0.45 + 0.55 * facing));
  return vec4(inked(rgb, sil * 0.9), fillw(sil, 1.0));
}`,
});

/** The soft sunlit patch on the floor, with the same creeping diagonal front sliding across it. */
export const sunCreepGround = defineShape({
  name: 'sun-creep-ground',
  about: 'An elliptical patch of warm floor light with a slanted band of sun creeping across it and a bright leading edge.',
  params: { edge: -4, slope: 0.25, band: 3, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(1.0, 1.25));
  float line = p_edge - p_slope * uv.y + 0.04 * sin(uv.y * 5.5 + p_phase) + 0.025 * sin(uv.y * 12.0 + p_phase * 1.6);
  float t = uv.x - line;
  float soft = EDGE > 0.2 ? 0.14 : 0.03;
  float band = (1.0 - smoothstep(-soft, soft, t)) * smoothstep(-p_band - soft, -p_band + soft, t);
  float lead = 1.0 - smoothstep(0.0, 0.09, abs(t));
  vec3 base = mix(mix(c1, c0, 0.36), c2, 0.30) * 0.88;
  vec3 sun = mix(c0, c2, 0.12) * 1.04;
  vec3 rgb = mix(base, sun, band);
  rgb = mix(rgb, mix(c0, c2, 0.24) * 1.06, 0.70 * lead * band);
  if (EDGE > 0.2) {
    float inside = 1.0 - smoothstep(0.50, 0.96, r);
    return vec4(rgb, inside * (0.10 + 0.56 * band));
  }
  // On flat styles the whole floor patch is one clean ellipse in warm shade, crossed by the bright sunlit band.
  return vec4(rgb, fillw(r - 0.86, 1.0));
}`,
});

/** A long, skewed cast shadow on the floor under a box. */
export const castShadow = defineShape({
  name: 'cast-shadow',
  about: 'A soft skewed slab of shadow cast on the floor to one side of a box, with a wide penumbra in soft styles and a hard edge in flat ones.',
  params: { skew: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_skew * q.y * 0.55;
  float r = length(vec2(q.x * 0.94, q.y * 1.62));
  vec3 rgb = mix(c0, c1, 0.30) * (0.72 + 0.14 * (1.0 - r));
  if (EDGE > 0.2) return vec4(rgb, (1.0 - smoothstep(0.30, 1.0, r)) * 0.50);
  return vec4(rgb, fillw(r - 0.86, 1.0));
}`,
});

/** Slanted beams of dusty sunlight in the air behind the boxes, with the creeping band of sun as a wide moving shaft. */
export const sunShaft = defineShape({
  name: 'sun-shaft',
  about: 'Long slanted rays of dusty light and a slanted band of sun that moves across the air with the light front.',
  params: { edge: -4, slope: 0.34, band: 2, phase: 0, haze: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float nrm = sqrt(1.0 + p_slope * p_slope);
  float across = (q.x + p_slope * q.y) / nrm;
  float along = (-p_slope * q.x + q.y) / nrm;
  float edgeD = max(abs(q.x) - 0.93, abs(q.y) - 0.93);
  float win = (1.0 - smoothstep(0.82, 0.98, abs(q.x))) * (1.0 - smoothstep(0.82, 0.98, abs(q.y)));
  float taper = 1.0 - smoothstep(0.32, 0.90, abs(along));
  vec3 rayCol = mix(c0, c1, 0.35);
  vec3 beamCol = mix(mix(c0, c1, 0.42), c2, 0.14 + 0.50 * p_haze);
  if (EDGE > 0.2) {
    float rSoft = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float cx = -0.56 + 0.56 * fi + 0.04 * sin(p_phase * 0.6 + fi * 1.9);
      float w = 0.070 + 0.050 * p_haze + 0.012 * sin(p_phase * 0.8 + fi * 2.3);
      float lr = length(vec2((across - cx) / w, (along - 0.02) / 0.86));
      rSoft = max(rSoft, (1.0 - smoothstep(0.15, 1.0, lr)) * (0.06 + 0.28 * p_haze) * win);
    }
    float eAcross = p_edge / nrm;
    float bh = max(p_band * 0.5 / nrm, 0.06);
    float bwSoft = bh * taper;
    float bdSoft = abs(across - (eAcross - bh)) / max(bwSoft, 0.001);
    float bSoft = (1.0 - smoothstep(0.25, 1.0, bdSoft)) * (0.10 + 0.40 * p_haze) * win * taper;
    return vec4(bSoft > rSoft ? beamCol : rayCol, max(bSoft, rSoft));
  }
  // Flat styles: three slim slanted rays of dusty light behind the boxes.
  float wf = 0.038 + 0.024 * p_haze;
  float dr = 10.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float cx = -0.56 + 0.56 * fi + 0.04 * sin(p_phase * 0.6 + fi * 1.9);
    dr = min(dr, max(abs(across - cx) - wf * taper, abs(along) - 0.90));
  }
  return vec4(beamCol, fillw(max(dr, edgeD), 0.3));
}`,
});
