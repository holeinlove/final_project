<script setup lang="ts">
import { computed } from 'vue'
const p = defineProps<{
  n: number
  s: number
  wx: number
  wy: number
  ex: number
  ey: number
  skin: string
  shade: string
  kind: string
  angle: number
}>()
const tones = [
  ['#515d79', '#383f58', '#6b7a96'],
  ['#57583b', '#393930', '#747851'],
  ['#ffead5', '#e8b9a8', '#fff4e6'],
  ['#91ac91', '#698b71', '#b2c29c'],
]
const size = computed(() => (p.n < 2 ? 1 : 0.83))
const shoulder = computed(() => [240 + p.s * [131, 139, 113, 121][p.n], p.n === 1 ? 326 : 329])
const len = (x: number, y: number) => Math.sqrt(x * x + y * y)
const upper = computed(() => len(p.ex - shoulder.value[0], p.ey - shoulder.value[1]))
const lower = computed(() => len(p.wx - p.ex, p.wy - p.ey))
const ang = (x: number, y: number) => (Math.atan2(-x, y) * 180) / Math.PI
const trans = (x: number, y: number, dx: number, dy: number, sy: number) =>
  'translate(' + x + ' ' + y + ') rotate(' + ang(dx, dy) + ') scale(' + size.value + ' ' + sy + ')'
const palm = computed(() => p.kind === 'stop' || p.kind === 'wave')
</script>
<template>
  <g>
    <g :transform="trans(shoulder[0], shoulder[1], ex - shoulder[0], ey - shoulder[1], upper / 161)">
      <path
        d="M-38 -1 Q-30 -61 18 -39 Q41 -28 39 24 L48 104 L42 109 L53 149 Q51 194 2 202 Q-44 197 -47 160L-42 91L-49 80Z"
        :fill="tones[n][0]"
      />
      <path d="M-38 14L-28 -22L-27 81L-44 85M20 23L42 104L17 71L21 92L-3 47Z" :fill="tones[n][2]" />
      <path
        d="M27 39L38 98L43 114L44 154L-11 114L17 125L-17 73L27 106Z M-40 91L-31 135L26 183L-37 175L-46 153Z"
        :fill="tones[n][1]"
      />
      <g v-if="n === 2">
        <path
          v-for="i in 6"
          :key="i"
          :d="'M' + (i * 10 - 34) + ' -20q-10 72 0 140'"
          stroke="#d39177"
          stroke-width="1.4"
          opacity=".34"
          fill="none"
        />
        <path d="M-4 67L-23 48L-19 68L-1 77L21 52L2 55Z" fill="#8e9260" />
        <g v-for="i in 5" :key="i" :transform="'rotate(' + i * 72 + ' 0 37)'">
          <ellipse cx="0" cy="27" rx="11" ry="13" fill="#de7b7b" />
        </g>
        <circle cx="0" cy="37" r="13" fill="#b8545f" />
        <path d="M-11 32L2 24L11 34L0 41L3 31Z" fill="#f2ad92" />
      </g>
    </g>
    <g :transform="trans(ex, ey, wx - ex, wy - ey, lower / 165)">
      <path
        d="M-42 -9Q-22 -61 22 -39Q48 -27 44 13L39 96L32 129L23 141L-25 142L-37 118L-47 40Z"
        :fill="tones[n][0]"
      />
      <path
        d="M-36 8L34 68L15 63L36 95L7 91L-22 56L4 74Z M-40 23L-29 89L-3 129L-36 119Z"
        :fill="tones[n][1]"
      />
      <path d="M-19 -10L39 9L32 67L-5 18L16 27Z" :fill="tones[n][2]" />
      <path v-if="n === 1" d="M-28 71L21 121L-3 113L29 132L-35 127Z" fill="#393930" />
      <path
        v-for="i in n >= 2 ? 6 : 0"
        :key="i"
        :d="'M' + (i * 11 - 37) + ' 4l2 118'"
        stroke="#93654d"
        stroke-width="1.3"
        opacity=".24"
      />
      <path d="M-18 128L-18 165Q-6 187 16 166L18 132Z" :fill="skin" />
      <path d="M-32 118Q0 132 33 117L28 159Q-3 168 -29 158Z" :fill="n < 2 ? tones[n][1] : tones[n][0]" />
      <path
        v-for="i in 10"
        :key="i"
        :d="'M' + (i * 5 - 28) + ' 128v29'"
        :stroke="n < 2 ? tones[n][0] : tones[n][1]"
        stroke-width="2"
        opacity=".68"
      />
    </g>
    <g
      :transform="
        'translate(' + wx + ' ' + wy + ') rotate(' + angle + ') scale(' + -s * size + ' ' + size + ')'
      "
    >
      <template v-if="palm">
        <path
          d="M-17 6L-25 -32L-34 -63Q-35 -74 -27 -70L-16 -45L-20 -81Q-18 -91 -11 -84L-6 -50L-3 -93Q2 -101 7 -91L7 -50L15 -85Q21 -94 25 -81L19 -35L36 -50Q44 -53 43 -43L27 -18L14 5Q-1 14 -17 6Z"
          :fill="skin"
          :stroke="shade"
          stroke-width="1.4"
          stroke-linejoin="round"
        />
        <path d="M-16 -35Q-2 -30 15 -41Q1 -32 8 -10L3 -29Z M-14 2L12 0L-18 -7Z" :fill="shade" />
      </template>
      <template v-else-if="['touch', 'hair', 'cover', 'chin'].includes(kind)">
        <path
          d="M-16 5L-21 -28L-18 -50L-11 -65Q-9 -70 -5 -67L-1 -75Q2 -78 6 -75L14 -81Q21 -83 19 -75L11 -51L31 -81Q37 -86 40 -78L20 -37L32 -42Q40 -42 36 -33L18 -12L13 6Q-2 9 -16 5Z"
          :fill="skin"
          :stroke="shade"
          stroke-width="1.6"
        />
        <path
          d="M-16 -34L-5 -67L-11 -38 M-8 -35L8 -74L-2 -43 M4 -41L17 -67L11 -48M-15 0L15 -10L8 4Z"
          :fill="shade"
        />
      </template>
      <template v-else-if="kind === 'phone' || kind === 'cup'">
        <path d="M-15 3Q-42 -27 -25 -70L31 -52L23 -14L12 8Z" :fill="shade" />
        <g v-if="kind === 'phone'">
          <rect
            x="-24"
            y="-108"
            width="60"
            height="108"
            rx="10"
            :fill="['#212539', '#313039', '#c35372', '#44625f'][n]"
          />
          <rect
            x="-21"
            y="-108"
            width="58"
            height="104"
            rx="9"
            :fill="['#404969', '#575563', '#fb9ba5', '#adcbbb'][n]"
          />
          <rect x="-15" y="-103" width="25" height="28" rx="6" :fill="n === 2 ? '#f67e93' : '#25212c'" />
          <circle
            v-for="i in 3"
            :key="i"
            :cx="i === 2 ? 4 : -8"
            :cy="i === 2 ? -89 : i === 3 ? -82 : -96"
            r="5"
            fill="#1c1e2b"
            stroke="#888899"
            stroke-width="1.2"
          />
          <g v-if="n === 2" transform="translate(11 -55)">
            <circle r="13" fill="#fbdbb9" />
            <path d="M-6 0Q-9 -9 0 -5Q8 -10 7 0L0 6Z" fill="#c64963" />
          </g>
        </g>
        <g v-else>
          <path d="M-24 -94L53 -94L43 -4H-13Z" fill="#eed5bb" stroke="#af835d" stroke-width="1.6" />
          <path d="M-20 -66L51 -66L45 -21H-16Z" fill="#d49460" />
          <path d="M-7 -66L20 -66L25 -21H-14Z" fill="#ecb883" />
          <path d="M-26 -98L-19 -109H48L56 -98V-88H-26Z" fill="#f9edd4" stroke="#bb926c" stroke-width="2" />
          <path d="M-26 -98H56M-22 -87H54" stroke="#d5ae88" stroke-width="3" />
          <ellipse cx="23" cy="-45" rx="8" ry="11" transform="rotate(38 23 -45)" fill="#79483b" />
          <path d="M28 -54L19 -35" stroke="#fbcd8f" stroke-width="2" />
        </g>
        <path
          d="M-16 7Q-37 -19 -31 -49L-17 -70L9 -72Q20 -70 13 -62L-6 -58L-12 -50L15 -55Q26 -53 21 -45L-9 -37L16 -40Q23 -36 19 -30L-8 -23L12 -26Q21 -23 13 -17L-1 -11L13 0L10 8Z"
          :fill="skin"
          :stroke="shade"
          stroke-width="1.6"
        />
      </template>
      <template v-else-if="kind !== 'grip'">
        <path
          d="M-15 6L-28 -25L-25 -48L-11 -63L19 -60Q26 -57 22 -49L15 -44L24 -38L19 -15L13 4Z"
          :fill="skin"
        />
        <path
          d="M-11 -48L16 -48M-13 -37L17 -36M-11 -25L16 -25"
          :stroke="shade"
          stroke-linecap="round"
          stroke-width="3"
        />
      </template>
    </g>
  </g>
</template>
