// A glowing planetary shield, drawn as three layers that share one quad space:
// 0: the planet inside, a shaded globe with continents, clouds and glowing limbs;
// 1: the shield shell, a glassy energy sphere with a bright rim, a turning globe lattice and a soft halo;
// 2: the inward pulses, rings that shrink from outside the shell onto the planet and flare on contact.
// Every motion is a whole number of turns or pulses per period, so each layer loops seamlessly.
import { defineShape } from '../core/index.ts';

export const planetaryShield = defineShape({
  name: 'planetary-shield',
  about:
    'A planet globe (layer 0), its glowing shield shell with a turning latitude-longitude lattice (layer 1), and ' +
    'inward-contracting pulse rings that flare on contact with the planet (layer 2).',
  params: {
    /** 0 planet, 1 shell, 2 inward pulses. */
    layer: 0,
    /** Shell radius as a fraction of the quad half-size (the planet shares the same quad). */
    radius: 0.68,
    /** Planet radius as a share of the shell radius. */
    core: 0.6,
    /** Where the pulses start, as a share of the shell radius. */
    reach: 1.12,
    /** Pulses per period. Rounded to a whole number. */
    pulses: 3,
    /** Pulse ring thickness multiplier. */
    thickness: 1,
    /** Density and brightness of the shell lattice: 0.4 sparse, 2 dense. */
    grid: 1,
    /** Rim thickness multiplier. */
    rim: 1,
    /** Whole turns of the globe and lattice per period. Negative turns the other way. */
    spin: 1,
    /** Depth of the shell's breathing and halo pulse per period, 0..1. */
    breath: 0.6,
    /** 1 draws with no see-through paint, for themes that have none (pass 1 where fx.look.solid > 0). */
    solid: 0,
    /** Constant phase offset per play, in periods. */
    phase: 0,
  },
  // The rim is the shell's thickness: a flat theme thins it in place as the layer fades.
  thin: 'rim',
  glsl: `
// Rotate a unit vector around the vertical axis.
vec3 psSpinY(vec3 n, float a) {
  float c = cos(a), s = sin(a);
  return vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
}
// Straight-alpha "top over under".
vec4 psOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  if (p_layer < 0.5) {
    // ---- planet: a globe with continents, cloud bands and a lit limb.
    float R = max(p_radius * clamp(p_core, 0.08, 0.94), 1e-4);
    float len = length(uv);
    float d = len - R;
    vec2 s = uv / R;
    float r2 = min(dot(s, s), 1.0);
    float z = sqrt(1.0 - r2);
    float edge = 1.0 - z;
    float turn = TAU * (floor(p_spin + 0.5) * U + p_phase);
    vec3 n0 = vec3(s.x, s.y, z);
    vec3 n = psSpinY(n0, turn);
    float lon = atan(n.x, n.z);
    float lat = asin(clamp(n.y, -1.0, 1.0));
    vec2 q = vec2(lon * 1.55, lat * 2.1) + vec2(PLAY * 9.1 + p_phase * 5.0, PLAY * 4.3);
    float land = fbm(q + 0.45 * vnoise(q * 1.8 + 3.1));
    float cloud = fbm(q * 1.35 + vec2(1.7, 2.3) + vec2(0.0, PLAY * 3.0));
    vec3 L = normalize(vec3(-0.42, 0.5, 0.76));
    float diff = clamp(dot(n0, L), 0.0, 1.0);
    float limb = edge * edge * edge;
    vec3 base;
    if (EDGE > 0.2) {
      float landS = smoothstep(0.43, 0.58, land);
      float cloudS = smoothstep(0.52, 0.66, cloud);
      vec3 ocean = c0 * (0.26 + 0.70 * diff);
      vec3 ground = c1 * (0.34 + 0.74 * diff);
      base = mix(ocean, ground, landS);
      base = mix(base, c2 * (0.45 + 0.65 * diff), cloudS * 0.55);
      base += c2 * limb * 0.55;
    } else {
      float landF = step(0.5, land);
      float cloudF = step(0.64, cloud);
      base = mix(c0, c1, landF);
      base = mix(base, c2, cloudF * 0.75);
    }
    return vec4(inked(base, d), fillw(d, 0.1));
  }
  if (p_layer < 1.5) {
    // ---- shell: glassy sphere, globe lattice, bright rim, soft halo.
    float R = max(p_radius, 1e-4);
    float len = length(uv);
    float d = len - R;
    float q = len / R;
    float sp = min(q, 1.0);
    float edge = 1.0 - sqrt(max(0.0, 1.0 - sp * sp));
    float hard = clamp(p_solid, 0.0, 1.0);
    float soft = 1.0 - hard;
    float n = max(1.0, floor(p_pulses + 0.5));
    float wave = 0.5 + 0.5 * cos(TAU * n * (U + p_phase));
    float breathe = 1.0 + p_breath * 0.45 * (wave * 2.0 - 1.0);

    // Globe lattice: meridians and parallels on the front hemisphere.
    float inside = fillw(d, 0.08);
    float r2 = min(dot(uv / R, uv / R), 1.0);
    float z = sqrt(1.0 - r2);
    float turn = TAU * (floor(p_spin + 0.5) * U + p_phase);
    vec3 nvec = psSpinY(vec3(uv.x / R, uv.y / R, z), turn);
    float lon = atan(nvec.x, nvec.z);
    float lat = asin(clamp(nvec.y, -1.0, 1.0));
    float cells = clamp(floor(5.0 * p_grid + 0.5), 2.0, 12.0);
    float merAng = abs(fract(lon / TAU * cells + 0.5) - 0.5) * (TAU / cells);
    float dMer = R * merAng * max(cos(lat), 0.16);
    float latN = max(2.0, floor(4.0 * p_grid + 0.5));
    float parAng = abs(fract(lat / 3.1415927 * latN + 0.5) - 0.5) * (3.1415927 / latN);
    float dPar = R * parAng;
    float lw = 0.010 + 0.005 * p_grid;
    float gridLine = max(stroke(dMer, lw), stroke(dPar, lw));
    float gridFade = mix((1.0 - smoothstep(0.86, 1.0, q)), 1.0 - step(0.9, q), hard);
    float gridA = min(1.0, gridLine * mix(clamp(p_grid * 0.95, 0.0, 1.4), 1.0, hard)) * inside * gridFade;

    // Interior film: clear in the middle, thicker toward the limb, breathing with the pulse wave.
    float tintA = soft * inside * (0.045 + 0.20 * edge * edge) * (0.7 + 0.3 * breathe);
    vec4 col = vec4(mix(c0, c1, 0.45 * edge * edge), tintA);
    // Lattice lines: the shell's main colour lifted toward its hot highlight near the limb.
    col = psOver(vec4(mix(c0, c1, 0.10 + 0.32 * edge), gridA), col);

    // Rim and halo.
    float rimHalf = p_rim * 0.021 * (0.85 + 0.35 * p_breath * wave);
    float rimLine = stroke(d, rimHalf);
    float haloA = soft * (0.22 + 0.18 * p_breath + 0.34 * p_breath * wave)
      * halo(max(d, 0.0), 0.14 * (0.9 + 0.15 * p_breath * wave)) * smoothstep(-0.025, 0.0, d);
    float hot = clamp(0.12 + 0.38 * p_breath * wave, 0.0, 1.0);
    vec4 rimLayer = vec4(mix(c0, c1, hot), clamp(rimLine + haloA * (1.0 - rimLine), 0.0, 1.0));
    return psOver(rimLayer, col);
  }
  // ---- pulses: rings travelling inward from outside the shell onto the planet.
  float R = max(p_radius, 1e-4);
  float len = length(uv);
  float n = clamp(floor(p_pulses + 0.5), 1.0, 8.0);
  float outer = min(R * p_reach, 0.94);
  float inner = max(R * clamp(p_core, 0.08, 0.94), 0.02);
  float scale = max(R / 0.68, 0.3);
  float hard = clamp(p_solid, 0.0, 1.0);
  float soft = 1.0 - hard;
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    if (float(i) < n - 0.5) {
      float t = fract(U + float(i) / n + p_phase);
      float e = t * t * (1.55 - 0.55 * t);
      float rr = mix(outer, inner, e);
      float dr = len - rr;
      float hw = p_thickness * 0.022 * (0.52 + 1.05 * t) * scale;
      float line = stroke(dr, hw);
      float glow = soft * 0.45 * halo(abs(dr), hw * 2.2 + 0.01);
      float trail = soft * 0.25 * halo(max(dr, 0.0), hw * 3.5 + 0.02);
      float cov = max(max(line, glow), trail);
      float envSoft = smoothstep(0.0, 0.08, t) * (0.45 + 0.55 * t) * (1.0 - smoothstep(0.90, 0.995, t));
      float envFlat = step(0.06, t) * (1.0 - step(0.95, t));
      float env = mix(envSoft, envFlat, hard);
      float hotness = clamp(0.5 - dr / max(hw, 1e-4) * 0.5, 0.0, 1.0);
      vec3 rc = mix(c0, c1, hotness * (0.55 + 0.45 * t));
      acc = psOver(vec4(rc, cov * env), acc);

      // Contact flare where the pulse meets the planet's surface.
      float hit = smoothstep(0.86, 0.97, t) * (1.0 - smoothstep(0.97, 0.999, t));
      if (hit > 1e-4) {
        float hwH = p_thickness * 0.030 * scale * (0.65 + 0.75 * hit);
        float dh = len - inner;
        float cl = stroke(dh, hwH);
        float cg = soft * 0.55 * halo(abs(dh), hwH * 2.4 + 0.012);
        float cc = max(cl, cg) * mix(hit, step(0.45, hit), hard);
        vec3 hc = mix(c2, c1, 0.35 + 0.45 * hit);
        acc = psOver(vec4(hc, cc), acc);
      }
    }
  }
  return acc;
}`,
});
