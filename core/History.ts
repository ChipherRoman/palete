export interface Command {
  execute(): void;
  undo(): void;
}

export class HistoryManager {
  private undoStack: Command[] = [];
  private redoStack: Command[] = [];

  public execute(cmd: Command) {
    cmd.execute();
    this.pushToUndo(cmd);
  }

  // Push a command that has already been executed (e.g. via Gizmo)
  public push(cmd: Command) {
    this.pushToUndo(cmd);
  }

  private pushToUndo(cmd: Command) {
    this.undoStack.push(cmd);
    this.redoStack = [];
  }

  public undo() {
    const cmd = this.undoStack.pop();
    if (cmd) {
      cmd.undo();
      this.redoStack.push(cmd);
    }
  }

  public redo() {
    const cmd = this.redoStack.pop();
    if (cmd) {
      cmd.execute();
      this.undoStack.push(cmd);
    }
  }
}