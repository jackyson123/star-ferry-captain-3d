import * as THREE from "three";

/**
 * Real-time planar reflection for the Victoria Harbour water plane (y = 0).
 *
 * A virtual camera mirrored below the surface renders the scene (skyline, pier, neon, ferry
 * lights, gates) into a half-float render target. The water shader projects the fragment's world
 * position through `textureMatrix` and samples the target with wave distortion, so the reflection
 * tracks the real scene instead of using a fake environment map.
 */
export class PlanarReflection {
  readonly renderTarget: THREE.WebGLRenderTarget;
  readonly camera = new THREE.PerspectiveCamera();
  readonly textureMatrix = new THREE.Matrix4();

  private readonly bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  private readonly _rot = new THREE.Matrix4();
  private readonly _look = new THREE.Vector3();
  private readonly _up = new THREE.Vector3();

  constructor(width: number, height: number) {
    this.renderTarget = new THREE.WebGLRenderTarget(Math.max(2, width), Math.max(2, height), {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.renderTarget.texture.name = "planar-reflection";
    this.renderTarget.texture.generateMipmaps = false;
  }

  setSize(width: number, height: number): void {
    this.renderTarget.setSize(Math.max(2, Math.round(width)), Math.max(2, Math.round(height)));
  }

  /** Mirror the main camera about the y = 0 plane and build the reflection lookup matrix. */
  update(main: THREE.PerspectiveCamera): void {
    main.updateMatrixWorld();
    const cam = this.camera;
    cam.near = main.near;
    cam.far = main.far;
    cam.fov = main.fov;
    cam.aspect = main.aspect;
    cam.projectionMatrix.copy(main.projectionMatrix);
    cam.projectionMatrixInverse.copy(main.projectionMatrixInverse);

    // mirror the camera position across the water plane
    cam.position.set(main.position.x, -main.position.y, main.position.z);

    // mirror the look-at target and the up vector
    this._rot.extractRotation(main.matrixWorld);
    this._look.set(0, 0, -1).applyMatrix4(this._rot).add(main.position);
    this._look.y = -this._look.y;
    this._up.set(0, 1, 0).applyMatrix4(this._rot);
    this._up.y = -this._up.y;
    cam.up.copy(this._up);
    cam.lookAt(this._look);
    cam.updateMatrixWorld();
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();

    this.textureMatrix.copy(this.bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }

  dispose(): void {
    this.renderTarget.dispose();
  }
}
