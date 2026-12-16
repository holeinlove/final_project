<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import {
  Settings2,
  BookOpen,
  Clapperboard,
  X,
  ArrowRight,
  ChevronLeft,
  Shuffle,
  MessageCircleHeart,
  Heart,
  AlarmClock,
  MessagesSquare,
  UserRound,
  ChevronRight,
  Play,
} from 'lucide-vue-next'
import {
  cast,
  shuffle,
  type Options,
  type PublicState,
  type Player,
  type Mode,
  type Report,
} from './shared/data'
import { request, serviceInfo } from './app/http'
import { picker, type ModelChoice } from './app/connection'
import './app/assets/pages.css'
import './app/assets/chat.css'
type Screen = 'home' | 'create' | 'match' | 'chat' | 'report' | 'studio'
type Dialog = '' | 'help' | 'settings' | 'character' | 'unavailable' | 'choose'
const screen = ref<Screen>('home'),
  modal = ref<Dialog>(''),
  preview = ref(0),
  busy = ref(false),
  error = ref('')
const mode = ref<Mode>('live'),
  reduced = ref(false),
  sound = ref(false),
  seconds = ref<Options['seconds']>(30)
const available = ref(false),
  ready = ref(false),
  provider = ref('none'),
  model = ref('')
const selected = ref<ModelChoice>()
const device = computed(
  () => provider.value === 'local' || (provider.value === 'web' && !selected.value?.destination),
)
const destination = computed(() => (provider.value === 'groq' ? 'Groq' : selected.value?.destination || ''))
function chosen(choice: ModelChoice) {
  selected.value = choice
  model.value = choice.name
  mode.value = 'live'
  go('create')
}
const player = ref<Player>({ nickname: '', adult: false, prefer: '皆可', hobbies: [], style: '', job: '' })
const queue = ref<number[]>([]),
  n = ref(0),
  start = ref<PublicState>(),
  report = ref<Report>(),
  round = ref(0)
const options = computed<Options>(() => ({
  seconds: seconds.value,
  force: mode.value === 'demo' && !!seconds.value,
}))
const modelName = computed(() => (mode.value === 'demo' ? '預設示範，不是即時 AI' : model.value))
const overlay = ref<HTMLDialogElement>()
function close() {
  modal.value = ''
  overlay.value?.close()
}
function open(d: Dialog) {
  modal.value = d
  nextTick(() => overlay.value?.showModal())
}
function profile(which: number) {
  preview.value = which
  open('character')
}
function go(page: Screen) {
  close()
  error.value = ''
  screen.value = page
  const next = new URL(location.href)
  next.hash = page === 'studio' ? 'studio' : ''
  // A sandboxed local-file tab may have no writable browsing history.
  try {
    history.replaceState(null, '', next)
  } catch {
    /* Internal navigation still works. */
  }
  window.scrollTo(0, 0)
}
function home() {
  if (screen.value !== 'chat') {
    go('home')
    if (provider.value === 'web') {
      picker.release()
      selected.value = undefined
      model.value = ''
    }
  }
}
function navigate() {
  if (screen.value === 'chat') return
  if (location.hash === '#studio') go('studio')
  else if (screen.value === 'studio') home()
}
async function status() {
  try {
    const a = await serviceInfo()
    available.value = a.available
    model.value = a.model
    provider.value = a.provider
  } catch {
    available.value = false
  } finally {
    ready.value = true
  }
}
function begin(m: Mode) {
  if (m === 'live' && provider.value === 'web') {
    open('choose')
    return
  }
  if (m === 'demo' && provider.value === 'web') {
    picker.release()
    selected.value = undefined
    model.value = ''
  }

  if (m === 'live' && !available.value) {
    open('unavailable')
    return
  }
  mode.value = m
  go('create')
}
function pair() {
  queue.value = shuffle(player.value.prefer, n.value)
  n.value = queue.value.shift()!
  go('match')
}
function find(p: Player) {
  player.value = p
  queue.value = shuffle(p.prefer)
  n.value = queue.value.shift()!
  go('match')
}
function pass() {
  error.value = ''
  if (!queue.value.length) queue.value = shuffle(player.value.prefer, n.value)
  n.value = queue.value.shift()!
}
async function play(m: Mode = mode.value) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const settings = { seconds: seconds.value, force: m === 'demo' && !!seconds.value }
    const data = await request<PublicState>({
      op: 'start',
      mode: m,
      n: n.value,
      player: player.value,
      options: settings,
    })
    start.value = data
    mode.value = m
    round.value++
    go('chat')
  } catch (e) {
    error.value = (e as Error).message || '無法開局，請確認本機伺服器。'
  } finally {
    busy.value = false
  }
}
function done(data: Report) {
  report.value = data
  go('report')
}
function switchSeconds(x: number) {
  if (screen.value !== 'chat') seconds.value = x as Options['seconds']
}
watch([seconds, reduced, sound], () => {
  try {
    localStorage.setItem('heartline-prefs', JSON.stringify([seconds.value, reduced.value, sound.value]))
  } catch {
    /* Private browsing. */
  }
})
onMounted(() => {
  navigate()
  void status()
  try {
    const pref = JSON.parse(localStorage.getItem('heartline-prefs') || '[]')
    if ([0, 30, 60].includes(pref[0])) seconds.value = pref[0]
    reduced.value = !!pref[1]
    sound.value = !!pref[2]
  } catch {
    /* Settings are optional. */
  }
  window.addEventListener('hashchange', navigate)
})
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', navigate)
  picker.release()
})
</script>
<template>
  <div :class="['game-shell', { reduce: reduced, 'in-game': screen === 'chat' }]">
    <header class="shell-header">
      <button class="brand" :disabled="screen === 'chat'" aria-label="Heartline 首頁" @click="home">
        <img src="/heart.svg" alt="" />
        Heartline
      </button>
      <nav>
        <button v-if="screen !== 'chat'" class="nav-link" aria-label="玩法說明" @click="open('help')">
          <BookOpen />
          <span>玩法說明</span>
        </button>
        <button
          v-if="screen !== 'chat' && screen !== 'studio'"
          class="nav-link"
          aria-label="角色劇場"
          data-testid="studio"
          @click="go('studio')"
        >
          <Clapperboard />
          <span>角色劇場</span>
        </button>
        <span v-if="screen === 'chat'" class="mode-pill">
          {{ mode === 'demo' ? '規則示範' : device ? '本機 AI' : '雲端 AI' }}
        </span>
        <button class="icon-btn" aria-label="遊戲設定" @click="open('settings')"><Settings2 /></button>
      </nav>
    </header>
    <GameHome
      v-if="screen === 'home'"
      :ready="ready"
      :provider="provider"
      :available="available"
      :reduced="reduced"
      @begin="begin"
      @show="profile"
      @studio="go('studio')"
    />
    <PlayerForm
      v-else-if="screen === 'create'"
      :player="player"
      :seconds="seconds"
      :mode="mode"
      :cloud="destination"
      @back="home"
      @submit="find"
      @seconds="switchSeconds"
    />
    <main v-else-if="screen === 'match'" class="page match">
      <button class="back" @click="go('create')">
        <ChevronLeft />
        修改資料
      </button>
      <div class="page-top">
        <div class="eyebrow">
          <MessageCircleHeart />
          {{ modelName }}
        </div>
        <h1>想和誰聊聊？</h1>
      </div>
      <div class="match-grid">
        <div class="paper"><ProfileCard :n="n" :reduced="reduced" /></div>
        <section class="paper player">
          <div class="user-symbol"><UserRound /></div>
          <h2>{{ player.nickname }}</h2>
          <p>{{ [player.job, player.style].filter(Boolean).join(' · ') || '我的練習檔案' }}</p>
          <div class="chips">
            <span v-for="t in player.hobbies" :key="t">{{ t }}</span>
          </div>
          <div class="between">
            <span>共同興趣</span>
            <b>
              {{
                player.hobbies
                  .filter((t) => cast[n].hobbies.some((h) => h.includes(t) || t.includes(h)))
                  .join('、') || '等你來發現'
              }}
            </b>
          </div>
          <div class="between">
            <span>秒讀秒回</span>
            <b>{{ seconds ? seconds + ' 秒' : '關閉' }}</b>
          </div>
          <div class="row-actions">
            <button class="btn primary" data-testid="chat" :disabled="busy" @click="play()">
              開始聊天
              <ArrowRight />
            </button>
            <button class="btn light" data-testid="pass" :disabled="busy" @click="pass">
              <Shuffle />
              Pass{{ queue.length ? '' : ' · 洗牌' }}
            </button>
          </div>
        </section>
      </div>
      <p class="note centered">
        {{
          mode === 'demo'
            ? '預設示範，不是即時 AI。符合條件時會優先觸發限時挑戰。'
            : '點選生活動態，從喜歡的細節開場。'
        }}
      </p>
    </main>
    <ChatGame
      v-else-if="screen === 'chat' && start"
      :key="round"
      :initial="start"
      :uses-cloud="!!destination"
      :mode="mode"
      :model="modelName"
      :n="n"
      :reduced="reduced"
      :sound="sound"
      :options="options"
      @complete="done"
      @profile="profile(n)"
      @demo="play('demo')"
      @reset="pair"
    />
    <GameReport
      v-else-if="screen === 'report' && report"
      :report="report"
      :options="options"
      :n="n"
      :mode="mode"
      :model="modelName"
      :reduced="reduced"
      @home="home"
      @pair="pair"
      @again="play()"
    />
    <PracticeStudio
      v-else-if="screen === 'studio'"
      :reduced="reduced"
      @home="home"
      @reduce="reduced = $event"
    />
    <p v-if="error" class="toast" role="alert">
      {{ error }}
      <button @click="error = ''">關閉</button>
    </p>
    <dialog
      ref="overlay"
      :class="['dialog', modal === 'character' ? 'wide' : 'compact']"
      @cancel.prevent="close"
      @click.self="close"
    >
      <div>
        <button aria-label="關閉" class="icon-btn close" @click="close"><X /></button>
        <template v-if="modal === 'character'">
          <ProfileCard :reduced="reduced" :n="preview" />
          <div class="profile-foot">
            <button class="nav-link" @click="preview = (preview + 3) % 4" v-if="screen === 'home'">
              <ChevronLeft />
              上一位
            </button>
            <button class="btn primary" @click="close">
              {{ screen === 'chat' ? '繼續聊天' : '回到首頁' }}
            </button>
            <button class="nav-link" @click="preview = (preview + 1) % 4" v-if="screen === 'home'">
              下一位
              <ChevronRight />
            </button>
          </div>
        </template>
        <template v-if="modal === 'settings'">
          <h2>遊戲設定</h2>
          <b>秒讀秒回</b>
          <p>限時內回覆加 2 分。超時扣 3 分，若曦扣 1 分。每局最多兩次。</p>
          <div class="seg full">
            <button
              v-for="v in [30, 60, 0]"
              :key="v"
              :disabled="screen === 'chat'"
              :aria-pressed="seconds === v"
              @click="switchSeconds(v)"
            >
              {{ v ? v + ' 秒' : '關閉事件' }}
            </button>
          </div>
          <p v-if="screen === 'chat'" class="note">本局計時中，下一局可再更改限時規則。</p>
          <label class="check">
            <input type="checkbox" v-model="reduced" />
            減少動態，保留表情
          </label>
          <label class="check">
            <input type="checkbox" v-model="sound" />
            收到訊息時播放提示音
          </label>
          <p class="note">
            本機僅儲存這三項偏好。{{
              available && model
                ? '使用模型：' + model
                : provider === 'web'
                  ? '可在首頁選擇 AI 或規則練習。'
                  : '目前僅可使用示範模式。'
            }}
          </p>
          <button class="btn primary full" @click="close">完成</button>
        </template>
        <template v-if="modal === 'help'">
          <h2>怎麼玩？</h2>
          <b>
            <Heart />
            從一個小細節開始
          </b>
          <p>設定暱稱，看看角色的興趣和生活動態。想認識下一位就按 Pass。四位都是虛構成年人。</p>
          <b>
            <MessagesSquare />
            自己輸入每一句話
          </b>
          <p>
            從 35 分開始，在 12 回合、10 分鐘內聊到 80
            分。分享生活、傾聽和尊重界線都能加分。等候回覆不扣時間。
          </p>
          <b>
            <AlarmClock />
            留意秒讀秒回
          </b>
          <p>
            看見倒數時，及時回覆加 2 分，超時扣 3 分（若曦扣 1
            分）。可以在設定延長或關閉。現實中不需要隨時秒回。
          </p>
          <b>
            <BookOpen />
            回顧自己的對話
          </b>
          <p>結束後會逐句說明加減分和改寫方式。分數與表情只代表遊戲狀態，無法推斷真人是否同意邀約。</p>
          <button class="btn primary full" @click="close">知道了</button>
        </template>
        <ModelPicker v-if="modal === 'choose'" @selected="chosen" @demo="begin('demo')" />
        <template v-if="modal === 'unavailable'">
          <h2>AI 目前未連線</h2>
          <p>請以本機模型啟動器開啟，或讓伺服器設定 Groq 金鑰。也可以直接用規則示範完成一局。</p>
          <div class="row-actions">
            <button class="btn light" @click="status().then(() => available && begin('live'))">
              檢查連線
            </button>
            <button class="btn primary" @click="begin('demo')">
              <Play />
              示範模式
            </button>
          </div>
        </template>
      </div>
    </dialog>
  </div>
</template>
