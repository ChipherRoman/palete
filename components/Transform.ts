import { Component } from '../core/Component';
import * as THREE from 'three';

export class Transform extends Component {
  // We use the GameObject's native ThreeJS group as the source of truth
  // This component provides convenience methods Unity-style

  public setPosition(x: number, y: number, z: number) {
    this.gameObject.group.position.set(x, y, z);
  }

  public setRotation(x: number, y: number, z: number) {
    this.gameObject.group.rotation.set(x, y, z);
  }

  public translateZ(distance: number) {
    this.gameObject.group.translateZ(distance);
  }

  public rotateY(angle: number) {
    this.gameObject.group.rotateY(angle);
  }

  public get position(): THREE.Vector3 {
    return this.gameObject.group.position;
  }

  public get rotation(): THREE.Euler {
    return this.gameObject.group.rotation;
  }
  
  public get quaternion(): THREE.Quaternion {
    return this.gameObject.group.quaternion;
  }
}
