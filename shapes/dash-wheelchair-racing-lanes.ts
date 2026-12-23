// Custom shapes for dash.wheelchair-racing-lanes: a sleek carbon-spoked racing wheelchair wheel with an inner
// metal push rim that lights on each arm stroke, plus a thin expanding stroke-pulse ring racing across the rim.
import { defineShape } from '../core/define.ts';

/**
 * A sleek carbon-spoked racing wheelchair wheel: outer tyre ring, concentric inner push rim, centre axle hub,
 * and spinning spokes that catch a bright arm-stroke strike highlight along the upper-forward push zone.
 * c0 is the tyre, spokes and hub, c1 the gleaming inner push rim and spoke sheen, c2 the hot push-stroke flash.
 */
export const racingPushWheel = defineShape({
  name: 'racing-push-wheel',
  about: 'A spinning spoked racing wheel with an inner push rim that flashes along the forward arm-stroke arc.',
  params: { spokes: 6, spin: 0, strike: 0.5, glow: 1, scale: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  if (sc <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  float r = length(p);
  float ang = atan(p.y, p.x);

  // Outer racing tyre rim (r = 0.80), inner metal push rim (r = 0.54), and central hub axle (r = 0.14).
  float tyreW = max(0.084, PIXEL > 0.0 ? PIXEL * 1.15 : 0.0);
  float pushW = max(0.064, PIXEL > 0.0 ? PIXEL * 1.0 : 0.0);
  float dTyre = abs(r - 0.80) - tyreW * 0.5;
  float dPush = abs(r - 0.54) - pushW * 0.5;
  float dHub = r - max(0.145, PIXEL > 0.0 ? PIXEL * 1.3 : 0.0);

  // Spinning carbon spokes (4..8 evenly spaced radial struts from hub to tyre).
  float count = clamp(floor(p_spokes + 0.5), 4.0, 8.0);
  float sector = 6.2831853 / count;
  float aRot = ang + p_spin;
  float aLocal = mod(aRot + sector * 0.5, sector) - sector * 0.5;
  vec2 sp = vec2(cos(aLocal), abs(sin(aLocal))) * r;
  float spX = clamp(sp.x, 0.12, 0.78);
  float spokeW = max(0.036, PIXEL > 0.0 ? PIXEL * 0.8 : 0.0);
  float dSpoke = length(sp - vec2(spX, 0.0)) - spokeW;

  float dWheel = min(min(dTyre, dPush), min(dHub, dSpoke));

  // Upper-forward push-rim strike zone (+15 deg to +100 deg where the racer's gloves drive the push rim forward).
  float arcDist = abs(atan(sin(ang - 0.75), cos(ang - 0.75)));
  float strikeZone = (1.0 - smoothstep(0.15, 1.15, arcDist)) * (1.0 - smoothstep(0.0, 0.18, abs(r - 0.54)));
  float strikeFlash = strikeZone * clamp(p_strike, 0.0, 1.5) * clamp(p_glow, 0.3, 2.0);

  float soft = step(0.2, EDGE);
  float bodyA = fill(dWheel);
  float glowA = soft * EDGE * (0.32 + 0.45 * strikeFlash) * halo(max(dWheel, 0.0), 0.14);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.35 * sc);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis;

  // Tyre/spokes in c0, gleaming inner push rim and hub cap in c1, hot arm-push strike flash in c2.
  float isPush = (1.0 - smoothstep(-0.02, 0.02, dPush));
  float isHub = (1.0 - smoothstep(-0.02, 0.02, dHub));
  vec3 col = mix(c0, c1, clamp(max(isPush, isHub * 0.75), 0.0, 1.0));
  // Subtle rotating spoke sheen catching track sunlight.
  float spokeSheen = (1.0 - smoothstep(-0.015, 0.02, dSpoke)) * (0.35 + 0.65 * pow(max(0.0, cos(ang - 0.9)), 2.0));
  col = mix(col, c1, clamp(spokeSheen * 0.55, 0.0, 1.0));
  col = mix(col, c2, clamp(strikeFlash * 0.92 + isHub * 0.3, 0.0, 1.0));

  float inkD = dWheel * max(1.0, 0.12 / max(tyreW, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Thin ring of pale light racing outward from the inner push rim across the outer wheel rim on each arm stroke,
 * fading cleanly before the next stroke begins. c0 is the main stroke ring, c1 the trailing aerodynamic draft band,
 * c2 the hot pale leading crest.
 */
export const rimStrokeRipple = defineShape({
  name: 'rim-stroke-ripple',
  about: 'A crisp expanding light pulse ring racing outward across a racing wheel rim on each push stroke.',
  params: { radius: 0.55, width: 0.075, bloom: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width, 0.0);
  if (w <= 0.0005) return vec4(0.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Subtle forward bias along +x so the pulse feels driven by the forward push stroke.
  float fwd = 0.82 + 0.18 * cos(ang - 0.45);
  float hw = w * 0.5 * fwd;
  float d1 = abs(r - p_radius) - hw;

  // Faint inner harmonic slipstream ring just inside the primary pulse.
  float r2 = max(0.24, p_radius - w * 1.9 - 0.06);
  float hw2 = hw * 0.48;
  float d2 = abs(r - r2) - hw2;
  float echoOn = smoothstep(0.45, 0.62, p_radius);

  float soft = step(0.2, EDGE);
  float a1 = soft > 0.5
    ? max(fill(d1), EDGE * 0.55 * p_bloom * halo(max(d1, 0.0), w * 1.7 + 0.02))
    : stroke(r - p_radius, max(hw, 0.85 * PIXEL)) * step(0.75 * px, max(hw, PIXEL > 0.0 ? PIXEL * 0.85 * step(0.03, w) : 0.0));
  float a2 = soft > 0.5
    ? echoOn * max(fill(d2), EDGE * 0.38 * p_bloom * halo(max(d2, 0.0), w * 1.1 + 0.015)) * 0.78
    : echoOn * stroke(r - r2, max(hw2, 0.8 * PIXEL)) * step(0.75 * px, hw2);

  float a = clamp(max(a1, a2), 0.0, 1.0);
  float edgeT = clamp((r - p_radius) / max(w, 0.001) + 0.5, 0.0, 1.0);
  vec3 crest = mix(c2, c0, smoothstep(0.2, 0.76, edgeT));
  vec3 col = a2 > a1 * 0.9 ? c1 : crest;

  float dMin = echoOn > 0.5 ? min(d1, d2) : d1;
  float inkD = dMin * max(1.0, 0.12 / max(w, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
