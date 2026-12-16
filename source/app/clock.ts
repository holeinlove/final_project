// Only unlocked input time is billable. Event and game pause on the same sample.
export class PlayClock {
  constructor(private now: () => number = Date.now) {}
  left = 600000
  running = false
  private startAt = 0
  resume() {
    this.startAt = this.now()
    this.running = true
  }
  read() {
    const elapsed = this.running ? Math.max(0, Math.min(this.left, Math.floor(this.now() - this.startAt))) : 0
    return { elapsed, left: this.left - elapsed }
  }
  pause() {
    const snap = this.read()
    this.left = snap.left
    this.running = false
    return snap
  }
}
