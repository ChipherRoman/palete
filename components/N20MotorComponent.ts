import * as THREE from 'three';
import { Component } from '../core/Component';

export class N20MotorComponent extends Component {
  public mesh: THREE.Group;
  
  constructor() {
    super();
    this.mesh = new THREE.Group();
    this.mesh.name = "N20_Motor_Wheel_Module";
  }

  public override start(): void {
    this.createVisuals();
    this.gameObject.group.add(this.mesh);
  }

  protected override onDestroy(): void {
    if (this.mesh.parent) {
      this.mesh.parent.remove(this.mesh);
    }
  }

  private createVisuals() {
    this.mesh.clear();

    // 1. Gearbox (The Brass Box)
    const gearboxGeo = new THREE.BoxGeometry(0.012, 0.01, 0.01);
    const gearboxMat = new THREE.MeshStandardMaterial({ 
      color: 0xD4AF37, // Metallic Gold/Brass
      metalness: 0.8,
      roughness: 0.2
    });
    const gearbox = new THREE.Mesh(gearboxGeo, gearboxMat);
    gearbox.castShadow = true;

    // 2. Motor Body (The Silver Cylinder)
    const motorGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.015, 12);
    motorGeo.rotateZ(Math.PI / 2);
    const motorMat = new THREE.MeshStandardMaterial({ 
      color: 0xC0C0C0, // Silver
      metalness: 0.9,
      roughness: 0.1
    });
    const motor = new THREE.Mesh(motorGeo, motorMat);
    motor.position.x = 0.013; // Positioned behind gearbox
    gearbox.add(motor);

    // 3. Output Shaft
    const shaftGeo = new THREE.CylinderGeometry(0.0015, 0.0015, 0.01, 8);
    shaftGeo.rotateZ(Math.PI / 2);
    const shaft = new THREE.Mesh(shaftGeo, motorMat);
    shaft.position.x = -0.01;
    gearbox.add(shaft);

    // 4. The Wheel
    const wheelGroup = new THREE.Group();
    wheelGroup.position.x = -0.015; // Offset from gearbox

    // Rim (Plastic White)
    const rimGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.012, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.8 });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheelGroup.add(rim);

    // Tire (Black Rubber)
    const tireGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.013, 16);
    tireGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 1.0 });
    const tire = new THREE.Mesh(tireGeo, tireMat);
    wheelGroup.add(tire);

    // Hub Detail (Center Hole)
    const hubGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.014, 8);
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, new THREE.MeshStandardMaterial({ color: 0x333333 }));
    wheelGroup.add(hub);

    gearbox.add(wheelGroup);
    this.mesh.add(gearbox);

    // Orient the whole group so it's easier to place (Shaft pointing along X)
    this.mesh.rotateY(Math.PI / 2);
  }
}