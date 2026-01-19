import { Scene } from './Scene';
import { GameObject } from './GameObject';
import { ArenaComponent } from '../components/ArenaComponent';
import { RobotComponent } from '../components/RobotComponent';
import { LidarComponent } from '../components/LidarComponent';
import { ObstacleComponent } from '../components/ObstacleComponent';
import { RaspberryPiCameraComponent } from '../components/RaspberryPiCameraComponent';
import { RigidBodyComponent } from '../components/RigidBodyComponent'; 
import * as THREE from 'three';

export class SceneBuilder {
  private scene: Scene;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  /**
   * Main entry point to build the level.
   * Acts like a Unity Scene initialization.
   */
  public buildDefaultScene(): { robot: GameObject } {
    // 1. Environment
    this.createArena();

    // 2. Level Design (Placing Obstacles)
    this.createObstacle(new THREE.Vector3(2, 0, 2));
    this.createObstacle(new THREE.Vector3(-3, 0, -1));
    this.createObstacle(new THREE.Vector3(0, 0, 4));
    this.createObstacle(new THREE.Vector3(-5, 0, 5));
    this.createObstacle(new THREE.Vector3(5, 0, -5));
    this.createObstacle(new THREE.Vector3(4, 0, 0));

    // 3. Player (Robot)
    const robot = this.createRobot(new THREE.Vector3(0, 0, 0));

    return { robot };
  }

  public addObstacleAt(x: number, z: number): GameObject {
      return this.createObstacle(new THREE.Vector3(x, 0, z));
  }

  // --- PREFABS (Factory Methods) ---

  private createArena(): GameObject {
    const arena = GameObject.create('Arena')
      .addComponent(
        new ArenaComponent({
          width: 20,
          depth: 20,
          gridColor: 0x888888
        })
      );
    
    this.scene.add(arena);
    return arena;
  }

  private createObstacle(position: THREE.Vector3): GameObject {
    const obstacle = GameObject.create('Obstacle')
      .setPosition(position.x, position.y, position.z)
      .addComponent(new ObstacleComponent())
      .addComponent(new RigidBodyComponent({
          size: new THREE.Vector3(1, 1, 1), // Standard Cube Size
          isStatic: true
      }));

    this.scene.add(obstacle);
    return obstacle;
  }

  private createRobot(position: THREE.Vector3): GameObject {
    const robot = GameObject.create('Robot_01')
      .setPosition(position.x, position.y, position.z)
      .addComponent(
        new RobotComponent({
          wheelBase: 0.5,
          maxSpeed: 2.0,
          drive: 'differential'
        })
      )
      // Add RigidBody AFTER RobotComponent so it resolves collisions after movement
      .addComponent(new RigidBodyComponent({
          size: new THREE.Vector3(0.5, 0.4, 0.6), // Approximate chassis size
          isStatic: false
      }))
      .addComponent(
        new LidarComponent({
          rays: 72, 
          range: 5,
          fov: 360 // Full surround view
        })
      )
      .addComponent(new RaspberryPiCameraComponent());

    this.scene.add(robot);
    return robot;
  }
}