import { Scene } from '../core/Scene';

export class Loop {
  private scene: Scene;
  private isRunning: boolean = false;
  private lastTime: number = 0;
  private animationFrameId: number = 0;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  public start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    this.tick();
  }

  public stop() {
    this.isRunning = false;
    cancelAnimationFrame(this.animationFrameId);
  }

  private tick = () => {
    if (!this.isRunning) return;

    const currentTime = performance.now();
    // Calculate delta time in seconds
    const dt = Math.min((currentTime - this.lastTime) / 1000, 0.1); // Cap dt to prevent huge jumps
    this.lastTime = currentTime;

    this.scene.update(dt);

    this.animationFrameId = requestAnimationFrame(this.tick);
  };
}
