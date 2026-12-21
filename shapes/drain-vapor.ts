import { defineShape } from '../core/index.ts';

// Original shapes for lightning.drain-vapor. Both shade from the three colour slots so every recolour
// and every theme reaches them, and they return coverage through fillw/inked so flat styles stay crisp.

/** A cast-iron street drain cover seen flat on the ground. flash 0..1 serves the wet lightning glint. */
export const drainGrate = defineShape({
  name: 'drain-grate',
  about: 'An iron street drain cover on the ground: rim, grate bars, dark slots and bolt heads that glint in lightning.',
  params: { flash: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.97;
  float ang = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  // Thin outer rim, recessed throat, cast bars and an inner reinforcing ring.
  float dRim = min(0.97 - r, r - 0.79);
  float bx = abs(fract(uv.x * 2.5 + 0.5) - 0.5) / 2.5;
  float dBars = 0.048 - bx;
  float dRib = 0.030 - abs(r - 0.42);
  // Eight bolt heads set around the rim.
  float stepA = 6.2831853 / 8.0;
  float bf = fract((ang + 0.5 / 8.0) * 8.0) - 0.5;
  float dBolt = 0.034 - length(vec2(bf * stepA * 0.88, r - 0.88));
  float metal = max(max(dRim, dBolt), max(dBars, dRib));
  float cm = smoothstep(0.0, 0.028, metal);
  // Iron body c0, deep dark slots c1, lightning glint c2.
  vec2 n = uv / max(r, 1e-4);
  float topArc = smoothstep(0.06, 0.92, dot(n, vec2(-0.34, 0.94)));
  float glint = clamp(0.18 + 0.95 * p_flash, 0.0, 1.0);
  float wet = smoothstep(0.42, 0.82, vnoise(uv * 4.4 + vec2(SEED * 9.0, -p_flash * 1.4)));
  vec3 recess = mix(c1 * 0.38, c1, 0.14 + 0.20 * smoothstep(0.0, 0.7, r));
  recess = mix(recess, c2, 0.5 * wet * glint);
  float barTop = 1.0 - smoothstep(0.006, 0.036, bx);
  vec3 iron = mix(c0 * 0.6, c0, clamp(0.25 + 0.5 * topArc + 0.45 * barTop, 0.0, 1.0));
  iron = mix(iron, c2, glint * topArc * (0.45 + 0.55 * smoothstep(0.74, 0.97, r)));
  iron = mix(iron, c2, glint * 0.28 * barTop);
  vec3 rgb = mix(recess, iron, cm);
  return vec4(inked(rgb, d), fillw(d, 0.94));
}`,
});

/** A billowing vapor column pouring up from the drain: overlapping rolling lobes torn apart by age,
 * lit from behind and above by the flash. age 0..1 morphs and tears it, lit 0..1.4 is the lightning
 * backlight, curl 0..2 sets how widely the column sways and rolls. */
export const vaporPlume = defineShape({
  name: 'vapor-plume',
  about: 'A rising column of vapor from a grate, made of rolling lobes backlit from behind and above by lightning.',
  params: { age: 0, lit: 0, curl: 1 },
  glsl: `float joinVapor(float a, float b) {
  float h = max(0.08 - abs(a - b), 0.0);
  return min(a, b) - h * h / 0.32;
}
vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  float y = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float cf = 0.55 + 0.45 * p_curl;
  // Rolling billow field climbing the column as the play ages.
  float fq = 0.72 + 0.5 * p_curl;
  vec2 f = vec2(uv.x * 1.3 * fq + PLAY * 13.7, y * 2.1 * fq - a * 1.4 + PLAY * 7.3);
  float n1 = fbm(f);
  float n2 = fbm(f * 2.1 + vec2(3.1 + n1 * 1.5, -a * 0.9) + PLAY * 4.1);
  float n3 = vnoise(f * 4.3 + 6.7 - a * 0.7);
  // Sinuous sway that grows up the column.
  float drift = (sin(PLAY * 6.2831853 + a * 1.3 + y * 2.6) * 0.1
              + (vnoise(vec2(y * 2.1 + PLAY * 11.0, a * 0.7)) - 0.5) * 0.22) * cf * smoothstep(0.0, 0.5, y);
  float wx = uv.x - drift;
  // The column is a chain of overlapping lobes from the narrow throat to the ragged crown.
  float tear = smoothstep(0.32, 0.95, a);
  float top = 1.0 - 0.34 * tear * smoothstep(0.45, 1.0, y);
  float d = length(vec2(wx, y - 0.05)) - 0.085;
  d = joinVapor(d, length(vec2(wx - 0.03, y - 0.15)) - 0.19 * top);
  d = joinVapor(d, length(vec2(wx + 0.2, y - 0.3)) - 0.24 * top);
  d = joinVapor(d, length(vec2(wx - 0.22, y - 0.34)) - 0.26 * top);
  d = joinVapor(d, length(vec2(wx, y - 0.46)) - 0.32 * top);
  d = joinVapor(d, length(vec2(wx + 0.27, y - 0.56)) - 0.28 * top);
  d = joinVapor(d, length(vec2(wx - 0.28, y - 0.52)) - 0.26 * top);
  d = joinVapor(d, length(vec2(wx + 0.2, y - 0.66)) - 0.22 * top);
  d = joinVapor(d, length(vec2(wx - 0.21, y - 0.64)) - 0.24 * top);
  d = joinVapor(d, length(vec2(wx, y - 0.7)) - 0.16 * top);
  // Billow the lobes with rolling noise and erode the crown as the play ages.
  d += 0.1 * (n1 - 0.5) + 0.06 * (n2 - 0.5) + 0.025 * (n3 - 0.5);
  d += tear * (0.1 + 0.34 * smoothstep(0.3, 0.9, y)) * (0.35 + 0.65 * n2);
  // Close the throat inside the quad so the shape never touches its bottom edge.
  d = max(d, 0.045 - y);
  // Thin edges, bright folds and the upper crown catch the flash from behind.
  float rim = smoothstep(-0.28, 0.02, d);
  float fold = smoothstep(0.38, 0.72, n2 + 0.2 * n1);
  float grain = smoothstep(0.52, 0.84, 0.72 * n2 + 0.42 * n1 + 0.12 * n3);
  float above = smoothstep(0.06, 0.82, y);
  float glowAmt = clamp(p_lit, 0.0, 1.4);
  float back = clamp(glowAmt * (0.34 * rim + 0.3 * fold + 0.26 * above + 0.34 * grain), 0.0, 1.0);
  float inner = smoothstep(-0.6, -0.04, d);
  vec3 body = mix(c2, c1, clamp(0.06 + 0.52 * inner + 0.48 * fold, 0.0, 1.0));
  vec3 rgb = mix(body, c0, back * 0.84);
  rgb = mix(rgb, c0, 0.14 * glowAmt * above * grain);
  // Shadowed at the throat so the column reads as pouring out of the dark drain.
  rgb = mix(rgb, c2 * 0.7, 0.4 * (1.0 - smoothstep(0.0, 0.26, y)) * (1.0 - 0.4 * glowAmt));
  // Soft styles get a wispy veil and thinned folds; flat styles get a crisp fill and a thin ink edge.
  float cover = fillw(d, 0.5);
  if (EDGE > 0.2) {
    cover = max(cover, halo(max(d, 0.0), 0.16) * (0.32 + 0.42 * n1));
    cover *= 0.62 + 0.38 * smoothstep(0.2, 0.64, n2 + 0.24 * n1);
    cover *= 0.55 + 0.45 * smoothstep(0.0, 0.22, y);
  }
  return vec4(inked(rgb, d * 2.4), cover);
}`,
});
