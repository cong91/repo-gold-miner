export class RateLimiter {
  private readonly minIntervalMs: number;
  private lastRun = 0;

  constructor(minIntervalMs: number) {
    this.minIntervalMs = minIntervalMs;
  }

  async waitTurn(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRun;
    const waitMs = this.minIntervalMs - elapsed;
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    this.lastRun = Date.now();
  }
}
