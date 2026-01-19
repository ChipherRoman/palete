import * as THREE from 'three';
import { Component } from '../core/Component';

export class ObstacleComponent extends Component {
  public override start(): void {
    // Unity-style: Instantiate the mesh in Start()
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshStandardMaterial({ 
      color: 0x808080, 
      roughness: 0.5, 
      metalness: 0.5 
    });
    
    const cube = new THREE.Mesh(geometry, material);
    cube.castShadow = true;
    cube.receiveShadow = true;
    
    // Ensure the center is at (0,0,0) locally, but the cube sits on the floor
    // If the GameObject is at (x, 0, z), the cube needs to be raised by 0.5
    cube.position.y = 0.5; 
    
    // Name it so Lidar can detect it (or ignore specific layers in future)
    cube.name = 'Obstacle'; 
    
    this.gameObject.group.add(cube);
  }
}