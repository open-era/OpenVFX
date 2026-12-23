// Custom shapes for ambient.room-scale-giant-reveal: pitched medieval tavern oak rafters with knee braces
// sliding upward and outward along perspective tracks, and a widening A-frame roof sky break with light shafts.
import { defineShape } from '../core/define.ts';

/**
 * Paired pitched oak rafters, knee braces and receding vertical wall posts of a crowded medieval inn.
 * At p_recede = 0 the rafters crowd close near the central ridge; as p_recede advances to 1, each oak beam
 * glides upward and outward along its own perspective track until the walls stand far off at the frame edges.
 * c0 is the heavy oak timber body, c1 the warm lamplit inner edge bevel, c2 the iron joinery brackets and studs.
 */
export const tavernRafters = defineShape({
  name: 'tavern-rafters',
  about: 'Paired pitched oak tavern rafters and wall posts that slide upward and outward along perspective tracks.',
  params: { beams: 3, recede: 0.5, width: 0.085, scale: 1 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  float w = max(p_width, 0.0);
  if (sc <= 0.001 || w <= 0.0005) return vec4(0.0);

  vec2 p = uv / sc;
  // Symmetric left/right tavern roof framing (x mirrored across ridge x = 0).
  vec2 m = vec2(abs(p.x), p.y);
  float count = clamp(floor(p_beams + 0.5), 2.0, 5.0);
  float rec = clamp(p_recede, 0.0, 1.0);

  float dTimber = 9.0;
  float dBracket = 9.0;
  float innerBevel = 0.0;

  // Paired pitched A-frame oak rafters receding along distinct perspective tracks as rec grows 0 -> 1.
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < count) {
      float frac = count > 1.5 ? fi / (count - 1.0) : 0.5;
      // Front-to-back perspective tiers: inner beams start close to the ridge and sweep wide outward & upward.
      float peakX = mix(0.06 + frac * 0.13, 0.28 + frac * 0.25, rec);
      float peakY = mix(0.56 - frac * 0.18, 0.72 - frac * 0.13, rec);
      float eaveX = min(0.78, peakX + mix(0.36, 0.28, rec));
      float eaveY = max(-0.64, peakY - mix(0.58, 0.46, rec));

      float pixFloor = PIXEL > 0.0 ? PIXEL * 0.9 * smoothstep(0.0, 0.025, w) : 0.0;
      float bw = max(w * mix(0.62, 0.4, frac), pixFloor);
      vec2 a = vec2(peakX, peakY);
      vec2 b = vec2(eaveX, eaveY);
      float dBeam = sdSeg(m, a, b) - bw;
      if (dBeam < dTimber) {
        dTimber = dBeam;
        // Inner underside of each oak rafter catches the bright sky light from the opened centre.
        vec2 mid = 0.5 * (a + b);
        innerBevel = (1.0 - smoothstep(-0.14, 0.18, (m.x - mid.x) * 0.65 + (m.y - mid.y) * 0.55));
      }
      // Architectural iron timber-joinery strap bands crossing each rafter near ridge & eave.
      vec2 dir = normalize(b - a);
      vec2 perp = vec2(-dir.y, dir.x);
      float strapLen = bw * 1.18;
      float strapW = max(bw * 0.46, pixFloor * 0.75);
      vec2 j1 = mix(a, b, 0.2);
      vec2 j2 = mix(a, b, 0.8);
      dBracket = min(dBracket, sdSeg(m, j1 - perp * strapLen, j1 + perp * strapLen) - strapW);
      dBracket = min(dBracket, sdSeg(m, j2 - perp * strapLen, j2 + perp * strapLen) - strapW * 0.92);
    }
  }

  // Receding timber side wall posts & angled knee braces sliding out toward the far edges of the frame.
  float wallX = mix(0.42, 0.76, rec);
  float pixWall = PIXEL > 0.0 ? PIXEL * 0.95 * smoothstep(0.0, 0.025, w) : 0.0;
  float wallW = max(w * 0.56, pixWall);
  float dWall = sdSeg(m, vec2(wallX, -0.68), vec2(wallX, 0.36)) - wallW;
  float dBrace = sdSeg(m, vec2(wallX, -0.18), vec2(max(0.16, wallX - 0.22), 0.14)) - wallW * 0.64;
  float dFrame = min(dWall, dBrace);
  if (dFrame < dTimber) {
    dTimber = dFrame;
    innerBevel = smoothstep(wallX + wallW, wallX - wallW * 1.5, m.x);
  }

  float edgeSafe = 1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y)));
  float dAll = min(dTimber, dBracket);
  float soft = step(0.2, EDGE);
  float bodyA = fill(dAll);
  float glowA = soft * EDGE * 0.42 * halo(max(dAll, 0.0), w * 1.5 + 0.025);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.25 * sc);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis * edgeSafe;

  vec3 col = mix(c0, c1, clamp(innerBevel * 0.82, 0.0, 1.0));
  float brSel = (1.0 - smoothstep(-0.014, 0.014, dBracket));
  col = mix(col, c2, clamp(brSel * 0.9, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.11 / max(w * 0.6, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Widening pitched A-frame roof sky break with clean downward-fanned shafts of open sky light pouring into the
 * tavern as the oak rafters part. Uses an architectural pitched chevron silhouette (never a circular pinwheel).
 * c0 is the open sky light shaft body, c1 the warm sunlit gable rim, c2 the bright overhead ridge break.
 */
export const roofSkyAperture = defineShape({
  name: 'roof-sky-aperture',
  about: 'A widening pitched A-frame skylight gap with downward shafts of sky light pouring through a parted roof.',
  params: { open: 0.6, rays: 3, glow: 1, thin: 1, scale: 1 },
  glsl: `float sdSeg2(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  float op = clamp(p_open, 0.0, 1.0);
  float th = clamp(p_thin, 0.0, 1.0);
  if (sc <= 0.001 || op <= 0.001 || th <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  // Architectural pitched A-frame skylight gap widening outward as the roof parts.
  float gapW = mix(0.11, 0.5, op);
  float topY = mix(0.52, 0.68, op);
  float botY = -0.58;
  // Trapezoidal light cone widening gently downward from the parted roof ridge.
  float yT = clamp((topY - p.y) / max(topY - botY, 0.2), 0.0, 1.0);
  float halfCone = gapW * (0.42 + 0.82 * yT);
  float dxCone = abs(p.x) - halfCone;
  float dyCone = max(p.y - topY, botY - p.y);
  float dCone = length(max(vec2(dxCone, dyCone), 0.0)) + min(max(dxCone, dyCone), 0.0);

  // Crisp pitched gable ridge chevron tracing the top of the opened roof break.
  vec2 m = vec2(abs(p.x), p.y);
  float pixFloor = PIXEL > 0.0 ? PIXEL * 0.9 * smoothstep(0.0, 0.22, th) : 0.0;
  float chevW = max(0.048 * (0.6 + 0.4 * op) * th, pixFloor);
  float dChev = sdSeg2(m, vec2(0.0, topY), vec2(gapW * 1.04, topY - 0.4)) - chevW * 0.5;

  // Clean downward-fanned light shafts (3..5 distinct architectural sunbeams inside the parted roof gap).
  float count = clamp(floor(p_rays + 0.5), 3.0, 5.0);
  float dShaft = 9.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < count) {
      float t = count > 1.5 ? (fi / (count - 1.0)) * 2.0 - 1.0 : 0.0;
      vec2 a = vec2(t * gapW * 0.36, topY - abs(t) * 0.14);
      vec2 b = vec2(t * gapW * 0.94, botY + 0.1 + abs(t) * 0.12);
      float sw = max(mix(0.055, 0.032, abs(t)) * (0.65 + 0.35 * op) * th, pixFloor * 0.85);
      dShaft = min(dShaft, sdSeg2(p, a, b) - sw);
    }
  }

  float edgeSafe = 1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y)));
  float soft = step(0.2, EDGE);
  float chevA = fill(dChev);
  float shaftA = soft > 0.5
    ? max(fill(dShaft), EDGE * 0.5 * clamp(p_glow, 0.3, 1.8) * halo(max(dShaft, 0.0), 0.14)) * (1.0 - 0.35 * yT)
    : fill(dShaft) * step(0.0, 0.95 - yT);
  float hazeA = soft * (1.0 - smoothstep(0.0, 0.18, dCone)) * (1.0 - 0.55 * yT) * 0.38 * clamp(p_glow, 0.3, 1.8);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.22 * sc);
  float a = clamp(max(chevA, max(shaftA, hazeA)), 0.0, 1.0) * minVis * edgeSafe;

  vec3 col = mix(c0, c1, clamp(yT * 0.55 + (1.0 - smoothstep(-0.02, 0.02, dChev)) * 0.65, 0.0, 1.0));
  float ridgeHot = (1.0 - smoothstep(0.0, 0.45, yT)) * ((1.0 - smoothstep(-0.02, 0.05, dShaft)) * 0.75 + (1.0 - smoothstep(-0.02, 0.03, dChev)) * 0.85);
  col = mix(col, c2, clamp(ridgeHot, 0.0, 1.0));

  float dEdge = min(dChev, dShaft);
  float inkD = dEdge * max(1.0, 0.12 / max(chevW, 1e-4));
  return vec4(soft > 0.5 ? col : inked(col, inkD), a);
}`,
});
