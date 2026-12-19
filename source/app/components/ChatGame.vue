<script setup lang="ts">
import { displayModel } from '../../shared/cloud'
import { privateText } from '../../shared/privacy'
import { ref, computed, nextTick, onMounted, onBeforeUnmount, watch } from 'vue'
import {
  Timer,
  MessageCircle,
  SendHorizontal,
  ChevronRight,
  LogOut,
  Heart,
  AlarmClock,
  RotateCcw,
  Info,
  WifiOff,
} from 'lucide-vue-next'
import {
  cast,
  game,
  signed,
  type Mode,
  type Options,
  type PublicState,
  type Report,
  type Mood,
} from '../../shared/data'
import { PlayClock } from '../clock'
import { TypingQueue } from '../typing'
import { request, ApiIssue } from '../http'
const props = defineProps<{
  initial: PublicState
  n: number
  reduced: boolean
  mode: Mode
  options: Options
  model: string
  usesCloud?: boolean
  sound: boolean
}>()
const emit = defineEmits<{ complete: [Report]; profile: []; demo: []; reset: [] }>()
const state = ref(props.initial)
const actualModel = computed(() => displayModel(state.value.reply?.modelId) || props.model)
const person = computed(() => cast[props.n])
const lines = ref<{ side: 'me' | 'them'; text: string }[]>([])
const clock = new PlayClock()
const left = ref<number>(game.ms),
  elapsed = ref(0),
  timer = ref(0),
  phase = ref<'pending' | 'ready' | 'error' | 'closing'>('pending')
const stageMood = ref<Mood>('neutral'),
  act = ref<string | null>(null),
  amp = ref(1),
  seq = ref(0)
const busy = computed(() => phase.value !== 'ready')
const visibleScore = ref(game.start as number),
  delta = ref<number | null>(null)
const draft = ref(''),
  log = ref<HTMLElement>(),
  field = ref<HTMLTextAreaElement>()
const error = ref(''),
  retryAt = ref(0),
  retrySeconds = ref(0),
  tries = ref(0),
  dead = ref(false),
  finishing = ref(false),
  checking = ref(false)
const confirmExit = ref(false),
  typing = ref(false),
  slowReply = ref(false),
  read = ref(false)
const expire = computed(() => Math.max(0, props.options.seconds - Math.floor(elapsed.value / 1000)))
const activeEvent = computed(() => state.value.event && phase.value === 'ready')
const count = computed(() => [...draft.value].length)
const npcPhoto = computed(() => 'sc' + props.n)
const remaining = computed(() => format(left.value))
function format(ms: number) {
  const n = Math.ceil(ms / 1000)
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
}
let pending: { text: string; id: string; elapsed: number; turn: number; token: string } | null = null
const composing = ref(false)
let killed = false,
  waitId = 0,
  resolveSleep: (() => void) | undefined
let audio: AudioContext | undefined
let inFlight: AbortController | undefined
let playback: TypingQueue | undefined
let waitingSince = 0
// Editing an uncommitted message must not erase the time already spent
// composing it. Keep both the event clock and server elapsed in sync.
let carriedMs = 0
function tone() {
  if (!props.sound || !audio || audio.state !== 'running') return
  const wave = audio.createOscillator(),
    gain = audio.createGain()
  wave.frequency.value = 740
  const t = audio.currentTime
  gain.gain.setValueAtTime(0.035, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17)
  wave.connect(gain).connect(audio.destination)
  wave.start(t)
  wave.stop(t + 0.18)
}
function delay(ms: number) {
  return new Promise<void>((resolve) => {
    resolveSleep = resolve
    waitId = window.setTimeout(resolve, props.reduced ? 0 : ms)
  })
}
async function scrollDown() {
  await nextTick()
  if (log.value) log.value.scrollTop = log.value.scrollHeight
}
function push(side: 'me' | 'them', text: string) {
  lines.value.push({ side, text })
  void scrollDown()
}
function tick() {
  slowReply.value = !!waitingSince && typing.value && Date.now() - waitingSince >= 6000
  retrySeconds.value = Math.max(0, Math.ceil((retryAt.value - Date.now()) / 1000))
  if (phase.value !== 'ready') return
  const snap = clock.read()
  left.value = snap.left
  elapsed.value = carriedMs + snap.elapsed
  if (left.value <= 0) void finish()
}
async function showMessages(messages: string[], opening = false, queue?: TypingQueue) {
  typing.value = !!messages.length
  await scrollDown()
  if (opening && messages.length) await delay(410)
  if (killed) return
  if (!opening && state.value.reply) {
    const r = state.value.reply
    stageMood.value = r.emotion
    act.value = r.gesture
    amp.value = r.intensity
    seq.value++
    delta.value = r.delta
    visibleScore.value = state.value.score
    if (!queue) tone()
  }
  if (queue) {
    await queue.finish(messages)
    if (killed) return
    typing.value = false
  } else {
    // Preset practice and the opening line have no provider stream.
    for (let i = 0; i < messages.length; i++) {
      if (i > 0) await delay(335)
      if (killed) return
      if (i === messages.length - 1) typing.value = false
      push('them', messages[i])
    }
  }
  read.value = false
  await nextTick()
  if (state.value.finish) {
    phase.value = 'closing'
    await delay(1300)
    if (!killed) await finish()
    return
  }
  pending = null
  carriedMs = 0
  elapsed.value = 0
  phase.value = 'ready'
  await nextTick()
  if (killed) return
  if (matchMedia('(pointer:fine)').matches && !confirmExit.value) field.value?.focus({ preventScroll: true })
  clock.resume()
  tick()
  void scrollDown()
}
const privacyNotice = computed(() => props.usesCloud && props.mode === 'live' && privateText(draft.value))
function issue(e: unknown) {
  const problem = e instanceof ApiIssue ? e : new ApiIssue('網路連線中斷，計時已暫停。', 0, 0)
  error.value = problem.message
  if (problem.status === 422 || problem.status === 400) tries.value = 2
  retryAt.value = Date.now() + problem.retry * 1000
  dead.value = problem.status === 410 || problem.status === 409
  phase.value = 'error'
  slowReply.value = false
  if (pending && !finishing.value) {
    draft.value = pending.text
    resize()
  }
  typing.value = false
  read.value = false
  tick()
  void scrollDown()
}
function createQueue(): TypingQueue | undefined {
  return props.mode === 'live'
    ? new TypingQueue(
        (text) => {
          if (killed) return
          if (waitingSince) waitingSince = Date.now()
          slowReply.value = false
          push('them', text)
          tone()
        },
        (count) => {
          if (killed) return
          lines.value.splice(-count)
          void scrollDown()
        },
      )
    : undefined
}
async function recover() {
  if (
    killed ||
    phase.value !== 'error' ||
    !pending ||
    finishing.value ||
    dead.value ||
    retrySeconds.value ||
    !props.usesCloud ||
    checking.value ||
    confirmExit.value
  )
    return
  const previous = pending
  phase.value = 'pending'
  checking.value = true
  error.value = ''
  try {
    const result = await request<PublicState | { uncommitted: true }>({ op: 'recover', ...previous })
    if (killed) return
    if ('uncommitted' in result && result.uncommitted === true) {
      // No inference is made here. Put the original line back into the
      // composer; only a new explicit Send can start another delivery.
      if (lines.value.at(-1)?.side === 'me') lines.value.pop()
      carriedMs = previous.elapsed
      elapsed.value = carriedMs
      pending = null
      draft.value = previous.text
      phase.value = 'ready'
      resize()
      await nextTick()
      if (killed) return
      clock.resume()
      tick()
      field.value?.focus({ preventScroll: true })
      void scrollDown()
      return
    }
    if (!('token' in result) || !result.reply?.messages.length || result.turn !== previous.turn)
      throw new ApiIssue('暫時無法確認本回合，請再查一次。', 503, 3)
    draft.value = ''
    resize()
    state.value = result
    const queue = createQueue()
    playback = queue
    checking.value = false
    await showMessages(result.reply.messages, false, queue)
  } catch (e) {
    if (!killed) issue(e)
  } finally {
    checking.value = false
    playback = undefined
  }
}
async function send(retry = false) {
  if (retry) {
    if (phase.value !== 'error' || retrySeconds.value || !pending || tries.value >= 2 || finishing.value)
      return
  } else {
    if (
      privacyNotice.value ||
      busy.value ||
      !draft.value.trim() ||
      count.value > 300 ||
      composing.value ||
      confirmExit.value
    )
      return
    if (props.sound && window.AudioContext) {
      audio ??= new AudioContext()
      void audio.resume().catch(() => {})
    }
    const snap = clock.pause()
    elapsed.value = carriedMs + snap.elapsed
    left.value = snap.left
    if (left.value <= 0) {
      await finish()
      return
    }
    tries.value = 0
    pending = {
      text: draft.value.trim(),
      token: state.value.token,
      elapsed: elapsed.value,
      turn: state.value.turn + 1,
      id: crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
    }
    push('me', pending.text)
  }
  error.value = ''
  phase.value = 'pending'
  tries.value++
  // The immutable pending turn retains the exact text and id for a retry.
  draft.value = ''
  resize()
  delta.value = null
  read.value = true
  typing.value = true
  const started = Date.now()
  const controller = new AbortController()
  inFlight = controller
  const queue = createQueue()
  playback = queue
  waitingSince = queue ? started : 0
  slowReply.value = false
  void scrollDown()
  try {
    const result = await request<PublicState>(
      { op: 'turn', ...pending! },
      queue ? { signal: controller.signal, preview: (parts) => queue.update(parts) } : undefined,
    )
    if (killed) return
    waitingSince = 0
    slowReply.value = false
    if (!result.reply?.messages?.length) throw new ApiIssue('沒有收到完整回覆，已暫停計時。', 502, 0)
    const rest = 590 - (Date.now() - started)
    if (!queue && rest > 0) await delay(rest)
    if (killed) return
    state.value = result
    await showMessages(result.reply.messages, false, queue)
  } catch (e) {
    queue?.cancel()
    if (!killed) issue(e)
  } finally {
    if (controller === inFlight) {
      waitingSince = 0
      playback = undefined
      inFlight = undefined
    }
  }
}
function resize() {
  void nextTick(() => {
    if (field.value) {
      const el = field.value
      el.style.height = 'auto'
      el.style.height = Math.min(96, el.scrollHeight) + 'px'
    }
  })
}
async function finish() {
  if ((finishing.value && phase.value !== 'error') || killed) return
  if (phase.value === 'ready') elapsed.value = carriedMs + clock.pause().elapsed
  finishing.value = true
  phase.value = 'closing'
  confirmExit.value = false
  error.value = ''
  const at = pending && state.value.turn === pending.turn ? 0 : elapsed.value
  try {
    const data = await request<Report>({ op: 'end', token: state.value.token, elapsed: at })
    if (!killed) emit('complete', data)
  } catch (e) {
    if (!killed) issue(e)
  }
}
function key(e: KeyboardEvent) {
  if (
    e.key === 'Enter' &&
    !e.shiftKey &&
    !e.isComposing &&
    !composing.value &&
    e.keyCode !== 229 &&
    matchMedia('(pointer:fine)').matches
  ) {
    e.preventDefault()
    void send()
  }
}
watch(
  () => props.reduced,
  () => void scrollDown(),
)
function keyboardHeight() {
  const viewport = window.visualViewport
  const shell = document.querySelector<HTMLElement>('.in-game')
  if (!shell || !viewport) return
  if (viewport.scale === 1 && viewport.height < window.innerHeight - 100) {
    shell.style.height = viewport.height + 'px'
    shell.classList.add('keyboard-open')
  } else {
    shell.style.removeProperty('height')
    shell.classList.remove('keyboard-open')
  }
  void scrollDown()
}
onMounted(() => {
  window.visualViewport?.addEventListener('resize', keyboardHeight)
  timer.value = window.setInterval(tick, 120)
  void showMessages(state.value.opening, true)
})
onBeforeUnmount(() => {
  window.visualViewport?.removeEventListener('resize', keyboardHeight)
  const shell = document.querySelector<HTMLElement>('.game-shell')
  shell?.style.removeProperty('height')
  shell?.classList.remove('keyboard-open')
  killed = true
  inFlight?.abort()
  playback?.cancel()
  clearInterval(timer.value)
  clearTimeout(waitId)
  resolveSleep?.()
  void audio?.close()
})
</script>
<template>
  <main class="chat-page" :style="{ '--color': person.color, '--tint': person.tint }">
    <section class="chat paper">
      <div class="chat-side">
        <div class="chat-scene">
          <div class="environment" :class="npcPhoto" />
          <NpcStage
            :n="n"
            :m="stageMood"
            :gesture="act"
            :seq="seq"
            :intensity="amp"
            :reduced="reduced"
            :paused="phase === 'error'"
          />
          <button class="profile-link" @click="emit('profile')">
            {{ person.name }} 的檔案
            <ChevronRight :size="17" />
          </button>
        </div>
        <div class="score-box">
          <div class="score-row">
            <Heart fill="currentColor" />
            攻略指數
            <strong data-testid="score">{{ visibleScore }}</strong>
            <span v-if="delta !== null" :key="seq" :class="['jump', { neg: delta < 0 }]">
              {{ signed(delta) }}
            </span>
            <small>目標 80</small>
          </div>
          <div class="score-bar">
            <div :style="{ width: visibleScore + '%' }"></div>
            <i />
          </div>
          <div class="stats">
            <span>
              <MessageCircle />
              剩 {{ 12 - state.turn }} 回合
            </span>
            <span :class="{ rush: left < 60000 }">
              <Timer />
              {{ remaining }}
            </span>
          </div>
          <div class="mode-info">
            <Info :size="15" />
            {{ mode === 'demo' ? '預設示範，不是即時 AI' : actualModel }}
          </div>
        </div>
      </div>
      <div class="chat-panel">
        <div class="chat-top">
          <button @click="emit('profile')" class="inline-profile">
            <div class="avatar" :style="{ background: person.tint }">
              <NpcStage :n="n" :m="stageMood" avatar />
            </div>
            <div>
              <b>{{ person.name }}</b>
              <p role="status" aria-live="polite">
                <span v-if="checking" data-testid="checking">正在查詢上一則回覆…</span>
                <span v-else-if="typing" data-testid="typing">對方正在輸入中...</span>
                <template v-else>
                  {{
                    mode === 'demo'
                      ? '預設示範，不是即時 AI'
                      : state.reply?.responseSource && state.reply.responseSource !== 'AI'
                        ? '本句由規則處理 · ' + state.reply.responseSource
                        : props.usesCloud
                          ? actualModel
                          : 'AI 虛構角色'
                  }}
                </template>
              </p>
            </div>
          </button>
          <button
            class="end-link"
            data-testid="leave"
            :disabled="phase === 'pending' || phase === 'closing' || finishing"
            @click="confirmExit = true"
          >
            <LogOut :size="17" />
            結束聊天
          </button>
        </div>
        <div class="messages" ref="log" role="log" aria-live="polite">
          <div class="matched">已與 {{ person.name }} 配對</div>
          <p v-if="!lines.length && !typing" class="first">還沒有人開口。從對方的生活動態找個話題吧。</p>
          <div v-for="(line, i) in lines" :key="i" :class="['line', line.side]">
            <span v-if="line.side === 'me' && i === lines.length - 1 && read" class="read">已讀</span>
            <div class="bubble">{{ line.text }}</div>
          </div>
          <div v-if="typing" class="line them">
            <div class="bubble dots" aria-label="輸入中">
              <i />
              <i />
              <i />
            </div>
            <span v-if="slowReply" class="read" role="status">還在等回覆，計時已暫停</span>
          </div>
          <div v-if="state.finish && !typing" class="matched">本局完成，正在整理對話…</div>
        </div>
        <div v-if="activeEvent" class="quick" :class="{ rush: expire <= 8 }" role="status">
          <AlarmClock :size="19" />
          <b>秒讀秒回</b>
          <span>{{ expire ? '限時內回覆 +2' : '已超時 ' + (n === 3 ? '−1' : '−3') + '，仍可回覆' }}</span>
          <strong>{{ expire }} 秒</strong>
        </div>
        <div v-else-if="state.story && phase === 'ready'" class="story">{{ state.story }}</div>
        <div v-if="error" class="problem" role="alert">
          <p>
            {{ error }}
            <span v-if="!finishing && !dead && tries >= 2 && usesCloud">
              可查回已完成的回覆，未送達的訊息會退回輸入框。
            </span>
            <span v-else-if="!finishing && !dead">本局進度已保留。</span>
          </p>
          <button
            v-if="!dead && (finishing || tries < 2)"
            :disabled="!!retrySeconds"
            @click="finishing ? finish() : send(true)"
          >
            <RotateCcw :size="15" />
            重試 {{ retrySeconds ? retrySeconds + ' 秒' : '' }}
          </button>
          <button
            v-if="!dead && usesCloud && !finishing && tries >= 2"
            type="button"
            data-testid="recover"
            :disabled="!!retrySeconds"
            @click="recover"
          >
            <RotateCcw :size="15" />
            繼續本局{{ retrySeconds ? ' · ' + retrySeconds + ' 秒' : '' }}
          </button>
          <button v-if="mode === 'live' && !finishing" @click="emit('demo')">
            <WifiOff :size="15" />
            另開示範局
          </button>
          <button v-if="dead" @click="emit('reset')">重新配對</button>
        </div>
        <p v-if="privacyNotice" class="private-alert" role="alert">訊息可能含個資或金鑰，請移除後再送出。</p>
        <form class="composer" @submit.prevent="send()">
          <div>
            <textarea
              rows="1"
              ref="field"
              aria-label="輸入訊息"
              :readonly="busy"
              v-model="draft"
              @input="resize"
              @compositionstart="composing = true"
              @compositionend="composing = false"
              @keydown="key"
              :placeholder="phase === 'pending' ? '等待回覆…' : '傳送訊息…'"
            ></textarea>
            <small :class="{ rush: count > 300 }">{{ count }}/300</small>
          </div>
          <button
            class="send"
            data-testid="send"
            aria-label="送出"
            :disabled="privacyNotice || busy || composing || !draft.trim() || count > 300"
          >
            <SendHorizontal :size="22" />
          </button>
        </form>
      </div>
    </section>
    <div
      v-if="confirmExit"
      class="modal-wrap"
      @click.self="confirmExit = false"
      @keydown.esc="confirmExit = false"
    >
      <section role="dialog" class="dialog compact">
        <h2>結束這次聊天？</h2>
        <p>已完成的回合都會收進聊天檢討。{{ phase === 'error' ? '目前已暫停計時。' : '確認前仍會計時。' }}</p>
        <div class="row-actions">
          <button class="btn light" @click="confirmExit = false">繼續聊</button>
          <button class="btn primary" data-testid="settle" @click="finish">看結算</button>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.private-alert {
  color: #982f50;
  font-size: 14px;
  background: #fff2e9;
  padding: 8px 12px;
  line-height: 1.5;
  margin: 0;
}
</style>
