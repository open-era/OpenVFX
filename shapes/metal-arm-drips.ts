// Shapes for drips sliding down a polished metal arm and bending the reflected image on it.
// The arm is designed as a cylindrical limb in space: its curved surface shades from a dark flank (c1)
// through a broad body (c0) to a bright polished band (c2). Beads sit on lanes around that cylinder,
// each a small lens that pinches the reflected sunset below them, and shed droplets off the claw.
import { defineShape } from '../core/define.ts';

// Shared inputs for the three arm layers so the beads, their wet trails and the bent reflection stay aligned.
const armDrops = { phase: 0, time: 0, count: 3, dropSize: 1, fallSpeed: 1, runStreak: 1, spread: 0.62, armWidth: 1, refraction: 1, gloss: 0.85 };

// Shared GLSL: the arm's curved axis, its jointed silhouette (SDF) and the closed-form motion of every bead.
const shared = `
float axisX(float y) { return 0.08 * sin(0.85 * y + 0.35) - 0.05; }
float limbHalf(float y) {
  float t = clamp((y + 1.2) / 2.4, 0.0, 1.0);
  float bump = (y + 0.06) / 0.42;
  return 0.24 + 0.13 * t + 0.042 * exp(-bump * bump);
}
// Local arm coordinates in design units (the shape scales with its quad): x straightened across the limb
// (widened by armWidth), y along it.
vec2 armA(vec2 uv) {
  vec2 p = vec2(uv.x * 0.95, uv.y * 2.0);
  return vec2((p.x - axisX(p.y)) / max(p_armWidth, 0.4), p.y);
}
float sdSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
// The two polished limb sleeves between the joints; the reflection lies on these.
float limbSDF(vec2 a) {
  float d = sdSeg(a, vec2(0.0, 1.20), vec2(0.0, 0.04), 0.38, 0.34);
  return min(d, sdSeg(a, vec2(0.0, -0.10), vec2(0.0, -1.08), 0.37, 0.27));
}
// The joint balls (shoulder, elbow, wrist) that stay bare metal.
float jointSDF(vec2 a) {
  float d = length(a - vec2(0.0, 1.32)) - 0.52;
  d = min(d, length(a - vec2(0.0, -0.05)) - 0.39);
  return min(d, length(a - vec2(0.0, -1.20)) - 0.26);
}
float armSDF(vec2 a) {
  // sleeves and joints, plus a two-finger pincer with an inner thumb rod
  float d = min(limbSDF(a), jointSDF(a));
  d = min(d, sdSeg(a, vec2(-0.15, -1.30), vec2(-0.34, -1.58), 0.115, 0.085));
  d = min(d, sdSeg(a, vec2(-0.34, -1.58), vec2(-0.24, -1.80), 0.085, 0.055));
  d = min(d, sdSeg(a, vec2(0.15, -1.30), vec2(0.34, -1.58), 0.115, 0.085));
  d = min(d, sdSeg(a, vec2(0.34, -1.58), vec2(0.24, -1.80), 0.085, 0.055));
  d = min(d, sdSeg(a, vec2(0.0, -1.36), vec2(0.0, -1.70), 0.085, 0.055));
  return d;
}
// Drop i: x lateral lane, y along the arm, z bead radius (0 when absent), w progress down the limb.
vec4 dropState(float i) {
  float cnt = max(p_count, 1.0);
  float lane = ((i + 0.5) / cnt * 2.0 - 1.0) * p_spread * 0.92 + 0.05 * sin(i * 2.3 + p_phase * 6.283 + 0.4);
  lane = clamp(lane, -0.78, 0.78);
  float start = (i / max(cnt - 1.0, 1.0)) * 0.52 + 0.04 * fract(p_phase * 3.1);
  float prog = (p_time - start) / 0.56 * p_fallSpeed;
  float s = clamp(prog, 0.0, 1.0);
  float appear = smoothstep(0.0, 0.06, s);
  float leave = 1.0 - smoothstep(0.94, 1.0, s);
  float r = p_dropSize * (0.190 + 0.022 * sin(i * 1.7 + p_phase * 4.3)) * appear * leave;
  float y = mix(1.16, -1.30, s);
  float x = lane * limbHalf(y) * 0.44 + 0.035 * sin(y * 2.2 + i * 1.9 + p_phase * 6.283);
  return vec4(x, y, r, s);
}
`;

export const metalArm = defineShape({
  name: 'metal-arm',
  about: 'A jointed polished metal arm: shoulder ball, upper limb, elbow, forearm, wrist and pincer claw.',
  params: armDrops,
  glsl: `${shared}
vec4 shape(vec2 uv) {
  vec2 a = armA(uv);
  float d = armSDF(a);
  float side = clamp(a.x / 0.36, -1.0, 1.0);
  float lit = smoothstep(-0.62, 0.52, side);
  vec3 col = mix(c1, c0, lit);
  // Bright polished band down one flank of the cylinder, with a soft bounce on the other.
  float spec = 1.0 - smoothstep(0.0, 0.26, abs(side - 0.46));
  col = mix(col, c2, 0.80 * spec);
  float bounce = 1.0 - smoothstep(0.0, 0.20, abs(side + 0.80));
  col = mix(col, mix(c0, c2, 0.30), 0.28 * bounce);
  // Fine brushed grain along the limb.
  float grain = vnoise(vec2(a.x * 11.0, a.y * 2.4));
  col *= 0.95 + 0.08 * grain;
  // Dark grooves clasping the shoulder, elbow and wrist joints, and a cuff seam on the forearm.
  float g1 = abs(length(a - vec2(0.0, 1.32)) - 0.48);
  float g2 = abs(length(a - vec2(0.0, -0.05)) - 0.355);
  float g3 = abs(length(a - vec2(0.0, -1.20)) - 0.23);
  float groove = min(min(g1, g2), g3);
  col = mix(col, c1 * 0.60, fillw(groove - 0.014, 0.028) * 0.82);
  float cuff = abs(a.y + 0.94);
  col = mix(col, c1 * 0.68, fillw(cuff - 0.012, 0.028) * 0.55);
  col = inked(col, d * 0.70);
  return vec4(col, fillw(d, 0.3));
}`,
});

export const armReflection = defineShape({
  name: 'arm-reflection',
  about: 'A reflected sunset skyline with a bright sun bent and pinched around the sliding drips.',
  params: armDrops,
  glsl: `${shared}
vec3 reflectedScene(vec2 s) {
  float sx = s.x;
  float sy = s.y;
  float horizon = 0.0;
  float dh = sy - horizon;
  float hz = exp(-dh * dh / 0.75);
  // Sky: accent bright near the horizon, deeper high up, with a few soft darker cloud bands.
  vec3 col = c0 * (0.72 + 0.30 * clamp(hz, 0.0, 1.0));
  float cl = sin(sy * 4.6 + 1.1 + 0.5 * sin(sx * 3.4));
  col = mix(col, c0 * 0.60, 0.55 * smoothstep(0.50, 1.0, cl) * smoothstep(0.22, 0.50, sy));
  // Warm glow hugging the horizon behind the skyline.
  col = mix(col, c1, 0.40 * (1.0 - smoothstep(0.0, 0.36, sy)) * smoothstep(-0.02, 0.05, sy));
  // Big sun disc with a halo above the horizon.
  float sdx = sx - 0.05;
  float sdy = sy - 0.60;
  float sd = sqrt(sdx * sdx + sdy * sdy);
  float halo = exp(-(sd * sd) / 0.085);
  float above = smoothstep(horizon - 0.02, horizon + 0.05, sy);
  col = mix(col, c1, 0.38 * halo * above);
  col = mix(col, c1, (1.0 - smoothstep(0.205, 0.235, sd)) * above);
  // Dark water below the horizon with the sun's shimmering path.
  float water = 1.0 - smoothstep(horizon - 0.025, horizon + 0.025, sy);
  vec3 wcol = mix(c2 * 0.55, c2 * 0.85, smoothstep(-1.15, horizon, sy));
  col = mix(col, wcol, water);
  float sp = 1.0 - smoothstep(0.03, 0.14, abs(sx - 0.05 + 0.06 * sin(sy * 7.0)));
  sp *= smoothstep(-1.10, -0.80, sy) * (1.0 - smoothstep(horizon - 0.04, horizon - 0.16, sy));
  sp *= 0.55 + 0.45 * sin(sy * 11.0 + 0.8);
  col = mix(col, c1, 0.82 * clamp(sp, 0.0, 1.0) * water);
  // Bold skyline silhouette: a row of dark towers with sunlit roof edges and a lit window column.
  float bxf = (sx + 0.44) * 4.2;
  float bx = floor(bxf);
  float top = horizon + 0.02 + 0.26 * hash21(vec2(bx, 7.3));
  float gap = step(0.18, hash21(vec2(bx, 3.1)));
  float inside = step(horizon - 0.01, sy) * gap * step(-0.60, sx) * step(sx, 0.60);
  float bldg = step(sy, top) * inside;
  col = mix(col, c2 * 0.42, bldg);
  // Sunlit roof rim on each tower.
  float rim = (1.0 - smoothstep(0.0, 0.045, top - sy)) * inside;
  col = mix(col, c1, 0.75 * rim);
  // A column of lit windows on some towers.
  float wx = fract(bxf);
  float wy = fract(sy * 5.0);
  float lit = step(0.34, wx) * step(wx, 0.66) * step(0.38, wy) * step(wy, 0.62)
    * step(0.60, hash21(vec2(bx, 5.2)));
  col = mix(col, c1, 0.85 * lit * bldg);
  return col;
}
// Each drop acts as a small lens: lookups bend toward its centre, and the wet wake above it kinks sideways.
vec2 warpSample(vec2 a) {
  vec2 s = a;
  for (int i = 0; i < 6; i++) {
    if (float(i) < p_count) {
      vec4 d = dropState(float(i));
      float r = d.z;
      if (r > 0.001) {
        vec2 v = a - d.xy;
        float rr = r * 2.3;
        float g = exp(-dot(v, v) / max(rr * rr, 1e-4));
        s -= v * (p_refraction * 1.30) * g;
        float above = a.y - d.y;
        float wakeLen = r * (1.8 + 3.4 * p_runStreak);
        float wAlong = step(0.0, above) * (1.0 - smoothstep(0.0, wakeLen, above));
        float ax = (a.x - d.x) / (r * 0.78);
        float wAcross = exp(-ax * ax);
        float wob = sin(above * 19.0 + p_phase * 6.283 + float(i) * 2.0);
        s.x += p_refraction * 0.62 * r * wAlong * wAcross * wob;
        s.y += p_refraction * 0.32 * r * wAlong * wAcross;
      }
    }
  }
  return s;
}
vec4 shape(vec2 uv) {
  vec2 a = armA(uv);
  // The reflection lies on the polished sleeves only; the joint balls, wrist and claw stay bare metal.
  float mask = fillw(max(limbSDF(a), -jointSDF(a)), 0.25);
  vec3 col = reflectedScene(warpSample(a));
  float side = clamp(a.x / 0.36, -1.0, 1.0);
  col *= 0.86 + 0.14 * cos(side * 1.10 - 0.22);
  float gl = clamp((p_gloss - 0.35) / 0.95, 0.0, 1.3);
  col *= 0.58 + 0.55 * gl;
  // A polished streak sweeps across the reflected image.
  float streak = 1.0 - smoothstep(0.0, 0.11, abs(side - 0.36));
  col = mix(col, c1, 0.18 * gl * streak);
  return vec4(col, mask * clamp(0.86 + 0.08 * gl, 0.82, 0.96));
}`,
});

export const slidingDrips = defineShape({
  name: 'metal-arm-drips',
  about: 'Glossy sliding drops with tapering wet trails and bright broken highlights.',
  params: armDrops,
  glsl: `${shared}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * 0.95, uv.y * 2.0);
  // Drops and their wet trails ride the arm surface only.
  float clipA = fillw(armSDF(armA(uv)), 0.25);
  float best = 1e5;
  vec3 col = vec3(0.0);
  float haloSum = 0.0;
  for (int i = 0; i < 6; i++) {
    if (float(i) < p_count) {
      vec4 d = dropState(float(i));
      float r = d.z;
      if (r > 0.002) {
        vec2 center = vec2(axisX(d.y) + d.x * p_armWidth, d.y);
        vec2 q = p - center;
        // Bead: fuller at the leading (lower) end, slightly teardrop above.
        vec2 bq = vec2(q.x, q.y * (0.90 + 0.10 * clamp(-q.y / max(r, 0.02), -1.0, 1.0)));
        float bead = length(bq) - r;
        // Wet trail above the bead, tapering to nothing.
        float above = q.y;
        float trailLen = r * (1.8 + 3.4 * p_runStreak);
        float tx = (p.x - axisX(p.y)) / max(p_armWidth, 0.4) - d.x
          - 0.030 * sin(above * 3.2 + d.y * 4.0 + float(i) * 1.7);
        float frac = clamp(above / max(trailLen, 1e-3), 0.0, 1.0);
        float tw = r * (0.55 * (1.0 - frac) * (1.0 - frac) + 0.09);
        float trail = max(abs(tx) - tw, max(-above - r * 0.2, above - trailLen));
        float sd = min(bead, trail);
        if (sd < best) {
          best = sd;
          float across = clamp(q.x / max(r, 0.01), -1.0, 1.0);
          float rise = clamp(q.y / max(r, 0.01), -1.0, 1.0);
          float rho = length(bq) / max(r, 0.01);
          // Bead: wet dome shading from c1 to bright c0 with a dark rim and a broken cream highlight.
          vec3 dark = c1 * 0.45;
          vec3 bc = mix(c1 * 0.80, c0, clamp(0.52 + 0.34 * across + 0.36 * rise, 0.0, 1.0));
          float rimRing = smoothstep(0.70, 0.98, rho);
          bc = mix(bc, dark, 0.90 * rimRing);
          float glint = 1.0 - smoothstep(0.0, 0.34, length(vec2(across + 0.30, rise - 0.34)));
          bc = mix(bc, c0, glint * 0.95);
          // Inner crescent: the drop cradles a sliver of the reflected light.
          float cres = (1.0 - smoothstep(0.0, 0.30, length(vec2(across - 0.14, rise + 0.28))))
            * (1.0 - smoothstep(0.42, 0.68, rho));
          bc = mix(bc, c2, 0.68 * cres);
          // Trail: a bright cream glint line with darker wet edges.
          float line = 1.0 - smoothstep(0.0, 0.44, abs(tx) / max(tw, 1e-3));
          vec3 tc = mix(c1 * 0.85, c0, 0.25 + 0.75 * line);
          float inBead = 1.0 - smoothstep(-0.02, 0.03, trail - bead);
          col = mix(tc, bc, inBead);
        }
        haloSum = max(haloSum, halo(max(sd, 0.0), r * 1.6));
      }
    }
  }
  float cov = fillw(best, 0.08);
  float glow = EDGE * 0.26 * haloSum * (1.0 - cov);
  col = inked(col, best * 2.0);
  return vec4(col, max(cov, glow) * clipA);
}`,
});
