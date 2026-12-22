import { defineShape } from '../core/index.ts';

// A single coordinate system keeps the reflected band and the glints registered
// with the curved midribs, even as the sprig tapers toward its tip.
export const silverSprig = defineShape({
  name: 'silver-sprig',
  about: 'A bowed stem with paired leaves, a satin reflection and pointed glints.',
  params: { pairs: 3, blade: 0.58, breadth: 0.19, angle: 1.14, band: 0.32, phase: 0, layer: 0, silver: 1, strength: 1, plane: -1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 axis = vec2(0.8, 0.6);
  vec2 q = vec2(dot(uv, axis), dot(uv, vec2(-axis.y, axis.x)));
  float base = clamp((q.x + 0.94) / 1.37, 0.0, 1.0);
  float stem = 0.126 * sin(3.14159 * base) - 0.04;
  float stalk = max(abs(q.y - stem) - mix(0.029, 0.015, base), max(-0.94-q.x, q.x-0.43));
  float drawStem = (p_plane < -0.5 || abs(p_plane) < 0.5) ? 1.0 : 0.0;
  float cover = (p_layer < 0.5 && drawStem > 0.5) ? fillw(stalk, 0.08) : 0.0;
  vec3 rgb = mix(c1,c0,0.65) * 0.85;
  float wave = p_phase * 1.24 - 0.62;
  for (int i = 0; i < 7; ++i) {
    float j = float(i);
    float present = step(j, 2.0 * p_pairs);
    bool tip = j == 2.0 * p_pairs;
    float side = mod(j, 2.0) * 2.0 - 1.0;
    float leafPlane = tip ? 3.0 : (side > 0.0 ? 1.0 : 2.0);
    present *= (p_plane < -0.5 || abs(leafPlane - p_plane) < 0.25) ? 1.0 : 0.0;
    float row = floor(j * 0.5) / p_pairs;
    float root = tip ? 0.415 : -0.64 + 1.075 * row + side * 0.042;
    float bend = 0.126 * sin(3.14159 * (root + 0.94) / 1.37) - 0.04;
    float seed = sin(PLAY * 6.283 + j * 4.18);
    float a = tip ? -0.19 : side * (p_angle - 0.29 * row + 0.077 * seed) - 0.08;
    vec2 along = vec2(cos(a),sin(a));
    vec2 across = vec2(-along.y,along.x);
    vec2 v = q - vec2(root,bend);
    float len = p_blade * (tip ? 0.92 : 1.0 - 0.17 * row + 0.055 * seed);
    float t = clamp(dot(v,along) / len, 0.0, 1.0);
    float arch = sin(3.14159 * t);
    float mid = side * len * 0.092 * arch;
    float y = dot(v,across) - mid;
    float w = p_breadth * (1.0 - row * 0.14) * pow(max(0.0,arch),0.79) * (1.24 - 0.58*t);
    float d = max(abs(y)-w, max(-dot(v,along),dot(v,along)-len));
    float mask = present * fillw(d,0.09);
    float halfFace = smoothstep(-0.007,0.007,y*side);
    float vein = abs(y) - mix(0.009,0.001,t);
    float rib = abs(fract(4.4*t - abs(y)*4.1 + 0.5)-0.5);
    float ribs = (1.0-smoothstep(0.018,0.064,rib)) * smoothstep(0.012,0.036,abs(y));
    if (p_layer < 0.5) {
      vec3 leaf = mix(c1 * 0.88, c0 * 0.72, halfFace);
      leaf = mix(leaf, c2 * 0.85, 0.1 + 0.28*t + ribs*0.38);
      leaf = mix(leaf, c0, fillw(vein,0.025)*0.8);
      rgb = mix(rgb, inked(leaf,d),mask);
      cover = max(cover,mask);
    } else {
      float reach = 0.58 + 0.15 * seed;
      float delta = t - reach - wave * 0.68 + root*0.19 + 0.28*y;
      float shine = max(0.0,1.0 - abs(delta)/p_band);
      vec3 metal = mix(c1,c0,0.28+shine*0.72);
      float value = (metal.r + 2.0*metal.g + metal.b) * 0.25;
      metal = mix(metal,vec3(sqrt(sqrt(max(0.0,value)))),p_silver * 0.95);
      if (p_layer < 1.5) {
        float edge = fillw(abs(d + 0.021)-0.014,0.04);
        float reflection = shine*shine * (0.35 + 0.55*halfFace + 0.1*ribs);
        float stripe = max(reflection, (0.18+0.82*shine) * max(edge,fillw(vein,0.02)));
        float gloss = mask * stripe;
        if (EDGE < 0.2) gloss = step(0.32,gloss*p_strength);
        rgb = mix(rgb,metal,step(cover,gloss));
        cover = max(cover,gloss);
      } else {
        float peak = p_strength * max(0.0,1.0-abs(wave+root*0.65+0.16*seed)*2.3);
        vec2 spot = vec2(root,bend) + along*len*reach + across*side*(len*0.092*sin(3.14159*reach) + p_breadth*0.48);
        vec2 offset = abs(q - spot);
        float star = pow(sqrt(offset.x) + sqrt(offset.y * 0.76),2.0) - peak * (0.082 + 0.15*p_band);
        float sparkle = present * fillw(star,0.06)*peak;
        if (EDGE < 0.2) sparkle = step(0.45,sparkle);
        rgb = mix(rgb,metal,step(cover,sparkle));
        cover = max(cover,sparkle);
      }
    }
  }
  return vec4(rgb,cover);
}`,
});
