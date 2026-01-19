import * as THREE from 'three';
import { Component } from './Component';
import { Transform } from '../components/Transform';

export class GameObject {
  public id: string;
  public name: string;
  public group: THREE.Group;
  public components: Component[] = [];
  public isStarted: boolean = false;
  
  // Every GameObject has a Transform component by default
  public transform!: Transform;

  constructor(name: string = 'GameObject') {
    this.id = THREE.MathUtils.generateUUID();
    this.name = name;
    this.group = new THREE.Group();
    this.group.name = name;

    // Add default transform
    this.addComponent(new Transform());
    this.transform = this.getComponent(Transform)!;
  }

  // Factory pattern as requested
  public static create(name: string): GameObject {
    return new GameObject(name);
  }

  public addComponent(component: Component): GameObject {
    component.attach(this);
    this.components.push(component);
    
    // If the game object is already running, start the new component immediately
    if (this.isStarted) {
        component.start();
    }
    
    return this; // Fluent interface
  }

  public getComponent<T extends Component>(type: new (...args: any[]) => T): T | undefined {
    return this.components.find((c) => c instanceof type) as T;
  }

  public removeComponent(component: Component) {
    const index = this.components.indexOf(component);
    if (index > -1) {
        component.destroy(); // Cleanup lifecycle
        this.components.splice(index, 1);
    }
  }

  public setPosition(x: number, y: number, z: number): GameObject {
    this.transform.setPosition(x, y, z);
    return this;
  }

  public start(): void {
    if (this.isStarted) return;
    this.isStarted = true;
    
    this.components.forEach((c) => {
      if (c.enabled) c.start();
    });
  }

  public update(dt: number): void {
    this.components.forEach((c) => {
      if (c.enabled) c.update(dt);
    });
  }
}