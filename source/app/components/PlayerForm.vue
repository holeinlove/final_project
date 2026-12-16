<script setup lang="ts">
import { ref } from 'vue'
import { ArrowLeft, ArrowRight, Check, UserRound, Shuffle } from 'lucide-vue-next'
import type { Player, Mode } from '../../shared/data'
const props = defineProps<{ player: Player; seconds: number; mode: Mode; cloud: string }>()
const emit = defineEmits<{ submit: [Player]; back: []; seconds: [number] }>()
const draft = ref({
  ...props.player,
  adult: props.mode === 'live' && props.cloud ? false : props.player.adult,
  hobbies: [...props.player.hobbies],
})
const nicknames = ['小晴', '阿澈', '小魚', '栗子', '小湯', '阿岑', '小橘', '凱凱']
const hobbies = [
  '電玩',
  '電影',
  '旅行',
  '攝影',
  '美食',
  '咖啡',
  '閱讀',
  '聽音樂',
  '看展',
  '散步',
  '看海',
  '漫畫',
]
function add(h: string) {
  const a = draft.value.hobbies
  if (a.includes(h)) a.splice(a.indexOf(h), 1)
  else if (a.length < 5) a.push(h)
}
function random() {
  const a = nicknames.filter((x) => x !== draft.value.nickname)
  draft.value.nickname = a[Math.floor(Math.random() * a.length)]
}
</script>
<template>
  <main class="page configure">
    <button class="back" @click="emit('back')">
      <ArrowLeft />
      回首頁
    </button>
    <div class="page-top">
      <div class="eyebrow">
        <UserRound />
        {{ mode === 'demo' ? '預設示範，不是即時 AI' : 'AI 自由聊天' }}
      </div>
      <h1>先認識一下你</h1>
    </div>
    <form
      class="paper form"
      @submit.prevent="
        draft.nickname.trim() && draft.adult && emit('submit', { ...draft, nickname: draft.nickname.trim() })
      "
    >
      <label>
        暱稱
        <small>使用虛構名字就好</small>
        <span class="nick">
          <input
            v-model="draft.nickname"
            aria-label="暱稱"
            placeholder="想讓對方怎麼稱呼你？"
            required
            maxlength="12"
            autocomplete="off"
          />
          <button aria-label="隨機暱稱" type="button" @click="random"><Shuffle :size="19" /></button>
        </span>
      </label>
      <fieldset>
        <legend>希望練習的對象</legend>
        <div class="seg full">
          <button
            v-for="v in ['男', '女', '皆可'] as const"
            :key="v"
            type="button"
            :aria-pressed="draft.prefer === v"
            @click="draft.prefer = v"
          >
            {{ v === '皆可' ? v : v + '生' }}
          </button>
        </div>
      </fieldset>
      <fieldset>
        <legend>
          我的興趣
          <small>選填，{{ draft.hobbies.length }} / 5</small>
        </legend>
        <div class="hobby-set">
          <button
            v-for="h in hobbies"
            :key="h"
            type="button"
            :aria-pressed="draft.hobbies.includes(h)"
            :disabled="draft.hobbies.length >= 5 && !draft.hobbies.includes(h)"
            @click="add(h)"
          >
            <Check v-if="draft.hobbies.includes(h)" :size="14" />
            {{ h }}
          </button>
        </div>
      </fieldset>
      <div class="double">
        <label>
          職業
          <small>選填</small>
          <input v-model.trim="draft.job" maxlength="25" placeholder="例如學生" />
        </label>
        <label>
          聊天風格
          <small>選填</small>
          <input v-model.trim="draft.style" maxlength="25" placeholder="例如慢熟、愛接梗" />
        </label>
      </div>
      <fieldset>
        <legend>
          秒讀秒回
          <small>限時挑戰</small>
        </legend>
        <div class="seg full">
          <button
            v-for="x in [30, 60, 0]"
            :key="x"
            type="button"
            :aria-pressed="seconds === x"
            @click="emit('seconds', x)"
          >
            {{ x ? x + ' 秒' : '關閉事件' }}
          </button>
        </div>
      </fieldset>
      <label class="check">
        <input v-model="draft.adult" data-testid="adult" type="checkbox" required />
        {{
          mode === 'live' && cloud
            ? '我已滿 18 歲，會使用虛構資料，並同意本局雲端處理方式。'
            : '我確認以成年角色進行這次練習'
        }}
      </label>
      <p class="note">
        {{
          mode === 'demo'
            ? '預設示範由規則回覆，開啟限時挑戰時會優先安排事件。'
            : cloud
              ? '對話會送至 ' + cloud + ' 產生回覆。'
              : '對話由本機模型處理。'
        }}請勿輸入真實個資。
      </p>
      <button
        class="btn primary full"
        :disabled="!draft.nickname.trim() || !draft.adult"
        type="submit"
        data-testid="find"
      >
        前往配對
        <ArrowRight />
      </button>
    </form>
  </main>
</template>
