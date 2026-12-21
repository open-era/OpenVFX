import { defineShape } from '../core/define.ts';

export const boiledSweet = defineShape({
  name: 'jam-boiled-sweet',
  about: 'A domed hard candy with twisted sugar ribbons, a bevel and a pair of reflected windows.',
  params: { twist: 1, flutes: 6, turn: 0, gloss: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.74;
  float r = length(q);
  float d = (r - 1.0) * 0.74;
  float z = sqrt(max(0.0, 1.0 - r*r));
  float a = atan(q.y, q.x + 0.00001) + p_turn + p_twist * (r + 0.29 * r*r);
  float wave = cos(a * p_flutes);
  float sugar = smoothstep(0.30, 0.56, wave) * smoothstep(0.03, 0.13, r);
  vec3 body = mix(c0, c1, 0.53 + 0.22*q.x - 0.18*q.y);
  vec3 band = mix(c0, c2, 0.62 + 0.19 * z);
  vec3 paint = mix(body, band, sugar * (1.0 - smoothstep(0.81, 0.91, r)));
  float bevel = smoothstep(0.72, 0.95, r);
  paint = mix(paint, mix(c0, c1, 0.71), bevel);
  paint *= 0.56 + 0.38*z + 0.16*(q.y - q.x) + 0.27*smoothstep(0.88, 0.97, r);
  vec2 spot = q - vec2(-0.33, 0.52);
  float shine = length(vec2(spot.x - 0.65*spot.y, 2.1*spot.y)) - 0.21;
  shine = min(shine, length(q - vec2(-0.62, 0.27)) - 0.092);
  float arc = max(abs(r - 0.84) - 0.035, 0.73 - dot(q,vec2(0.7,-0.71)));
  paint = mix(paint, c2, fillw(min(shine, arc), 0.16)*p_gloss);
  return vec4(inked(paint, d), fillw(d, 0.4));
}`,
});

export const candyGlass = defineShape({
  name: 'jam-tumbler',
  about: 'A tapered tumbler with an elliptical lip, rolled foot and long interrupted reflections.',
  params: { mouth: 0.72, taper: 0.2, wall: 0.03, sweep: 0, back: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float foot = p_mouth - p_taper;
  float widthAtY = foot + p_taper * clamp((y + 0.76) / 1.51, 0.0, 1.0);
  float side = widthAtY - x;
  float lip = length(vec2(uv.x, (y - 0.75) * 5.0)) - p_mouth;
  float edgeWidth = max(p_wall, 0.62*PIXEL);
  float lipD = abs(lip) / max(1.0, 25.0 * abs(y - 0.75) / p_mouth) - max(edgeWidth * 0.83, 0.6*PIXEL);
  float floorArc = sqrt(max(0.0, 1.0 - (x/foot)*(x/foot)));
  float base = y + 0.76 + 0.115*floorArc;
  if (p_back > 0.5) {
    float rear = max(lipD, 0.75-y);
    float heel = max(abs(y + 0.69 - 0.09*floorArc) - p_wall*0.52, x-foot);
    float glass = max(max(-side, -base), y-0.75);
    float wash = EDGE > 0.2 ? 0.1 * fillw(glass, 0.28) : 0.0;
    return vec4(mix(c0,c1,0.44+0.39*uv.x),max(wash,fillw(min(rear,heel),0.13)));
  }
  float front = max(lipD,y-0.75);
  float walls = max(abs(side)-edgeWidth,max(y-0.75,-0.76-y));
  float plinth = max(max(-base-edgeWidth, base-0.075),x-foot-edgeWidth);
  float contour = min(min(walls,front),plinth);
  float stripe = uv.x + 0.78*widthAtY - p_sweep;
  float beam = max(abs(stripe)-p_wall*0.89,abs(y-0.32)-0.29);
  beam = min(beam, max(abs(stripe)-p_wall*0.64,abs(y+0.13)-0.076));
  beam = min(beam, max(abs(side-0.08)-p_wall*0.43, max(abs(y+0.36)-0.27,-uv.x)));
  float gleam = max(abs(base-0.026)-0.013,abs(uv.x+0.14)-0.19);
  float d = min(contour,min(beam,gleam));
  vec3 edge = mix(c1,c0,0.49+0.42*sin(uv.x*10.0+y*3.0));
  float glint = min(abs(uv.x-0.30-p_sweep*4.0)-0.12,abs(uv.x+0.47)-0.08);
  float shine = min(min(beam,gleam),max(glint,front));
  vec3 paint = mix(edge,c2,fillw(shine,0.10));
  return vec4(inked(paint,d*5.0),fillw(d,0.12));
}`,
});
