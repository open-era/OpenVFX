// The light path's own passes (render/gl2). Split out of core/glsl.ts so three.js bundles drop them cleanly.

/** One triangle over the whole target; vSt runs 0..1 across it. */
export const LIGHT_VERTEX = `#version 300 es
precision highp float;
out vec2 vSt;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vSt = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const LIGHT_HEAD = `#version 300 es
precision highp float;
in vec2 vSt;
out vec4 vfxFrag;
uniform sampler2D uTex;
uniform vec2 uTexel; // one texel of uTex
uniform vec4 uK;
`;

/**
 * The passes that follow the light pass (see vfxLit), each over a whole target. All work on linear light.
 * - `bright`: what is bright enough to bloom, at half size. uK.x: the threshold, uK.y: the width of the soft knee
 *   above it. The colour is kept and only the part over the threshold passes; a single very hot texel is held down,
 *   so it does not flicker as it moves.
 * - `down`: half the size again, the middle counted most.
 * - `up`: back up one size over a 3 x 3 tent, added to the level it lands on. uK.x: that level's weight.
 * - `out`: the light and its bloom, onto the picture. uK.x: bloom strength, uK.y: where the shoulder begins, uK.z: 1
 *   dithers, uK.w: the linear level the picture under the light is taken to have. Up to the shoulder the strongest
 *   channel is left as it is; above it it bends toward 1 and never clips. The other channels keep their share of it,
 *   so a light keeps its hue as it brightens, and only what is far over 1 loses colour toward white, as a hot light
 *   does on film. The renderer does not have the picture under the light (it may be a page under a
 *   see-through canvas), so the light is laid on that assumed level and what it adds there in display colour is
 *   written, with no alpha, for a screen blend that leaves the target's alpha alone. Without the assumed level a
 *   faint light would be written far too strong (display colour rises steeply from black) and every bloom would end
 *   in a grey disc. A texel with no light is not drawn.
 */
export const LIGHT_FRAGMENTS = /* @__PURE__ */ (() => ({
  bright: `${LIGHT_HEAD}void main() {
  vec3 c = 0.25 * (texture(uTex, vSt + uTexel * vec2(-0.5, -0.5)).rgb + texture(uTex, vSt + uTexel * vec2(0.5, -0.5)).rgb
    + texture(uTex, vSt + uTexel * vec2(-0.5, 0.5)).rgb + texture(uTex, vSt + uTexel * vec2(0.5, 0.5)).rgb);
  float peak = max(c.r, max(c.g, c.b));
  float k = smoothstep(uK.x, uK.x + uK.y, peak);
  vfxFrag = vec4(c * k * max(peak - uK.x * 0.5, 0.0) / max(peak, 0.0001) / (1.0 + 0.04 * peak), 1.0);
}`,
  down: `${LIGHT_HEAD}void main() {
  vec3 c = texture(uTex, vSt).rgb * 0.28;
  c += (texture(uTex, vSt + uTexel * vec2(-1.0, -1.0)).rgb + texture(uTex, vSt + uTexel * vec2(1.0, -1.0)).rgb
    + texture(uTex, vSt + uTexel * vec2(-1.0, 1.0)).rgb + texture(uTex, vSt + uTexel * vec2(1.0, 1.0)).rgb) * 0.12;
  c += (texture(uTex, vSt + uTexel * vec2(-2.0, 0.0)).rgb + texture(uTex, vSt + uTexel * vec2(2.0, 0.0)).rgb
    + texture(uTex, vSt + uTexel * vec2(0.0, -2.0)).rgb + texture(uTex, vSt + uTexel * vec2(0.0, 2.0)).rgb) * 0.06;
  vfxFrag = vec4(c, 1.0);
}`,
  up: `${LIGHT_HEAD}void main() {
  vec3 c = texture(uTex, vSt).rgb * 4.0;
  c += (texture(uTex, vSt + uTexel * vec2(-1.0, 0.0)).rgb + texture(uTex, vSt + uTexel * vec2(1.0, 0.0)).rgb
    + texture(uTex, vSt + uTexel * vec2(0.0, -1.0)).rgb + texture(uTex, vSt + uTexel * vec2(0.0, 1.0)).rgb) * 2.0;
  c += texture(uTex, vSt + uTexel * vec2(-1.0, -1.0)).rgb + texture(uTex, vSt + uTexel * vec2(1.0, -1.0)).rgb
    + texture(uTex, vSt + uTexel * vec2(-1.0, 1.0)).rgb + texture(uTex, vSt + uTexel * vec2(1.0, 1.0)).rgb;
  vfxFrag = vec4(c / 16.0 * uK.x, 1.0);
}`,
  out: `${LIGHT_HEAD}uniform sampler2D uBloom;
float vfxRoll(float x, float k) { return x < k ? x : k + (1.0 - k) * (1.0 - exp(-(x - k) / (1.0 - k))); }
float vfxGrain(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
void main() {
  vec3 c = max(texture(uTex, vSt).rgb, 0.0) + texture(uBloom, vSt).rgb * uK.x;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < 0.00002) discard;
  // The strongest channel is rolled off and the others follow it, so a light keeps its hue as it brightens; only what
  // is far over 1 turns white.
  float base = vfxRoll(uK.w, uK.y);
  c = base + mix(c / peak, vec3(1.0), smoothstep(1.2, 7.0, peak)) * (vfxRoll(uK.w + peak, uK.y) - base);
  // What a screen blend must be given so that the assumed level becomes this colour: full light is then white on any picture.
  float under = pow(base, 1.0 / 2.2);
  c = (pow(c, vec3(1.0 / 2.2)) - under) / (1.0 - under);
  if (uK.z > 0.5) c = max(c + (vfxGrain(gl_FragCoord.xy) + vfxGrain(gl_FragCoord.xy + 71.3) - 1.0) / 255.0, 0.0);
  vfxFrag = vec4(c, 0.0);
}`,
} as const))();
