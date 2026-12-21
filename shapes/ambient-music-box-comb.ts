// Music box comb shapes: a metal comb of tuned blades, the hot light on a struck tooth, and a star glint at its tip.
// Two shapes share one tooth geometry so the flash sits exactly on the blade that lights: a tooth's length comes from
// its place along the comb and the play's phase, bent down by `tune` (which trims the blades unevenly).
import { defineShape } from '../core/define.ts';

/**
 * The comb itself: a base bar with two pins and a row of upright metal teeth, bass teeth long on the left and treble
 * shorter on the right, each trimmed a little unevenly by `tune`. The quad holds the comb with a small margin all
 * round (the comb fills 0.94 of its half-size), so the ink outline and soft edge never touch the quad's border.
 * `hfrac` and `bfrac` are the shares of the comb's height taken by the tallest tooth and the base bar. Colour: c0 the
 * lit face of the steel, c1 the shaded side, c2 the bright bevel and the pins.
 */
export const combTeeth = defineShape({
  name: 'music-box-comb',
  about: 'A metal music box comb: a pin-studded base bar and a row of upright teeth of uneven length.',
  params: { teeth: 12, hfrac: 0.8, bfrac: 0.2, tune: 0.6, phase: 0, slender: 0.64 },
  glsl: `float sdRound(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - h + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  vec2 a = SIZE * 0.94;
  float n = max(p_teeth, 1.0);
  float totalH = 2.0 * a.y;
  float baseH = totalH * p_bfrac;
  float height = totalH * p_hfrac;
  float baseTop = -a.y + baseH;
  float cw = 2.0 * a.x / n;
  float tw = 0.5 * cw * p_slender;

  // The tooth standing over this column: same formula in toothFlash and tipGlints.
  float i = clamp(floor((w.x + a.x) / cw), 0.0, n - 1.0);
  float fi = n > 1.5 ? i / (n - 1.0) : 0.5;
  float wob = 0.14 * p_tune * sin(i * 2.399 + p_phase * 6.2831853 * 3.0);
  float frac = clamp(1.0 - 0.38 * p_tune * fi + wob, 0.42, 1.0);
  float len = height * frac;
  float cx = -a.x + (i + 0.5) * cw;
  float bot = baseTop - 0.06;
  float top = baseTop + len;

  // Tooth: a rounded blade sunk a little into the base bar.
  float r = min(tw * 0.72, max((top - bot) * 0.3, 0.001));
  float dTooth = sdRound(vec2(w.x - cx, w.y - 0.5 * (bot + top)), vec2(tw, 0.5 * (top - bot)), r);

  // Base bar with rounded corners, spanning the whole row.
  float rb = min(baseH * 0.34, 0.045);
  float dBase = sdRound(vec2(w.x, w.y - (-a.y + baseH * 0.5)), vec2(a.x, baseH * 0.5), rb);

  // Tooth shading: shaded left side, lit right side, a bright bevel strip right of centre and a bright tip cap.
  float ax = clamp((w.x - cx) / max(tw, 1e-4), -1.0, 1.0);
  float hy = clamp((w.y - baseTop) / max(len, 1e-4), 0.0, 1.0);
  vec3 tc;
  if (EDGE > 0.2) {
    tc = mix(c1, c0, smoothstep(-1.0, 0.55, ax));
    float hi = smoothstep(0.0, 0.22, ax) * (1.0 - smoothstep(0.46, 0.70, ax));
    tc = mix(tc, c2, hi * 0.92);
    tc = mix(tc, c2, smoothstep(0.84, 0.98, hy) * 0.75);
  } else {
    tc = mix(c1, c0, step(-0.25, ax));
    tc = mix(tc, c2, step(0.06, ax) * (1.0 - step(0.62, ax)) * 0.95);
    tc = mix(tc, c2, step(0.84, hy) * 0.75);
  }

  // Base bar shading: shaded foot, lit face, bright top bevel and two bright pins.
  float by = clamp((w.y + a.y) / max(baseH, 1e-4), 0.0, 1.0);
  vec3 bc;
  if (EDGE > 0.2) {
    bc = mix(c1, c0, smoothstep(0.18, 0.78, by));
    bc = mix(bc, c2, smoothstep(0.68, 0.90, by) * 0.9);
  } else {
    bc = mix(c1, c0, step(0.42, by));
    bc = mix(bc, c2, step(0.82, by) * 0.85);
  }
  float pinX = 0.62 * a.x;
  float pinY = -a.y + baseH * 0.52;
  float pinR = max(0.022, baseH * 0.2);
  float dPin = min(length(vec2(w.x - pinX, w.y - pinY)), length(vec2(w.x + pinX, w.y - pinY))) - pinR;
  float sy = max(SIZE.y, 1e-4);
  bc = mix(bc, c2, fillw(dPin / sy, 0.1));
  bc = mix(bc, c1, fillw((dPin + pinR * 0.45) / sy, 0.08));

  float d = min(dTooth, dBase);
  vec3 col = dBase <= dTooth ? bc : tc;
  float d_uv = d / sy;
  float cover = fillw(d_uv, 0.4);
  return vec4(inked(col, d_uv), cover);
}`,
});

/**
 * The hot light on one struck tooth: a rounded blade matching the tooth, white-hot along its centre and brightening
 * toward the plucked tip, with a soft halo in soft styles (`EDGE > 0.2`; flat styles go without a halo and let the
 * core shrink the quad as the layer fades). `bw` and `bh` are the blade's share of the quad's half-width and
 * half-height, so the quad carries the halo margin; `heat` scales its brightness over the flash. Colour: c0 the hot
 * core, c1 the accent rim and halo.
 */
export const toothFlash = defineShape({
  name: 'music-box-tooth-flash',
  about: 'A metal comb tooth lighting up white-hot along its blade, with a glow around it.',
  params: { bw: 0.6, bh: 0.8, round: 0.55, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float sy = max(SIZE.y, 1e-4);
  float hw = SIZE.x * p_bw;
  float hl = SIZE.y * p_bh;
  float r = min(hw * p_round, hl * 0.6);
  vec2 q = abs(w) - vec2(hw, hl) + r;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float d_uv = d / sy;
  float across = clamp(abs(w.x) / max(hw, 1e-4), 0.0, 1.0);
  float along = clamp((w.y + hl) / max(2.0 * hl, 1e-4), 0.0, 1.0);
  float heat = clamp(p_heat, 0.0, 1.2);
  float hot = (1.0 - smoothstep(0.0, 1.05, across)) * (0.55 + 0.45 * smoothstep(0.05, 0.6, along));
  hot = clamp(hot * heat, 0.0, 1.0);
  float core = soft > 0.5 ? smoothstep(0.18, 0.72, hot) : floor(hot * 3.0 + 0.5) / 3.0;
  vec3 col = mix(c1, c0, core);
  col = mix(col, c1, soft > 0.5 ? smoothstep(0.68, 0.96, across) : step(0.62, across));
  float body = fillw(d_uv, 0.22);
  float hr = 0.94 * max(min(SIZE.x - hw, SIZE.y - hl), 0.0) / sy;
  float haloA = soft > 0.5 && hr > 0.001 ? 0.78 * heat * halo(max(d_uv, 0.0), hr) : 0.0;
  float a = max(body, haloA);
  vec3 outCol = mix(c1, inked(col, d_uv), clamp(body * 1.6, 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Sparkling star glints at the tips of struck teeth. One quad holds the whole row; each tooth's glint pops at the
 * exact note time the tooth's flash starts (same schedule and tooth geometry as the effect file), scaling up fast and
 * shrinking away by the end of the flash. `stride`, `offset` and `teeth` pick which tooth each note strikes; `flash`
 * is the flash length in seconds, `uneven` how unevenly the notes are spread across the 2.2 second window after the
 * 0.32 second lead-in. Colour: c0 the star's core, c1 its accent points and halo.
 */
export const tipGlints = defineShape({
  name: 'music-box-glints',
  about: 'Eight-point star sparkles popping at the tips of comb teeth as their notes sound.',
  params: { teeth: 12, notes: 8, uneven: 0.65, phase: 0, stride: 5, offset: 0, span: 1.55, height: 1, baseH: 0.26, tune: 0.6, flash: 0.36, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float n = max(p_teeth, 1.0);
  float num = max(p_notes, 1.0);
  float totalH = p_baseH + p_height;
  float baseTop = -0.5 * totalH + p_baseH;
  float cw = 2.0 * p_span / n;
  float i = clamp(floor((w.x + p_span) / cw), 0.0, n - 1.0);
  float fi = n > 1.5 ? i / (n - 1.0) : 0.5;
  float wob = 0.14 * p_tune * sin(i * 2.399 + p_phase * 6.2831853 * 3.0);
  float frac = clamp(1.0 - 0.38 * p_tune * fi + wob, 0.42, 1.0);
  float len = p_height * frac;
  float cx = -p_span + (i + 0.5) * cw;
  float env = 0.0;
  float W = 2.2 - p_flash;
  for (int j = 0; j < 8; j++) {
    float fj = float(j);
    if (fj < p_notes - 0.5) {
      float jit = 0.42 * p_uneven * sin((fj + 1.0) * 2.17 + p_phase * 6.2831853 * 2.0);
      float tj = 0.32 + W * (fj + 0.5 + jit) / num;
      float k = mod(p_offset + fj * p_stride, n);
      if (abs(k - i) < 0.5) {
        float dt = T - tj;
        if (dt >= 0.0 && dt < p_flash) {
          float uu = dt / max(p_flash, 1e-3);
          float e = (1.0 - pow(1.0 - clamp(uu / 0.12, 0.0, 1.0), 3.0)) * (1.0 - smoothstep(0.2, 1.0, uu));
          env = max(env, e);
        }
      }
    }
  }
  if (env <= 0.002) return vec4(0.0);
  float R = max(0.17 * p_glint * env, 1e-3);
  vec2 rel = w - vec2(cx, baseTop + len + 0.02);
  float spin = i * 0.83 + p_phase * 6.2831853 * 5.0;
  float cs = cos(spin);
  float sn = sin(spin);
  vec2 q = vec2(cs * rel.x - sn * rel.y, sn * rel.x + cs * rel.y) / R;
  float s1 = pow(abs(q.x), 0.55) + pow(abs(q.y), 0.55) - 1.0;
  vec2 q2 = vec2(0.7071 * (q.x - q.y), 0.7071 * (q.x + q.y)) * 1.5;
  float s2 = pow(abs(q2.x), 0.55) + pow(abs(q2.y), 0.55) - 1.0;
  float sd = min(s1, s2);
  float sy = max(SIZE.y, 1e-4);
  float d_uv = sd * R / sy;
  float body = fillw(d_uv, 0.2);
  float haloA = EDGE > 0.2 ? 0.78 * halo(max(d_uv, 0.0), 1.2 * R / sy) : 0.0;
  float a = max(body, haloA);
  float core = clamp(-sd * 1.25, 0.0, 1.0);
  vec3 col = mix(c1, c0, EDGE > 0.2 ? core : step(0.5, core));
  return vec4(col, a);
}`,
});
