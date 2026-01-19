import * as THREE from 'three';
import { Component } from '../core/Component';

export class RaspberryPiCameraComponent extends Component {
  public camera: THREE.PerspectiveCamera;
  public mesh: THREE.Group; // The visual container
  private helper: THREE.CameraHelper | undefined;

  // Specs for Raspberry Pi Camera Module V2
  // Sensor: Sony IMX219 (1/4")
  // Horizontal FOV: ~62.2 degrees
  constructor() {
    super();
    
    const fov = 62.2;
    const aspect = 3280 / 2464; // ~1.33

    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 100);
    this.mesh = new THREE.Group();
    this.mesh.name = "RPi_Camera_Module";
  }

  public override start(): void {
    this.camera.position.set(0, 0, 0);
    this.createVisuals();

    // Attach to Hierarchy
    this.mesh.add(this.camera);
    this.gameObject.group.add(this.mesh);

    // Frustum Visualization
    this.helper = new THREE.CameraHelper(this.camera);
    this.helper.layers.set(1); // Debug layer
    
    // Attach helper to Scene root to avoid transform inheritance issues causing misalignment
    if (this.gameObject.group.parent) {
      this.gameObject.group.parent.add(this.helper);
    }
  }

  public override update(dt: number): void {
      if (this.helper) {
          this.gameObject.group.updateMatrixWorld(true);
          this.helper.update();
      }
  }

  // Lifecycle hook for cleanup
  protected override onDestroy(): void {
      // 1. Remove the Visual Mesh from the Robot
      if (this.mesh.parent) {
          this.mesh.parent.remove(this.mesh);
      }

      // 2. Remove the Debug Helper from the Scene
      if (this.helper) {
          if (this.helper.parent) {
              this.helper.parent.remove(this.helper);
          }
          this.helper.dispose();
      }
  }

  private createVisuals() {
    this.mesh.clear();

    // A. The PCB (Green Board)
    const pcbW = 0.025;
    const pcbH = 0.024;
    const pcbD = 0.001;

    const pcbMat = new THREE.MeshStandardMaterial({ 
        color: 0x006400, // Dark Green
        roughness: 0.6,
        metalness: 0.1
    });
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(pcbW, pcbH, pcbD), pcbMat);
    pcb.castShadow = true;

    // B. The Sensor Module
    const holderSize = 0.008;
    const holderGeo = new THREE.BoxGeometry(holderSize, holderSize, 0.005);
    const holderMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const holder = new THREE.Mesh(holderGeo, holderMat);
    holder.position.set(0, 0.002, -pcbD/2 - 0.0025);

    // C. The Lens
    const lensGeo = new THREE.CylinderGeometry(0.002, 0.002, 0.001, 16);
    lensGeo.rotateX(Math.PI / 2);
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0, metalness: 0.5 });
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(0, 0, -0.003);
    holder.add(lens);

    // D. The Flex Connector
    const flexGeo = new THREE.BoxGeometry(0.015, 0.005, 0.002);
    const flexMat = new THREE.MeshStandardMaterial({ color: 0xF5F5DC });
    const flex = new THREE.Mesh(flexGeo, flexMat);
    flex.position.set(0, -pcbH/2 + 0.0025, 0);

    // E. Mounting Holes
    const holeGeo = new THREE.CylinderGeometry(0.001, 0.001, 0.002);
    holeGeo.rotateX(Math.PI / 2);
    const holeMat = new THREE.MeshStandardMaterial({ color: 0xFFD700 });
    
    const holeOffsets = [
        [pcbW/2 - 0.002, pcbH/2 - 0.002],
        [-pcbW/2 + 0.002, pcbH/2 - 0.002],
        [pcbW/2 - 0.002, -pcbH/2 + 0.002],
        [-pcbW/2 + 0.002, -pcbH/2 + 0.002],
    ];

    holeOffsets.forEach(([x, y]) => {
        const hole = new THREE.Mesh(holeGeo, holeMat);
        hole.position.set(x, y, 0);
        pcb.add(hole);
    });

    this.mesh.add(pcb);
    this.mesh.add(holder);
    this.mesh.add(flex);
  }
}