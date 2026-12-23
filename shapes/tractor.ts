// Shapes for beam.tractor: a widening tractor-beam cone, horizontal elliptical rings rising inside it,
// and a bright perspective floor ring at its base. In soft themes the cone glows as volumetric light;
// in flat themes (toon, pixel) every part is drawn solid with crisp rails and bold hoops so nothing
// turns into a grey ghost or a dithered checker.
import { defineShape } from '../core/define.ts';

/**
 * The widening beam cone from the top emitter down to the floor ellipse.
 * topW, botW, topY, botY are in quad uv (-1..1).
 * reach (0..1) extends downward from topY; pinch (0..1) narrows the cone horizontally (used on stop to
 * squeeze the cone into a thin line before retracting upward).
 * c0 is primary (cone walls / outer light), c1 is secondary (volumetric fill / inner rays), c2 is core.
 */
export const tractorCone = defineShape({
  name: 'tractor-cone',
  about: 'A widening cone of light from a top emitter down to a floor base, with solid rails in flat themes and soft volumetric glow in glowing themes.',
  params: {
    opening: 0.24,
    topW: 0.16,
    botW: 0.74,
    topY: 0.89,
    botY: -0.89,
    reach: 1,
    pinch: 1,
    rays: 0.85,
    pulse: 0.12,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float opening = 1.0 - pow(1.0 - clamp(T / p_opening, 0.0, 1.0), 3.0);
  float reach = p_reach * opening;
  float pinch = p_pinch * mix(0.22, 1.0, opening);
  float live = smoothstep(0.008, 0.035, reach) * smoothstep(0.008, 0.035, pinch);
  float span = max(p_topY - p_botY, 0.001);
  float ty = (p_topY - uv.y) / span;
  float ct = clamp(ty, 0.0, 1.0);
  float hw = mix(p_topW, p_botW, ct) * pinch;
  float slope = (p_botW - p_topW) * pinch / span;
  float invLen = 1.0 / sqrt(1.0 + slope * slope);

  // Subtle downward curve at the base so the cone seats naturally into the elliptical floor ring.
  float nxBase = clamp(abs(uv.x) / max(p_botW * pinch, 0.01), 0.0, 1.0);
  float footDip = 0.055 * sqrt(max(0.0, 1.0 - nxBase * nxBase)) * reach * pinch;
  float endY = p_topY - span * reach - footDip;
  float dTop = uv.y - p_topY;
  float dBot = endY - uv.y;
  float dSide = (abs(uv.x) - hw) * invLen;
  float dCone = max(dSide, max(dTop, dBot));

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float breath = 1.0 + p_pulse * sin(U * 6.2831853);

  // ---- Flat themes (toon, pixel): bold solid outer rails + solid secondary inner rays, zero translucent fill.
  if (p_solid > 0.5) {
    float wallW = max(0.058 * mix(0.72, 1.0, ct) * mix(0.5, 1.0, pinch), max(0.9 * PIXEL, 1.25 * fwidth(uv.x)));
    // Pull the inner edges together as the rails converge. The narrowing gap is
    // geometry, so every covered pixel stays solid right up to the final line.
    float innerEdge = mix(-wallW, hw - wallW / invLen, smoothstep(0.18, 0.38, pinch));
    float outerEdge = hw + wallW / invLen;
    float outerD = max(max(innerEdge - abs(uv.x), abs(uv.x) - outerEdge) * invLen, max(dTop, dBot));
    float outerW = wallW;
    float outerCov = fillw(outerD, 0.12);

    // Inner secondary rays fan down inside the cone; hide cleanly as the cone narrows into a line.
    float rayScale = clamp(p_rays, 0.0, 1.4) * smoothstep(0.24, 0.48, pinch);
    float rayW = rayScale > 0.08 ? max(0.05 * mix(0.72, 1.0, ct) * rayScale, 0.85 * PIXEL * smoothstep(0.08, 0.25, rayScale)) : 0.0;
    float dRay = max(abs(abs(uv.x) - hw * 0.42) * invLen - rayW, max(dTop + 0.04, dBot + 0.05));
    float rayCov = step(0.55 * px, rayW) * fillw(dRay, 0.12);

    float inkWall = outerD * max(1.0, 0.11 / max(outerW, 1e-4));
    float inkRay = dRay * max(1.0, 0.11 / max(rayW, 1e-4));
    float throat = 1.0 - smoothstep(0.0, 0.16, ty);
    vec3 wallRgb = inked(mix(c0, c2, clamp(throat * 0.7 + (1.0 - pinch) * 0.45, 0.0, 1.0)), inkWall);
    vec3 rayRgb = inked(c1, inkRay);

    float cov = max(outerCov, rayCov) * step(0.5, live);
    vec3 rgb = outerCov >= rayCov ? wallRgb : rayRgb;
    return vec4(rgb, cov);
  }

  // ---- Soft themes (neon): volumetric glowing cone with bright sloping walls, rich secondary body and rays.
  float nx = abs(uv.x) / max(hw, 0.002);
  float topFade = min(0.055, reach * 0.35);
  float botFade = min(0.09, reach * 0.45);
  float endTy = reach + footDip / span;
  float vMask = smoothstep(-0.015, max(topFade, 0.006), ty) * smoothstep(endTy + 0.015, endTy - max(botFade, 0.006), ty);

  float body = (1.0 - smoothstep(0.80, 1.06, nx)) * vMask;
  float wallGlow = exp(-pow(abs((nx - 0.90) / 0.18), 2.0)) * vMask;
  float axisGlow = exp(-pow(nx / 0.32, 2.0)) * (1.0 - 0.45 * ct) * vMask;
  float rayBand = (0.5 + 0.5 * cos(nx * 12.56637)) * clamp(p_rays, 0.0, 1.4) * body;
  float outerHalo = EDGE * 0.38 * halo(max(dCone, 0.0), 0.15) * vMask;

  float conc = 1.0 + (1.0 - pinch) * 0.85;
  float edgeSafe = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  float rawA = (body * (0.36 + 0.2 * rayBand) + wallGlow * 0.54 + axisGlow * 0.3 + outerHalo) * breath * conc;
  float outA = clamp(rawA, 0.0, 0.96) * edgeSafe * live;

  float primMix = clamp(wallGlow * 0.85 + outerHalo * 1.05 + (1.0 - ct) * 0.16, 0.0, 1.0);
  float coreMix = clamp(axisGlow * 0.42 + (1.0 - smoothstep(0.0, 0.18, ty)) * 0.62 + (1.0 - pinch) * 0.55, 0.0, 1.0);
  vec3 softRgb = mix(c1, c0, primMix);
  softRgb = mix(softRgb, c2, coreMix);
  return vec4(softRgb, outA);
}`,
});

/**
 * Horizontal elliptical rings travelling upward inside the tractor beam cone.
 * count is the number of rings along the cone (rounded to integer, up to 8);
 * cycles is how many ring-spacings they rise per period (0 holds them still for reduced motion).
 * c0 is accent (main ring colour), c1 is core (hot front highlight), c2 is primary (back arc tint).
 */
export const tractorRings = defineShape({
  name: 'tractor-rings',
  about: 'Horizontal elliptical rings rising seamlessly up inside a widening tractor-beam cone.',
  params: {
    opening: 0.24,
    topW: 0.16,
    botW: 0.74,
    topY: 0.89,
    botY: -0.89,
    reach: 1,
    pinch: 1,
    count: 4,
    cycles: 2,
    thick: 0.036,
    tilt: 0.22,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float opening = 1.0 - pow(1.0 - clamp(T / p_opening, 0.0, 1.0), 3.0);
  float reach = p_reach * opening;
  float pinch = p_pinch * mix(0.22, 1.0, opening);
  float live = smoothstep(0.008, 0.035, reach) * smoothstep(0.008, 0.035, pinch);
  float n = clamp(floor(p_count + 0.5), 1.0, 8.0);
  float cyc = max(0.0, floor(p_cycles + 0.5));
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float bestA = 0.0;
  vec3 bestRgb = c0;
  float span = max(p_topY - p_botY, 0.001);
  // Keep at least one clear row between successive arcs. A short beam can
  // project seven rings onto as few as ten art pixels. Sample fewer complete
  // hoops in that case, keeping the period and direction of travel intact.
  float grid = max(PIXEL, 0.001);
  n = min(n, max(2.0, floor(span / (2.65 * grid))));
  float pitch = span / n;
  float curTy = clamp((p_topY - uv.y) / span, 0.0, 1.0);
  float curHw = max(mix(p_topW, p_botW, curTy) * pinch, 0.01);
  // Keep soft ring halos contained inside the cone silhouette and well clear of the quad border.
  float inCone = (1.0 - smoothstep(0.96, 1.10, abs(uv.x) / curHw));
  float edgeSafe = (1.0 - smoothstep(0.86, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.97, abs(uv.y)));

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float used = fi < n ? 1.0 : 0.0;
    // Decreasing ty moves upward from floor (1) to emitter (0); integer cycles/n wraps cleanly at U=0 and U=1.
    float ty = fract((fi + 0.5 - U * cyc) / n);
    float cy = mix(p_topY, p_botY, ty);
    float rx = max(mix(p_topW, p_botW, ty) * pinch * 0.96, 0.01);
    float ry = max(rx * p_tilt, 0.016);

    float botEdge = min(1.0, reach);
    float env = smoothstep(0.03, 0.16, ty) * smoothstep(botEdge, max(0.0, botEdge - 0.14), ty);

    vec2 q = vec2(uv.x, uv.y - cy);
    vec2 invR = vec2(1.0 / rx, 1.0 / ry);
    vec2 qe = q * invR;
    float el = length(qe);
    float grad = length(qe * invR);
    float dEll = (el - 1.0) * max(el, 0.001) / max(grad, 1e-4);

    float front = (1.0 - smoothstep(-0.015, 0.015, q.y));
    float rw = p_thick * env * mix(0.75, 1.0, ty) * mix(0.55, 1.0, pinch);

    float rA = 0.0;
    vec3 rRgb = c0;
    if (p_solid > 0.5) {
      // On flat themes draw bold curved front hoops spanning the cone, so they never tangle into wireframe noise
      // and stay crisp and thick even on chunky pixel grids.
      float arcW = rw * mix(0.0, 1.25, front);
      // Preserve the moving front arc even when a small, shallow ellipse
      // covers less than one row in the target. Leave space between hoops.
      float sw = min(max(arcW, 1.16 * px + arcW * 0.25), 0.30 * pitch);
      float frontClip = step(q.y, max(0.012, 0.35 * px));
      float show = step(0.2, env) * step(0.22, pinch) * frontClip;
      float dist = dEll;
      if (PIXEL > 0.0) {
        // Snap the front edge to the nearest row. An ellipse's closest-point
        // distance otherwise includes its back and floods the space above.
        float x = clamp(uv.x / rx, -1.0, 1.0);
        dist = q.y + ry * sqrt(max(0.0, 1.0 - x * x));
        sw = max(0.51 * grid, min(1.25 * rw, 0.235 * pitch));
        show = step(0.2, env) * step(0.22, pinch) * step(abs(uv.x), rx + 0.16 * grid);
      }
      float dBand = abs(dist) - sw;
      rA = stroke(dist, sw) * show * used;
      float inkD = dBand * max(1.0, 0.11 / max(sw, 1e-4));
      rRgb = inked(mix(c0, c1, 0.25 * (1.0 - abs(uv.x) / max(rx, 0.01))), inkD);
    } else {
      float coreLine = stroke(dEll, max(rw, 0.004));
      float glowRim = EDGE * 0.68 * halo(max(abs(dEll) - rw, 0.0), rw * 2.4 + 0.032) * inCone;
      float depth = 0.48 + 0.52 * front;
      rA = clamp(max(coreLine, glowRim) * depth * env, 0.0, 1.0) * used;
      vec3 arcCol = mix(c2, c0, 0.45 + 0.55 * front);
      rRgb = mix(arcCol, c1, clamp(coreLine * front * 0.42, 0.0, 1.0));
    }

    if (rA > bestA) {
      bestA = rA;
      bestRgb = rRgb;
    }
  }

  return vec4(bestRgb, bestA * (p_solid > 0.5 ? 1.0 : edgeSafe) * live);
}`,
});

/**
 * The bright perspective ground ring at the base of the tractor beam.
 * Drawn on a horizontally stretched view-space quad [W * room, W * room * tilt] so it always stays
 * locked to the bottom of the cone in both standard and side-view projections, and matches the elliptical
 * perspective of the rising rings.
 * c0 is primary (outer bright ring), c1 is secondary (inner concentric ring / pool), c2 is core.
 */
export const tractorFloor = defineShape({
  name: 'tractor-floor',
  about: 'A bright concentric elliptical target ring on the floor beneath a tractor beam.',
  params: {
    opening: 0.1392,
    radius: 0.8,
    width: 0.12,
    inner: 0.52,
    pulse: 0.04,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float arrival = clamp(T / p_opening, 0.0, 1.0) - 1.0;
  float spread = 1.0 + 0.8 * arrival * arrival * (2.7 * arrival + 1.7);
  float rad = (p_radius + p_pulse * sin(U * 6.2831853)) * spread;
  float wOut = p_width * 0.5;
  float wIn = p_width * 0.36;
  float dOut = abs(r - rad) - wOut;
  float dIn = abs(r - rad * p_inner) - wIn;

  if (p_solid > 0.5) {
    float swOut = max(wOut, max(0.76 * PIXEL, 1.15 * fwidth(uv.y)));
    float swIn = max(wIn, max(0.58 * PIXEL, 0.95 * fwidth(uv.y)));
    float covOut = stroke(r - rad, swOut);
    float covIn = stroke(r - rad * p_inner, swIn) * step(swOut + 0.55 * swIn, rad * (1.0 - p_inner));
    float inkOut = (abs(r - rad) - swOut) * max(1.0, 0.12 / swOut);
    float inkIn = (abs(r - rad * p_inner) - swIn) * max(1.0, 0.12 / swIn);
    vec3 colOut = inked(mix(c0, c2, 0.25), inkOut);
    vec3 colIn = inked(c1, inkIn);
    float cov = max(covOut, covIn);
    vec3 rgb = covOut >= covIn ? colOut : colIn;
    return vec4(rgb, cov);
  }

  float outCov = fillw(dOut, 0.28);
  float inCov = fillw(dIn, 0.28) * 0.85;
  float outHalo = EDGE * 0.7 * halo(max(dOut, 0.0), p_width * 1.8 + 0.03) * (1.0 - smoothstep(0.82, 0.95, r));
  float inHalo = EDGE * 0.45 * halo(max(dIn, 0.0), p_width * 1.3 + 0.025);
  float pool = 0.28 * fill(r - rad) * (0.35 + 0.65 * smoothstep(0.0, rad, r));

  float a = clamp(max(max(outCov, inCov), max(max(outHalo, inHalo), pool)), 0.0, 1.0);
  float hot = 1.0 - clamp(abs(r - rad) / max(wOut, 0.001), 0.0, 1.0);
  vec3 outerRgb = mix(c0, c2, hot * 0.65);
  vec3 innerRgb = mix(c1, c0, 0.2);
  float outShare = max(outCov, outHalo);
  float inShare = max(inCov, max(inHalo, pool));
  vec3 rgb = mix(innerRgb, outerRgb, clamp(outShare / max(outShare + inShare * 0.6, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
