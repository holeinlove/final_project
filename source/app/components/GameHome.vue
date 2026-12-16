<script setup lang="ts">
import { ref } from 'vue'
import {
  ArrowRight,
  Play,
  Clapperboard,
  Sparkle,
  Gamepad2,
  Camera,
  Flower2,
  Coffee,
  ShieldCheck,
  Cpu,
} from 'lucide-vue-next'
import { cast, type Mood } from '../../shared/data'
defineProps<{ available: boolean; provider: string; ready: boolean; reduced: boolean }>()
const emit = defineEmits<{ begin: ['demo' | 'live']; show: [number]; studio: [] }>()
const active = ref(-1)
const web = typeof location !== 'undefined' && /^https?:$/.test(location.protocol)
const classroom = web && typeof location !== 'undefined' && !location.hostname.endsWith('.chatgpt.site')
const icons = [Gamepad2, Camera, Flower2, Coffee]
const mood: Mood[] = ['neutral', 'neutral', 'neutral', 'neutral']
const hover: Mood[] = ['excited', 'excited', 'shy', 'happy']
</script>
<template>
  <main class="home">
    <div class="home-intro">
      <div class="kicker">
        <span />
        {{
          provider === 'offline'
            ? web
              ? '戀愛對話遊戲 · 網頁版'
              : '戀愛對話遊戲 · 離線版'
            : 'AI 戀愛對話遊戲'
        }}
        <span />
      </div>
      <h1>
        線上聊天模擬
        <span>
          攻略傳
          <svg viewBox="0 0 205 12" aria-hidden="true">
            <path d="M2 10Q82 -7 202 6Q209 12 188 10Q100 4 3 12Z" fill="#ffad90" />
          </svg>
        </span>
        <svg aria-hidden="true" class="rays" viewBox="0 0 55 56">
          <path
            d="M9 28L14 4M24 35L43 15M30 49L52 46"
            stroke="#fb7964"
            stroke-width="7"
            stroke-linecap="round"
            fill="none"
          />
        </svg>
      </h1>
      <p>
        遇見四種個性，用
        <b>12</b>
        回合聊出你的心動故事。
      </p>
    </div>
    <section class="cast-grid" aria-label="認識角色">
      <svg class="float-heart" viewBox="0 0 120 130" fill="none" aria-hidden="true">
        <path
          d="M13 124Q5 99 36 85Q76 65 60 34C40 5 6 48 79 66C113 23 76 9 63 36"
          stroke="#f38a8c"
          stroke-width="4"
          stroke-linecap="round"
          stroke-dasharray="7 8"
        />
        <path d="M77 62C24 44 44 21 54 24Q62 25 64 34C88 4 110 40 77 62" fill="#ff7a85" />
      </svg>
      <button
        v-for="(c, n) in cast"
        :key="n"
        class="portrait-card"
        :aria-label="'查看' + c.name + '的檔案'"
        :style="{
          '--color': c.color,
          '--tint': c.tint,
          '--angle': [-6, -2, 2, 6][n] + 'deg',
          '--lift': n === 0 || n === 3 ? '6%' : '-2%',
        }"
        @mouseenter="active = n"
        @mouseleave="active = -1"
        @focus="active = n"
        @blur="active = -1"
        @click="emit('show', n)"
      >
        <div class="print">
          <div :class="'environment sc' + n"></div>
          <NpcStage :n="n" :m="active === n ? hover[n] : mood[n]" :reduced="reduced" featured />
        </div>
        <div class="caption">
          <component :is="icons[n]" :size="21" />
          <strong>{{ c.name }}</strong>
          <small>{{ c.age }}</small>
          <i>{{ c.mbti }}</i>
        </div>
      </button>
      <Sparkle class="float-star" fill="#ffbf45" stroke-width="0" />
      <Sparkle class="float-star star2" fill="#ffbf45" stroke-width="0" />
    </section>
    <div class="home-bottom">
      <div class="row-actions">
        <button
          v-if="provider !== 'offline'"
          class="btn primary hero-btn"
          data-testid="live"
          :disabled="!ready"
          @click="emit('begin', 'live')"
        >
          {{ provider === 'web' ? '即時 AI 聊天' : '開始遊戲' }}
          <ArrowRight :size="22" />
        </button>
        <button
          class="btn hero-btn"
          :class="provider === 'offline' ? 'primary' : 'light'"
          data-testid="demo"
          @click="emit('begin', 'demo')"
        >
          <Play :size="17" fill="currentColor" />
          {{ provider === 'offline' ? '開始遊戲' : provider === 'web' ? '規則練習' : '示範模式' }}
        </button>
        <button v-if="provider === 'offline'" class="btn light hero-btn" @click="emit('studio')">
          <Clapperboard :size="18" />
          角色劇場
        </button>
      </div>
      <div class="assurance">
        <ShieldCheck :size="15" />
        {{ provider === 'offline' ? '虛構成年角色' : 'AI 虛構成年角色' }}
        <span>·</span>
        <template v-if="!ready">確認連線中</template>
        <template v-else-if="provider === 'web'">免登入 · 自選聊天模式</template>
        <template v-else-if="available">
          <Cpu :size="15" />
          {{ provider === 'local' ? '本機 AI 已就緒' : 'Groq AI 已就緒' }}
        </template>
        <template v-else-if="provider === 'offline'">情境規則回覆，未連接即時 AI</template>
        <template v-else>未連接 AI，可玩規則示範</template>
      </div>
    </div>
    <footer
      v-if="(provider === 'offline' || provider === 'web') && classroom"
      class="course-links"
      aria-label="專案文件"
    >
      <a href="./Heartline.html" download="Heartline.html">下載遊戲</a>
      <a href="./downloads.html">下載中心</a>
      <a href="./Heartline-conversation.html">對話紀錄</a>
      <a href="./Heartline-spec.md">完整規格</a>
      <a href="https://github.com/holeinlove/final_project" rel="noopener noreferrer">GitHub</a>
    </footer>
  </main>
</template>
<style scoped>
.course-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 5px 22px;
  margin: 18px auto 0;
  max-width: 100%;
  font-size: 14px;
}
.course-links a {
  color: #724d61;
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-color: #dbc2cc;
  padding: 4px 1px;
}
.course-links a:hover,
.course-links a:focus-visible {
  color: #a8274a;
  text-decoration-color: currentColor;
}
@media (max-width: 740px) {
  .course-links {
    gap: 3px 13px;
    margin-top: 13px;
    font-size: 13px;
  }
}
</style>
