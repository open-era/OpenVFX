import { defineShape } from '../core/define.ts';

// Both passes use the same signed distance, so the light can follow the chipped
// stone and the empty arches even if a game hides the masonry itself.
export const towerRuin = defineShape({
  name: 'tower-ruin',
  about: 'A breached watchtower with a stepped parapet, hollow lancets and a travelling edge light.',
  params: { breach: 0.31, seed: 0, rim: 0.025, haze: 0.1, front: 1, back: -1, pass: 0, heat: 1, painted: 0 },
  glsl: `float ruinBox(vec2 q, vec2 b) {
  vec2 d = abs(q) - b;
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}
float ruinArch(vec2 q, float w, float h) {
  vec2 a = vec2(abs(q.x) + 0.37*w, max(q.y-h,0.0));
  return max(length(a) - 1.37*w, -q.y);
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ax = abs(x);
  float row = floor(11.0*(y+0.77));
  float chip = hash21(vec2(row, p_seed*13.0+sign(x)));
  float flank = ax - (0.335 - 0.052*y) + (chip-0.5)*0.022;
  float wall = max(flank, abs(y+0.075)-0.695);
  float ledge = ruinBox(uv-vec2(0.0,0.52),vec2(0.374,0.062));
  float tooth = ruinBox(vec2(mod(x+0.1,0.2)-0.1,y-0.655), vec2(0.059,0.101));
  tooth = max(tooth, ax-0.37);
  wall = min(wall,min(tooth,ledge));
  // A diagonal fracture widens into a missing run of battlements. Leave
  // the far corner standing as an isolated, much shorter remnant.
  float notch = x+0.18 + (chip-0.5)*0.07;
  float breakLine = 0.73 - p_breach - 0.72*(x-0.10) + 0.025*sin(37.0*x+p_seed*6.28);
  float missing = max(-notch, (breakLine-y)*0.82);
  missing = max(missing,min(x-0.229,0.565-p_breach*0.55-y));
  wall = max(wall,-missing);
  float plinth = ruinBox(uv+vec2(0.0,0.705),vec2(0.448,0.065));
  float buttress = max(ax-0.392-0.43*max(-0.49-y,0.0),abs(y+0.538)-0.204);
  wall = min(wall,min(plinth,buttress));
  float foot = 0.57 - 1.42*(y+0.77) + 0.028*sin(43.0*x+p_seed*5.0);
  wall = min(wall,max(ax-foot,abs(y+0.695)-0.075));
  float door = ruinArch(uv-vec2(-0.04,-0.82),0.117,0.334);
  float windows = ruinArch(vec2(abs(x+0.015)-0.128,y+0.055),0.053,0.162);
  float d = max(wall, -min(door,windows));
  vec2 block = vec2(5.9*x+0.5*mod(row,2.0),11.0*(y+0.77));
  float stone = hash21(floor(block)+vec2(0.0,p_seed*11.0));
  float led = y + 0.065*sin(8.0*x+3.0*p_seed) + 0.055*(stone-0.5);
  float back = mix(led, y, smoothstep(0.53,0.74,y));
  float cut = max(led-p_front,p_back-back);
  float reach = fillw(cut,0.08);
  float wave = max(halo(abs(led-p_front+0.052),0.145),halo(abs(led-p_back-0.045),0.11));
  if (p_pass < 0.5) {
    vec2 seam = 0.5-abs(fract(block)-0.5);
    float joint = smoothstep(0.018,0.082,min(seam.x*1.6,seam.y));
    float face = 0.15+0.12*stone+0.08*smoothstep(0.02,0.30,-x);
    float cornice = 1.0-smoothstep(0.012,0.024,abs(y+0.196));
    float litSide = smoothstep(-0.11,0.1,x+0.09*(stone-0.5));
    float value = mix(face,0.68+0.20*stone,p_painted);
    vec3 rock = mix(c0,c1,litSide)*(value*(0.56+0.44*joint));
    rock = mix(rock,c2,0.35*cornice + 0.28*halo(abs(d),0.067));
    return vec4(inked(rock,d*2.4),fillw(d,0.12)*reach);
  }
  float r = p_rim*(0.84+0.33*wave)*p_heat;
  float line = stroke(d,2.0*r);
  float light = halo(abs(d),p_haze*p_heat);
  float edge = smoothstep(0.0,1.0,clamp(1.0-abs(d)/max(r,0.001),0.0,1.0));
  vec3 hot = mix(c0,c1,0.23+0.63*wave);
  vec3 rgb = mix(c0*0.86,hot,edge);
  rgb = mix(rgb,c2,0.28*edge*wave);
  float a = max(line, EDGE*light*(0.7+0.3*wave));
  return vec4(rgb, a*reach);
}`,
});
