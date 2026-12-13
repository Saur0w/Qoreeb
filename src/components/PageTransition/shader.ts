export const vertexShader = /* glsl */ `
  uniform float uProgress;
  uniform vec4 uStartRect;
  uniform vec4 uEndRect;
  uniform vec2 uViewport;

  varying vec2 vUv;
  varying float vAspect;

  float easeInOutCubic(float t) {
    return t < 0.5
      ? 4.0 * t * t * t
      : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
  }

  void main() {
    vUv = uv;

    vec2 travel = uEndRect.xy - uStartRect.xy;
    float travelLen = length(travel);
    vec2 dir = travelLen > 0.001 ? travel / travelLen : vec2(0.7071, 0.7071);
    vec2 perp = vec2(-dir.y, dir.x);

    // Per-vertex diagonal delay creates the sweeping 3D ribbon curl mid-flight
    float alongCoord = dot(position.xy, dir);
    float crossCoord = dot(position.xy, perp);
    float leadFactor = clamp((alongCoord + 0.65) / 1.3, 0.0, 1.0);

    float maxDelay = 0.42;
    float delay = (1.0 - leadFactor) * maxDelay;
    float vp = clamp(uProgress * (1.0 + maxDelay) - delay, 0.0, 1.0);
    float eased = easeInOutCubic(vp);

    float startAspect = uStartRect.z / max(uStartRect.w, 1.0);
    float endAspect = uEndRect.z / max(uEndRect.w, 1.0);
    vAspect = mix(startAspect, endAspect, eased);

    vec2 startPos = uStartRect.xy + position.xy * uStartRect.zw;
    vec2 endPos = uEndRect.xy + position.xy * uEndRect.zw;
    vec2 worldXY = mix(startPos, endPos, eased);

    float bell = sin(eased * 3.14159265);
    float depthScale = min(1.0, uViewport.y / 820.0);

    // 3D ribbon arch + diagonal twist in perspective depth
    float zOffset = bell * depthScale * (
      145.0 +
      crossCoord * 210.0 +
      sin(alongCoord * 3.14159265) * 85.0
    );

    worldXY += perp * bell * depthScale * (alongCoord * 85.0);

    vec4 mvPosition = modelViewMatrix * vec4(worldXY, zOffset, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const fragmentShader = /* glsl */ `
  uniform sampler2D uTexture;
  uniform vec2 uImageSize;
  uniform float uOpacity;

  varying vec2 vUv;
  varying float vAspect;

  vec2 getCoverUv(vec2 uv, float planeAspect, float imageAspect) {
    vec2 scale = vec2(1.0);
    if (planeAspect > imageAspect) {
      scale.y = imageAspect / planeAspect;
    } else {
      scale.x = planeAspect / imageAspect;
    }
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    float imageAspect = uImageSize.x / max(uImageSize.y, 1.0);
    vec2 coverUv = getCoverUv(vUv, vAspect, imageAspect);
    vec4 texColor = texture2D(uTexture, coverUv);

    gl_FragColor = vec4(texColor.rgb, texColor.a * uOpacity);
    #include <colorspace_fragment>
  }
`;
