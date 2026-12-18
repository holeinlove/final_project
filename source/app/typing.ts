import { typingDelay } from '../shared/bubbles'

// Network reads never await the typing timer. "messages" holds the ordered
// snapshots, "shown" points to the head of the pending queue. A fallback or
// final safety edit replaces only the changed suffix of this turn.
export class TypingQueue {
  private messages: string[] = []
  private shown = 0
  private timer?: ReturnType<typeof setTimeout>
  private resolve?: () => void
  private closed = false
  constructor(
    private append: (message: string) => void,
    private retract: (count: number) => void,
  ) {}

  update(messages: string[]) {
    if (this.closed) return
    let prefix = 0
    while (prefix < this.messages.length && this.messages[prefix] === messages[prefix]) prefix++
    if (prefix <= this.shown && prefix < this.messages.length) {
      clearTimeout(this.timer)
      this.timer = undefined
      if (prefix < this.shown) this.retract(this.shown - prefix)
      this.shown = prefix
    }
    this.messages = [...messages]
    this.pump()
  }

  private pump() {
    if (this.closed || this.timer !== undefined) return
    if (this.shown >= this.messages.length) {
      this.resolve?.()
      return
    }
    const head = this.messages[this.shown]
    this.timer = setTimeout(() => {
      this.timer = undefined
      if (this.closed) return
      this.shown++
      this.append(head)
      this.pump()
    }, typingDelay(head))
  }

  async finish(messages: string[]) {
    this.update(messages)
    if (!this.closed && this.shown < this.messages.length)
      await new Promise<void>((resolve) => {
        this.resolve = resolve
      })
    this.closed = true
  }

  cancel() {
    if (this.closed) return
    this.closed = true
    clearTimeout(this.timer)
    if (this.shown) this.retract(this.shown)
    this.resolve?.()
  }
}
