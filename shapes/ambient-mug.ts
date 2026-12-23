// A thick-walled mug seen from the side, brimful, for market and tavern scenes.
import { defineShape } from '../core/define.ts';

/**
 * A mug: a rounded body in c0, a handle on the right, and the surface of the drink in c1 across the top. `heat`
 * (0..1) brightens the drink toward c2. The drink's surface sits at y = 0.44 of the quad, so a game that wants steam
 * to leave the drink places it there.
 */
export const mug = defineShape({
  name: 'mug',
  about: 'A thick-walled mug from the side: body c0, drink surface c1 warming toward c2 with `heat`, handle on the right.',
  params: { heat: 0.4, wall: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  // Body: a rounded box, a little narrower at the foot.
  vec2 q = uv - vec2(-0.14, -0.06);
  float taper = 1.0 - 0.06 * (0.5 - q.y);
  vec2 b = vec2(abs(q.x) / taper, abs(q.y)) - vec2(0.5, 0.5) + 0.12;
  float dBody = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.12;
  // Handle: the right half of a ring, joined to the body.
  vec2 h = uv - vec2(0.46, -0.02);
  float dHandle = max(abs(length(h * vec2(1.0, 0.9)) - 0.26) - max(0.07, 1.4 * PIXEL), -(uv.x - 0.3));
  float d = min(dBody, dHandle);
  // The drink: an ellipse across the top, set into the rim.
  vec2 e = (uv - vec2(-0.14, 0.44)) / vec2(0.5 - p_wall, 0.16);
  float dDrink = (length(e) - 1.0) * 0.14;
  float inDrink = fill(dDrink);
  vec3 body = mix(c0, c1, 0.0);
  vec3 drink = mix(c1, c2, p_heat * (0.5 + 0.5 * (1.0 - length(e))));
  // A light band down the body's left side, the curve of the glaze.
  float shine = (1.0 - smoothstep(0.0, 0.1, abs(q.x + 0.33))) * step(q.y, 0.3) * step(-0.35, q.y);
  vec3 col = mix(body, mix(body, c2, 0.35), shine * 0.6);
  col = mix(col, drink, inDrink);
  return vec4(inked(col, d), fill(d));
}`,
});
