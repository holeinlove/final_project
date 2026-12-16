<script setup lang="ts">
import { computed, ref, shallowRef, watch, onUpdated, onMounted, onBeforeUnmount } from 'vue'
import { pose, poseNames, cast, names, type Mood } from '../../shared/data'
const p = withDefaults(
  defineProps<{
    n: number
    m?: Mood
    gesture?: string | null
    intensity?: number
    seq?: number
    reduced?: boolean
    avatar?: boolean
    featured?: boolean
    still?: boolean
    paused?: boolean
    slow?: boolean
  }>(),
  { m: 'neutral', intensity: 1, seq: 0 },
)
const skin = computed(() => ['#ffd0ac', '#f6b790', '#ffceb1', '#ffdabd'][p.n])
const shade = computed(() => ['#df987c', '#cf7c60', '#e3977e', '#edab8a'][p.n])
const act = computed(() => pose(p.n, p.m, p.gesture))
const phase = ref(1),
  blink = ref(0),
  systemReduce = ref(false)
let frame = 0,
  timer = 0,
  t0 = 0,
  media: MediaQueryList
const off = computed(() => p.reduced || systemReduce.value || p.still || p.avatar || p.paused)
function run() {
  cancelAnimationFrame(frame)
  clearTimeout(timer)
  blink.value = 0
  if (off.value) {
    phase.value = 1
    return
  }
  t0 = performance.now()
  const tMax = ([710, 640, 580, 790][p.n] + (p.intensity - 1) * 50) * (p.slow ? 2 : 1)
  function tick(time: number) {
    phase.value = Math.min(1, Math.max(0, (time - t0) / tMax))
    if (phase.value < 1) frame = requestAnimationFrame(tick)
    else timer = window.setTimeout(wink, 1900 + Math.random() * 1700)
  }
  tick(t0)
}
function wink() {
  if (off.value) return
  const t = performance.now()
  const update = (now: number) => {
    const r = Math.min(1, (now - t) / 158)
    blink.value = Math.sin(Math.PI * r)
    if (r < 1) frame = requestAnimationFrame(update)
    else {
      blink.value = 0
      timer = window.setTimeout(
        p.m === 'neutral' && (p.n === 0 || p.n === 2)
          ? () => {
              origin.value = undefined
              fromMood.value = 'neutral'
              run()
            }
          : wink,
        2900 + Math.random() * 2100,
      )
    }
  }
  frame = requestAnimationFrame(update)
}
function change() {
  systemReduce.value = media.matches
  run()
}
onMounted(() => {
  media = matchMedia('(prefers-reduced-motion: reduce)')
  media.addEventListener('change', change)
  change()
})
const fromMood = ref<Mood>('neutral')
watch(
  () => [p.seq, p.n, p.m, p.reduced, p.gesture, p.intensity, p.paused, p.slow] as const,
  (current, last) => {
    const transition = current[1] === last[1] && current[2] !== last[2] && !off.value
    fromMood.value = transition ? last[2] : 'neutral'
    origin.value = transition ? painted : undefined
    run()
  },
)
onBeforeUnmount(() => {
  media?.removeEventListener('change', change)
  cancelAnimationFrame(frame)
  clearTimeout(timer)
})
// World-space targets for the two elbows and wrists. The forearm and upper sleeve
// rotate separately, keeping the palm on the prop throughout its motion.
const target = computed(() => {
  const { n, m } = p
  const t = phase.value
  const amp = [0.54, 1, 1.24][p.intensity] || 1
  const k = Math.sin(t * Math.PI) * amp
  const f = t * t * (3 - 2 * t)
  const a = f + 0.36 * k
  const ease = (from: number, to: number) => from + (to - from) * a
  const touch = off.value ? 1 : Math.pow(Math.sin(t * Math.PI), 0.68)
  const move = m === 'neutral' ? touch : a
  let tilt = [-4, 5, 6, -4][n],
    look = 0,
    dx = 0,
    dy = 0,
    scale = 1,
    turn = 0,
    y = 0
  let left = [175, 454, 72, 472, 12],
    right = [331, 551, 397, 470, -35]
  let lk = 'phone',
    rk = 'rest',
    prop = false,
    cx = 246,
    cy = 462,
    rot = 5
  if (n === 1) {
    left = [159, 406, 84, 448, 10]
    cy = 500
    prop = true
    right = [332, 570, 397, 489, -32]
  }
  if (n === 2) {
    left = [294, 508, 86, 477, 85]
    right = [346, 399, 377, 488, 7]
    lk = 'rest'
    rk = 'phone'
  }
  if (n === 3) {
    left = [205, 458, 86, 476, 6]
    lk = 'cup'
    right = [296, 472, 390, 484, -68]
  }
  function hand(side: number, kind: string, d: number[], b = a) {
    if (side === -1) {
      if (kind !== 'keep') lk = kind
      left = left.map((x, i) => x + (d[i] - x) * b)
    } else {
      rk = kind
      right = right.map((x, i) => x + (d[i] - x) * b)
    }
  }
  function hold(x: number, h: number, r: number, small = false) {
    prop = true
    cx = x
    cy = h
    rot = r
    const z = small ? 56 : 64
    lk = 'grip'
    rk = 'grip'
    left = [cx - z - 1, cy + 39 - r, 82, cy + 59, 7]
    right = [cx + z + 1, cy + 39 + r, 397, cy + 56, -8]
  }
  if (n === 0 && (m === 'happy' || m === 'affection' || m === 'excited' || p.featured)) {
    hold(234, 455 - 5 * k, m === 'happy' ? -5 : 0, true)
  }
  if (m === 'neutral') {
    if (n === 0 && !p.featured) {
      look = -2
      dy = 2
      hand(1, 'touch', [349, 235, 402, 395, -8], move)
      if (move < 0.28) rk = 'rest'
    }
    if (n === 1) {
      dy = 3
      turn = -1
      left[1] -= 11 * k
    }
    if (n === 2 && !p.featured) {
      hand(-1, 'hair', [122, 205, 82, 377, 14], move)
      if (move < 0.28) lk = 'rest'
      look = 3
    }
    if (n === 3) {
      tilt = -5 - 3 * k
      left[1] -= 9 * k
      right[1] -= 9 * k
    }
  }
  if (m === 'happy') {
    dy = k * (n === 2 ? -10 : 14)
    turn = k * [1, -3, 4, 1][n]
    tilt += k * 5
    y = -6 * k
    if (n === 1) left[1] -= 16 * k
    if (n === 2) {
      right[1] -= 22 * k
      right[4] = 10 * k
    }
    if (n === 3) {
      left[1] -= 5 * k
      dx = -5 * k
    }
  }
  if (m === 'excited') {
    scale = 1 + 0.045 * a
    dy = -4 * k
    tilt = 4 * k - 2
    y = -(n === 2 ? 23 : 7) * k
    if (n === 0) {
      hand(1, 'wave', [364, 355, 402, 465, 23])
      cx -= 24 * a
      cy += 16 * a
      left[0] -= 24 * a
      left[1] += 16 * a
      rot = -9 * a
      dx = -8 * a
    }
    if (n === 1 || n === 3) hold(n === 1 ? 243 : 227, ease(466, n === 1 ? 382 : 370), n === 1 ? -6 : 3)
    if (n === 2) {
      hand(-1, 'rest', [203, 381, 107, 461, 27])
      hand(1, 'rest', [272, 374, 367, 461, -14])
    }
  }
  if (m === 'shy') {
    tilt = [-10, 8, 12, 8][n] * a
    look = [-5, 5, 2, -4][n] * a
    dy = 9 * a
    turn = 2 * k
    if (n < 2) {
      hand(1, 'hair', n === 0 ? [313, 277, 409, 357, -40] : [352, 167, 411, 317, -9])
      if (n === 1) {
        look *= k
        cy += 26 * a
      }
    }
    if (n === 2) {
      hand(-1, 'cover', [182, 238, 118, 393, 48])
      right[1] += 63 * a
    }
    if (n === 3) {
      hand(1, 'hair', [355, 239, 390, 411, -9])
      left[1] += 18 * a
    }
  }
  if (m === 'affection') {
    scale += 0.04 * a
    dy = 9 * k - 4 * a
    tilt = [-2, -6, -4, 7][n] * a
    dx = 6 * k
    turn = n === 3 ? -1.3 : 0
    if (n === 0) hold(238, ease(451, 586), -4, true)
    if (n === 1) {
      cy = 498 + 55 * a
      left[1] += 90 * a
    }
    if (n === 2) {
      right[1] += 67 * a
      hand(-1, 'touch', [202, 371, 99, 474, 21])
    }
    if (n === 3) {
      y = 7 * a
      left[1] += 22 * a
      right[1] += 22 * a
    }
  }
  if (m === 'confused') {
    tilt = [10, -13, -14, 9][n] * a
    dx = [-5, 5, 3, -7][n] * a
    look = -3 * a
    if (n === 0) hand(1, 'touch', [354, 247, 398, 396, -6])
    if (n === 1) left[4] = 18 * a
    if (n === 2) {
      right[4] = 17 * a
      right[1] -= 18 * a
    }
  }
  if (m === 'sad') {
    y = 9 * a
    dy = 11 * a
    tilt = 7 * a
    look = -3 * a
    scale = 1 - 0.018 * a
    if (n === 0 || n === 1) left[1] += 66 * a
    if (n === 2) {
      right[1] += 93 * a
      left[1] += 8 * a
    }
    if (n === 3) {
      left[1] -= 38 * a
      right[1] -= 43 * a
      right[0] -= 21 * a
      right[4] = -31
    }
  }
  if (m === 'doubtful') {
    tilt = [-7, -6, 7, -5][n] * a
    look = [5, -3, -5, 1][n] * a
    dy = 4 * a
    if (n === 0) left[1] += 110 * a
    if (n === 2) {
      right[0] -= 27 * a
      right[1] += 54 * a
      left[1] -= 6 * a
    }
  }
  if (act.value === 'think') hand(1, 'chin', [277, 299, 366, 456, -9])
  if (act.value === 'tilt_head' && m === 'doubtful') tilt = 12 * a
  if (m === 'annoyed' || m === 'angry') {
    look = m === 'annoyed' ? [6, 0, -6, 2][n] * a : 0
    tilt = m === 'annoyed' ? -4 * a : 0
    turn = m === 'annoyed' ? -1.7 * a : 0
    if (n === 3 || n === 1) scale = 1 - 0.03 * a
    if (n === 0 || n === 1) {
      left[1] += 112 * a
      right[1] -= 18 * a
    }
    if (n === 0 && m === 'annoyed') {
      left[0] += 63 * a
      hand(1, 'rest', [193, 493, 389, 496, -73])
    }
    if (n === 2) {
      right[1] += 52 * a
      left[1] -= 16 * a
    }
    if (act.value === 'stop_hand')
      hand(n === 2 ? -1 : 1, 'stop', n === 2 ? [123, 364, 104, 464, -11] : [360, 356, 405, 463, 8])
  }
  const arm = (vec: number[], kind: string, s: number) => ({
    wx: vec[0],
    wy: vec[1],
    ex: vec[2],
    ey: vec[3],
    angle: vec[4],
    kind,
    s,
  })
  return {
    tilt,
    dy,
    dx,
    scale,
    look,
    turn,
    y,
    prop,
    cx,
    cy,
    rot,
    move: m === 'neutral' || m === 'confused' ? move : 0,
    // Secondary motion decays before the body comes to rest.
    sway: Math.sin(t * Math.PI * 2) * (1 - t) * amp * (m === 'excited' ? 3.2 : 1.5),
    arms: [arm(left, lk, -1), arm(right, rk, 1)],
    wink: blink.value || (m === 'confused' && n === 2 && t < 0.4 ? Math.sin((t / 0.4) * Math.PI) : 0),
  }
})
// Blend a new reaction from the pose that was actually visible. A replay starts
// from neutral. Props with a two-handed grip stay attached to their wrists.
type Pose = typeof target.value
let painted: Pose | undefined
const origin = shallowRef<Pose>()
const v = computed(() => {
  const b = target.value,
    a = origin.value
  if (!a || phase.value >= 0.44 || off.value) return b
  const t = phase.value / 0.44
  const mix = (x: number, y: number) => x + (y - x) * t * t * (3 - 2 * t)
  const out = { ...b }
  for (const k of ['tilt', 'dy', 'dx', 'scale', 'look', 'turn', 'y', 'move', 'sway'] as const)
    out[k] = mix(a[k], b[k])
  if (a.prop && b.prop) for (const k of ['cx', 'cy', 'rot'] as const) out[k] = mix(a[k], b[k])
  out.arms = b.arms.map((arm, i) => {
    const old = a.arms[i]
    if (arm.kind === 'grip' && !a.prop) return arm
    return {
      ...arm,
      wx: mix(old.wx, arm.wx),
      wy: mix(old.wy, arm.wy),
      ex: mix(old.ex, arm.ex),
      ey: mix(old.ey, arm.ey),
      angle: mix(old.angle, arm.angle),
    }
  })
  return out
})
onUpdated(() => {
  painted = v.value
})
</script>
<template>
  <svg
    :viewBox="avatar ? '105 15 270 270' : '0 0 480 600'"
    class="npc-stage"
    :data-npc="n"
    :data-emotion="m"
    :data-action="act"
    :aria-label="cast[n].name + '，' + names[m] + '，' + poseNames[m][n]"
    role="img"
  >
    <g :class="{ breathe: !off }" style="transform-origin: 240px 580px">
      <g
        :transform="
          'translate(240 ' +
          (528 + v.y) +
          ') rotate(' +
          v.turn +
          ') scale(' +
          v.scale +
          ') translate(-240 -528)'
        "
      >
        <Locks :n="n" back :transform="'rotate(' + v.sway * 0.6 + ' 240 170)'" />
        <Wardrobe :n="n" :skin="skin" :shade="shade" />
        <Locks :n="n" :transform="'rotate(' + v.sway + ' 240 170)'" />
        <HandRig
          v-if="n === 0 && m === 'shy' && !avatar"
          v-bind="v.arms[1]"
          :n="n"
          :skin="skin"
          :shade="shade"
        />
        <g :transform="'translate(' + (240 + v.dx) + ' ' + (149 + v.dy) + ') rotate(' + v.tilt + ' 0 72)'">
          <FaceRig
            :n="n"
            :m="m"
            :blink="v.wink"
            :look="v.look"
            :move="v.move"
            :progress="phase"
            :from="fromMood"
            :swing="v.sway"
          />
        </g>
        <template v-if="!avatar">
          <g
            v-if="v.prop && n === 1 && m !== 'excited'"
            :transform="'translate(' + v.cx + ' ' + v.cy + ') rotate(' + v.rot + ')'"
          >
            <CameraItem :n="n" />
          </g>
          <HandRig
            v-for="arm in n === 0 && m === 'shy' ? v.arms.slice(0, 1) : v.arms"
            :key="arm.s"
            v-bind="arm"
            :n="n"
            :skin="skin"
            :shade="shade"
          />
          <g
            v-if="v.prop && (n !== 1 || m === 'excited')"
            :transform="'translate(' + v.cx + ' ' + v.cy + ') rotate(' + v.rot + ')'"
          >
            <CameraItem :n="n" />
            <g v-for="s in [-1, 1]" :key="s" :transform="'scale(' + s + ' 1)'">
              <path
                v-if="(n !== 1 || m === 'excited') && !(n === 0 && s === 1 && m === 'excited')"
                d="M57 29L65 12L49 10Q42 6 47 1L64 3L49 -4Q44 -10 51 -13L67 -8L53 -16Q50 -25 61 -23L79 -15L84 10L74 26Z"
                :fill="skin"
                :stroke="shade"
                stroke-width="1.6"
              />
            </g>
          </g>
        </template>
      </g>
    </g>
  </svg>
</template>
<style scoped>
.npc-stage {
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
  overflow: hidden;
}
.breathe {
  animation: breathe 4.4s ease-in-out infinite;
}
@keyframes breathe {
  50% {
    transform: scaleY(1.009) translateY(-1px);
  }
}
</style>
