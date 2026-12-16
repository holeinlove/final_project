<script setup lang="ts">
import { displayModel } from '../../shared/cloud'
import { computed, ref } from 'vue'
import {
  ArrowRight,
  RotateCcw,
  ChevronDown,
  House,
  MessagesSquare,
  TrendingUp,
  Goal,
  Heart,
  Download,
} from 'lucide-vue-next'
import { dimensions, signed, endings, cast, type Report, type Mode, type Options } from '../../shared/data'
const props = defineProps<{
  report: Report
  n: number
  mode: Mode
  options: Options
  model: string
  reduced: boolean
}>()
defineEmits<{ pair: []; again: []; home: [] }>()
const usedModels = computed(
  () =>
    [...new Set(props.report.logs.map((l) => displayModel(l.modelId)).filter(Boolean))].join(' / ') ||
    props.model,
)
const skills = computed(() => dimensions(props.report.logs))
const ups = computed(() =>
  props.report.logs
    .filter((l) => l.content > 0)
    .sort((a, b) => b.content - a.content)
    .slice(0, 3),
)
const downs = computed(() =>
  props.report.logs
    .filter((l) => l.content <= 0 && l.alt)
    .sort((a, b) => a.content - b.content)
    .slice(0, 3),
)
const eventTotal = computed(() => props.report.logs.reduce((a, l) => a + l.event, props.report.extra))
const open = ref<number[]>(props.report.logs.map((l) => l.turn))
const next = computed(
  () =>
    downs.value[0]?.alt ||
    [
      '從一款他提過的遊戲開始，分享一次自己的經驗。',
      '用具體照片開頭，聊聊你在那一刻的想法。',
      '觀察穿搭或市集裡的小細節，再說說自己喜歡的原因。',
      '聊聊各自安排獨處的方式，再交換生活故事。',
    ][props.n],
)
function toggle(j: number) {
  open.value = open.value.includes(j) ? open.value.filter((k) => k !== j) : [...open.value, j]
}
function save() {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            mode: props.mode,
            model: usedModels.value,
            character: cast[props.n].name,
            options: props.options,
            skills: skills.value,
            ...props.report,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    ),
  )
  a.download = 'Heartline-' + cast[props.n].name + '-對話紀錄.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
</script>
<template>
  <main class="page results">
    <div class="page-top">
      <div class="eyebrow">
        <MessagesSquare />
        {{ mode === 'live' ? usedModels : '預設示範，不是即時 AI' }}
      </div>
      <h1>與{{ cast[n].name }}的聊天回顧</h1>
    </div>
    <section class="result-summary paper">
      <div class="summary-art">
        <div :class="'environment sc' + n" />
        <NpcStage
          :reduced="reduced"
          :n="n"
          :m="report.finish === 'win' ? 'happy' : report.logs.at(-1)?.emotion || 'neutral'"
        />
      </div>
      <div class="final-score">
        <b>
          <Heart :size="18" fill="currentColor" />
          {{ endings[report.finish] }}
        </b>
        <p>
          攻略指數
          <strong data-testid="result">{{ report.score }}</strong>
          / 100
        </p>
        <div>{{ report.turn }} / 12 回合 · 目標 80 分</div>
        <small>
          秒讀秒回 {{ options.seconds ? options.seconds + ' 秒' : '已關閉'
          }}{{ options.force ? '（示範觸發）' : '' }} · 事件淨分 {{ signed(eventTotal) }}
        </small>
      </div>
      <div class="result-actions">
        <button class="btn primary" data-testid="again" @click="$emit('again')">
          <RotateCcw />
          再聊一次
        </button>
        <button class="btn light" data-testid="new" @click="$emit('pair')">
          換個對象
          <ArrowRight />
        </button>
      </div>
    </section>
    <section class="report-mid">
      <article class="paper">
        <h2>
          <TrendingUp />
          六維聊天能力
        </h2>
        <div v-for="s in skills" :key="s.name" class="skill">
          <b>{{ s.name }}</b>
          <strong>{{ s.value === null ? 'N/A' : s.value }}</strong>
          <small>
            {{ !s.count ? '尚未充分評估' : s.count === 1 ? '僅 1 筆，樣本少' : s.count + ' 筆觀察' }}
          </small>
          <div v-if="s.value !== null" class="score-bar"><div :style="{ width: s.value + '%' }" /></div>
        </div>
        <p class="note">
          以有觀察到的行為平均換算，速度分不計入能力。分數只適用於本局，無法推測真人的感情或意願。
        </p>
      </article>
      <article class="paper coaching">
        <h2>
          <Goal />
          聊天教練
        </h2>
        <b>值得保留</b>
        <p v-for="l in ups" :key="l.turn">
          第 {{ l.turn }} 回合「{{ l.evidence.slice(0, 24) }}{{ l.evidence.length > 24 ? '…' : '' }}」{{
            l.reason.split('（')[0]
          }}
        </p>
        <p v-if="!ups.length">目前還沒有足夠的正向互動可供分析。</p>
        <b>還能再試試</b>
        <p v-for="l in downs" :key="l.turn">
          第 {{ l.turn }} 回合「{{ l.evidence.slice(0, 24) }}」{{ l.reason.split('（')[0] }}
        </p>
        <p v-if="!downs.length">這局沒有明確需要改寫的片段，可以換一種情境再練習。</p>
        <b>下次練習</b>
        <p>{{ next }}</p>
      </article>
    </section>
    <section class="paper replay">
      <div class="between">
        <h2>
          <MessagesSquare />
          逐句回放
        </h2>
        <button class="nav-link" @click="save">
          <Download />
          下載紀錄
        </button>
      </div>
      <p v-if="report.opening.length" class="note">開場 · {{ report.opening.join('／') }}</p>
      <p v-if="!report.turn" class="note">尚未完成任何回合，這次沒有可分析的對話。</p>
      <div v-for="l in report.logs" :key="l.turn" class="turn-row">
        <button class="between" :aria-expanded="open.includes(l.turn)" @click="toggle(l.turn)">
          <span class="turn-number">{{ String(l.turn).padStart(2, '0') }}</span>
          <strong>{{ l.tag }}</strong>
          <small v-if="l.responseSource">
            {{
              l.responseSource === 'AI'
                ? displayModel(l.modelId) || 'AI 回覆'
                : '規則處理 · ' + l.responseSource
            }}
          </small>
          <span class="points">{{ signed(l.delta) }} → {{ l.score }} 分</span>
          <ChevronDown :size="18" />
        </button>
        <div v-if="open.includes(l.turn)" class="turn-details">
          <p>
            <b>我</b>
            {{ l.text }}
          </p>
          <p>
            <b>{{ cast[n].name }}</b>
            {{ l.messages.join('\n') }}
          </p>
          <div class="review">
            <small>內容 {{ signed(l.content) }} · 事件 {{ signed(l.event) }} {{ l.eventName }}</small>
            <p>{{ l.reason }}</p>
            <div>
              <strong>{{ l.alt ? '試試這樣說' : '這句可保留' }}</strong>
              {{ l.alt }}
            </div>
          </div>
        </div>
      </div>
      <div class="review" v-if="report.extra">
        秒讀秒回已超時，結束時結算一次 {{ signed(report.extra) }} 分。
      </div>
    </section>
    <button class="back home-again" @click="$emit('home')">
      <House />
      回首頁
    </button>
  </main>
</template>
