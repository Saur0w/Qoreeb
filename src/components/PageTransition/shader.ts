export const vertexShader = /* glsl */ `
  uniform float uProgress;
  uniform float uExitProgress;
  uniform vec4 uStartRect;
  uniform vec4 uEndRect;

  varying vec2 vUv;
  varying float vAspect;
  varying float vFacing;

  // Polynomial S-curve with zero endpoint slopes and an unhurried settle tail.
  float smoothOut(float x, float bias) {
    float c = clamp(x, 0.0, 1.0);
    float u = mix(c, c * (2.0 - c), bias);
    return u * u * (3.0 - 2.0 * u);
  }

  void main() {
    float t = clamp(uProgress, 0.0, 1.0);
    // Lift immediately on click; horizontal flight begins once the hero rect is ready.
    float travel = smoothOut((t - uExitProgress) / max(1.0 - uExitProgress, 0.001), 0.58);
    vec4 rect = mix(uStartRect, uEndRect, travel);
    float direction = uStartRect.x > 0.0 ? -1.0 : 1.0;

    // Staggered sheet turn across rows, guaranteed 0 at t=0 and PI cleanly before t=1.
    float turn = smoothOut((t + position.y * 0.12 - 0.06) / 0.84, 0.5);
    float angle = 3.14159265 * turn;
    vFacing = cos(angle);

    // Lock ribbon wave to each row's instantaneous flip angle so peak flow matches edge-on.
    float flipSin = sin(angle);
    float flipWave = flipSin * flipSin;
    float flightLift = sin(3.14159265 * travel);
    float flightArch = flightLift * flightLift;

    vec2 local = position.xy * rect.zw;
    float depth =
      -direction * local.x * flipSin * 0.65 +
      min(rect.z, rect.w) * 0.08 * flightArch;

    // Fluid ribbon wave & subtle mid-flip expand while landing exact at 0 and 1.
    local.x *= vFacing * (1.0 + 0.06 * flipWave);
    local.x += direction * rect.z * (0.18 * position.y * flipWave + 0.05 * flightArch * (1.0 - travel));
    local.y += rect.w * (0.045 * flightArch + 0.04 * position.x * vFacing * flipWave);

    // Keep perspective local to the sheet, even for a card at the viewport edge.
    vec4 center = modelViewMatrix * vec4(rect.xy, 0.0, 1.0);
    center.xy *= 1.0 + depth / center.z;
    gl_Position = projectionMatrix * (center + vec4(local, depth, 0.0));
    vAspect = rect.z / max(rect.w, 1.0);
    vUv = uv;
  }
`;

export const fragmentShader = /* glsl */ `
  uniform sampler2D uTexture;
  uniform vec2 uImageSize;
  uniform sampler2D uBackTexture;
  uniform vec2 uBackSize;
  uniform float uBackIsVideo;
  uniform float uOpacity;

  varying vec2 vUv;
  varying float vAspect;
  varying float vFacing;

  // Three.js uploads VideoTexture with forceLinearTransfer (RGBA8 sRGB bytes).
  // Linearize back-face video samples so colorspace_fragment won't double-encode gamma.
  vec3 srgbToLinear(vec3 c) {
    vec3 lo = c * 0.0773993808;
    vec3 hi = pow(max(c * 0.9478672986 + vec3(0.0521327014), vec3(1e-5)), vec3(2.4));
    return mix(hi, lo, vec3(lessThanEqual(c, vec3(0.04045))));
  }

  void main() {
    bool isBack = vFacing < 0.0;
    vec2 texSize = isBack ? uBackSize : uImageSize;
    float ratio = vAspect * texSize.y / max(texSize.x, 1.0);
    vec2 scale = min(vec2(1.0), vec2(ratio, 1.0 / ratio));
    // Flip X on the back face so the reverse image or video stays upright.
    vec2 uv = vec2(isBack ? 1.0 - vUv.x : vUv.x, vUv.y);
    vec2 sampleUv = (uv - 0.5) * scale + 0.5;
    vec4 color = isBack
      ? texture2D(uBackTexture, sampleUv)
      : texture2D(uTexture, sampleUv);
    if (isBack && uBackIsVideo > 0.5) {
      color.rgb = srgbToLinear(color.rgb);
    }
    float shade = mix(0.88, 1.0, abs(vFacing));
    gl_FragColor = vec4(color.rgb * shade, color.a * uOpacity);
    #include <colorspace_fragment>
  }
`;
