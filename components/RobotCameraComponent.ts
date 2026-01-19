import * as THREE from 'three';
import { Component } from '../core/Component';

export class RobotCameraComponent extends Component {
  public camera: THREE.PerspectiveCamera;
  public resolution: [number, number];
  private helper: THREE.CameraHelper | undefined;

  constructor(config: { fov: number; resolution: [number, number] }) {
    super();
    this.resolution = config.resolution;
    // Aspect ratio matches the resolution
    this.camera = new THREE.PerspectiveCamera(
      config.fov,
      config.resolution[0] / config.resolution[1],
      0.1,
      100
    );
  }

  public override start(): void {
    // 1. Position the camera on the robot
    // Robot center is 0,0,0. Eye level approx 0.3. 
    // Forward is -Z. We place it slightly forward so it doesn't clip the chassis.
    this.camera.position.set(0, 0.25, -0.25);
    
    // 2. Add to hierarchy
    this.gameObject.group.add(this.camera);

    // 3. Visual Representation (A small black box lens)
    const geometry = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    const material = new THREE.MeshStandardMaterial({ 
      color: 0x111111, 
      roughness: 0.2, 
      metalness: 0.8 
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(this.camera.position);
    mesh.castShadow = true;
    
    this.gameObject.group.add(mesh);

    // 4. Frustum Visualization (CameraHelper)
    this.helper = new THREE.CameraHelper(this.camera);
    
    // Move to Layer 1 (Debug) so it's visible in Main Camera (Orbit) 
    // but NOT in the Robot Camera itself (which renders Layer 0).
    this.helper.layers.set(1);
    
    // CRITICAL FIX: Add Helper to the SCENE ROOT, not the robot group.
    // CameraHelper computes world-space vertices. If added to the robot group, 
    // the robot's transform is applied again, causing double-transform (misalignment).
    if (this.gameObject.group.parent) {
      this.gameObject.group.parent.add(this.helper);
    } else {
        console.warn("RobotCameraComponent: Could not find Scene parent to attach CameraHelper.");
    }
  }

  public override update(dt: number): void {
      if (this.helper) {
          // Prevent visual lag: Force update the robot's world matrix so the camera's
          // world matrix is fresh before the helper reads it.
          // We assume this component updates AFTER the RobotComponent (movement).
          this.gameObject.group.updateMatrixWorld(true);
          
          this.helper.update();
      }
  }
}