export const vertexShader = /* glsl */ `
  uniform float uProgress;
  uniform float uExitProgress;
  uniform float uDirection;
  uniform float uReverse;
  uniform vec4 uStartRect;
  uniform vec4 uEndRect;

  varying vec2 vUv;
  varying float vAspect;
  varying float vFacing;

  const float PI = 3.14159265359;
  const float TWIST_LAG = 0.20;

  // C2-continuous quintic ease with polynomial time warp (no pow() edge cases).
  float smoothEase(float x, float bias) {
    float c = clamp(x, 0.0, 1.0);
    float inv = 1.0 - c;
    float u = mix(c, 1.0 - inv * inv, bias);
    return u * u * u * (u * (u * 6.0 - 15.0) + 10.0);
  }

  void main() {
    float t = clamp(uProgress, 0.0, 1.0);
    bool isReverse = uReverse > 0.5;

    // Travel begins seamlessly when targetReady locks uExitProgress.
    float travel = smoothEase((t - uExitProgress) / max(1.0 - uExitProgress, 0.001), 0.50);
    vec4 rect = mix(uStartRect, uEndRect, travel);

    // Forward: spin with uDirection, top edge leads (0.5 - y).
    // Reverse: unwind with -uDirection, bottom edge leads (0.5 + y) so every edge retraces the exact forward helix.
    float spinDir = isReverse ? -uDirection : uDirection;
    float rowNorm = isReverse ? (0.5 + position.y) : (0.5 - position.y);
    float rowT = (t - rowNorm * TWIST_LAG) / (1.0 - TWIST_LAG);
    float turnBias = isReverse ? 0.25 : 0.45;
    float angle = PI * smoothEase(rowT, turnBias);
    float sinA = sin(angle);
    vFacing = cos(angle);

    // Rigid Y-flip per row (no Z-tilt rotation).
    vec2 p = position.xy * rect.zw;
    vec3 pos3 = vec3(p.x * vFacing, p.y, -spinDir * p.x * sinA);

    // Symmetric spatial arc: sin^2(PI * travel) retraces the exact same Y/Z curve in both directions.
    float flightArc = sin(PI * travel);
    float flightArch = flightArc * flightArc;
    pos3.z += min(rect.z, rect.w) * 0.12 * flightArch;
    pos3.y += rect.w * 0.03 * flightArch;

    // Keep perspective centered on the card so edge cards rotate cleanly in place.
    vec4 center = modelViewMatrix * vec4(rect.xy, 0.0, 1.0);
    center.xy *= 1.0 + pos3.z / center.z;
    gl_Position = projectionMatrix * (center + vec4(pos3, 0.0));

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

  // Linearize VideoTexture sRGB bytes so colorspace_fragment won't double-encode gamma.
  vec3 srgbToLinear(vec3 c) {
    vec3 lo = c * 0.0773993808;
    vec3 hi = pow(max(c * 0.9478672986 + vec3(0.0521327014), vec3(1e-5)), vec3(2.4));
    return mix(hi, lo, vec3(lessThanEqual(c, vec3(0.04045))));
  }

  void main() {
    bool isBack = !gl_FrontFacing;
    vec2 texSize = isBack ? uBackSize : uImageSize;
    float ratio = vAspect * texSize.y / max(texSize.x, 1.0);
    vec2 scale = min(vec2(1.0), vec2(ratio, 1.0 / ratio));

    vec2 uv = vec2(isBack ? 1.0 - vUv.x : vUv.x, vUv.y);
    vec2 sampleUv = (uv - 0.5) * scale + 0.5;
    vec4 color = isBack
      ? texture2D(uBackTexture, sampleUv)
      : texture2D(uTexture, sampleUv);

    if (isBack && uBackIsVideo > 0.5) {
      color.rgb = srgbToLinear(color.rgb);
    }

    float shade = mix(0.86, 1.0, vFacing * vFacing);
    gl_FragColor = vec4(color.rgb * shade, color.a * uOpacity);
    #include <colorspace_fragment>
  }
`;