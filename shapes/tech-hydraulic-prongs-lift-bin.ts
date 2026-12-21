// Shapes for tech.hydraulic-prongs-lift-bin: a fixed steel lift mast on a bolted foot plate with a ribbed hydraulic
// cylinder barrel, a chrome piston rod that stretches as the lift rises, the carriage carrying twin steel prongs, and
// the steel bin they hoist. WGSL-portable SDF art in effect units.
// Each quad is padded about its content so the 0.97 border is clear, and thin pieces use fillw with a small detail
// share so soft themes (large EDGE) still fill them solid.
import { defineShape } from '../core/define.ts';

const SD = `float sdBox(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdCircle(vec2 p, vec2 c, float r) { return length(p - c) - r; }
vec4 overLayer(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 col = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(col, a);
}
`;

/**
 * The fixed lift rig: a bolted base foot, a slotted vertical mast column, a top crosshead, a pressure gauge, a short
 * hydraulic hose and the ribbed cylinder barrel that drives the lift ram. Quad half-size 0.52 x 1.60, centred at
 * effect (-1.00, 1.50); q.x = effect x + 1.00, q.y = effect y - 1.50.
 */
export const hydraulicMast = defineShape({
  name: 'hydraulic-mast',
  about: 'A side-view steel lift mast on a bolted foot plate with a pressure gauge, hose and ribbed hydraulic cylinder barrel.',
  params: {},
  glsl: `${SD}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(0.52, 1.60);
  vec4 col = vec4(0.0);

  // ---- Foot plate bolted to the ground.
  float dFoot = sdBox(q, vec2(0.0, -1.39), vec2(0.43, 0.050), 0.020);
  vec3 footC = mix(c1 * 0.95, c0, 0.45 + 0.50 * smoothstep(-1.46, -1.33, q.y));
  footC = mix(footC, c0, fillw(sdBox(q, vec2(0.0, -1.352), vec2(0.40, 0.008), 0.006), 0.08) * 0.55);
  float dBolt = min(sdCircle(q, vec2(-0.28, -1.39), 0.026), sdCircle(q, vec2(0.28, -1.39), 0.026));
  footC = mix(footC, c1 * 0.50, fillw(dBolt, 0.07));
  footC = mix(footC, c2, fillw(min(sdCircle(q, vec2(-0.28, -1.39), 0.012), sdCircle(q, vec2(0.28, -1.39), 0.012)), 0.05) * 0.85);
  col = overLayer(vec4(inked(footC, dFoot * 1.8), fillw(dFoot, 0.30)), col);

  // ---- Base gusset that anchors the cylinder barrel.
  float dGus = sdBox(q, vec2(0.16, -1.29), vec2(0.115, 0.09), 0.022);
  vec3 gusC = mix(c1, c0, 0.40 + 0.42 * smoothstep(-1.38, -1.20, q.y));
  col = overLayer(vec4(inked(gusC, dGus * 1.4), fillw(dGus, 0.35)), col);

  // ---- Vertical mast column: I-beam face, slotted rail and rungs.
  float dMast = sdBox(q, vec2(-0.02, 0.06), vec2(0.085, 1.42), 0.026);
  vec3 mastC = mix(c1 * 0.95, c0, 0.42 + 0.50 * smoothstep(-1.36, 1.12, q.y));
  mastC = mix(mastC, c1 * 0.70, fillw(sdBox(q, vec2(-0.02, 0.06), vec2(0.034, 1.31), 0.012), 0.16) * 0.55);
  float holeY = (floor((q.y + 1.34) / 0.24) + 0.5) * 0.24 - 1.34;
  float holeD = sdBox(q, vec2(-0.02, holeY), vec2(0.026, 0.046), 0.012);
  float holeM = fillw(holeD, 0.09) * fillw(abs(q.y - 0.06) - 1.26, 0.10);
  mastC = mix(mastC, c1 * 0.40, holeM);
  mastC = mix(mastC, c2, fillw(sdBox(q, vec2(-0.088, 0.06), vec2(0.010, 1.32), 0.006), 0.06) * 0.60);
  col = overLayer(vec4(inked(mastC, dMast * 1.35), fillw(dMast, 0.36)), col);

  // ---- Top crosshead.
  float dHead = sdBox(q, vec2(-0.02, 1.38), vec2(0.28, 0.10), 0.032);
  vec3 headC = mix(c1, c0, 0.46 + 0.46 * smoothstep(1.28, 1.46, q.y));
  headC = mix(headC, c2, fillw(sdBox(q, vec2(-0.02, 1.452), vec2(0.24, 0.016), 0.008), 0.07) * 0.55);
  headC = mix(headC, c1 * 0.52, fillw(min(sdCircle(q, vec2(-0.24, 1.38), 0.030), sdCircle(q, vec2(0.20, 1.38), 0.030)), 0.06));
  col = overLayer(vec4(inked(headC, dHead * 1.35), fillw(dHead, 0.40)), col);

  // ---- Pressure gauge bolted to the mast, needle reading the ram pressure.
  vec2 gc = vec2(-0.02, 0.34);
  float dGauge = sdCircle(q, gc, 0.085);
  vec3 gauC = mix(c1 * 0.52, mix(c0, c2, 0.18), fillw(dGauge + 0.024, 0.10));
  float na = 0.70 + 0.55 * SEED;
  float dNeedle = sdSeg(q, gc, gc + vec2(cos(na), sin(na)) * 0.058) - 0.013;
  gauC = mix(gauC, c1 * 0.45, fillw(dNeedle, 0.06));
  gauC = mix(gauC, c2, fillw(sdCircle(q, gc, 0.014), 0.05));
  col = overLayer(vec4(inked(gauC, dGauge * 2.0), fillw(dGauge, 0.35)), col);

  // ---- Hydraulic hose looping from the barrel base onto the foot.
  vec2 h0 = vec2(0.045, -1.24), h1 = vec2(-0.03, -1.17), h2 = vec2(-0.13, -1.20), h3 = vec2(-0.19, -1.32);
  float dHose = min(min(sdSeg(q, h0, h1), sdSeg(q, h1, h2)), sdSeg(q, h2, h3)) - 0.020;
  vec3 hoseC = mix(c1 * 0.62, c1 * 0.92, smoothstep(-1.34, -1.16, q.y));
  col = overLayer(vec4(inked(hoseC, dHose * 2.4), fillw(dHose, 0.09)), col);
  float dFit = sdCircle(q, h0, 0.030);
  col = overLayer(vec4(inked(mix(c1 * 0.70, c2, 0.50), dFit * 2.6), fillw(dFit, 0.08)), col);

  // ---- Hydraulic cylinder barrel with caps, ribs and top gland.
  float dBar = sdBox(q, vec2(0.16, -1.12), vec2(0.115, 0.26), 0.030);
  float bx = (q.x - 0.16) / 0.115;
  vec3 barC = mix(c2 * 0.72, c2, 0.22 + 0.78 * smoothstep(-0.95, 0.45, bx));
  barC = mix(barC, mix(c2, c0, 0.75), fillw(sdBox(q, vec2(0.098, -1.12), vec2(0.014, 0.19), 0.006), 0.08) * 0.70);
  col = overLayer(vec4(inked(barC, dBar * 1.40), fillw(dBar, 0.45)), col);
  float dRibs = min(sdBox(q, vec2(0.16, -1.02), vec2(0.126, 0.020), 0.008), sdBox(q, vec2(0.16, -1.22), vec2(0.126, 0.020), 0.008));
  vec3 ribC = mix(c1 * 0.70, c2 * 0.90, 0.45);
  col = overLayer(vec4(inked(ribC, dRibs * 2.2), fillw(dRibs, 0.09)), col);
  float dCapT = sdBox(q, vec2(0.16, -0.90), vec2(0.132, 0.046), 0.020);
  vec3 capTC = mix(c1, c0, 0.42 + 0.48 * smoothstep(-0.95, -0.85, q.y));
  col = overLayer(vec4(inked(capTC, dCapT * 1.5), fillw(dCapT, 0.20)), col);
  float dCapB = sdBox(q, vec2(0.16, -1.34), vec2(0.132, 0.046), 0.020);
  vec3 capBC = mix(c1, c0, 0.34 + 0.40 * smoothstep(-1.39, -1.30, q.y));
  col = overLayer(vec4(inked(capBC, dCapB * 1.5), fillw(dCapB, 0.20)), col);
  float dGland = sdBox(q, vec2(0.16, -0.835), vec2(0.092, 0.018), 0.008);
  vec3 glandC = mix(c1 * 0.50, c1, 0.45);
  col = overLayer(vec4(inked(glandC, dGland * 2.2), fillw(dGland, 0.08)), col);

  return col;
}`,
});

/**
 * The chrome piston rod that emerges from the cylinder barrel as the carriage rises. The layer sets the quad to
 * half-width 0.11 and half-height (rod half-length + 0.09 padding), passed as `len`, so the rod scales cleanly on
 * close and has a clear border.
 */
export const pistonRod = defineShape({
  name: 'piston-rod',
  about: 'A polished chrome hydraulic piston rod with top and bottom collars, stretching as the ram lifts the carriage.',
  params: { len: 0.60 },
  glsl: `${SD}
vec4 shape(vec2 uv) {
  float H = max(p_len, 0.02);
  vec2 q = uv * vec2(0.11, H);
  vec4 col = vec4(0.0);

  // Shaft: chrome cylinder bright on the lit left side.
  float shaftH = max(H - 0.15, 0.010);
  float dShaft = sdBox(q, vec2(0.0, 0.0), vec2(0.040, shaftH), 0.016);
  vec3 shaftC = mix(c0 * 0.80, c0, 0.35 + 0.65 * (1.0 - smoothstep(-0.075, 0.055, q.x)));
  shaftC = mix(shaftC, c2, fillw(sdBox(q, vec2(-0.018, 0.0), vec2(0.009, max(shaftH - 0.015, 0.004)), 0.004), 0.06) * 0.80);
  col = overLayer(vec4(inked(shaftC, dShaft * 2.2), fillw(dShaft, 0.18)), col);

  // Bottom collar seated in the barrel gland.
  float dBot = sdBox(q, vec2(0.0, -H + 0.105), vec2(0.060, 0.052), 0.018);
  vec3 botC = mix(c1, c0, 0.38);
  col = overLayer(vec4(inked(botC, dBot * 2.4), fillw(dBot, 0.35)), col);

  // Top clevis collar under the carriage plate.
  float dTop = sdBox(q, vec2(0.0, H - 0.105), vec2(0.060, 0.052), 0.018);
  vec3 topC = mix(c1 * 0.80, c0, 0.42 + 0.30 * smoothstep(H - 0.13, H - 0.05, q.y));
  topC = mix(topC, c2, fillw(sdBox(q, vec2(0.0, H - 0.075), vec2(0.040, 0.010), 0.004), 0.08) * 0.55);
  col = overLayer(vec4(inked(topC, dTop * 2.4), fillw(dTop, 0.35)), col);

  return col;
}`,
});

/**
 * The steel carriage plate on the mast, with twin roller hubs, carrying two long prongs: a bright front prong just
 * under the bin and a darker lower prong set a hand beneath it, each with an upturned tip. Quad half-size 1.06 x 0.50,
 * centred at effect (0.14, liftY + 0.22), so q.x = effect x - 0.14 and q.y = effect y - liftY - 0.22.
 */
export const twinProngs = defineShape({
  name: 'twin-prongs',
  about: 'A steel mast carriage plate with roller hubs and two long horizontal prongs, the front bright and the lower one darker, both with upturned tips.',
  params: {},
  glsl: `${SD}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.06, 0.50);
  vec4 col = vec4(0.0);

  // ---- Lower prong: darker steel, set a hand below the upper prong and reaching a little shorter.
  float dLow = sdBox(q, vec2(-0.12, -0.38), vec2(0.66, 0.030), 0.016);
  dLow = min(dLow, sdSeg(q, vec2(0.52, -0.38), vec2(0.76, -0.335)) - 0.028);
  vec3 lowC = mix(c1 * 0.85, mix(c1, c0, 0.60), 0.32 + 0.68 * smoothstep(-0.41, -0.35, q.y));
  lowC = mix(lowC, c2 * 0.85, fillw(sdBox(q, vec2(-0.12, -0.362), vec2(0.58, 0.007), 0.003), 0.05) * 0.40);
  col = overLayer(vec4(inked(lowC, dLow * 1.9), fillw(dLow, 0.13)), col);

  // ---- Upper prong: bright steel beam with an upturned tip.
  float dUp = sdBox(q, vec2(-0.04, -0.27), vec2(0.74, 0.050), 0.016);
  dUp = min(dUp, sdSeg(q, vec2(0.68, -0.275), vec2(0.92, -0.228)) - 0.036);
  vec3 upC = mix(mix(c1, c0, 0.45), c0, 0.26 + 0.74 * smoothstep(-0.32, -0.22, q.y));
  upC = mix(upC, c2, fillw(sdBox(q, vec2(-0.04, -0.238), vec2(0.68, 0.010), 0.004), 0.05) * 0.55);
  upC = mix(upC, c1 * 0.55, fillw(sdBox(q, vec2(-0.04, -0.302), vec2(0.70, 0.007), 0.003), 0.05) * 0.50);
  col = overLayer(vec4(inked(upC, dUp * 1.8), fillw(dUp, 0.16)), col);

  // ---- Carriage plate with recessed panel and twin roller hubs.
  float dPlate = sdBox(q, vec2(-0.85, -0.025), vec2(0.09, 0.385), 0.026);
  vec3 plateC = mix(c0 * 0.75, c0, 0.35 + 0.65 * (1.0 - smoothstep(-0.94, -0.78, q.x)));
  plateC = mix(plateC, c1 * 0.62, fillw(sdBox(q, vec2(-0.85, -0.02), vec2(0.046, 0.25), 0.016), 0.16) * 0.70);
  float dRoll = min(sdCircle(q, vec2(-0.85, 0.25), 0.044), sdCircle(q, vec2(-0.85, -0.22), 0.044));
  plateC = mix(plateC, c2, fillw(dRoll, 0.22));
  float dHub = min(sdCircle(q, vec2(-0.85, 0.25), 0.017), sdCircle(q, vec2(-0.85, -0.22), 0.017));
  plateC = mix(plateC, c1 * 0.45, fillw(dHub, 0.06));
  col = overLayer(vec4(inked(plateC, dPlate * 1.35), fillw(dPlate, 0.45)), col);

  return col;
}`,
});

/**
 * The steel bin hoisted by the prongs: a tapered ribbed shell on low skid feet, with a dark open mouth inside its
 * rolled rim, side grip handles and a stencilled hazard plate. Quad half-size 0.72 x 0.73 scaled by bin size; the
 * bin floor sits at local y = -0.39 and the skid feet reach local y = -0.645.
 */
export const steelBin = defineShape({
  name: 'steel-bin',
  about: 'A tapered ribbed steel bin with a dark open mouth, rolled rim, side handles, skid feet and a stencilled hazard plate.',
  params: {},
  glsl: `${SD}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(0.72, 0.73);
  vec4 col = vec4(0.0);

  // ---- Skid feet under the bin, resting on the ground until the prongs lift it.
  float dSkid = min(sdBox(q, vec2(-0.36, -0.52), vec2(0.085, 0.125), 0.020), sdBox(q, vec2(0.36, -0.52), vec2(0.085, 0.125), 0.020));
  vec3 skidC = mix(c1 * 0.80, c2, 0.14 + 0.20 * smoothstep(-0.65, -0.40, q.y));
  col = overLayer(vec4(inked(skidC, dSkid * 1.6), fillw(dSkid, 0.35)), col);

  // ---- Tapered steel shell, lit from the top.
  float hw = mix(0.49, 0.58, clamp((q.y + 0.39) / 0.96, 0.0, 1.0));
  float dBody = max(abs(q.x) - hw, max(q.y - 0.57, -0.39 - q.y));
  vec3 bodyC = mix(mix(c1, c0, 0.22), c0, 0.20 + 0.80 * smoothstep(-0.42, 0.56, q.y));
  bodyC = mix(bodyC, mix(c0, c2, 0.38), fillw(sdBox(q, vec2(-0.25, 0.09), vec2(0.050, 0.42), 0.020), 0.12) * 0.50);
  float bodyM = fillw(dBody, 0.60);
  float dRibV = min(min(sdBox(q, vec2(-0.36, 0.09), vec2(0.018, 0.42), 0.010), sdBox(q, vec2(-0.12, 0.09), vec2(0.018, 0.42), 0.010)),
                    min(sdBox(q, vec2(0.12, 0.09), vec2(0.018, 0.42), 0.010), sdBox(q, vec2(0.36, 0.09), vec2(0.018, 0.42), 0.010)));
  bodyC = mix(bodyC, mix(c1 * 0.74, c0, 0.12), fillw(dRibV, 0.08) * bodyM * 0.85);
  bodyC = mix(bodyC, mix(c1 * 0.72, c0, 0.12), fillw(abs(q.y + 0.20) - 0.030, 0.10) * bodyM * 0.80);
  bodyC = mix(bodyC, mix(c0, c2, 0.30), fillw(sdBox(q, vec2(-0.36, 0.09), vec2(0.008, 0.40), 0.004), 0.06) * bodyM * 0.35);
  col = overLayer(vec4(inked(bodyC, dBody * 1.35), fillw(dBody, 0.60)), col);

  // ---- Bottom rail joining the skid feet.
  float dRail = sdBox(q, vec2(0.0, -0.40), vec2(0.46, 0.026), 0.010);
  col = overLayer(vec4(inked(mix(c1 * 0.72, c0, 0.10), dRail * 2.0), fillw(dRail, 0.12)), col);

  // ---- Side grip handles.
  float dHandle = min(sdBox(q, vec2(-0.612, 0.24), vec2(0.030, 0.085), 0.020), sdBox(q, vec2(0.612, 0.24), vec2(0.030, 0.085), 0.020));
  col = overLayer(vec4(inked(mix(c1, c2, 0.55), dHandle * 2.2), fillw(dHandle, 0.14)), col);

  // ---- Heavy rolled rim with a dark open mouth.
  float dRim = sdBox(q, vec2(0.0, 0.59), vec2(0.61, 0.060), 0.022);
  vec3 rimC = mix(c0 * 0.78, c0, 0.40 + 0.60 * smoothstep(0.53, 0.65, q.y));
  rimC = mix(rimC, mix(c2, c0, 0.25), fillw(sdBox(q, vec2(0.0, 0.640), vec2(0.56, 0.010), 0.005), 0.08) * 0.70);
  col = overLayer(vec4(inked(rimC, dRim * 1.5), fillw(dRim, 0.25)), col);
  float dMouth = sdBox(q, vec2(0.0, 0.598), vec2(0.52, 0.028), 0.012);
  col = overLayer(vec4(inked(mix(c1 * 0.20, c1, 0.15), dMouth * 2.4), fillw(dMouth, 0.12)), col);

  // ---- Stencilled hazard plate on the bin face.
  float dBadge = sdBox(q, vec2(0.0, 0.18), vec2(0.20, 0.105), 0.030);
  vec3 badgeC = mix(c2, c0, 0.12);
  float dIn = sdBox(q, vec2(0.0, 0.18), vec2(0.150, 0.066), 0.014);
  float stripe = fillw(abs(fract((q.x + q.y) * 5.0) - 0.5) - 0.17, 0.15) * fillw(dIn, 0.1);
  badgeC = mix(badgeC, c1 * 0.42, stripe);
  col = overLayer(vec4(inked(badgeC, dBadge * 2.0), fillw(dBadge, 0.40)), col);

  return col;
}`,
});
