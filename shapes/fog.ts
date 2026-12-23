// Seamless looping ground fog bank shader for weather.fog.
// Uses horizontally periodic multi-octave value noise stretched along x for calm, laminar horizontal mist banks
// that drift slowly, billow and part into open gaps, and close back to the exact same state at U = 1.
// Soft themes (flat = 0) draw velvety feathered mist; flat themes (flat = 1) draw opaque stylized cel/pixel banks.
import { defineShape } from '../core/define.ts';

export const fogBank = defineShape({
  name: 'fog-bank',
  about: 'A wide, calm horizontal bank of low ground fog with rolling billows and parting gaps that loops seamlessly.',
  params: {
    /** Horizontal drift in whole periodic tile cycles per loop; rounded to an integer so U = 0 matches U = 1. */
    scroll: 1,
    /** Horizontal pattern scale (higher = finer folds). */
    scale: 1,
    /** Mist thickness / opacity strength. */
    density: 1,
    /** How widely the rolling edges part into clear gaps (0..1). */
    parting: 0.5,
    /** Per-bank and per-seed phase offset (0..1). */
    phase: 0,
    /** Per-bank vertical noise offset so stacked layers have independent shapes. */
    seed: 0,
    /** Dissolution factor animated from 1 to 0 on stop() so the bank thins and parts away cleanly. */
    thin: 1,
    /** Highlight softness mixing rolling crests toward c1 (0..1). */
    pale: 0.55,
    /** Set to 1 on flat themes (fx.look.solid > 0) for opaque stylized cel/pixel mist ribbons with zero ghosts. */
    flat: 0,
  },
  glsl: `float fogHash(vec2 c, float per) {
  vec2 w = vec2(mod(c.x, per), mod(c.y, 32.0));
  return hash21(w + 13.7);
}
float fogNoise(vec2 p, float per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = fogHash(i, per);
  float b = fogHash(i + vec2(1.0, 0.0), per);
  float c = fogHash(i + vec2(0.0, 1.0), per);
  float d = fogHash(i + vec2(1.0, 1.0), per);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
vec4 shape(vec2 uv) {
  float ny = uv.y * 0.5 + 0.5;
  // Integer cycle counts guarantee U = 0 and U = 1 evaluate the exact same periodic noise cells.
  float sc1 = floor(p_scroll + 0.5);
  float sc2 = sc1 + (sc1 > 0.5 ? 1.0 : (sc1 < -0.5 ? -1.0 : 0.0));
  float ang = 6.2831853 * (U + p_phase);
  float swayY = 0.16 * sin(ang);
  float rollY = 0.18 * cos(ang);

  // Horizontally stretched periodic noise creates calm, rolling stratified mist banks with billowy tops.
  float sx = uv.x * p_scale;
  float n1 = fogNoise(vec2(sx * 1.45 - sc1 * 6.0 * U + p_phase * 6.0, ny * 1.85 + swayY + p_seed * 4.3), 6.0);
  float n2 = fogNoise(vec2(sx * 2.9 - sc2 * 12.0 * U + p_phase * 12.0 + 2.7, ny * 3.4 + rollY + p_seed * 7.1), 12.0);
  float n3 = fogNoise(vec2(sx * 5.8 - sc1 * 24.0 * U + p_phase * 24.0 + 5.9, ny * 5.6 - swayY + p_seed * 11.3), 24.0);
  float billow = n1 * 0.56 + n2 * 0.30 + n3 * 0.14;

  // Broad drifting clearings that roll and part so the scene shows through open gaps.
  float gap = fogNoise(vec2(sx * 1.25 - sc1 * 4.0 * U + p_phase * 4.0 + 1.9, ny * 0.9 + 0.22 * sin(ang) + p_seed * 2.9), 4.0);
  // Undulating top silhouette (billowing hills and valleys) plus organic feathered ends so there is never a boxy edge.
  float arch = clamp(1.0 - pow(abs(uv.x), 2.0) * (0.48 + 0.52 * ny), 0.0, 1.0);
  float xEdge = (1.0 - smoothstep(0.42, 0.96, abs(uv.x) + (0.5 - n1) * 0.22));
  float botSoft = smoothstep(0.02 + n2 * 0.06, 0.24 + n1 * 0.08, ny);
  float topSoft = (1.0 - smoothstep(0.18, 0.96, ny));
  float envelope = xEdge * botSoft * topSoft * (0.35 + 0.65 * arch);

  // Density peaks low near the ground and falls away upward, sculpted by rolling billows and parting clearings.
  float heightFall = 1.0 - smoothstep(0.05, 0.92, ny + (0.45 - billow) * 0.48);
  float field = heightFall * (0.52 + 0.62 * billow) - p_parting * 0.44 * (1.0 - gap);

  if (p_flat > 0.5) {
    // Opaque stylized cel/pixel laminar mist ribbons: wide horizontal strata, clear open gaps, zero ghosts.
    float strata = 0.5 + 0.5 * sin((ny * 2.2 + n1 * 0.75 - 0.14 * sin(ang)) * 6.2831853 + p_seed * 6.2831853);
    float smoothBillow = n1 * 0.58 + n2 * 0.24 + strata * 0.18;
    float flatFall = 1.0 - smoothstep(0.06, 0.86, ny + (0.46 - smoothBillow) * 0.52);
    float flatField = (flatFall * (0.50 + 0.56 * smoothBillow) - p_parting * 0.46 * (1.0 - gap)) * xEdge * botSoft;
    float thresh = mix(0.50, 0.22, clamp(p_density * 0.55, 0.0, 1.0)) + (1.0 - p_thin) * 0.62;
    float d = (thresh - flatField) * 0.9;
    float cover = fillw(d, 0.24) * step(0.18, p_thin);
    float crest = step(0.50, smoothBillow * 0.7 + ny * 0.34);
    float belly = step(ny, 0.24 + (1.0 - smoothBillow) * 0.14);
    vec3 col = mix(c0, c2, belly * 0.52);
    col = mix(col, c1, crest * p_pale * 0.68);
    // Slightly thinner ink outline as the ribbons narrow during dissipation so no solid-ink crumb appears.
    float inkScale = mix(1.8, 1.25, clamp(p_thin, 0.0, 1.0));
    return vec4(inked(col, d * inkScale), cover);
  }

  // Soft-theme velvety mist: organic feathered billows, thickest near the floor, fading upward with open gaps.
  float mist = smoothstep(0.08, 0.62, field) * envelope;
  float cover = clamp(mist * (0.46 * p_density + 0.16) * p_thin, 0.0, 0.66);
  vec3 col = mix(c2, c0, smoothstep(0.06, 0.52, ny + billow * 0.24));
  col = mix(col, c1, smoothstep(0.42, 0.86, billow) * p_pale);
  return vec4(col, cover);
}`,
});
