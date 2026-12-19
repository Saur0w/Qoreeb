export const vertexShader = /* glsl */ `
  uniform float uProgress;
  uniform float uExitProgress;
  uniform vec4 uStartRect;
  uniform vec4 uEndRect;

  varying vec2 vUv;
  varying float vAspect;
  varying float vFacing;
  varying float vTwistEnergy;

  const float PI = 3.14159265359;
  const float TWIST_LAG = 0.22;
  const float TILT_MAX = 0.30;   // ~17 deg lean into travel direction
  const float PITCH_MAX = 0.10;  // ~5.7 deg subtle depth pitch

  // C2-continuous quintic ease warped for an energetic mid-whip and long, weightless settle.
  // Guard c >= 1.0 to avoid undefined pow(0.0, k) on strict mobile/ANGLE drivers.
  float easeLuxury(float x, float power) {
    float c = clamp(x, 0.0, 1.0);
    float u = c >= 1.0 ? 1.0 : 1.0 - pow(1.0 - c, power);
    return u * u * u * (u * (u * 6.0 - 15.0) + 10.0);
  }

  void main() {
    float t = clamp(uProgress, 0.0, 1.0);

    // Travel starts smoothly at the exact frame targetReady locks uExitProgress.
    float travelRaw = (t - uExitProgress) / max(1.0 - uExitProgress, 0.001);
    float travel = easeLuxury(travelRaw, 1.45);
    vec4 rect = mix(uStartRect, uEndRect, travel);
    float direction = uStartRect.x > 0.0 ? -1.0 : 1.0;

    // Top-to-bottom staggered helical twist (top = 0.0 leads, bottom = 1.0 trails).
    float rowNorm = 0.5 - position.y;
    float rowT = (t - rowNorm * TWIST_LAG) / (1.0 - TWIST_LAG);
    float turn = easeLuxury(rowT, 1.40);
    float angle = PI * turn;
    float cosA = cos(angle);
    float sinA = sin(angle);
    vFacing = cosA;

    // Bell envelope peaked around the mid-flight pinch, flat (zero slope) at 0 and 1.
    float env = sin(PI * easeLuxury(t, 1.35));
    float envSq = env * env;
    vTwistEnergy = envSq;

    // 1. Rigid-width 3D Y-rotation per horizontal row
    vec2 p = position.xy * rect.zw;
    vec3 pos3 = vec3(
      p.x * cosA,
      p.y,
      -direction * p.x * sinA
    );

    // 2. Subtle X-axis pitch for natural silk volume
    float pitch = PITCH_MAX * envSq;
    float cosP = cos(pitch);
    float sinP = sin(pitch);
    pos3.yz = vec2(
      pos3.y * cosP - pos3.z * sinP,
      pos3.y * sinP + pos3.z * cosP
    );

    // 3. Direction-aware Z-axis lean (top leans ahead into motion, unwinds on settle)
    float tilt = direction * TILT_MAX * envSq;
    float cosZ = cos(tilt);
    float sinZ = sin(tilt);
    pos3.xy = vec2(
      pos3.x * cosZ + pos3.y * sinZ,
      -pos3.x * sinZ + pos3.y * cosZ
    );

    // 4. Gentle Z-lift & vertical flight arc
    float flightArc = sin(PI * travel);
    float flightArch = flightArc * flightArc;
    pos3.z += min(rect.z, rect.w) * 0.14 * flightArch;
    pos3.y += rect.w * 0.032 * flightArch;

    // Keep perspective centered on the sheet so edge cards rotate cleanly without skewing off-axis.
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
  varying float vTwistEnergy;

  // Linearize VideoTexture sRGB bytes so colorspace_fragment won't double-encode gamma.
  vec3 srgbToLinear(vec3 c) {
    vec3 lo = c * 0.0773993808;
    vec3 hi = pow(max(c * 0.9478672986 + vec3(0.0521327014), vec3(1e-5)), vec3(2.4));
    return mix(hi, lo, vec3(lessThanEqual(c, vec3(0.04045))));
  }

  void main() {
    // Use hardware gl_FrontFacing so front/back swaps on the exact perspective silhouette fold.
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

    // Soft fold shading + whisper of satin sheen mid-twist; exact 1.0 pass-through at t=0 and t=1.
    float facingSq = vFacing * vFacing;
    float shade = mix(0.84, 1.0, facingSq);
    float sheen = 0.04 * (1.0 - facingSq) * vTwistEnergy;

    gl_FragColor = vec4(color.rgb * shade + vec3(sheen), color.a * uOpacity);
    #include <colorspace_fragment>
  }
`;