import { defineShape } from '../core/define.ts';

export const lidRimFold = defineShape({
  name: 'lid-rim-fold',
  about: 'A crimped metal lid whose folded rim bends the travelling highlight into pleated glints.',
  params: { pass: 0, folds: 20, crimp: 0.55, band: 0.2, x: -1.12, angle: 0.32, spin: 0.35, glint: 0.7, rays: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6) - p_spin * U;
  float fold = cos(p_folds * ang);
  float outer = 0.79 + 0.05 * p_crimp * fold;
  float grain = PLAY * 13.0;

  if (p_pass < 0.5) {
    // Stamped metal top: clean lathe-turned rings over a slanted sheen.
    float rings = 0.5 + 0.5 * sin(r * 54.0 + grain);
    float base = clamp(0.14 + 0.20 * rings + 0.28 * uv.y + 0.20 * uv.x, 0.0, 1.0);
    vec3 metal = mix(c1 * 0.60, c0, base);
    // hub dimple
    float hub = (1.0 - smoothstep(0.055, 0.10, r));
    metal = mix(metal, c0, hub * 0.50);
    metal = mix(metal, c1 * 0.62, stroke(abs(r - 0.105), 0.012) * 0.8);
    // two pressed grooves
    float g1 = abs(r - 0.315);
    metal = mix(metal, c1 * 0.55, stroke(g1, 0.013) * 0.9);
    metal = mix(metal, c2, stroke(abs(g1 - 0.026), 0.009) * 0.70);
    float g2 = abs(r - 0.455);
    metal = mix(metal, c1 * 0.55, stroke(g2, 0.013) * 0.9);
    metal = mix(metal, c2, stroke(abs(g2 - 0.026), 0.009) * 0.70);
    // Rolled rim folded down into the pleated skirt.
    float rim = smoothstep(0.585, 0.625, r);
    float crease = 1.0 - smoothstep(0.0, 0.032, abs(r - 0.615));
    metal = mix(metal, c1 * 0.50, crease * 0.92);
    float roll = sin(clamp((r - 0.62) / max(outer - 0.62, 0.001), 0.0, 1.0) * 3.14159265);
    float pleat = 0.5 + 0.5 * fold;
    vec3 rimCol = mix(c1 * 0.60, c0, 0.28 + 0.62 * pleat);
    rimCol = mix(rimCol, c2, (0.30 + 0.50 * pleat) * roll * roll);
    rimCol = mix(rimCol, c1 * 0.62, (1.0 - pleat) * 0.66);
    metal = mix(metal, rimCol, rim);
    metal = mix(metal, c2, (1.0 - smoothstep(0.0, 0.034, outer - r)) * (0.55 + 0.45 * pleat));
    return vec4(inked(metal, r - outer), fillw(r - outer, 0.9));
  }

  vec2 n = vec2(cos(p_angle), sin(p_angle));
  vec2 t = vec2(-n.y, n.x);
  float u = dot(uv, n);
  float halfBand = p_band * 0.5;

  if (p_pass < 1.5) {
    // The highlight strip bends over the folds as it reaches the crimped rim.
    float rimZone = smoothstep(0.54, 0.74, r);
    float warp = p_crimp * 0.170 * fold * rimZone;
    float lane = (u - p_x) + warp;
    float a = abs(lane);
    float dMain = a - halfBand;
    float dEcho = abs(a - halfBand * 1.9) - halfBand * 0.16;
    float d = max(min(dMain, dEcho), r - outer);
    float hotness = 1.0 - smoothstep(0.0, halfBand * 0.85, a);
    vec3 beam = mix(c0, c1, 1.0 - smoothstep(halfBand * 0.15, halfBand * 1.05, a));
    beam = mix(beam, c2, hotness);
    return vec4(beam, fillw(d, 0.9));
  }

  if (p_pass < 2.5) {
    // Fold crests flash as the strip sweeps past them: streaks on the skirt, beads on the rim roll.
    float crest = sqrt(max(2.0 * (1.0 - fold), 0.0)) / max(p_folds, 1.0) * r;
    float dStreak = crest - (0.012 + 0.026 * p_glint);
    float dRim = abs(r - 0.688) - (0.020 + 0.020 * p_glint);
    float dSpot = max(crest - (0.008 + 0.018 * p_glint), dRim);
    float dSkirt = max(0.625 - r, r - outer);
    float dReach = abs(u - p_x) - halfBand * 1.40;
    float d = max(max(min(dStreak, dSpot), dSkirt), dReach);
    float hotness = 1.0 - smoothstep(0.0, halfBand * 1.40, abs(u - p_x));
    vec3 beam = mix(c0, c1, 0.35 + 0.65 * hotness);
    beam = mix(beam, c2, 0.70 * hotness * hotness);
    return vec4(beam, fillw(d, 0.9));
  }

  // Star glints where the strip crosses the folded rim.
  if (p_rays <= 0.001) return vec4(c0, 0.0);
  float rLip = 0.70;
  float chord2 = rLip * rLip - p_x * p_x;
  float chord = sqrt(max(chord2, 0.0));
  float rays = p_rays * 0.23;
  vec2 q1 = uv - (p_x * n + chord * t);
  vec2 q2 = uv - (p_x * n - chord * t);
  vec2 a1 = abs(q1);
  vec2 a2 = abs(q2);
  float s1 = a1.x + a1.y + 2.7 * sqrt(a1.x * a1.y) - rays;
  float s2 = a2.x + a2.y + 2.7 * sqrt(a2.x * a2.y) - rays;
  float star = min(s1, s2);
  float mask = fillw(star * 0.33, 0.12) * smoothstep(0.0, 0.015, chord2);
  float dist = min(length(q1), length(q2));
  float bloom = EDGE * halo(dist, 0.60 * rays + 0.001);
  vec3 col = mix(c0, c1, 1.0 - smoothstep(0.0, 0.38 * rays + 0.001, dist));
  return vec4(col, max(mask, bloom));
}`,
});
