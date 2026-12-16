<script setup lang="ts">
import { ref, onBeforeUnmount, watch, computed } from 'vue'
import { ArrowLeft, Play, Pause, RotateCcw, ChevronRight, ChevronLeft, Clapperboard } from 'lucide-vue-next'
import { cast, names, poseNames, emotions, pose, type Mood } from '../../shared/data'
defineProps<{ reduced: boolean }>()
const emit = defineEmits<{ home: []; reduce: [boolean] }>()
const n = ref(0),
  idx = ref(0),
  intensity = ref(1),
  seq = ref(0),
  auto = ref(false),
  slow = ref(false)
const m = computed<Mood>(() => emotions[idx.value])
let timer = 0
function changeIntensity(value: number) {
  intensity.value = value
  seq.value++
}
function manualStep(d: number) {
  auto.value = false
  step(d)
}
function step(d: number) {
  const x = (n.value * 10 + idx.value + d + 40) % 40
  n.value = Math.floor(x / 10)
  idx.value = x % 10
  seq.value++
}
function choose(k: number, j: number) {
  auto.value = false
  n.value = k
  idx.value = j
  seq.value++
}
watch([auto, slow], ([v, slowPlay]) => {
  clearInterval(timer)
  if (v) timer = window.setInterval(() => step(1), slowPlay ? 2800 : 2050)
})
onBeforeUnmount(() => clearInterval(timer))
</script>
<template>
  <main class="page studio">
    <button class="back" @click="emit('home')">
      <ArrowLeft />
      回首頁
    </button>
    <div class="page-top">
      <div class="eyebrow">
        <Clapperboard />
        動畫預覽與測試
      </div>
      <h1>角色劇場</h1>
    </div>
    <section class="paper stage-grid">
      <div class="studio-scene">
        <div :class="'environment sc' + n" />
        <NpcStage :key="n" :n="n" :m="m" :intensity="intensity" :seq="seq" :reduced="reduced" :slow="slow" />
        <span class="scene-number">{{ String(n * 10 + idx + 1).padStart(2, '0') }} / 40</span>
        <button
          class="speed-toggle"
          :aria-pressed="slow"
          :disabled="reduced"
          @click="slow = !slow"
          data-testid="slow"
        >
          <span>0.5×</span>
          慢放
        </button>
        <div class="reaction">
          <button aria-label="上一個動作" @click="manualStep(-1)">
            <ChevronLeft />
          </button>
          <div>
            <b>{{ cast[n].name }} · {{ names[m] }}</b>
            <p>{{ poseNames[m][n] }}</p>
          </div>
          <button aria-label="下一個動作" @click="manualStep(1)">
            <ChevronRight />
          </button>
        </div>
      </div>
      <div class="studio-controls">
        <div class="actor-tabs">
          <button
            v-for="(c, i) in cast"
            :key="i"
            :data-actor="i"
            :aria-pressed="n === i"
            @click="choose(i, idx)"
          >
            <div class="avatar" :style="{ background: c.tint }"><NpcStage avatar :n="i" /></div>
            {{ c.name }}
          </button>
        </div>
        <div class="between">
          <b>情緒與動作</b>
          <small>{{ pose(n, m) }}</small>
        </div>
        <div class="mood-tabs">
          <button
            v-for="(e, j) in emotions"
            :key="e"
            :data-mood="e"
            :aria-pressed="idx === j"
            @click="choose(n, j)"
          >
            {{ names[e] }}
          </button>
        </div>
        <div class="between">
          <b>動作幅度</b>
          <div class="seg">
            <button
              v-for="(x, j) in ['輕微', '自然', '明顯']"
              :key="x"
              :aria-pressed="intensity === j"
              @click="changeIntensity(j)"
            >
              {{ x }}
            </button>
          </div>
        </div>
        <label class="check">
          <input type="checkbox" :checked="reduced" @change="emit('reduce', !reduced)" />
          減少動態，僅顯示表情和姿勢
        </label>
        <div class="row-actions">
          <button class="btn light" @click="manualStep(0)">
            <RotateCcw />
            重播
          </button>
          <button class="btn primary" @click="auto = !auto">
            <Pause v-if="auto" />
            <Play v-else />
            {{ auto ? '暫停' : '連續預覽' }}
          </button>
        </div>
      </div>
    </section>
  </main>
</template>
<style scoped>
.speed-toggle {
  position: absolute;
  z-index: 2;
  top: 16px;
  right: 16px;
  display: flex;
  gap: 6px;
  align-items: center;
  background: #fffcf7eb;
  border: 1px solid #ffffffdd;
  border-radius: 40px;
  padding: 6px 13px;
  font-weight: 800;
  font-size: 13px;
  color: var(--ink);
  box-shadow: 0 2px 12px #4f375312;
}
.speed-toggle span {
  font-size: 14px;
  font-weight: 900;
}
.speed-toggle:hover {
  background: white;
}
.speed-toggle[aria-pressed='true'] {
  color: white;
  background: #553950;
  border-color: #553950;
}
.speed-toggle:disabled {
  opacity: 0.54;
  cursor: default;
}
@media (prefers-reduced-motion: reduce) {
  .speed-toggle {
    display: none;
  }
}
@media (max-width: 740px) {
  .speed-toggle {
    top: 10px;
    right: 10px;
    padding: 4px 10px;
    font-size: 12px;
  }
}
</style>
