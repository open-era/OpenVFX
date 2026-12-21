import { defineShape } from '../core/define.ts';

export const chalet = defineShape({
  name: 'cuckoo-chalet', about: 'Gabled case with cut timber edges, a recessed opening and a swinging bob.',
  params: { swing: 0, pitch: 0.65, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.12, 0.0);
  float x = abs(q.x);
  float roof = q.y + p_pitch*x - 0.83;
  float wood = max(max(x-0.487, -q.y-0.586),roof);
  float eaves = max(abs(roof)-0.068, x-0.624);
  float foot = max(x-0.54, abs(q.y+0.575)-0.05);
  float edge = min(min(wood,eaves),foot);
  vec2 arm = rot2(p_swing)*(q+vec2(0.0,0.54));
  float bob = length(arm + vec2(0.0,0.297));
  float pend = min(max(abs(arm.x)-0.021,abs(arm.y+0.15)-0.15),bob-0.101);
  float d = min(edge,pend);
  float veins = sin(q.x*71.0 + p_grain + 2.0*sin(q.y*11.0+q.x*7.0));
  vec3 col = mix(c1,c0,0.18+0.08*veins+0.08*q.y);
  col *= 0.72+0.26*fillw(x-0.444,0.16);
  float trim = min(eaves,foot);
  col = mix(col,c0*(0.79+0.21*step(-0.01,roof)),fillw(trim,0.15));
  col = mix(col,c2,fillw(min(max(abs(roof-0.029)-0.013,x-0.612),max(abs(q.y+0.55)-0.011,x-0.518)),0.07));
  vec2 a = vec2(x,q.y-0.336);
  float hole = max(a.x-0.246,abs(a.y)-0.219);
  col = mix(col,c2,fillw(hole-0.027,0.15));
  col = mix(col,c1*0.17,fillw(hole,0.15));
  col = mix(col,c0,fillw(max(x-0.308,abs(q.y-0.105)-0.027),0.1));
  col = mix(col,c2,fillw(max(x-0.055,abs(q.y-0.684)+x-0.057),0.09));
  vec3 brass = mix(c2,c0,fillw(bob-0.069,0.08));
  col = mix(brass,col,fillw(edge,0.15));
  return vec4(inked(col,2.5*d),fillw(d,0.18));
}`,
});

export const clockFace = defineShape({
  name: 'cuckoo-dial', about: 'Inset clock face with twelve indices and two hands on a rivet.',
  params: { hour: 0.88, minute: -0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.958;
  vec3 col = mix(c0,c1*0.36,fillw(r-0.853,0.15));
  col = mix(col,c2,fillw(r-0.805,0.18));
  float a = atan(uv.y,uv.x+0.00001);
  float mark = max(abs(sin(6.0*a))*r/6.0-0.034,abs(r-0.662)-0.084);
  vec2 h = rot2(p_hour)*uv;
  vec2 m = rot2(p_minute)*uv;
  float hands = min(max(abs(h.x)-0.062,abs(h.y-0.165)-0.275),max(abs(m.x)-0.042,abs(m.y-0.246)-0.35));
  float brightness = (c2.r + 2.0*c2.g + c2.b)*0.25;
  vec3 handsColor = mix(c0*1.28,c1*0.13,smoothstep(0.33,0.59,brightness));
  col = mix(col,handsColor,fillw(min(mark,hands),0.12));
  col = mix(col,c0,fillw(r-0.103,0.1));
  return vec4(inked(col,d), fillw(d,0.25));
}`,
});

export const carvedBird = defineShape({
  name: 'cuckoo-carving', about: 'Turned wooden cuckoo with a split beak, pin eye and a jointed teardrop wing.',
  params: { call: 0, fold: 0, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 h = q-vec2(0.308,0.256);
  vec2 t = q+vec2(0.61,0.005);
  float body = (length((q+vec2(0.03,0.042))*vec2(0.78,1.0))-0.368);
  float head = length(h)-0.316;
  float feather = t.y+0.335*t.x;
  float tail = max(abs(t.x)-0.257,abs(feather)-0.137+0.14*t.x);
  tail = max(tail,-t.x-0.135-abs(feather)*1.42);
  float feet = max(abs(abs(q.x-0.035)-0.111)-0.041,abs(q.y+0.404)-0.081);
  vec2 b = q-vec2(0.546,0.214);
  float top = max(abs(b.x-0.181)-0.184,abs(b.y-0.065)-0.09+0.234*b.x);
  float jaw = max(abs(b.x-0.154)-0.16,abs(b.y+0.042+b.x*p_call)-0.073+0.21*b.x);
  float beak = min(top,jaw);
  float carving = min(body,head);
  float d = min(min(carving,tail),min(feet,beak));
  float grain = sin(47.0*q.y+3.0*sin(q.x*5.0)+p_grain);
  vec3 col = mix(c1*0.57,c0,fillw(min(feet,beak),0.12));
  col = mix(col,c2*(0.87+0.08*grain+0.11*q.y),fillw(carving,0.18));
  vec2 w = rot2(p_fold)*(q+vec2(0.126,0.049));
  float wing = length(vec2(w.x*0.64,w.y+0.16*w.x))-0.209-0.095*w.x;
  col = mix(col,c1*0.37,fillw(wing,0.13));
  col = mix(col,c0*(0.86+0.12*grain),fillw(wing+0.041,0.1));
  col = mix(col,c1*0.27,fillw(length(w-vec2(0.105,0.012))-0.047,0.08));
  float eye = length(h-vec2(0.057,0.055));
  col = mix(col,c1*0.078,fillw(eye-0.096,0.09));
  col = mix(col,c2,fillw(length(h-vec2(0.08,0.089))-0.029,0.05));
  return vec4(inked(col,1.55*d),fillw(d,0.18));
}`,
});

export const hingedPanels = defineShape({
  name: 'cuckoo-panels', about: 'Pair of hinged plank shutters with inset bevels and round catches.',
  params: { angle: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float turn = cos(p_angle);
  float depth = sin(p_angle);
  float w = 0.38*abs(turn)+0.036*depth;
  vec2 panel = vec2(abs(uv.x)*1.6-0.77+0.38*turn,uv.y*1.6);
  float s = (panel.x/w)*sign(turn);
  float y = panel.y/(0.72+depth*(1.0-s)*0.064);
  float d = max(abs(panel.x)-w,abs(y)*0.72-0.72);
  float bevel = max(abs(s)-0.78,abs(y)-0.86);
  vec3 col = mix(c1,c0,0.42+0.25*turn+0.14*sin(13.0*s+sin(y*3.0)));
  col = mix(col,c1*0.31,fillw(abs(bevel)-0.075,0.14));
  col = mix(col,c2,fillw(abs(bevel)-0.035,0.09));
  col = mix(col,c2,fillw(length(vec2((s+0.39)*0.53,y))-0.13,0.14));
  col *= 1.0-0.42*depth;
  return vec4(inked(col,1.3*d),fillw(d,0.16));
}`,
});
