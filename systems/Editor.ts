import * as THREE from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { Scene } from '../core/Scene';
import { GameObject } from '../core/GameObject';

export class Editor {
  private scene: Scene;
  private transformControls: TransformControls;
  private raycaster: THREE.Raycaster;
  private mouse: THREE.Vector2;
  
  // Scope controls whether we select GameObjects (Global) or Child Meshes (Local)
  private selectionScope: 'global' | 'local' = 'global';
  private localRoot: THREE.Object3D | null = null;

  // History Tracking
  private startTransform = { 
      pos: new THREE.Vector3(), 
      rot: new THREE.Euler(),
      scale: new THREE.Vector3()
  };
  
  public onObjectSelected: (obj: any | null) => void = () => {};
  public onObjectChanged: () => void = () => {};
  
  public onTransformFinished: (
      obj: THREE.Object3D, 
      oldPos: THREE.Vector3, oldRot: THREE.Euler, 
      newPos: THREE.Vector3, newRot: THREE.Euler
  ) => void = () => {};

  constructor(scene: Scene) {
    this.scene = scene;
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    this.transformControls = new TransformControls(scene.camera, scene.renderer.domElement);
    this.transformControls.name = 'EditorGizmo'; 
    
    this.transformControls.addEventListener('dragging-changed', (event: any) => {
      scene.controls.enabled = !event.value;
      
      const obj = this.transformControls.object;
      if (!obj) return;

      if (event.value) {
          this.startTransform.pos.copy(obj.position);
          this.startTransform.rot.copy(obj.rotation);
          this.startTransform.scale.copy(obj.scale);
      } else {
          if (!obj.position.equals(this.startTransform.pos) || !obj.rotation.equals(this.startTransform.rot)) {
              this.onTransformFinished(
                  obj,
                  this.startTransform.pos.clone(),
                  this.startTransform.rot.clone(),
                  obj.position.clone(),
                  obj.rotation.clone()
              );
          }
      }
    });

    this.transformControls.addEventListener('change', () => {
       this.onObjectChanged();
    });

    this.scene.threeScene.add(this.transformControls as unknown as THREE.Object3D);
  }

  /**
   * Enables or disables snapping for movement and rotation
   */
  public setSnapping(enabled: boolean, translationStep: number = 0.05, rotationStepDeg: number = 15) {
    if (enabled) {
      this.transformControls.setTranslationSnap(translationStep);
      this.transformControls.setRotationSnap(THREE.MathUtils.degToRad(rotationStepDeg));
    } else {
      this.transformControls.setTranslationSnap(null);
      this.transformControls.setRotationSnap(null);
    }
  }

  public setMode(mode: 'translate' | 'rotate') {
    this.transformControls.setMode(mode);
  }

  public setScope(scope: 'global' | 'local', root?: THREE.Object3D) {
      this.deselect();
      this.selectionScope = scope;
      this.localRoot = root || null;
      this.transformControls.setSpace(scope === 'local' ? 'local' : 'world');
  }

  public onPointerDown(event: { clientX: number, clientY: number }) {
    const rect = this.scene.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.scene.camera);

    let interactables: THREE.Object3D[] = [];
    
    if (this.selectionScope === 'global') {
        this.scene.gameObjects.forEach(go => {
            go.group.traverse((child) => {
                if (child instanceof THREE.Mesh && child.name !== 'Ground' && child.name !== 'Grid') {
                    interactables.push(child);
                }
            });
        });
    } else if (this.selectionScope === 'local' && this.localRoot) {
        this.localRoot.traverse((child) => {
             if (child instanceof THREE.Mesh) {
                interactables.push(child);
             }
        });
    }

    const intersects = this.raycaster.intersectObjects(interactables);

    if (intersects.length > 0) {
      const hit = intersects[0];
      
      if (this.selectionScope === 'local') {
          let target = hit.object;
          if (this.localRoot) {
              while (target.parent && target.parent !== this.localRoot) {
                  target = target.parent;
              }
          }
          this.selectMesh(target);
      } else {
          let current: THREE.Object3D | null = hit.object;
          let foundGo: GameObject | null = null;
          while (current) {
            foundGo = this.scene.gameObjects.find(g => g.group === current) || null;
            if (foundGo) break;
            current = current.parent;
          }
          if (foundGo) {
            this.select(foundGo);
          }
      }
    } else {
        if (this.scene.controls.enabled) {
            this.deselect();
        }
    }
  }

  public select(gameObject: GameObject) {
    this.transformControls.attach(gameObject.group);
    this.onObjectSelected(gameObject);
  }
  
  public selectMesh(mesh: THREE.Object3D) {
      this.transformControls.attach(mesh);
      this.onObjectSelected(mesh);
  }

  public deselect() {
    this.transformControls.detach();
    this.onObjectSelected(null);
  }

  public dispose() {
    this.transformControls.dispose();
    this.scene.threeScene.remove(this.transformControls);
  }
}