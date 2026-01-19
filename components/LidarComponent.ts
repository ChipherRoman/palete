import * as THREE from 'three';
import { Component } from '../core/Component';
import { LidarConfig } from '../types';

export class LidarComponent extends Component {
  private config: LidarConfig;
  private raycaster: THREE.Raycaster;
  private lineGeometry: THREE.BufferGeometry;
  private lines: THREE.LineSegments;
  
  public readings: number[] = [];

  constructor(config: LidarConfig) {
    super();
    this.config = { fov: 360, ...config }; 
    this.raycaster = new THREE.Raycaster();
    
    this.readings = new Array(this.config.rays).fill(this.config.range);

    const vertexCount = this.config.rays * 2;
    const positions = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);

    this.lineGeometry = new THREE.BufferGeometry();
    this.lineGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.lineGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    
    const material = new THREE.LineBasicMaterial({ 
        vertexColors: true,
        transparent: true, 
        opacity: 0.6
    });
    this.lines = new THREE.LineSegments(this.lineGeometry, material);
    this.lines.frustumCulled = false; 
    
    // Move visuals to Layer 1 (Debug Layer)
    // The Main Camera will enable Layer 1 to see them.
    // The Robot Camera (default Layer 0) will NOT see them.
    this.lines.layers.set(1);
    
    // Default to invisible as requested
    this.lines.visible = false;
  }

  public get maxRange(): number {
    return this.config.range;
  }

  public get fov(): number {
    return this.config.fov!;
  }

  public setDebugVisibility(visible: boolean) {
    if (this.lines) {
        this.lines.visible = visible;
    }
  }

  public override start(): void {
      this.gameObject.group.add(this.lines);
      this.lines.position.y = 0.3; 
  }

  public override update(dt: number): void {
    const robotGroup = this.gameObject.group;
    const scene = robotGroup.parent;
    
    if (!scene) return;

    // Ensure physics world is up to date
    scene.updateMatrixWorld(true);

    const obstacles = scene.children.filter(obj => obj !== robotGroup);

    const positions = this.lineGeometry.attributes.position.array as Float32Array;
    const colors = this.lineGeometry.attributes.color.array as Float32Array;

    const fovRad = THREE.MathUtils.degToRad(this.config.fov || 360);
    const startAngle = -fovRad / 2;
    const angleStep = this.config.rays > 1 ? fovRad / (this.config.rays - 1) : 0;

    // Ray origin in World Space
    const origin = new THREE.Vector3(0, 0.3, 0); 
    origin.applyMatrix4(robotGroup.matrixWorld);

    for (let i = 0; i < this.config.rays; i++) {
        const angle = startAngle + (i * angleStep);
        
        // Local Direction
        const localDir = new THREE.Vector3(
            -Math.sin(angle), 
            0, 
            -Math.cos(angle)
        );
        
        // World Direction using transformDirection (handles rotation correctly)
        const worldDir = localDir.clone().transformDirection(robotGroup.matrixWorld).normalize();

        this.raycaster.set(origin, worldDir);
        this.raycaster.far = this.config.range;

        const intersects = this.raycaster.intersectObjects(obstacles, true);
        
        let distance = this.config.range;
        let hitSomething = false;

        for (const hit of intersects) {
            // Strict filtering: We only want to hit solid Meshes
            if (
                hit.object.name === 'Ground' ||
                hit.object.name === 'Grid' ||
                hit.object.type === 'LineSegments' || 
                hit.object.type === 'Line' || 
                hit.object.type === 'Points'
            ) {
                continue;
            }

            // Explicitly ignore Editor Gizmos (TransformControls)
            // We check the object and its parents for the tag name 'EditorGizmo'
            let isGizmo = false;
            let current: THREE.Object3D | null = hit.object;
            while (current) {
                if (current.name === 'EditorGizmo') {
                    isGizmo = true;
                    break;
                }
                current = current.parent;
            }
            if (isGizmo) continue;

            // If we found a valid object (closest one due to sort), break
            distance = hit.distance;
            hitSomething = true;
            break; 
        }

        this.readings[i] = distance;

        // Visuals (Local Space)
        const index = i * 6;
        
        positions[index] = 0;
        positions[index+1] = 0;
        positions[index+2] = 0;

        positions[index+3] = localDir.x * distance;
        positions[index+4] = localDir.y * distance;
        positions[index+5] = localDir.z * distance;

        const color = hitSomething ? [1, 0, 0] : [0, 1, 0];
        
        colors[index] = color[0];
        colors[index+1] = color[1];
        colors[index+2] = color[2];

        colors[index+3] = color[0];
        colors[index+4] = color[1];
        colors[index+5] = color[2];
    }

    this.lineGeometry.attributes.position.needsUpdate = true;
    this.lineGeometry.attributes.color.needsUpdate = true;
  }
}