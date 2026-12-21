import { defineShape } from '../core/define.ts';

/** The nearest groove supplies the local light level, even without the sleeve. */
export const sleeveSpill = defineShape({
  name: 'sleeve-spill',
  about: 'Light scattered across the curved surface of a fading bank of sleeve lights.',
  params: { girth: 1, bands: 7, bow: .1, weight: .55, travel: .54, loss: .48, shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = uv - vec2(.16,-.81);
  float height = dot(a,vec2(-.194,.981));
  float t = clamp(height/1.651,0.,1.);
  float r = p_girth*(.241+.125*t+.046*sin(t*3.14159));
  float x = dot(a,vec2(.981,.194))/r;
  float along = height+p_bow*.981*(1.-x*x);
  float spacing = 1.3706/(p_bands-1.);
  float row = clamp(floor((1.635-along)/spacing+.5),0.,p_bands-1.);
  float s = row/(p_bands-1.);
  float charge = (1.-p_loss*s)*(1.-smoothstep(.045,.225,U*(p_travel+.225)-s*p_travel));
  float across = x-p_shift;
  float dist = length(vec2(across, (1.635-along-row*spacing)/(spacing*p_weight)));
  float light = halo(dist,.69)*charge;
  if (EDGE < .2) light = fillw(dist-.28*charge,.05)*step(.08,charge);
  return vec4(mix(c0,c1,smoothstep(.25,.9,light)),light);
}`,
});

/** A bent sleeve in profile. The upper arm runs from (-.16,.81) to (.16,-.81). */
export const bentSleeve = defineShape({
  name: 'bent-sleeve',
  about: 'Tapered upper arm, elbow hinge and raised gauntlet with a curled thumb.',
  params: { girth: 1, bands: 7, bow: .1, weight: .55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.4 + vec2(.48,.06);
  vec2 elbow = vec2(.16,-.81);
  vec2 a = q - elbow;
  vec2 axis = vec2(-.32,1.62);
  float t = clamp(dot(a,axis)/dot(axis,axis),0.,1.);
  vec2 b = a-axis*t;
  float r = p_girth*(.241+.125*t+.046*sin(t*3.14159));
  float upper = length(b)-r;
  vec2 v = vec2(dot(a,vec2(.866,.5)),dot(a,vec2(-.5,.866)));
  float s = clamp(v.x/1.19,0.,1.);
  float fore = length(v-vec2(1.19*s,0.))-(.214+.052*sin(s*4.35)-.041*s);
  vec2 h = v-vec2(1.365,.06);
  float fist = length(max(abs(h)-vec2(.114,.107),vec2(0.)))-.102;
  float thumb = length(h-vec2(clamp(h.x,-.147,.018),.14))-.086;
  float hand = min(fist,thumb);
  float d = min(min(upper,fore),hand);
  float ridge = clamp(.5+b.x/(2.*r),0.,1.);
  float lit = mix(ridge,clamp(.52+1.9*v.y,0.,1.),step(fore,upper));
  vec3 coat = mix(c0*.28,c0*.68,lit);
  coat = mix(coat,c1*.73,smoothstep(.65,.93,lit));
  coat = mix(coat,c2*.62,smoothstep(.75,.91,lit));
  if (fore < upper && v.x > .19 && v.y > .015) coat = mix(coat,c2*.68,.64);
  // Match the light paths in arm coordinates, including their bow around the sleeve.
  float across = dot(a,vec2(.981,.194))/r;
  float along = dot(a,vec2(-.194,.981)) + p_bow*.981*(1.-across*across);
  float spacing = 1.3706/(p_bands-1.);
  float row = clamp(floor((1.635-along)/spacing+.5),0.,p_bands-1.);
  float groove = abs(1.635-along-row*spacing)-spacing*p_weight*.49;
  if (upper < fore) coat *= 1.-.52*fillw(groove,.05);
  if (fore < upper && v.x > .19) {
    float piping = abs(v.y+.08-.055*s)-.018;
    coat = mix(coat,c1*.72,fillw(piping,.03));
    if (v.x > .93 && v.x < 1.105) coat = mix(c0*.32,c2*.69,step(.056,abs(v.x-1.015)));
  }
  if (hand < min(fore,upper)) {
    float fingers = abs(fract((h.y+.22)*10.)-.5)*.1;
    coat = mix(c0*.53,c1*.68,smoothstep(-.18,.19,h.y));
    if (h.x > -.02 && h.y < .11 && fingers < .009) coat *= .4;
    if (thumb < fist) coat = c1*.72;
  }
  float hinge = length(a);
  coat = mix(coat,c0*.26,fillw(hinge-.202,.13));
  coat = mix(coat,c2*.7,stroke(hinge-.155,.021));
  coat = mix(coat,c1*.73,fillw(hinge-.072,.06));
  return vec4(inked(coat,d*1.35),fillw(d,.17));
}`,
});
