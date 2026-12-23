// Shapes for vehicle.push-start-crew-run: a forward kinetic shoulder-shove wave and twin rolling rear-wheel torque arcs.
// Both stay strictly inside their quads, scale ink outlines cleanly for flat themes, and convert to valid WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Forward-leaning kinetic shove impulse at the rear bumper: nested curved pressure chevrons pushing along +x
 * as the pit crew plants their shoulders and breaks the car's weight free.
 * c0 = primary main shove arc, c1 = secondary trailing compression band, c2 = accent leading bumper-contact edge.
 */
export const shoveArc = defineShape({
  name: 'shove-arc',
  about: 'Forward-curved kinetic shove arcs pushing along +x as crew shoulders plant into a rear bumper.',
  thin: '',
  params: {
    force: 1,
    spread: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  // Smooth ease-out forward sweep over U (0 -> 1).
  float prog = 1.0 - pow(1.0 - u, 2.5);
  float thick = (p_solid > 0.5 ? (0.2 + 0.07 * p_force) : (0.14 + 0.06 * p_force)) * (1.0 - 0.85 * u);
  float ySpan = clamp(0.56 + 0.14 * p_spread, 0.44, 0.74);

  // Curved forward bow (x bulges right in the middle, swept back at top/bottom like a bumper push wave).
  float yNorm = uv.y / ySpan;
  float bow = -0.34 * yNorm * yNorm;
  float leadX = -0.34 + 0.76 * prog + bow;
  float trailX = leadX - (0.26 + 0.08 * p_force);

  float dLead = max(abs(uv.x - leadX) - thick * 0.55, abs(uv.y) - ySpan);
  float dTrail = max(abs(uv.x - trailX) - thick * 0.4, abs(uv.y) - ySpan * 0.82);
  float tipFade = smoothstep(ySpan + 0.08, ySpan * 0.65, abs(uv.y));
  float d = min(dLead, dTrail);

  if (p_solid > 0.5) {
    // Cut cleanly while still bold enough to show vivid fill colour inside the ink outline (no hairline ink bands).
    float cut = step(0.085, thick);
    float mLead = fill(dLead) * cut;
    float mTrail = fill(dTrail) * cut;
    float a = clamp(max(mLead, mTrail), 0.0, 1.0);
    float coreLine = fill(abs(uv.x - (leadX + thick * 0.08)) - thick * 0.36) * mLead;
    vec3 col = mix(c1, c0, mLead);
    col = mix(col, c2, coreLine);
    float inkD = d * max(1.0, 0.14 / max(thick * 0.5, 0.01));
    return vec4(inked(col, inkD), a);
  }

  float quadSafe = (1.0 - smoothstep(0.72, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.98, abs(uv.y)));
  float aLead = (1.0 - smoothstep(-0.02, 0.11, dLead)) * tipFade * (1.0 - u);
  float aTrail = (1.0 - smoothstep(-0.02, 0.1, dTrail)) * tipFade * 0.72 * (1.0 - u);
  float a = clamp(max(aLead, aTrail) * quadSafe, 0.0, 0.95);
  vec3 col = mix(c1, c0, clamp(aLead / max(aLead + aTrail, 0.001), 0.0, 1.0));
  float rim = exp(-pow(abs((uv.x - leadX) / max(thick * 0.5, 0.03)), 2.0)) * tipFade;
  col = mix(col, c2, clamp(rim * 0.78, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Rolling rear-wheel torque & tarmac-bite arc: a bold spinning tread crescent/ring that turns forward along +x
 * as the parked racing car's rear tyres begin rolling off the warm tarmac.
 * c0 = accent tyre-bite energy arc, c1 = primary rolling core band, c2 = secondary tread scuff shadow.
 */
export const tyreRollArc = defineShape({
  name: 'tyre-roll-arc',
  about: 'A bold rolling wheel-torque arc with turning tread blocks showing a racing tyre starting to roll forward.',
  thin: '',
  params: {
    turns: 1.5,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float env = sin(u * 3.14159265);
  float w = (p_solid > 0.5 ? 0.25 : 0.18) * pow(max(0.0, env), 0.55);
  float r = length(uv);
  float rad = 0.38 + 0.22 * (1.0 - pow(1.0 - u, 2.0));
  float dRing = abs(r - rad) - w * 0.5;

  // Turning clockwise (rolling forward along +x!) with bold tread-lug segments.
  float ang = atan(uv.y, uv.x) + u * 6.2831853 * p_turns;
  float tread = 0.5 + 0.5 * cos(ang * 4.0);
  // Emphasize the lower-rear tarmac contact arc and forward rolling crest.
  float arcMask = smoothstep(-0.45, 0.4, cos(atan(uv.y, uv.x) + 0.85));

  if (p_solid > 0.5) {
    // Keep bold fill width in toon/pixel; scale ink distance so the rim shows vivid colour instead of all-ink hairlines.
    float cut = step(0.11, w);
    float ringM = fill(dRing) * cut * step(0.22, tread + 0.48 * arcMask);
    vec3 col = mix(c2, c0, step(0.16, arcMask));
    col = mix(col, c1, step(0.82, tread));
    float inkD = dRing * max(1.0, 0.15 / max(w * 0.5, 0.01));
    return vec4(inked(col, inkD), ringM);
  }

  float quadSafe = (1.0 - smoothstep(0.7, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.7, 0.98, abs(uv.y)));
  float ringA = (1.0 - smoothstep(-0.02, 0.08, dRing)) * (0.5 + 0.5 * tread) * (0.5 + 0.5 * arcMask) * env;
  vec3 col = mix(c2, c0, clamp(arcMask, 0.0, 1.0));
  col = mix(col, c1, clamp(tread * 0.65, 0.0, 1.0));
  return vec4(col, clamp(ringA * quadSafe, 0.0, 0.94));
}`,
});
