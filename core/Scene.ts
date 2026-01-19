import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GameObject } from './GameObject';

export class Scene {
  public threeScene: THREE.Scene;
  public camera: THREE.PerspectiveCamera; // Main/Scene Camera
  public renderer: THREE.WebGLRenderer;
  public controls: OrbitControls;
  public gameObjects: GameObject[] = [];
  
  // Game View Camera (The Robot's Camera)
  public robotCamera: THREE.PerspectiveCamera | null = null;
  
  // 'builder' mode hides everything except the target robot and arena
  public viewMode: 'scene' | 'game' | 'builder' = 'scene';

  private container: HTMLElement;
  private resizeObserver: ResizeObserver;

  // Track isolation
  private isolatedObject: THREE.Object3D | null = null;

  constructor(container: HTMLElement) {
    this.container = container;

    // 1. Setup Three JS Scene
    this.threeScene = new THREE.Scene();
    this.threeScene.background = new THREE.Color(0x0d1117);
    this.threeScene.fog = new THREE.FogExp2(0x0d1117, 0.05);

    // 2. Setup Camera
    this.camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
    this.camera.position.set(0, 8, 8);
    this.camera.lookAt(0, 0, 0);
    
    // Enable Layer 1 so the main Orbit Camera can see debug visuals (like Lidar lines)
    this.camera.layers.enable(1);

    // 3. Setup Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.autoClear = false;

    container.appendChild(this.renderer.domElement);

    // 4. Setup OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.1; // Prevent going under the floor

    // 5. Lighting
    this.setupLights();

    // 6. Handle Resize using ResizeObserver for flexible layout support
    this.resizeObserver = new ResizeObserver(() => {
        this.onWindowResize();
    });
    this.resizeObserver.observe(this.container);
  }

  private setupLights() {
    const ambientLight = new THREE.AmbientLight(0x404040, 2); 
    this.threeScene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 2);
    dirLight.position.set(5, 10, 7);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    this.threeScene.add(dirLight);
  }

  public add(gameObject: GameObject) {
    // Avoid duplicates
    if (this.gameObjects.includes(gameObject)) return;
    
    this.gameObjects.push(gameObject);
    this.threeScene.add(gameObject.group);
    
    // Initialize component
    gameObject.start();
  }

  public remove(gameObject: GameObject) {
    const index = this.gameObjects.indexOf(gameObject);
    if (index > -1) {
        this.gameObjects.splice(index, 1);
        this.threeScene.remove(gameObject.group);
    }
  }

  public setIsolateMode(target: THREE.Object3D | null) {
      this.isolatedObject = target;

      this.gameObjects.forEach(go => {
          // If we have an isolation target...
          if (this.isolatedObject) {
              // If this GO is the target, show it
              if (go.group === this.isolatedObject) {
                  go.group.visible = true;
              } else if (go.name === 'Arena') {
                   // Keep Arena visible but maybe check its children?
                   // Arena component adds 'Ground' and 'Grid'
                   go.group.visible = true;
              } else {
                  // Hide obstacles and others
                  go.group.visible = false;
              }
          } else {
              // Show everything
              go.group.visible = true;
          }
      });
  }

  public update(dt: number) {
    // Update Orbit Controls only if in Scene or Builder mode
    if (this.viewMode === 'scene' || this.viewMode === 'builder') {
        this.controls.enabled = true;
        this.controls.update();
    } else {
        this.controls.enabled = false;
    }

    // Update all GameObjects
    // NOTE: In Builder mode, we might want to pause 'update' so the robot doesn't drive away while adding parts.
    // For now, we continue updates, but the user should stop the robot via UI.
    this.gameObjects.forEach(go => go.update(dt));

    // --- RENDER PASS ---
    this.renderer.clear();
    this.renderer.setViewport(0, 0, this.container.clientWidth, this.container.clientHeight);
    this.renderer.setScissor(0, 0, this.container.clientWidth, this.container.clientHeight);
    this.renderer.setScissorTest(false); 

    if (this.viewMode === 'scene' || this.viewMode === 'builder') {
        this.renderer.render(this.threeScene, this.camera);
    } else if (this.viewMode === 'game' && this.robotCamera) {
        // Render Robot POV
        this.renderer.render(this.threeScene, this.robotCamera);
    } else {
        // Fallback for Game mode if no camera exists
        this.renderer.clearColor(); 
    }
  }

  private onWindowResize() {
    if (!this.container) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    
    if (width === 0 || height === 0) return;

    this.renderer.setSize(width, height);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    if (this.robotCamera) {
        this.robotCamera.aspect = width / height;
        this.robotCamera.updateProjectionMatrix();
    }
  }

  public dispose() {
    this.resizeObserver.disconnect();
    this.container.removeChild(this.renderer.domElement);
    this.renderer.dispose();
    this.controls.dispose();
  }
}