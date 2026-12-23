// Shapes for light.cascading-brass-buttons: four-point glints that catch one brass button after another
// down a coat front, and the warm sheen that pools on each button face as its glint passes.
import { defineShape } from '../core/define.ts';

/**
 * A column of four-point star glints, one on each brass button, igniting top to bottom as the cascade passes.
 * c0: outer ray tips, c1: hot centre and bloom, c2: inner root of each ray.
 */
export const brassGlints = defineShape({
  name: 'brass-button-glints',
  about: 'Four-point glints on a column of buttons that flash one after another down the row.',
  params: {
    count: 5,
    spacing: 0.42,
    reach: 0.44,
    breadth: 0.18,
    step: 0.14,
    linger: 0.32,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float n = clamp(floor(p_count + 0.5), 3.0, 6.0);
  float nS = max(1.0, n - 1.0);
  float seed = floor(SEED * 97.0);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float minD = 10.0;
  float haloEnv = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi + 0.5 < n) {
      float yc = p_spacing * (nS * 0.5 - fi);
      float t = T - fi * p_step;
      if (t > 0.0) {
        float ph = t / max(p_linger, 0.06);
        float rise = smoothstep(0.0, 0.10, ph);
        float drop = 1.0 - smoothstep(0.48, 1.0, ph);
        float env = rise * drop;
        env *= 0.88 + 0.12 * sin(ph * 24.0 + fi * 2.1);
        if (env > 0.004) {
          float ang = (hash21(vec2(fi * 3.7 + 1.3, seed + 0.5)) - 0.5) * 0.5 + 0.2;
          vec2 d = q - vec2(0.0, yc);
          vec2 r = rot2(ang) * d;
          float R = max(p_reach * env, 0.012);
          float B = max(p_breadth * env, 0.004);
          vec2 a = abs(r);
          float hmin = min(a.x, a.y);
          float wmax = max(a.x, a.y);
          float taper = clamp(1.0 - wmax / R, 0.0, 1.0);
          float sd = max(hmin - B * pow(taper, 2.35), wmax - R);
          // A short diagonal cross sits inside the main four-point star.
          vec2 a2 = abs(rot2(0.7853982) * r);
          float h2 = min(a2.x, a2.y);
          float w2 = max(a2.x, a2.y);
          float R2 = R * 0.46;
          float sd2 = max(h2 - B * 0.72 * pow(clamp(1.0 - w2 / max(R2, 1e-3), 0.0, 1.0), 2.2), w2 - R2);
          float starCov = max(fillw(sd, 0.22), fillw(sd2, 0.16) * 0.8);
          if (starCov > 0.001) {
            vec3 starCol = mix(c0, c1, smoothstep(0.0, 0.62, wmax / R));
            starCol = mix(starCol, c2, 0.5 * fillw(sd + B * 0.45, 0.1));
            col = mix(col, starCol, starCov);
            cov = max(cov, starCov);
          }
          float cr = length(d) / max(B * 2.1, 0.014);
          float core = clamp(1.0 - cr, 0.0, 1.0);
          core = core * core * env;
          if (core > 0.002) {
            col = mix(col, c1, core * 0.85);
            cov = max(cov, core * 0.9);
          }
          float hd = length(d) - R * 0.12;
          minD = min(minD, max(hd, 0.0));
          haloEnv = max(haloEnv, env);
        }
      }
    }
  }
  float glow = EDGE > 0.2 ? EDGE * 0.5 * halo(max(minD, 0.0), p_breadth * 3.4 + 0.14) * haloEnv : 0.0;
  float a = clamp(max(cov, glow), 0.0, 1.0);
  vec3 softCol = mix(c0, c1, 0.35);
  vec3 rgb = cov > 0.001 ? col : softCol;
  if (glow > cov) rgb = mix(rgb, softCol, clamp((glow - cov) / max(glow, 1e-3), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * The warm sheen a passing glint leaves on a brass button face: a bright crescent on the rim and a soft pool
 * of light across the disc, appearing top to bottom with the cascade.
 * c0: warm face sheen, c1: bright crescent and hot core, c2: shaded rim edge.
 */
export const brassSheen = defineShape({
  name: 'brass-button-sheen',
  about: 'A soft warm sheen and bright rim crescent pooling over each brass button as its glint passes.',
  params: {
    count: 5,
    spacing: 0.42,
    step: 0.14,
    linger: 0.32,
    radius: 0.15,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float n = clamp(floor(p_count + 0.5), 3.0, 6.0);
  float nS = max(1.0, n - 1.0);
  float R = max(p_radius, 0.02);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float minD = 10.0;
  float envMax = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi + 0.5 < n) {
      float yc = p_spacing * (nS * 0.5 - fi);
      float t = T - fi * p_step;
      if (t > 0.0) {
        float ph = t / max(p_linger, 0.06);
        float env = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.42, 1.0, ph));
        if (env > 0.004) {
          vec2 d = q - vec2(0.0, yc);
          float r = length(d) / R;
          vec2 dir = normalize(d + vec2(1e-5, 0.0));
          float side = clamp(dot(dir, vec2(-0.58, 0.81)), 0.0, 1.0);
          float faceD = (r - 0.98) * R;
          float rimD = (abs(r - 0.80) - 0.11) * R;
          float rim = fillw(rimD, 0.08) * smoothstep(0.12, 0.72, side);
          float grad = clamp(0.30 + 0.70 * side, 0.0, 1.0);
          vec3 sc = mix(c0, c1, clamp(rim + 0.35 * grad * env, 0.0, 1.0));
          sc = mix(sc, c2, clamp(0.65 - grad * 0.75, 0.0, 1.0) * 0.55);
          float a = rim * 0.92;
          if (EDGE > 0.2) {
            // Soft styles get a rounded warm pool of light over the whole face.
            float pool = fillw(faceD, 0.3) * env * (0.16 + 0.42 * grad);
            a = max(a, pool);
          }
          a = clamp(a, 0.0, 1.0);
          if (a > 0.001) {
            col = mix(col, sc, a);
            cov = max(cov, a);
          }
          float cr = length(d) / max(R * 0.34, 0.012);
          float coreD = (cr - 1.0) * R * 0.34;
          float core = fillw(coreD, 0.12) * env;
          if (core > 0.001) {
            col = mix(col, c1, core * 0.9);
            cov = max(cov, core);
          }
          minD = min(minD, max(faceD, 0.0));
          envMax = max(envMax, env);
        }
      }
    }
  }
  if (EDGE > 0.2) {
    float h = EDGE * 0.5 * clamp(p_bloom, 0.0, 2.0) * halo(max(minD, 0.0), R * 1.35) * envMax;
    if (h > cov) {
      col = mix(col, c0, clamp((h - cov) / max(h, 1e-3), 0.0, 1.0));
      cov = h;
    }
  }
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

/**
 * The front of one turned brass button, drawn in 2D hosts in place of the solid: a rolled rim around a gently
 * domed face with a small raised centre boss, lit from the upper left.
 * c0: domed face, c1: rim and specular highlight, c2: shaded side of the rim and face.
 */
export const brassButton = defineShape({
  name: 'brass-button-face',
  about: 'A round turned brass button face: rolled rim, domed face and a small raised centre boss.',
  params: { rim: 0.2, boss: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edge = r - 0.98;
  float rimIn = 0.98 - clamp(p_rim, 0.06, 0.34) * 1.9;
  vec2 ld = normalize(vec2(-0.55, 0.83));
  float lit = clamp(dot(uv / max(r, 1e-4), ld) * 0.5 + 0.5, 0.0, 1.0);
  // rolled rim: bright on the lit side, shaded on the far side
  float rimBand = smoothstep(rimIn - 0.025, rimIn + 0.025, r);
  vec3 rimCol = mix(c2, c1, smoothstep(0.12, 0.86, lit));
  rimCol = mix(rimCol, c1, smoothstep(0.58, 0.96, r) * 0.3);
  // domed face lit from the upper left
  float dome = clamp(lit * 0.86 + 0.14, 0.0, 1.0);
  vec3 faceCol = mix(c2, c0, dome * 0.85 + 0.15);
  faceCol = mix(faceCol, c1, smoothstep(0.42, 0.92, dome) * 0.22);
  // small raised centre boss
  float bossD = (r - clamp(p_boss, 0.12, 0.5)) * 1.0;
  float boss = fillw(bossD, 0.2);
  vec3 bossCol = mix(c2, c0, clamp(lit * 0.9 + 0.18, 0.0, 1.0));
  bossCol = mix(bossCol, c1, smoothstep(0.4, 0.92, lit) * 0.38);
  vec3 col = mix(faceCol, bossCol, boss);
  col = mix(col, rimCol, rimBand);
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.07, abs(r - rimIn))) * 0.35 * lit);
  return vec4(inked(col, edge), fillw(edge, 0.22));
}`,
});
