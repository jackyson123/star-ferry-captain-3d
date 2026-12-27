import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

/**
 * Post-processing chain:
 *   RenderPass (linear HDR) → UnrealBloomPass (emissive glow) → OutputPass (ACES Filmic + sRGB)
 *   → ColorGradePass (warm-dusk ↔ cool-neon split-tone, saturation, S-curve, vignette, grain).
 */
export interface PostRig {
  composer: EffectComposer;
  renderPass: RenderPass;
  bloom: UnrealBloomPass;
  output: OutputPass;
  grade: ShaderPass;
  setSize(width: number, height: number): void;
  setGrade(night: number, gust: number, time: number): void;
  setBloom(night: number, gust: number, baseline: number): void;
}

const ColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uNight: { value: 0 },
    uGust: { value: 0 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uNight;
    uniform float uGust;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // saturation: rich dusk, punchy neon night, extra during gusts
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float sat = mix(1.16, 1.24, uNight) + uGust * 0.08;
      c = mix(vec3(l), c, sat);
      // split tone: warm golden dusk ↔ cool neon night
      vec3 warm = vec3(1.05, 1.0, 0.92);
      vec3 cool = vec3(0.92, 0.99, 1.12);
      c *= mix(warm, cool, uNight);
      // gentle S-curve contrast
      c = clamp(c, 0.0, 1.0);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
      // cinematic vignette
      vec2 d = vUv - 0.5;
      float vig = smoothstep(0.82, 0.26, length(d * vec2(1.0, 1.06)));
      c *= mix(0.68, 1.0, vig);
      // subtle film grain
      float g = fract(sin(dot(vUv * (1.0 + uTime * 0.0001), vec2(12.9898, 78.233))) * 43758.5453);
      c += (g - 0.5) * 0.02;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

export function buildPost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  opts: { quality: "low" | "high"; width: number; height: number },
): PostRig {
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(1); // sizes are given in device pixels by setSize()
  composer.setSize(Math.max(2, opts.width), Math.max(2, opts.height));

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomScale = opts.quality === "high" ? 0.5 : 0.3;
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(Math.max(2, opts.width * bloomScale), Math.max(2, opts.height * bloomScale)),
    0.42, // strength (tuned per frame by setBloom)
    0.55, // radius
    0.62, // threshold — only HDR emissives (windows, neon, gates, strobes, beacons) bloom
  );
  composer.addPass(bloom);

  const output = new OutputPass();
  composer.addPass(output);

  const grade = new ShaderPass(ColorGradeShader);
  grade.renderToScreen = true;
  composer.addPass(grade);

  return {
    composer,
    renderPass,
    bloom,
    output,
    grade,
    setSize(width: number, height: number) {
      const w = Math.max(2, Math.round(width));
      const h = Math.max(2, Math.round(height));
      composer.setSize(w, h);
      bloom.setSize(Math.max(2, Math.round(w * bloomScale)), Math.max(2, Math.round(h * bloomScale)));
    },
    setGrade(night: number, gust: number, time: number) {
      grade.uniforms.uNight.value = night;
      grade.uniforms.uGust.value = gust;
      grade.uniforms.uTime.value = time;
    },
    setBloom(night: number, gust: number, baseline: number) {
      // only HDR emissives (>1 linear) bloom, so the bright dusk sky stays crisp
      bloom.strength = baseline * (0.68 + 0.42 * night + 0.14 * gust);
      bloom.threshold = 1.0 - 0.06 * night;
    },
  };
}
