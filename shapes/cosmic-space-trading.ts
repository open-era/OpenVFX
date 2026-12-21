// Shapes for the docking corridor: the corridor itself (ribs, rails, lamps and the lit port mouth, in one
// perspective drawing) and the small hull that drifts in it. Colours come only from c0, c1 and c2.
import { defineShape } from '../core/define.ts';

/**
 * A square docking corridor seen straight down its length, narrowing to a lit port mouth at the centre. Ribs and four
 * rails give its walls, rows of lamps line it, and the lamps on the side the ship has drifted toward flicker in c2.
 * shift is how many lamp spacings it has flown; a whole number of them looks unchanged, so a looping layer closes.
 * ribs, lamps and mouth each switch one of the three parts on (1) or off (0), so one shape can be three named parts.
 */
export const dockCorridor = defineShape({
  name: 'dock-corridor',
  about:
    'A docking corridor in perspective: c0 ribs and rails (fading to c1 far away), c1 pale lamps, c2 the amber flicker. ' +
    'The mouth is c0 in the middle to c1 at its rim. shift flies it forward, lean drifts the view sideways.',
  params: {
    count: 5, shift: 0, far: 0.3, lean: 0, alert: 0, beat: 0, lamps: 1, ribs: 1, mouth: 1, lampSize: 1, line: 1,
  },
  glsl: `
// Distance to the segment a to b.
float dockSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float n = clamp(p_count, 3.0, 8.0);
  float zFar = 1.0 / p_far;
  float shiftX = -p_lean * 0.15;
  vec3 col = c0;
  float cover = 0.0;

  // Rails from the corners of the mouth out to the corners of the nearest rib.
  float rails = 0.0;
  for (int k = 0; k < 4; k++) {
    float sideK = mod(float(k), 2.0) < 0.5 ? -1.0 : 1.0;
    float rowK = float(k) < 2.0 ? 1.0 : -1.0;
    vec2 dirK = vec2(shiftX + sideK * 0.8, rowK * 0.8);
    float dR = dockSeg(uv, dirK * p_far, dirK) - 0.011 * p_line;
    rails = max(rails, fillw(dR, 0.03));
  }
  float railA = rails * p_ribs;
  if (railA > cover) {
    cover = railA;
    col = mix(c1, c0, 0.5);
  }

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      float kk = fract((fi + p_shift) / n);
      float sc = 1.0 / mix(zFar, 1.0, kk);
      float vis = smoothstep(0.0, 0.12, kk) * (1.0 - smoothstep(0.86, 1.0, kk));
      float cx = shiftX * sc;
      float hw = 0.8 * sc;
      float hh = 0.8 * sc;

      float dRib = abs(max(abs(uv.x - cx) - hw, abs(uv.y) - hh)) - (0.008 + 0.014 * sc) * p_line;
      float ribA = fillw(dRib, 0.03) * vis * p_ribs;
      if (ribA > cover) {
        cover = ribA;
        col = mix(c1, c0, sc);
      }

      for (int q = 0; q < 4; q++) {
        float side = mod(float(q), 2.0) < 0.5 ? -1.0 : 1.0;
        float row = float(q) < 2.0 ? 1.0 : -1.0;
        vec2 lp = vec2(cx + side * hw * 0.78, row * hh * 0.86);
        float onSide = step(0.0, side * p_lean) * p_alert;
        float flick = step(0.5, fract(p_beat + 0.37 * fi + 0.21 * float(q)));
        float amber = onSide * flick;
        vec3 lampCol = mix(c1, c2, amber);
        float r = p_lampSize * (0.045 + 0.06 * sc) * vis;
        float d = length(uv - lp) - r;
        float lampCover = fillw(d, 0.05) * vis;
        float bloom = EDGE * 0.55 * halo(max(d, 0.0), r * 3.0 + 0.02) * vis * (1.0 + 0.6 * amber);
        float a = max(lampCover, bloom) * p_lamps;
        if (a > cover) {
          cover = a;
          col = mix(c0, lampCol, row > 0.0 ? 1.0 : 0.7);
        }
      }
    }
  }

  // The port mouth: the rib at the far end, lit.
  vec2 mc = vec2(shiftX * p_far, 0.0);
  float mw = 0.8 * p_far;
  float mh = 0.8 * p_far;
  float dM = max(abs(uv.x - mc.x) - mw, abs(uv.y - mc.y) - mh);
  float lit = 1.0 - clamp(length((uv - mc) / vec2(mw, mh)), 0.0, 1.0);
  vec3 mouthCol = mix(c0, c1, lit);
  mouthCol = mix(mouthCol, c2, p_alert * 0.35);
  float mouthA = max(fill(dM), EDGE * 0.6 * halo(max(dM, 0.0), 0.3)) * p_mouth;
  if (mouthA > cover) {
    cover = mouthA;
    col = mix(c1, inked(mouthCol, dM), step(dM, 0.0));
  }
  return vec4(col, cover);
}`,
});

/**
 * A small delta-winged hull seen from behind, with an engine glow that turns c2 as alert rises.
 */
export const driftHull = defineShape({
  name: 'drift-hull',
  about: 'A small ship seen from behind: c0 hull, c1 its stripe and engine, c2 the warning tint of the engine.',
  params: { alert: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float wing = max(abs(uv.x) * 1.15 + uv.y * 0.55 - 0.5, -uv.y - 0.55);
  float stripe = 1.0 - smoothstep(0.0, 0.06, abs(uv.x) - 0.05 * (0.6 - uv.y));
  float engine = length(uv - vec2(0.0, -0.62)) - 0.16;
  vec3 hull = mix(c0, c1, stripe * 0.7 * step(-0.2, uv.y));
  vec3 eng = mix(c1, c2, p_alert);
  float dAll = min(wing, engine);
  vec3 col = mix(hull, eng, step(engine, 0.0));
  return vec4(inked(col, dAll), fill(dAll));
}`,
});

/** Distance to the segment a to b, shared by the rail drawing. */
const DOCK_SEG = `float dockSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}`;

/**
 * The four rails of the docking corridor on their own: straight lines running from the corners of the port mouth
 * out to the corners of the nearest rib. c0 and c1 mixed half way, c2 unused. One upright card in the corridor.
 */
export const dockRails = defineShape({
  name: 'dock-rails',
  about: 'The four rails of a docking corridor in perspective: a half-and-half mix of c0 and c1, lean drifts them sideways.',
  params: { far: 0.3, lean: 0, line: 1 },
  glsl: `${DOCK_SEG}
vec4 shape(vec2 uv) {
  float shiftX = -p_lean * 0.15;
  float rails = 0.0;
  for (int k = 0; k < 4; k++) {
    float sideK = mod(float(k), 2.0) < 0.5 ? -1.0 : 1.0;
    float rowK = float(k) < 2.0 ? 1.0 : -1.0;
    vec2 dirK = vec2(shiftX + sideK * 0.8, rowK * 0.8);
    float dR = dockSeg(uv, dirK * p_far, dirK) - 0.011 * p_line;
    rails = max(rails, fillw(dR, 0.03));
  }
  return vec4(mix(c1, c0, 0.5), rails);
}`,
});

/**
 * One square rib of the docking corridor together with the four lamps on its corners, drawn in the same perspective
 * as dockCorridor. Each rib stands at its own depth in the host, but the lamp picture of every rib is found over the
 * whole corridor, so a lamp only draws on the rib that wins the nearest-lamp overlap (the same max-cover choice the
 * original single lamps layer made) while still sitting at its own rib's depth. c0 is the near rib colour and lamp
 * body, c1 the far rib colour, c2 the amber flicker; the lamp core colour arrives as coreR, coreG, coreB. addRib and
 * addLamp are the additive shares of the rib and lamp parts, so the combined picture matches the two layers.
 */
export const dockRib = defineShape({
  name: 'dock-rib',
  about:
    'One rib frame of the docking corridor with the four lamps on its corners, in the corridor perspective. c0 near rib ' +
    'and lamp body, c1 far rib, c2 amber flicker; the lamp core colour is given as coreR/coreG/coreB.',
  params: {
    count: 5, shift: 0, far: 0.3, fi: 0, line: 1, lampSize: 1, lean: 0, alert: 0, beat: 0,
    addRib: 0, addLamp: 0, coreR: 1, coreG: 1, coreB: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(p_count, 3.0, 8.0);
  float zFar = 1.0 / p_far;
  float shiftX = -p_lean * 0.15;
  vec3 coreC = vec3(p_coreR, p_coreG, p_coreB);
  float fi = p_fi;
  float best = 0.0;
  vec3 bestCol = vec3(0.0);
  float bestRib = -1.0;
  float ribBest = 0.0;
  vec3 ribBestCol = vec3(0.0);
  float ribWho = -1.0;
  for (int i = 0; i < 8; i++) {
    float fi2 = float(i);
    if (fi2 < n) {
      float k2 = fract((fi2 + p_shift) / n);
      float sc2 = 1.0 / mix(zFar, 1.0, k2);
      float vis2 = smoothstep(0.0, 0.12, k2) * (1.0 - smoothstep(0.86, 1.0, k2));
      float cx2 = shiftX * sc2;
      float hw2 = 0.8 * sc2;
      float hh2 = 0.8 * sc2;
      float dRib = abs(max(abs(uv.x - cx2) - hw2, abs(uv.y) - hh2)) - (0.008 + 0.014 * sc2) * p_line;
      float ribA = fillw(dRib, 0.03) * vis2;
      if (ribA > ribBest) {
        ribBest = ribA;
        ribBestCol = mix(c1, c0, sc2);
        ribWho = fi2;
      }
      for (int q = 0; q < 4; q++) {
        float side = mod(float(q), 2.0) < 0.5 ? -1.0 : 1.0;
        float row = float(q) < 2.0 ? 1.0 : -1.0;
        vec2 lp = vec2(cx2 + side * hw2 * 0.78, row * hh2 * 0.86);
        float onSide = step(0.0, side * p_lean) * p_alert;
        float flick = step(0.5, fract(p_beat + 0.37 * fi2 + 0.21 * float(q)));
        float amber = onSide * flick;
        vec3 lampCol = mix(coreC, c2, amber);
        float r = p_lampSize * (0.045 + 0.06 * sc2) * vis2;
        float d = length(uv - lp) - r;
        float lampCover = fillw(d, 0.05) * vis2;
        float bloom = EDGE * 0.55 * halo(max(d, 0.0), r * 3.0 + 0.02) * vis2 * (1.0 + 0.6 * amber);
        float a = max(lampCover, bloom);
        if (a > best) {
          best = a;
          bestCol = mix(c0, lampCol, row > 0.0 ? 1.0 : 0.7);
          bestRib = fi2;
        }
      }
    }
  }
  // A pixel with a lamp is drawn whole by the quad that owns the winning lamp, with the rib frame under it in the
  // original layer order; so the picture does not depend on which rib's quad happens to be drawn later.
  vec3 prem = vec3(0.0);
  float keep = 1.0;
  if (bestRib == fi) {
    if (ribWho >= 0.0 && ribBest > 0.0) {
      prem = ribBestCol * ribBest;
      keep = 1.0 - ribBest * (1.0 - p_addRib);
    }
    if (best > 0.0) {
      float s = 1.0 - best * (1.0 - p_addLamp);
      prem = bestCol * best + prem * s;
      keep *= s;
    }
  } else if (best <= 0.0 && ribWho == fi) {
    prem = ribBestCol * ribBest;
    keep = 1.0 - ribBest * (1.0 - p_addRib);
  }
  float cover = 1.0 - keep;
  vec3 col = cover > 0.0001 ? prem / cover : vec3(0.0);
  // Fully additive (Styling.blend 'add'): both additive shares are 1, so nothing darkens what is behind; the layer
  // still has to send its whole premultiplied colour with a nonzero coverage for the shader to keep the fragment.
  if (cover <= 0.0001 && p_addRib > 0.99 && p_addLamp > 0.99) {
    col = prem;
    cover = 1.0;
  }
  return vec4(col, cover);
}`,
});
