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
    float travel = smoothOut((t - uExitProgress) / max(1.0 - uExitProgress, 0.001), 0.55);
    vec4 rect = mix(uStartRect, uEndRect, travel);
    float direction = uStartRect.x > 0.0 ? -1.0 : 1.0;
    float lift = sin(t * 3.14159265);
    float bend = lift * lift;

    // Gentle staggered turn across rows, guaranteed 0 at t=0 and PI before t=1.
    float turn = smoothOut((t + position.y * 0.14 - 0.07) / 0.82, 0.45);
    float angle = 3.14159265 * turn;
    vFacing = cos(angle);
    vec2 local = position.xy * rect.zw;
    float depth = -direction * local.x * sin(angle) * 0.65;
    // Subtle mid-flip swell and sheet flow while landing exact at 0 and 1.
    local.x *= vFacing * (1.0 + 0.07 * bend);
    local.x += direction * rect.z * bend * (0.22 * position.y + 0.06 * (1.0 - travel));
    local.y += rect.w * bend * (0.04 + 0.05 * position.x * vFacing);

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
  uniform float uOpacity;

  varying vec2 vUv;
  varying float vAspect;
  varying float vFacing;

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
    float shade = mix(0.86, 1.0, abs(vFacing));
    gl_FragColor = vec4(color.rgb * shade, color.a * uOpacity);
    #include <colorspace_fragment>
  }
`;
