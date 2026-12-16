<script setup lang="ts">
import { ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, X, BriefcaseBusiness, Signal, Images } from 'lucide-vue-next'
import { cast } from '../../shared/data'
const p = defineProps<{ n: number; reduced: boolean }>()
const post = ref(-1)
watch(
  () => p.n,
  () => (post.value = -1),
)
</script>
<template>
  <section class="profile" :style="{ '--color': cast[n].color, '--tint': cast[n].tint }">
    <div class="portrait-frame">
      <div :class="'environment sc' + n" />
      <NpcStage :key="n" :n="n" :reduced="reduced" featured />
      <span class="personality">{{ cast[n].mbti }}</span>
    </div>
    <div class="profile-info">
      <h2>
        {{ cast[n].name }}
        <span>{{ cast[n].age }} 歲</span>
      </h2>
      <p class="subline">
        <BriefcaseBusiness />
        {{ cast[n].job }}
        <i />
        <Signal />
        難度 {{ cast[n].difficulty }} / 5
      </p>
      <p class="intro">{{ cast[n].intro }}</p>
      <div class="chips">
        <span v-for="tag in cast[n].hobbies" :key="tag">{{ tag }}</span>
      </div>
      <div class="post-title">
        <Images :size="17" />
        生活動態
      </div>
      <div class="post-row">
        <button v-for="(a, i) in cast[n].posts" :key="i" :aria-label="'看看' + a[0]" @click="post = i">
          <div class="post-photo" :style="{ backgroundPosition: i * 50 + '% ' + (n * 100) / 3 + '%' }" />
          <span>{{ a[0] }}</span>
        </button>
      </div>
    </div>
    <div v-if="post >= 0" class="post-focus" @keydown.esc.stop="post = -1" @click.self="post = -1">
      <div class="post-art">
        <div class="post-photo" :style="{ backgroundPosition: post * 50 + '% ' + (n * 100) / 3 + '%' }" />
        <button class="icon-btn close" aria-label="關閉生活動態" @click="post = -1"><X /></button>
        <section>
          <button class="icon-btn" aria-label="上一則" @click="post = (post + 2) % 3"><ChevronLeft /></button>
          <div>
            <b>{{ cast[n].posts[post][0] }}</b>
            <p>{{ cast[n].posts[post][1] }}</p>
          </div>
          <button class="icon-btn" aria-label="下一則" @click="post = (post + 1) % 3">
            <ChevronRight />
          </button>
        </section>
      </div>
    </div>
  </section>
</template>
