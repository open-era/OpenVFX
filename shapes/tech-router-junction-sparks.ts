// Shapes for tech.router-junction-sparks: a chamfered brass switching cabinet with recessed slots,
// a row of 3..7 hinged crossbar levers snapping left-to-right from down to up with overshoot,
// an energized upper route trace with directional chevrons and tally lamps, and crisp acoustic clack rings.
import { defineShape } from '../core/define.ts';

// Shared switching cabinet geometry and staggered left-to-right flip timing helpers (loop <= 7 steps).
const CROSSBAR_GLSL = `
float rjsBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float rjsSmax(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return max(a, b) + h * h * k * 0.25;
}
float rjsCabinetSdf(vec2 uv, float rx, float ry) {
  float boxD = rjsBox(uv, vec2(rx, ry));
  float cham = (abs(uv.x) + abs(uv.y)) * 0.70710678 - (rx + ry - 0.14) * 0.70710678;
  return rjsSmax(boxD, cham, 0.04);
}
// Horizontal slot x coordinate for lever index fi out of n (3..7).
float rjsSlotX(float fi, float n, float rx) {
  float span = rx * 0.74;
  float frac = n <= 1.0 ? 0.0 : (fi / max(n - 1.0, 1.0)) * 2.0 - 1.0;
  return frac * span;
}
// Smooth snap progress for lever i in [0..1].
float rjsFlipProgress(float fi, float tNow, float t0, float delay, float snapDur) {
  float local = clamp((tNow - (t0 + fi * delay)) / max(snapDur, 0.02), 0.0, 1.0);
  float inv = 1.0 - local;
  return 1.0 - inv * inv * inv;
}
float rjsFlipOvershoot(float fi, float tNow, float t0, float delay, float snapDur, float weight) {
  float dt = tNow - (t0 + fi * delay + snapDur * 0.78);
  if (dt < 0.0 || dt > 0.26) return 0.0;
  float env = exp(-dt * 18.0);
  return sin(dt * 42.0) * env * 0.17 * weight;
}
vec4 rjsOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * The switching cabinet housing: bevelled chassis frame, recessed vertical slots for each crossbar,
 * top/bottom copper bus rails, corner rivets, and subtle mechanical shiver brackets on clack.
 */
export const crossbarCabinet = defineShape({
  name: 'crossbar-cabinet',
  about:
    'A chamfered brass-and-steel switching cabinet of c1 chassis and c0 bezel with recessed lever slots, bus rails and c2 corner rivets.',
  thin: '',
  params: {
    rx: 0.86,
    ry: 0.5,
    /** Number of lever slots (3..7). */
    count: 5,
    /** Visual shiver strength (draws crisp resonant vibration ticks beside the frame during clacks). */
    shiver: 1,
    /** Instantaneous shiver activity 0..1 computed by the effect. */
    vib: 0,
    /** Per-play subtle grain seed 0..1. */
    phase: 0,
  },
  glsl: `${CROSSBAR_GLSL}
vec4 shape(vec2 uv) {
  float d = rjsCabinetSdf(uv, p_rx, p_ry);
  float inside = fill(d);
  float n = clamp(floor(p_count + 0.5), 3.0, 7.0);

  // Recessed interior faceplate inside the outer brass bezel.
  float dInner = rjsCabinetSdf(uv, p_rx - 0.075, p_ry - 0.068);
  float innerMask = fillw(dInner, 0.12) * inside;

  // Horizontal upper and lower contact busbars running across the cabinet interior.
  float railY = p_ry * 0.42;
  float dTopRail = rjsBox(uv - vec2(0.0, railY), vec2(p_rx - 0.12, 0.028));
  float dBotRail = rjsBox(uv - vec2(0.0, -railY), vec2(p_rx - 0.12, 0.026));
  float railMask = clamp(max(fillw(dTopRail, 0.08), fillw(dBotRail, 0.08)), 0.0, 1.0) * innerMask;

  // Recessed vertical lever slots (loop <= 7).
  float slotD = 9.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < n) {
      float sx = rjsSlotX(fi, n, p_rx);
      float sd = rjsBox(uv - vec2(sx, 0.0), vec2(0.036, p_ry * 0.52));
      slotD = min(slotD, sd);
    }
  }
  float slotMask = fillw(slotD, 0.08) * innerMask;

  // Subtle machined mounting vents along the bottom skirt of the cabinet plate.
  float ventBand = step(uv.y, -railY - 0.055) * step(-p_ry + 0.095, uv.y) * step(abs(uv.x), p_rx - 0.18);
  float ventCut = step(0.55, fract(uv.x * 11.0)) * ventBand * innerMask;

  // Four corner rivets on the brass bezel.
  vec2 rv = abs(uv) - vec2(p_rx - 0.115, p_ry - 0.09);
  float rivetMask = fillw(length(rv) - 0.026, 0.08) * inside;

  // Brushed metallic grain across the chassis (role-preserving multiplier).
  float grain = 0.92 + 0.14 * vnoise(vec2(uv.x * 16.0 + p_phase * 5.0, uv.y * 5.0));

  vec3 bezel = c0 * (0.86 + 0.22 * (0.5 + 0.5 * uv.y / max(p_ry, 0.1))) * grain;
  vec3 plate = c1 * (0.66 + 0.18 * (0.5 - 0.5 * uv.y / max(p_ry, 0.1))) * grain;
  vec3 col = mix(bezel, plate, innerMask);
  col = mix(col, mix(c0, c2, 0.28), railMask * 0.85);
  col = mix(col, c1 * 0.34, clamp(slotMask * 0.92 + ventCut * 0.45, 0.0, 0.95));
  col = mix(col, c2, rivetMask * 0.88);

  // Resonant shiver bracket ticks on the left & right flanks when a bar clacks!
  float vibAmp = clamp(p_shiver * p_vib, 0.0, 1.5);
  float dTick = 9.0;
  if (vibAmp > 0.04) {
    float sideX = abs(uv.x) - (p_rx + 0.055 + 0.035 * vibAmp);
    float dT1 = rjsBox(vec2(sideX, uv.y), vec2(0.015, p_ry * (0.3 + 0.25 * min(vibAmp, 1.0))));
    float dT2 = rjsBox(vec2(sideX - 0.044, uv.y), vec2(0.011, p_ry * (0.18 + 0.16 * min(vibAmp, 1.0))));
    dTick = min(dT1, dT2);
  }
  float tickMask = fillw(dTick, 0.1) * step(0.04, vibAmp);

  float outerHalo = EDGE * 0.24 * halo(max(d, 0.0), 0.11) * smoothstep(-0.02, 0.01, d);
  float alpha = clamp(max(max(inside, outerHalo), tickMask), 0.0, 1.0);
  vec3 finalCol = mix(c0, inked(col, d), clamp(inside * 1.2, 0.0, 1.0));
  finalCol = mix(finalCol, mix(c0, c2, 0.5), tickMask);
  return vec4(finalCol, alpha);
}`,
});

/**
 * Solid switching cabinet body and lever geometry (3D build): the cabinet is a chamfered brass box with real
 * depth behind the drawn faceplate (local away is the depth axis, positive away from the viewer). Each lever is
 * an extruded brass T-paddle with a round hinge pin, pivoting in the cabinet plane from down to up.
 */
export type Pt = readonly [number, number];

/** A chamfered rectangle outline of [right, up] points, counterclockwise. */
function chamferRect(hw: number, hh: number, c: number): Pt[] {
  return [
    [hw - c, -hh], [hw, -hh + c], [hw, hh - c], [hw - c, hh],
    [-hw + c, hh], [-hw, hh - c], [-hw, -hh + c], [-hw + c, -hh],
  ];
}

/** A closed convex prism: outline in the right/up plane, extruded from awayFront to awayBack (awayBack > awayFront). */
function prism(outline: readonly Pt[], awayFront: number, awayBack: number): {
  kind: 'custom'; positions: number[]; indices: number[];
} {
  const n = outline.length;
  const positions: number[] = [];
  for (const [x, z] of outline) positions.push(x, awayFront, z);
  for (const [x, z] of outline) positions.push(x, awayBack, z);
  const indices: number[] = [];
  for (let i = 1; i < n - 1; i += 1) {
    indices.push(0, i, i + 1);
    indices.push(n, n + i + 1, n + i);
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    indices.push(i, n + i, n + j);
    indices.push(i, n + j, j);
  }
  return { kind: 'custom', positions, indices };
}

/** Chamfered brass cabinet chassis whose faceplate card lies on its front plane. */
export const cabinetBody = prism(chamferRect(0.86, 0.48, 0.14), 0.06, 0.34);
/** Narrower rear service box stepped behind the chassis. */
export const cabinetBack = prism(chamferRect(0.73, 0.4, 0.11), 0.34, 0.44);

/**
 * A solid brass crossbar lever: hinge pin at the origin, narrow stem and heavy chamfered T-paddle reaching up by
 * `travel`, at the cabinet's hinge plane so `tilt` swings it from down (idle) to up (latched).
 */
export function leverGeometry(weight: number, barCount: number): {
  kind: 'extrude'; outline: Pt[]; depth: number; bevel: number;
} {
  const n = Math.max(3, Math.min(7, Math.round(barCount)));
  const slotStep = (0.86 * 1.48) / Math.max(n - 1, 1);
  const padW = Math.min(slotStep * 0.35, Math.max((0.048 + 0.034 * weight) * (5 / Math.max(n, 3.5)), 0.026));
  const stemW = padW * 0.42;
  const padH = 0.048 + 0.028 * weight;
  const travel = 0.48 * 0.4;
  const rP = Math.max(stemW * 1.15, 0.024);
  const yTop = Math.sqrt(Math.max(1e-6, rP * rP - stemW * stemW));
  const ch = Math.min(0.014, padW * 0.25);
  const yBase = travel - padH;
  const yTopPad = travel + padH;
  const outline: Pt[] = [
    [stemW, yTop],
    [stemW, yBase], [padW - ch, yBase], [padW, yBase + ch],
    [padW, yTopPad - ch], [padW - ch, yTopPad],
    [-padW + ch, yTopPad], [-padW, yTopPad - ch],
    [-padW, yBase + ch], [-padW + ch, yBase],
    [-stemW, yBase], [-stemW, yTop],
  ];
  // Round hinge pin under the stem, walked counterclockwise from the left attachment round to the right one.
  const aR = Math.atan2(yTop, stemW);
  const aL = Math.PI - aR;
  const arc = 6;
  for (let k = 1; k < arc; k += 1) {
    const a = aL + ((2 * Math.PI + aR - aL) * k) / arc;
    outline.push([Math.cos(a) * rP, Math.sin(a) * rP]);
  }
  return { kind: 'extrude', outline, depth: 0.075, bevel: 0.008 };
}

/**
 * Energized upper route trace, bold directional routing chevrons, post-latch surge wave, and per-slot
 * tally lamps lighting up sequentially left-to-right as each crossbar lever latches into the route.
 */
export const crossbarRouteTrace = defineShape({
  name: 'crossbar-route-trace',
  about:
    'An energized route busbar trace of c0 and c1 with glowing tally lamps and moving routing chevrons sweeping left to right as switches latch.',
  thin: '',
  params: {
    rx: 0.86,
    ry: 0.5,
    /** Number of levers (3..7). */
    count: 5,
    tNow: 0,
    t0: 0.12,
    delay: 0.1,
    snapDur: 0.11,
    /** Scales lamp & bus vigour slightly with barWeight. */
    weight: 1.0,
    /** 1 for moving chevron surge, 0 for calm reduced-motion hold. */
    surge: 1,
  },
  glsl: `${CROSSBAR_GLSL}
vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float firstX = rjsSlotX(0.0, n, p_rx);
  float lastX = rjsSlotX(n - 1.0, n, p_rx);
  float totalTime = max((n - 1.0) * p_delay + p_snapDur * 0.8, 0.05);
  float routeFrac = clamp((p_tNow - (p_t0 + p_snapDur * 0.5)) / totalTime, 0.0, 1.0);
  float headX = mix(firstX, lastX + 0.08, routeFrac);

  float railY = p_ry * 0.42;
  float lampY = p_ry * 0.74;

  // Post-latch confirmation surge racing across the completed busbar!
  float lockTime = p_t0 + (n - 1.0) * p_delay + p_snapDur * 0.8;
  float postT = max(0.0, p_tNow - lockTime);
  float surgeX = mix(firstX - 0.15, lastX + 0.25, clamp(postT / 0.34, 0.0, 1.0));
  float surgePulse = p_surge > 0.5 && postT > 0.0 && postT < 0.36
    ? exp(-abs(uv.x - surgeX) * 6.5) * (1.0 - postT / 0.36)
    : 0.0;

  // Bold energized main contact busbar + unobstructed upper route header bar spanning left-to-right!
  float barLen = max(0.0, (headX - firstX) * 0.5);
  float barMid = firstX + barLen;
  float railW = max(0.044 + 0.012 * p_weight, 1.35 * px);
  float dBus = rjsBox(uv - vec2(barMid, railY), vec2(barLen, railW));
  // Sleek illuminated route header channel sitting above the lever paddles (always unobstructed!).
  float headerW = max(0.046 + 0.01 * p_weight, 1.4 * px);
  float dHeader = rjsBox(uv - vec2(barMid, lampY), vec2(barLen + 0.04, headerW));
  // Lower energized return rail lights up as the cascade crosses each slot.
  float dBotBus = rjsBox(uv - vec2(barMid, -railY), vec2(barLen, max(0.028 + 0.008 * p_weight, 1.15 * px)));
  float hasRoute = step(0.01, routeFrac);
  float dAllBus = min(dBus, min(dHeader, dBotBus));
  float busFill = fillw(dAllBus, 0.08) * hasRoute;
  float busGlow = EDGE * (0.58 + 0.34 * surgePulse) * halo(max(dAllBus, 0.0), 0.1 + 0.04 * surgePulse) * hasRoute;

  // Bold moving directional routing chevrons (>>>) along the energized header & busbar!
  float scroll = p_surge > 0.5 ? p_tNow * 1.45 : 0.0;
  float chevX = fract((uv.x - scroll) * 3.4) - 0.5;
  float chevY = min(abs(uv.y - railY), abs(uv.y - lampY));
  float dChev = abs(chevX + chevY * 1.1) - 0.095;
  float chevMask = fillw(dChev * 0.26, 0.08) * step(chevY, railW * 1.8) * step(firstX, uv.x) * step(uv.x, headX) * hasRoute;

  // Per-slot tally indicator lamps above the upper rail (loop <= 7).
  float lampR = max(0.056 + 0.014 * p_weight, 1.6 * px);
  float litLampA = 0.0;
  float litLampCore = 0.0;
  float unlitLampA = 0.0;

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < n) {
      float sx = rjsSlotX(fi, n, p_rx);
      float prog = rjsFlipProgress(fi, p_tNow, p_t0, p_delay, p_snapDur);
      float latched = smoothstep(0.62, 0.95, prog);
      float dLamp = length(uv - vec2(sx, lampY)) - lampR;
      float dCore = length(uv - vec2(sx, lampY)) - lampR * 0.42;

      float body = fillw(dLamp, 0.1);
      float lGlow = EDGE * (0.64 + 0.32 * surgePulse) * halo(max(dLamp, 0.0), lampR * 2.3 + 0.02);
      litLampA = max(litLampA, max(body, lGlow) * latched);
      litLampCore = max(litLampCore, fillw(dCore, 0.08) * latched);
      unlitLampA = max(unlitLampA, body * (1.0 - latched));
    }
  }

  float softA = clamp(max(max(busFill, busGlow), max(litLampA, max(chevMask * 0.85, unlitLampA * 0.45))), 0.0, 1.0);
  float flatA = clamp(max(max(busFill, chevMask), max(litLampA, unlitLampA)), 0.0, 1.0);
  float a = mix(softA, flatA, flatMode);

  // Colour: c0 (accent) bold energized header, busbars & tally lamps, c1 (core) crisp hot arrow/lamp cores, c2 (primary) idle socket.
  vec3 col = mix(c2 * 0.58, c0, clamp(max(busFill, max(litLampA, busGlow * 1.25)), 0.0, 1.0));
  col = mix(col, c1, clamp(max(litLampCore * 0.72, max(chevMask * 0.52, surgePulse * 0.75)), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Crisp concentric acoustic/electrical clack shock-rings expanding briefly from each contact pin
 * as its crossbar snaps home. Size and boldness are driven directly by `clickVolume`!
 */
export const crossbarClackRings = defineShape({
  name: 'crossbar-clack-rings',
  about:
    'Crisp acoustic snap shock-rings of c0 and c1 expanding briefly from each crossbar contact pin on clack, scaled by clickVolume.',
  thin: '',
  params: {
    rx: 0.86,
    ry: 0.5,
    count: 5,
    tNow: 0,
    t0: 0.12,
    delay: 0.1,
    snapDur: 0.11,
    /** Acoustic clack strength (0.25..2.0): scales ring radius and stroke boldness. */
    clickVol: 1.0,
  },
  glsl: `${CROSSBAR_GLSL}
vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float railY = p_ry * 0.42;
  float ringLife = 0.25;

  float bestSoft = 0.0;
  float bestFlat = 0.0;
  float bestHot = 0.0;

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < n) {
      float sx = rjsSlotX(fi, n, p_rx);
      float dt = p_tNow - (p_t0 + fi * p_delay + p_snapDur * 0.72);
      if (dt > 0.0 && dt < ringLife) {
        float u = dt / ringLife;
        float easeOut = 1.0 - (1.0 - u) * (1.0 - u) * (1.0 - u);
        float maxR = 0.08 + 0.155 * p_clickVol;
        float rad = 0.032 + maxR * easeOut;
        float r = length(uv - vec2(sx, railY));
        float d = abs(r - rad);

        // Stroke thins cleanly to zero as the clack ring expands (zero flat-theme dither!).
        float w = (0.018 + 0.02 * p_clickVol) * (1.0 - u) * mix(1.0, 1.25, flatMode);
        float softR = max(stroke(d, w), EDGE * 0.48 * halo(max(d - w * 0.5, 0.0), w * 2.0 + 0.014)) * (1.0 - u * u);
        float flatR = stroke(d, max(w, 0.85 * PIXEL)) * step(0.75 * px, w);

        bestSoft = max(bestSoft, softR);
        bestFlat = max(bestFlat, flatR);
        bestHot = max(bestHot, (1.0 - u) * max(softR, flatR));
      }
    }
  }

  float a = mix(bestSoft, bestFlat, flatMode);
  vec3 col = mix(c0, c1, clamp(bestHot * 0.65, 0.0, 1.0));
  col = mix(col, c2, 0.18 * (1.0 - bestHot));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
