<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { Cpu, Cloud, CircleCheck, ArrowRight, CircleAlert } from 'lucide-vue-next'
import { picker, type ModelChoice, type ConnectProgress } from '../connection'
const emit = defineEmits<{ selected: [choice: ModelChoice]; demo: [] }>()
const models = ref<ModelChoice[]>([])
const chosen = ref('')
const checking = ref(true)
const pending = ref(false)
const progress = ref<ConnectProgress>({ fraction: 0, label: '' })
const problem = ref('')
const option = computed(() => models.value.find((x) => x.id === chosen.value && !x.blocked))
let alive = true
let seq = 0
onMounted(async () => {
  try {
    models.value = await picker.list()
    chosen.value = models.value.find((x) => !x.blocked)?.id || ''
  } catch {
    problem.value = '暫時無法檢查 AI 服務。請關閉視窗再試一次。'
  } finally {
    checking.value = false
  }
})
function pick(id: string) {
  chosen.value = id
  problem.value = ''
}
function cancel() {
  seq++
  if (pending.value) picker.cancel()
  pending.value = false
  problem.value = ''
}
onBeforeUnmount(() => {
  alive = false
  cancel()
})
async function choose() {
  const choice = option.value
  if (pending.value || !choice) return
  const id = ++seq
  pending.value = true
  problem.value = ''
  progress.value = { fraction: 0, label: '準備中' }
  try {
    await picker.select(choice.id, (p) => {
      if (id === seq) progress.value = p
    })
    if (alive && id === seq) {
      pending.value = false
      emit('selected', choice)
    }
  } catch (e) {
    if (alive && id === seq) problem.value = (e as Error).message || '連線失敗，請稍後重試。'
  } finally {
    if (id === seq) pending.value = false
  }
}
</script>
<template>
  <section class="model-picker" data-testid="model-picker">
    <h2>用哪個 AI 聊天？</h2>
    <p v-if="checking" role="status">正在確認裝置是否支援⋯</p>
    <template v-else>
      <div class="model-options" aria-label="選擇模型" role="group">
        <button
          v-for="choice in models"
          :key="choice.id"
          type="button"
          :data-testid="'choose-' + choice.id"
          :aria-pressed="chosen === choice.id"
          :disabled="pending || choice.blocked"
          @click="pick(choice.id)"
        >
          <Cloud v-if="choice.destination" :size="21" />
          <Cpu v-else :size="21" />
          <span class="model-body">
            <strong>{{ choice.name }}</strong>
            <span class="model-size">{{ choice.badge }}</span>
            <span class="model-description">{{ choice.detail }}</span>
          </span>
          <CircleCheck v-if="chosen === choice.id" class="picked" :size="20" />
        </button>
      </div>
      <div v-if="option?.destination" class="model-policy" data-testid="cloud-disclosure">
        限年滿 18 歲遊玩。當局訊息經遊戲伺服器送至 {{ option.destination }}。請只輸入虛構內容，避免個資。
        <template v-if="option.id === 'cloud'">
          Google 可能使用免費服務的對話改善產品。
          <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noopener noreferrer">
            資料說明
          </a>
        </template>
        <details>
          <summary>對話如何處理</summary>
          <p v-if="option.id === 'cloud'">
            優先使用 Gemini 3.5 Flash-Lite。若服務受限，依序嘗試 3.8 Flash、4 Hydrogen、3.6 Flash 及
            GLM-4.7-Flash。只在
            <a
              href="https://ai.google.dev/gemini-api/docs/available-regions"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google 支援免費使用的地區
            </a>
            遊玩，歐洲經濟區、英國及瑞士請選其他模式。
          </p>
          <p>
            遊戲會傳送已選興趣與本局發言，暱稱、職業、個性欄位保留在裝置。為避免重複計分，伺服器會暫存加密的結果，45
            分鐘後失效並在開新局時清理。AI 可能答錯。
          </p>
        </details>
      </div>
      <p v-else-if="option" class="model-policy">
        聊天在這台裝置內處理。首次從 Hugging Face 和 GitHub 載入模型，建議使用
        Wi-Fi。瀏覽器可能保留模型快取。AI 有時會記錯細節。
      </p>
      <p v-else-if="!problem" class="model-policy">
        這台裝置目前無法使用瀏覽器 AI。可改用支援 WebGPU 與著色器半精度的新版電腦版 Chrome 或
        Edge，並開啟硬體加速。
      </p>
      <div v-if="problem" class="model-problem" role="alert">
        <CircleAlert :size="17" />
        {{ problem }}
      </div>
      <div v-if="pending" class="model-progress">
        <div role="status">
          {{ progress.label }}
          <span v-if="progress.fraction">{{ Math.floor(progress.fraction * 100) }}%</span>
        </div>
        <progress max="1" :value="progress.fraction || undefined"></progress>
        <button type="button" class="btn light full" @click="cancel">取消載入</button>
      </div>
      <button
        v-else-if="option"
        type="button"
        class="btn primary full"
        data-testid="load-model"
        @click="choose"
      >
        {{ option.destination ? '同意並繼續' : '載入模型，開始遊戲' }}
        <ArrowRight :size="18" />
      </button>
      <button
        v-if="!pending"
        type="button"
        class="practice-link"
        data-testid="model-demo"
        @click="emit('demo')"
      >
        直接玩規則練習
      </button>
    </template>
  </section>
</template>
<style scoped>
.model-policy details {
  margin-top: 6px;
}
.model-policy summary,
.model-policy a {
  color: #99354e;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.model-picker .model-policy details p {
  font-size: 13px;
  line-height: 1.65;
  margin-top: 6px;
}
.model-picker {
  text-align: left;
}
.model-picker h2 {
  padding-right: 24px;
}
.model-options {
  display: grid;
  gap: 10px;
}
.model-options button {
  display: flex;
  width: 100%;
  align-items: center;
  text-align: left;
  gap: 12px;
  border: 1.5px solid #e3d9d4;
  background: #fffefa;
  color: #392f3a;
  padding: 14px;
  border-radius: 18px;
  transition: background-color 0.2s;
}
.model-options button[aria-pressed='true'] {
  background: #fff1ed;
  border-color: #d8515a;
  box-shadow: 0 0 0 1px #d8515a;
}
.model-options button:disabled {
  cursor: default;
}
.model-options button:disabled:not([aria-pressed='true']) {
  opacity: 0.7;
}
.model-options svg,
.model-problem svg {
  flex-shrink: 0;
}
.model-body {
  display: block;
  line-height: 1.6;
  font-size: 16px;
  flex: 1;
}
.model-size {
  color: #8a4659;
  font-size: 12px;
  display: inline-block;
  font-weight: 700;
  margin-left: 7px;
}
.model-description {
  display: block;
  color: #635461;
  font-size: 13px;
}
.picked {
  color: #cc4658;
}
.model-picker .model-policy,
.model-problem,
.model-progress {
  font-size: 14px;
  line-height: 1.65;
  color: #665861;
  margin: 14px 0;
}
.model-problem {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  color: #9c2245;
}
.model-progress progress {
  display: block;
  width: 100%;
  height: 12px;
  accent-color: #db5261;
  margin: 7px 0 15px;
}
.practice-link {
  font-size: 14px;
  text-decoration: underline;
  text-underline-offset: 3px;
  color: #774254;
  background: none;
  border: 0;
  margin: 10px auto -9px;
  display: block;
  padding: 10px;
}
@media (max-width: 420px) {
  .model-options button {
    padding: 10px;
    gap: 8px;
  }
  .model-size {
    margin: 0 4px;
  }
  .model-body {
    font-size: 15px;
  }
}
</style>
