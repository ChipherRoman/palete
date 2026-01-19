import { GameObject } from './GameObject';

export abstract class Component {
  public gameObject!: GameObject;
  public enabled: boolean = true;

  // Called when the component is attached to a GameObject
  public attach(gameObject: GameObject) {
    this.gameObject = gameObject;
    this.onAttach();
  }

  // Lifecycle hook: Called once when initialized
  public start(): void {}

  // Lifecycle hook: Called every frame
  public update(dt: number): void {}

  // Lifecycle hook: Called when component is removed
  public destroy(): void {
    this.onDestroy();
  }

  // Lifecycle hook: Called on attach
  protected onAttach(): void {}

  // Lifecycle hook: Implementation of cleanup
  protected onDestroy(): void {}

  // Utility to access Transform quickly
  get transform() {
    return this.gameObject.transform;
  }
}