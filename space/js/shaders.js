// GLSL for the planets, sun, rings, notes, links and stars.

const NOISE = /* glsl */`
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
`;

const SURFACE_VERT = /* glsl */`
varying vec3 vObj; varying vec3 vWN; varying vec3 vWP;
void main(){
  vObj = position;
  vWN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

// Banded gas giant, lit by the sun at the origin, with an atmosphere rim.
export const planet = {
  vertexShader: SURFACE_VERT,
  fragmentShader: /* glsl */`
uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uSeed; uniform float uTime;
varying vec3 vObj; varying vec3 vWN; varying vec3 vWP;
${NOISE}
void main(){
  vec3 p = normalize(vObj);
  float n = fbm(p * 3.0 + uSeed + vec3(uTime * 0.02, 0.0, 0.0));
  float bands = sin(p.y * 10.0 + n * 5.0 + uSeed) * 0.5 + 0.5;
  vec3 col = mix(uA, uB, bands);
  col = mix(col, uC, smoothstep(0.55, 0.85, fbm(p * 7.0 + uSeed * 2.0)) * 0.6);
  vec3 N = normalize(vWN);
  float diff = max(dot(N, normalize(-vWP)), 0.0);
  float rim = pow(1.0 - max(dot(N, normalize(cameraPosition - vWP)), 0.0), 2.5);
  gl_FragColor = vec4(col * (0.10 + 1.05 * diff) + uC * rim * 1.1, 1.0);
}`,
};

export const sun = {
  vertexShader: SURFACE_VERT,
  fragmentShader: /* glsl */`
uniform float uTime;
varying vec3 vObj; varying vec3 vWN; varying vec3 vWP;
${NOISE}
void main(){
  vec3 p = normalize(vObj);
  float n = fbm(p * 4.0 + vec3(uTime * 0.05));
  float m = fbm(p * 12.0 - vec3(uTime * 0.08));
  vec3 col = mix(vec3(1.0, 0.55, 0.25), vec3(1.0, 0.92, 0.7), n);
  col += vec3(1.0, 0.8, 0.5) * pow(m, 3.0) * 1.5;
  float rim = pow(1.0 - max(dot(normalize(vWN), normalize(cameraPosition - vWP)), 0.0), 2.0);
  gl_FragColor = vec4(col * 1.6 + vec3(1.0, 0.7, 0.5) * rim, 1.0);
}`,
};

export const ring = {
  vertexShader: /* glsl */`varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
uniform vec3 uA; uniform vec3 uC; uniform float uIn; uniform float uOut; uniform float uSeed;
varying vec3 vP;
${NOISE}
void main(){
  float r = (length(vP.xy) - uIn) / (uOut - uIn);
  float bands = 0.35 + 0.65 * noise(vec3(r * 38.0, uSeed, 0.0));
  float edge = smoothstep(0.0, 0.08, r) * smoothstep(1.0, 0.85, r);
  gl_FragColor = vec4(mix(uA, uC, r) * 0.8, bands * edge * 0.3);
}`,
};

// Notes: soft glowing dots. aBorn hides notes during the big-bang replay; aDim fades non-matches.
export const notes = {
  vertexShader: /* glsl */`
attribute vec3 aColor; attribute float aSize; attribute float aBorn; attribute float aDim;
uniform float uScale; uniform float uCut;
varying vec3 vC; varying float vA;
void main(){
  vC = aColor; vA = aDim;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float alive = aBorn <= uCut ? 1.0 : 0.0;
  gl_PointSize = alive * max(aSize * uScale / -mv.z, 1.4) * (0.6 + 0.4 * aDim);
  gl_Position = projectionMatrix * mv;
}`,
  fragmentShader: /* glsl */`
varying vec3 vC; varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.0, d);
  vec3 c = vC * a + vec3(1.0) * pow(a, 6.0) * 0.9;
  gl_FragColor = vec4(c * vA, a * vA);
}`,
};

export const links = {
  vertexShader: /* glsl */`
attribute vec3 aColor; attribute float aBorn;
uniform float uCut; varying vec3 vC; varying float vA;
void main(){
  vC = aColor; vA = aBorn <= uCut ? 1.0 : 0.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: /* glsl */`
uniform float uOpacity; varying vec3 vC; varying float vA;
void main(){ gl_FragColor = vec4(vC, uOpacity * vA); }`,
};

export const stars = {
  vertexShader: /* glsl */`
attribute vec3 aColor; attribute float aSize; attribute float aPhase;
uniform float uTime; varying vec3 vC; varying float vT;
void main(){
  vC = aColor;
  vT = 0.65 + 0.35 * sin(uTime * (0.6 + aPhase) + aPhase * 30.0);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize;
  gl_Position = projectionMatrix * mv;
}`,
  fragmentShader: /* glsl */`
varying vec3 vC; varying float vT;
void main(){
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = pow(smoothstep(0.5, 0.0, d), 2.0) * vT;
  gl_FragColor = vec4(vC * a, a);
}`,
};
