// Shapes for the replay clones: a glowing fighter silhouette that swings a blade through a two-beat combo, and the
// scuffed impact mark its strikes leave on the floor.
import { defineShape } from '../core/define.ts';

/**
 * A standing fighter about 0.8 of the quad tall, feet near the bottom edge. c0 fills the body (shading to c2 at the
 * feet), c1 draws the rim, the blade and the soft aura. `swing` (-1 to 1) sweeps the striking arm from raised-back to
 * forward-down, `lunge` (0 to 1) steps and leans the fighter forward, `body` (1 solid, 0 gone) hollows the body into
 * an outline, `rim` the outline width as a share of the quad, `blade` the blade's reach.
 */
export const replayFighter = defineShape({
  name: 'replay-fighter',
  about:
    'A glowing fighter silhouette with a blade: c0 body (shading to c2 at the feet), c1 rim, blade and aura. swing poses the ' +
    'striking arm (-1 raised back to 1 forward-down), lunge steps forward (0..1), body fills the torso (1 solid, 0 hollow), ' +
    'rim the outline width, blade the blade reach.',
  params: { swing: 0, lunge: 0, body: 0.82, rim: 0.045, blade: 1 },
  thin: '',
  glsl: `float sdCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float smin2(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float sw = clamp(p_swing, -1.0, 1.0);
  float ln = clamp(p_lunge, 0.0, 1.0);
  float lean = 0.12 * ln;
  vec2 hip = vec2(0.03 * ln, -0.10);
  vec2 sho = vec2(lean, 0.24);
  // torso and head
  float d = sdCap(q, hip, sho, 0.14);
  d = smin2(d, length(q - vec2(lean * 1.05 + 0.02, 0.45)) - 0.135, 0.05);
  // front and back legs planted on the ground
  d = smin2(d, sdCap(q, hip + vec2(0.05, 0.0), vec2(0.24 + 0.26 * ln, -0.80), 0.072), 0.05);
  d = smin2(d, sdCap(q, hip + vec2(-0.05, 0.0), vec2(-0.32 - 0.10 * ln, -0.80), 0.076), 0.05);
  // back arm counterbalancing the swing
  d = smin2(d, sdCap(q, sho + vec2(-0.08, -0.03), sho + vec2(-0.30 - 0.06 * sw, -0.32), 0.058), 0.04);
  // striking arm and blade
  float ang = 0.60 - 1.55 * sw;
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 sh = sho + vec2(0.08, -0.02);
  vec2 elb = sh + 0.18 * dir;
  d = smin2(d, sdCap(q, sh, elb, 0.058), 0.04);
  float bl = 0.46 * clamp(p_blade, 0.3, 1.4);
  vec2 tip = elb + bl * dir;
  vec2 ab = tip - elb;
  float hb = clamp(dot(q - elb, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  float bladeD = length(q - (elb + ab * hb)) - mix(0.052, 0.007, hb);

  // rim and body fill
  float w = max(p_rim * 0.5, 0.0);
  float line = stroke(d, w) * step(0.001, p_rim);
  float inside = fill(d + (1.0 - clamp(p_body, 0.0, 1.0)) * 0.34) * smoothstep(0.0, 0.16, p_body);
  vec3 bodyRgb = inked(mix(c0, c2, 1.0 - smoothstep(-0.25, 0.28, q.y)), d);
  vec3 rgb = mix(bodyRgb, c1, line);
  float a = max(inside, line);

  // blade, always glowing even when the body is hollow
  float bladeCore = fillw(bladeD, 0.35);
  rgb = mix(rgb, c1, bladeCore);
  a = max(a, bladeCore);

  // soft aura only where the theme is soft (flat styles keep hard edges)
  float soft = smoothstep(0.2, 0.5, EDGE);
  float aura = soft * 0.4 * halo(max(min(d, bladeD), 0.0), 0.12);
  rgb = mix(rgb, c1, aura * 0.6);
  a = max(a, aura * 0.55);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * A scuffed impact mark that lies on the floor: c0 draws the outer ring, c1 the slash gash across it, c2 the inner
 * flare. `radius` and `width` set the ring, `cut` (0..1) the slash gash's reach and brightness, `bloom` the soft halo.
 */
export const strikeScar = defineShape({
  name: 'strike-scar',
  about:
    'A floor strike mark: c0 outer ring, c1 slash gash across it, c2 inner flare. radius and width set the ring, cut ' +
    '(0..1) the gash, bloom the halo.',
  params: { radius: 0.74, width: 0.14, cut: 0.9, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float r = length(q);
  float ring = abs(r - p_radius) - p_width * 0.5;
  float ringA = max(fill(ring), EDGE * 0.55 * p_bloom * halo(max(ring, 0.0), p_width * 1.2 + 0.01));
  float inkD = ring * max(1.0, 0.12 / max(p_width, 1e-4));
  vec3 ringRgb = inked(mix(c2, c0, smoothstep(p_radius - p_width, p_radius + p_width, r)), inkD);

  // the slash gash lies across the ring, tilted a little
  float ca = 0.949;
  float sa = 0.316;
  vec2 w = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y);
  float cut = clamp(p_cut, 0.0, 1.0);
  float on = step(0.02, cut);
  float halfLen = 0.78 * cut;
  float t = clamp((w.x + halfLen) / max(2.0 * halfLen, 1e-4), 0.0, 1.0);
  float rad = on * 0.06 * cut * (0.18 + 0.82 * sin(t * 3.14159265));
  float dCut = length(vec2(max(abs(w.x) - halfLen, 0.0), w.y)) - rad;
  float cutA = max(fillw(dCut, 0.4) * on, EDGE * 0.45 * on * halo(max(dCut, 0.0), 0.11));
  float flare = on * 0.55 * halo(r, 0.3);

  vec3 rgb = mix(ringRgb, c1, cutA);
  rgb = mix(rgb, c2, flare * 0.45);
  float a = max(max(ringA, cutA), flare * EDGE);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
