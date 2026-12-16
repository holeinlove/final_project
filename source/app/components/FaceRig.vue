<script setup lang="ts">
import { computed } from 'vue'
import type { Mood } from '../../shared/data'
const props = defineProps<{
  n: number
  m: Mood
  blink: number
  look: number
  move: number
  progress: number
  from: Mood
  swing: number
}>()
const girl = computed(() => props.n > 1)
const ink = computed(() => ['#252037', '#2b202b', '#54282a', '#3e2330'][props.n])
const hair = computed(() => ['#27263b', '#272129', '#874332', '#48292c'][props.n])
const hi = computed(() => ['#413d54', '#4a373b', '#ad5940', '#693b36'][props.n])
const edge = computed(() => ['#565269', '#59454c', '#c57150', '#805044'][props.n])
const complexion = computed(() => ['#ffd0ac', '#f6b790', '#ffceb1', '#ffdabd'][props.n])
const shadow = computed(() => ['#ec997d', '#da886b', '#f19980', '#f2a489'][props.n])
const shape = computed(
  () =>
    [
      'M-78 -41 Q-78 22 -64 53 L-31 84 Q-4 104 15 93 L54 65 Q67 55 70 37 L80 -55 0 -94Z',
      'M-80 -52 L-70 15 -59 55  -18 91 Q-4 101 8 95 L54 66 Q63 58 65 48 L80 -55 11 -91Z',
      'M-75 -36 Q-76 20 -63 49 Q-57 68 -12 90 Q-2 96 12 90 Q56 66 62 50 Q73 22 75 -47 L-8 -87Z',
      'M-71 -46 Q-76 21 -62 51 Q-51 72 -13 91 Q-1 99 10 93 Q54 69 61 49 L74 -46 -8 -94Z',
    ][props.n],
)
// 鏡像兩眼，共用表情參數，眉心與眼尾獨立控制
const curve = (value: number) => {
  const x = Math.min(1, Math.max(0, value))
  return x * x * (3 - 2 * x)
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const arrive = computed(() => curve(props.progress / 0.53))
const brow: Record<Mood, number[]> = {
  neutral: [0, 0, 0],
  happy: [-3, -2, 0],
  excited: [-9, -7, 0],
  shy: [-4, 3, 0],
  affection: [-3, 2, 0],
  confused: [2, -3, 9],
  sad: [-6, 6, 0],
  doubtful: [2, -1, -8],
  annoyed: [6, -3, 2],
  angry: [10, -6, 0],
}
const expression = computed(() =>
  brow[props.m].map((value, i) => mix(brow[props.from][i], value, arrive.value)),
)
const gaze = (m: Mood) =>
  ['shy', 'sad'].includes(m) ? 3 : m === 'excited' ? -2 : m === 'neutral' && props.n !== 3 ? 1.5 : 0
const gazeY = computed(() => mix(gaze(props.from), gaze(props.m), arrive.value))
const smileEyes = (m: Mood) => (m === 'happy' && props.n !== 0) || (m === 'shy' && props.n === 2)
const squint = computed(() =>
  mix(Number(smileEyes(props.from)), Number(smileEyes(props.m)), curve(props.progress / 0.37)),
)
const closed = computed(() => squint.value > 0.91)
const blush = (m: Mood) => (m === 'shy' ? 0.68 : m === 'affection' ? 0.52 : girl.value ? 0.3 : 0.16)
const warmth = computed(() => mix(blush(props.from), blush(props.m), curve(props.progress / 0.85)))
const jaw = computed(() => {
  const y = props.m === 'happy' || props.m === 'excited' ? 0.24 : props.m === 'confused' ? 0.42 : 0.64
  const start = props.m === 'neutral' && props.from === 'neutral' ? 1 : y
  return (
    mix(start, 1, curve((props.progress - 0.08) / 0.52)) +
    (props.m === 'excited' ? 0.1 * Math.sin(Math.PI * props.progress) : 0)
  )
})
const op = computed(() =>
  Math.max(
    0.055,
    (1 - props.blink) *
      (1 - squint.value) *
      (1 - 0.067 * Math.sin(props.progress * Math.PI * 2)) *
      (props.m === 'excited'
        ? 1.23
        : props.m === 'annoyed'
          ? 0.51
          : props.m === 'sad'
            ? 0.58
            : props.m === 'affection'
              ? 0.85
              : props.m === 'angry'
                ? 0.76
                : 1),
  ),
)
const mouths: Record<Mood, string> = {
  neutral: 'M-17 56 Q-3 61 16 54 Q3 64 -17 56',
  happy: 'M-25 51 Q-4 61 24 49 Q4 86 -18 63 Z',
  excited: 'M-23 49 Q-2 55 22 48 Q17 76 0 76 Q-18 75 -23 49',
  shy: 'M-16 56 Q0 64 17 53 Q1 70 -16 56',
  affection: 'M-21 53 Q0 63 22 51 Q1 72 -21 53',
  confused: 'M-8 60 A8 9 0 1 0 8 60 A8 9 0 1 0 -8 60',
  sad: 'M-14 62 Q0 52 14 62 Q-2 57 -14 62',
  doubtful: 'M-14 58 Q-1 59 5 55 L17 55 Q-1 61 -14 58',
  annoyed: 'M-16 59 L17 57 L9 55 Z',
  angry: 'M-20 61 Q0 49 19 61 Q0 55 -20 61',
}
const mouth = computed(() =>
  props.m === 'neutral'
    ? props.n === 0
      ? 'M-15 57 L4 57 15 55 Q-1 61 -15 57'
      : props.n === 1
        ? 'M-22 52 Q-6 61 20 52 Q3 69 -22 52'
        : mouths.neutral
    : props.m === 'happy' && props.n === 3
      ? mouths.affection
      : mouths[props.m],
)
</script>
<template>
  <g class="head">
    <path
      v-if="n < 2"
      :fill="hair"
      d="M-70 61Q-75 26 -99 -5 Q-90 -5 -93 -31 C-107 -86 -50 -103 -15 -104 C73 -112 103 -65 90 -6 L74 53 61 22 -49 14Z"
    />
    <g v-for="s in [-1, 1]" :key="'ear' + s" :transform="'scale(' + s + ' 1)'">
      <path d="M63 15 Q79 -9 89 4 Q96 20 74 40 Q66 46 61 35Z" :fill="complexion" />
      <path d="M74 31Q84 29 85 10Q81 7 73 19L79 17Z" :fill="shadow" />
      <circle v-if="n === 1" cx="75" cy="34" r="3.6" fill="#fff3db" />
      <path
        v-if="n === 1 && s === 1"
        :transform="'rotate(' + -swing * 4 + ' 75 34)'"
        d="M76 35C99 62 62 62 71 42"
        stroke="#f7dcb4"
        fill="none"
        stroke-width="3"
      />
    </g>
    <path :d="shape" :fill="complexion" />
    <path
      d="M-67 29 Q-64 58 -37 70 L-11 88 Q-3 94 8 90 L45 67 Q60 57 68 25 Q62 57 55 61 L12 92 Q2 99 -10 94 L-52 65 Q-67 51 -67 29"
      :fill="shadow"
      opacity=".66"
    />
    <path
      v-if="n === 0"
      :fill="shadow"
      d="M-73 1 L-27 -20 -12 -6 -21 -35 5 3 1 -36 29 -27 33 -45 72 -12 76 -57 -44 -71Z"
    />
    <path
      v-else-if="n === 1 || n === 2"
      :fill="shadow"
      d="M-74 18L-48 -10Q-9 -24 -12 -64L25 -62L51 -15 73 -1 72 -66 -22 -85 -65 -65Z"
      opacity=".8"
    />
    <path
      v-else
      :fill="shadow"
      d="M-68 10 L-36 -54 -35 -16 -28 -50 -9 -9 -8 -29 12 -10 11 -49 44 -16 74 10 68 -64 -7 -77 -61 -70Z"
      opacity=".8"
    />
    <g
      v-for="s in [-1, 1]"
      :key="'eye' + s"
      :transform="
        'scale(' + s + ' 1) translate(' + (n === 0 ? 33 : 34) + ' ' + (n === 3 ? 6 : n === 1 ? 3 : 5) + ')'
      "
    >
      <path d="M-16 20 Q1 11 30 15 L22 31 -9 30Z" fill="#ef7f78" :opacity="warmth" />
      <path
        v-if="m === 'shy' || m === 'affection'"
        d="M1 21l-3 5m10-5-3 5m10-5-3 5m10-5-3 5"
        :opacity="arrive"
        stroke="#e45f65"
        stroke-width="1.9"
        stroke-linecap="round"
      />
      <g :transform="'translate(0 ' + expression[2] * s + ')'">
        <path
          :d="
            'M-21 ' +
            (-21 + expression[0]) +
            ' Q 5 ' +
            (-32 + expression[1]) +
            ' 26 ' +
            (-17 + expression[1]) +
            ' Q5 ' +
            (-28 + expression[1]) +
            ' -19 ' +
            (-15 + expression[0]) +
            'Z'
          "
          :fill="ink"
          :stroke="ink"
          :stroke-width="girl ? 0.6 : 2"
          stroke-linejoin="round"
        />
      </g>
      <path
        v-if="closed"
        :d="n === 2 ? 'M-17 3 Q-3 -16 22 0 L28 -4 M19 -1L21 -7' : 'M-17 3 Q2 -15 20 1'"
        fill="none"
        :stroke="ink"
        stroke-width="4.2"
        stroke-linecap="round"
      />
      <g
        v-else
        :transform="
          'scale(' +
          (n === 2 ? 1.06 : n === 0 ? 0.94 : 1) +
          ' ' +
          op * (n === 1 ? 0.81 : n === 0 ? 0.83 : n === 3 ? 0.98 : 1.09) +
          ')'
        "
      >
        <path d="M-18 4Q-1 -17 20 -4Q15 13 -8 9Z" fill="#fff8ea" />
        <path d="M-16 3 Q-1 -15 21 -4L17 0Q-4 -6 -16 3" :fill="shadow" />
        <g :transform="'translate(' + (-1 + look * s) + ' ' + gazeY + ')'">
          <ellipse cy="1" :rx="girl ? 9.5 : 8" :ry="girl ? 9.5 : 8.6" :fill="ink" />
          <path d="M-7 2 Q0 8 7 2 Q5 12 -4 8Z" :fill="['#74748e', '#a36440', '#c37c49', '#ae6851'][n]" />
          <circle :cx="-3.6 * s" cy="-2" :r="girl ? 3 : 2.4" fill="white" />
          <circle v-if="girl || m === 'excited'" :cx="4 * s" cy="5" r="1.45" fill="#fff6d9" />
        </g>
        <path
          :d="
            m === 'angry'
              ? 'M-20 3Q1 -4 26 -10L19 -3Q2 -1 -20 5Z'
              : 'M-20 5Q-6 -15 18 -7L25 -11L20 -3Q0 -13 -20 5Z'
          "
          :fill="ink"
          :stroke="ink"
          stroke-linejoin="round"
          :stroke-width="girl ? 2.1 : 1.5"
        />
        <path
          d="M-17 -3 Q-1 -18 18 -11 M10 10L17 7"
          fill="none"
          :stroke="ink"
          stroke-width="1.5"
          opacity=".54"
        />
        <path v-if="girl" d="M16 -5L18 -12 19 -6 27 -8 22 -4 26 -3 17 0" :fill="ink" />
        <path v-if="n === 0" d="M-3 13L11 12 3 15Z" fill="#a35551" opacity=".5" />
      </g>
    </g>
    <path d="M-4 8 L-3 32 8 36 -2 39 -10 34Z" :fill="shadow" />
    <path d="M1 19 L8 33 -2 30Z" fill="#fff0d2" />
    <path d="M-7 36 l5 2 4 -1" fill="none" stroke="#9c5243" stroke-width="1.5" stroke-linecap="round" />
    <g class="mouth" :transform="'translate(0 56) scale(1 ' + jaw + ') translate(0 -56)'">
      <path
        v-if="girl && m !== 'confused'"
        d="M-16 57 L-3 53 2 54 7 53 16 57 Q4 72 -16 57"
        fill="#da6864"
        opacity=".56"
      />
      <path
        :d="mouth"
        :stroke="girl ? '#8c3736' : '#713534'"
        :fill="m === 'excited' || m === 'happy' ? '#882f39' : '#994848'"
        stroke-width="2.3"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
      <path
        v-if="m === 'excited' || (m === 'happy' && n !== 3)"
        d="M-18 52 Q0 57 18 51 L14 56 Q-4 62 -15 56Z"
        fill="#fff9e9"
      />
      <path v-if="m === 'excited'" d="M-10 70 Q-1 63 10 70Q2 79 -10 70" fill="#fa8580" />
      <path v-if="m !== 'excited' && m !== 'happy'" d="M-7 68 L6 67 -2 70Z" :fill="shadow" />
    </g>
    <circle v-if="n === 2" cx="45" cy="22" r="1.6" fill="#683431" />
    <g
      v-if="n === 0"
      :transform="'translate(0 ' + -move * 3 + ')'"
      fill="none"
      stroke="#201d2c"
      stroke-width="5"
    >
      <path d="M-68 -9L-86 -14 M68 -9L86 -14 M-9 4Q0 0 9 4" />
      <g v-for="s in [-1, 1]" :key="s" :transform="'scale(' + s + ' 1)'">
        <path
          d="M10 -7Q26 -14 62 -12Q69 -12 67 1L63 18Q61 24 54 25L24 25Q14 24 12 17L8 0Q7 -5 10 -7Z"
          fill="#72829b"
          fill-opacity=".09"
        />
        <path d="M49 -8L35 21H29L43 -8Z" stroke="none" fill="#fff" opacity=".23" />
      </g>
    </g>
    <g v-if="n === 0">
      <path
        :fill="hair"
        d="M-81 18Q-87 6 -95 1L-94 -16Q-105 -12 -111 -25Q-105 -22 -102 -33L-96 -61L-104 -56Q-97 -76 -72 -83L-85 -88Q-61 -88 -37 -112L-14 -106Q5 -122 28 -110L47 -112L71 -89L88 -85L85 -81Q108 -70 108 -47L100 -55Q99 -30 112 -32L99 -21Q104 -9 87 -4L78 -7L69 20L65 -21Q43 -28 28 -56Q38 -28 33 -14L10 -57Q1 -34 14 -11L19 -9Q-14 -12 -19 -52Q-25 -29 -14 -17L-30 -25L-32 -49Q-41 -19 -69 -10L-66 14L-74 3Z"
      />
      <path
        :fill="hi"
        d="M-94 -38L-73 -79 -42 -93 -56 -74 -36 -87Q-49 -47 -77 -36L-66 -52Z M-35 -63Q-16 -106 5 -96L-10 -79Q-14 -53 0 -32L-22 -58 -19 -79Z M2 -89Q28 -114 54 -81L43 -84 73 -46 50 -61 60 -49 34 -68 22 -83 31 -61Z M61 -83L89 -68 97 -45 81 -61 84 -49Z"
      />
      <path
        :fill="edge"
        d="M-68 -68L-59 -77 -62 -70 -46 -80 -56 -66ZM-30 -81L-20 -88 -25 -74 -34 -68ZM20 -87L32 -86 41 -78 29 -80 29 -75Z"
      />
      <path
        d="M-78 -77Q-49 -121 -12 -108Q-1 -130 24 -117M15 -102Q40 -129 64 -98M-102 -28Q-121 -63 -78 -78M57 -90Q113 -81 101 -32"
        fill="none"
        :stroke="hair"
        stroke-width="3"
      />
    </g>
    <g v-if="n === 1">
      <path
        :fill="hair"
        d="M-73 22L-90 -4 -94 -23 -108 -21Q-98 -36 -104 -49L-98 -72Q-114 -65 -119 -79Q-106 -74 -86 -95Q-58 -114 -33 -110L-42 -117Q-14 -122 11 -102Q52 -125 78 -96L94 -83L91 -79Q112 -61 107 -46L101 -53Q111 -15 95 -6L86 -2 78 -15 70 19 58 -19Q26 -36 17 -73Q-12 -73 -23 -51Q-17 -65 -9 -70Q-28 -30 -62 -20L-45 -36Q-81 -17 -73 22Z"
      />
      <path
        :fill="hi"
        d="M-101 -68L-72 -96 -47 -101 -66 -87Q-24 -112 6 -88L-27 -91 -58 -69 -51 -80Z M-88 -45L-68 -58 -78 -44Q-32 -90 -1 -82L-59 -39 -52 -52Z M19 -87Q64 -117 90 -64L62 -85 73 -69Q46 -83 32 -75Z M38 -65L59 -57 52 -69 84 -42 79 -58Q96 -46 94 -20L78 -36 83 -29Z"
      />
      <path
        :fill="edge"
        d="M-68 -86L-40 -101 -28 -100 -49 -90 -43 -96Z M26 -86L41 -95 53 -94 46 -89 62 -89 54 -85Z"
      />
      <path
        :stroke="hair"
        d="M-94 -15Q-123 -66 -83 -85M-83 -87Q-35 -133 11 -100Q44 -125 80 -96M-15 -86Q-48 -34 -69 -25M20 -83Q19 -43 47 -26M86 -82Q123 -54 99 -19"
        fill="none"
        stroke-width="3"
      />
      <path :fill="hair" d="M15 -87Q-9 -63 -4 -24Q-23 -59 2 -87Z M31 -79Q46 -20 70 -10Q37 -18 31 -79" />
    </g>
    <g v-if="n === 2">
      <path
        :fill="hair"
        d="M-70 5 Q-111 -16 -91 -59 Q-72 -105 -31 -113 Q14 -125 31 -98 Q62 -104 83 -71 Q116 -23 82 16 Q75 2 66 -17 Q55 -59 30 -66 Q-4 -63 -32 -22 L-24 -41Q-51 -12 -74 -13Z"
      />
      <path
        :fill="hi"
        d="M-91 -39Q-80 -98 -20 -106Q10 -108 22 -88Q-20 -95 -45 -63L-38 -81Z M-76 -22Q-36 -82 14 -80Q-9 -78 -46 -38L-41 -55Z M34 -87Q64 -97 83 -52L66 -71 74 -47Q54 -79 39 -72Z"
      />
      <path
        :fill="edge"
        d="M-73 -69L-45 -97 -18 -99 -36 -90 -29 -91 -47 -82 -45 -88Z M47 -86L60 -85 72 -70 59 -78Z"
      />
      <path
        :stroke="hair"
        d="M-102 -14Q-100 -104 -23 -115Q18 -120 28 -94 M23 -84Q68 -134 96 -23 M-77 0Q-42 -31 -4 -63"
        fill="none"
        stroke-width="3"
      />
    </g>
    <g v-if="n === 3">
      <path
        :fill="hair"
        d="M-80 18Q-107 -65 -62 -93 Q-22 -119 -3 -106 Q40 -126 79 -71Q104 -31 81 17L68 -1 53 -26 66 -14Q23 -48 17 -75Q25 -32 40 -25Q19 -28 1 -70Q0 -39 15 -17Q-8 -27 -12 -69Q-32 -32 -18 -12Q-36 -25 -28 -54Q-50 -13 -67 -9L-67 22Z"
      />
      <path
        :fill="hi"
        d="M-90 -18L-82 -67 -56 -89 -28 -96 -53 -80 -39 -87 -67 -49 -59 -70Z M-5 -91Q25 -119 69 -72L46 -82 77 -39 47 -64 52 -51Q13 -89 5 -77Z M-52 -48L-31 -83 -24 -81 -31 -69 -23 -73Z"
      />
      <path :fill="edge" d="M-70 -61L-51 -79 -55 -69 -63 -60Z M15 -91L29 -95 54 -78 38 -84 41 -78Z" />
      <path
        :stroke="hair"
        stroke-width="2.5"
        fill="none"
        d="M-5 -102Q-35 -110 -63 -85Q-105 -57 -92 3M-8 -88 Q-17 -10 24 -12 M-65 -33Q-84 -1 -68 60M1 -94Q63 -117 94 -32"
      />
    </g>
    <g v-for="s in girl ? [-1, 1] : []" :key="s" :transform="'scale(' + s + ' 1)'">
      <path d="M75 35v10" stroke-width="3.5" stroke="#ca8441" />
      <circle cx="75" cy="46" :r="n === 2 ? 7 : 4" fill="#ffe3ac" />
      <circle cx="73" cy="44" :r="n === 2 ? 5 : 3" fill="#fffced" />
    </g>
  </g>
</template>
