import * as THREE from 'three';
import { Component } from '../core/Component';
import { GameObject } from '../core/GameObject';

export interface RigidBodyConfig {
  size: THREE.Vector3; // The size of the collider box
  isStatic?: boolean;  // If true, this object won't move on collision (walls)
  layer?: number;      // Bitmask for this object's layer
  mask?: number;       // Bitmask for which layers this object can collide with
}

export class RigidBodyComponent extends Component {
  public isStatic: boolean;
  public size: THREE.Vector3;
  public box: THREE.Box3;
  
  // Collision Filtering (Bitmasks)
  // layer: what I am
  // mask: what I hit
  public collisionLayer: number = 1; 
  public collisionMask: number = 0xFFFF;

  // Helper for visuals
  private debugBox: THREE.Box3Helper | null = null;
  private showDebug: boolean = false; 

  constructor(config: RigidBodyConfig) {
    super();
    this.size = config.size;
    this.isStatic = config.isStatic || false;
    this.box = new THREE.Box3();
    
    if (config.layer !== undefined) this.collisionLayer = config.layer;
    if (config.mask !== undefined) this.collisionMask = config.mask;
  }

  public override start(): void {
    // Initialize box position
    this.updateBox();
  }

  public override update(dt: number): void {
    // 1. Update our Bounding Box to match current position
    this.updateBox();

    // If static, we don't check for collisions (others check against us)
    if (this.isStatic) return;

    const scene = this.gameObject.group.parent;
    if (!scene) return;

    const potentialColliders: RigidBodyComponent[] = [];
    
    scene.children.forEach((child) => {
      if (child.userData.rigidBody && child !== this.gameObject.group) {
        const other = child.userData.rigidBody as RigidBodyComponent;
        
        // COLLISION LAYER FILTERING
        // Only collide if our mask overlaps their layer
        const canHitOther = (this.collisionMask & other.collisionLayer) !== 0;
        
        if (canHitOther) {
            potentialColliders.push(other);
        }
      }
    });

    // 3. Collision Detection & Resolution
    for (const other of potentialColliders) {
      if (this.box.intersectsBox(other.box)) {
        this.resolveCollision(other.box);
        
        // Update box again after resolution so we don't resolve twice incorrectly in one frame
        this.updateBox(); 
      }
    }
  }

  private updateBox() {
    const pos = this.transform.position;
    const halfSize = this.size.clone().multiplyScalar(0.5);
    
    this.box.min.set(
      pos.x - halfSize.x,
      pos.y, // Pivot is at bottom
      pos.z - halfSize.z
    );

    this.box.max.set(
      pos.x + halfSize.x,
      pos.y + this.size.y,
      pos.z + halfSize.z
    );
  }

  private resolveCollision(otherBox: THREE.Box3) {
    const overlapX1 = this.box.max.x - otherBox.min.x;
    const overlapX2 = otherBox.max.x - this.box.min.x;
    const overlapX = Math.min(Math.abs(overlapX1), Math.abs(overlapX2));

    const overlapZ1 = this.box.max.z - otherBox.min.z;
    const overlapZ2 = otherBox.max.z - this.box.min.z;
    const overlapZ = Math.min(Math.abs(overlapZ1), Math.abs(overlapZ2));

    const minOverlap = 0.001;

    if (overlapX < overlapZ) {
      if (overlapX < minOverlap) return;
      const dir = (this.transform.position.x > otherBox.min.x + (otherBox.max.x - otherBox.min.x)/2) ? 1 : -1;
      this.transform.position.x += (overlapX * dir);
    } else {
      if (overlapZ < minOverlap) return;
      const dir = (this.transform.position.z > otherBox.min.z + (otherBox.max.z - otherBox.min.z)/2) ? 1 : -1;
      this.transform.position.z += (overlapZ * dir);
    }
  }

  protected override onAttach(): void {
    this.gameObject.group.userData.rigidBody = this;
  }
}