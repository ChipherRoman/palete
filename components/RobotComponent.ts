import * as THREE from 'three';
import { Component } from '../core/Component';
import { RobotConfig } from '../types';

export class RobotComponent extends Component {
  private config: RobotConfig;
  
  // Differential Drive State
  public vL: number = 0; // Left wheel velocity
  public vR: number = 0; // Right wheel velocity

  constructor(config: RobotConfig) {
    super();
    this.config = config;
  }

  public override start(): void {
    this.createVisuals();
  }

  public override update(dt: number): void {
    // Kinematic Model for Differential Drive
    // Linear velocity
    const v = (this.vR + this.vL) / 2;
    
    // Angular velocity (omega)
    // Note: In standard diff drive, omega = (Vr - Vl) / L.
    // If Right > Left, we turn Left (Counter-Clockwise).
    // In ThreeJS (Y-up), positive rotation around Y is CCW.
    const omega = (this.vR - this.vL) / this.config.wheelBase;

    // Apply movement
    // translateZ moves along the local forward axis. In ThreeJS, forward is usually -Z.
    // If we want positive speed to go "forward", we translate negative Z.
    // However, let's normalize our mental model: Robot Faces +Z or -Z?
    // Let's assume standard ThreeJS: Objects look down -Z. 
    // So positive speed = move forward = translateZ(-v * dt).
    
    this.transform.translateZ(-v * dt);
    this.transform.rotateY(omega * dt);

    // Clamp max speed (simple logic)
    // In a real physics engine, we'd apply force, but this is kinematic.
  }

  public setSpeeds(left: number, right: number) {
    // Clamp to max speed
    this.vL = Math.max(-this.config.maxSpeed, Math.min(this.config.maxSpeed, left));
    this.vR = Math.max(-this.config.maxSpeed, Math.min(this.config.maxSpeed, right));
  }

  private createVisuals() {
    const color = this.config.color || 0x135bec;
    
    // Body (Chassis)
    const bodyGeo = new THREE.BoxGeometry(0.3, 0.1, 0.4);
    const bodyMat = new THREE.MeshStandardMaterial({ 
      color: color,
      metalness: this.config.metallic ?? 0.5,
      roughness: this.config.roughness ?? 0.5
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.1;
    body.castShadow = true;
    body.name = 'Chassis';

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.05, 16);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    wheelGeo.rotateZ(Math.PI / 2);

    const leftWheel = new THREE.Mesh(wheelGeo, wheelMat);
    leftWheel.position.set(-this.config.wheelBase / 2, 0.08, 0);
    leftWheel.name = 'Wheel_L';
    
    const rightWheel = new THREE.Mesh(wheelGeo, wheelMat);
    rightWheel.position.set(this.config.wheelBase / 2, 0.08, 0);
    rightWheel.name = 'Wheel_R';

    // Indicator for "Forward" (A small nose)
    const noseGeo = new THREE.BoxGeometry(0.1, 0.05, 0.1);
    const noseMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.position.set(0, 0.1, -0.2); // -Z is forward
    nose.name = 'Nose';

    this.gameObject.group.add(body);
    this.gameObject.group.add(leftWheel);
    this.gameObject.group.add(rightWheel);
    this.gameObject.group.add(nose);
    
    // Add an axis helper to see orientation easily
    const axesHelper = new THREE.AxesHelper(0.5);
    axesHelper.name = 'Axes';
    this.gameObject.group.add(axesHelper);
  }
}