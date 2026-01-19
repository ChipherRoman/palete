import * as THREE from 'three';
import { Component } from '../core/Component';
import { ArenaConfig } from '../types';

export class ArenaComponent extends Component {
  private config: ArenaConfig;

  constructor(config: ArenaConfig) {
    super();
    this.config = config;
  }

  public override start(): void {
    // 1. Create Floor
    const geometry = new THREE.PlaneGeometry(this.config.width, this.config.depth);
    const material = new THREE.MeshStandardMaterial({ 
      color: 0x222222,
      roughness: 0.8,
      metalness: 0.2
    });
    const floor = new THREE.Mesh(geometry, material);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.name = 'Ground'; 
    
    // 2. Create Grid Helper
    const gridHelper = new THREE.GridHelper(
      Math.max(this.config.width, this.config.depth), 
      Math.max(this.config.width, this.config.depth),
      this.config.gridColor || 0x444444, 
      0x2a2a2a
    );
    gridHelper.name = 'Grid'; // Name it so Lidar can ignore it

    // 3. Add to GameObject's ThreeJS group
    this.gameObject.group.add(floor);
    this.gameObject.group.add(gridHelper);
  }
}