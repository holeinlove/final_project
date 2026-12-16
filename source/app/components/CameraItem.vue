<script setup lang="ts">
defineProps<{ n: number }>()
</script>
<template>
  <g v-if="n === 0">
    <path
      d="M-61 -33L-36 -38L-20 -31H23L37 -38L58 -34Q85 -11 81 30Q74 50 58 37L34 15H-32L-52 36Q-78 50 -79 26Q-81 -2 -61 -33"
      fill="#212233"
      stroke="#171a28"
      stroke-width="4"
    />
    <path d="M-60 -28H58L46 -8H-50Z" fill="#42445d" />
    <path d="M-47 -28V-7M-57 -17H-36" stroke="#1d2030" stroke-width="6" />
    <circle
      v-for="s in [-1, 1]"
      :key="s"
      :cx="s * 25"
      cy="2"
      r="9"
      fill="#131726"
      stroke="#55556d"
      stroke-width="3"
    />
    <circle cx="47" cy="-22" r="4" fill="#fa867c" />
    <circle cx="57" cy="-13" r="4" fill="#8bbcf9" />
    <circle cx="39" cy="-13" r="4" fill="#ffde91" />
  </g>
  <g v-else>
    <rect x="-67" y="-48" width="26" height="12" rx="3" fill="#24212d" />
    <rect x="34" y="-50" width="22" height="16" rx="4" fill="#24212d" />
    <rect x="-73" y="-40" width="146" height="86" rx="7" fill="#27222b" />
    <path d="M-73 -36H-28L-20 -51H17L24 -38H73V-14H-73ZM-73 38H73V44H-73Z" fill="#ebd7b6" />
    <path d="M-73 -35L-35 -35L-48 -14H-73Z M35 -37H58L43 -15H22Z" fill="#fff5da" />
    <rect x="38" y="-32" width="24" height="13" rx="3" fill="#3d3a43" />
    <g v-if="n === 1">
      <circle cy="4" r="37" fill="#191923" stroke="#9d8a81" stroke-width="5" />
      <circle cy="4" r="28" fill="#353342" stroke="#756863" stroke-width="2" />
      <circle cy="4" r="20" fill="#191921" />
      <path d="M-19 -1Q-12 -18 2 -15L-7 -3Z" fill="#c1cddd" />
      <circle cx="8" cy="12" r="4" fill="#987fa6" />
    </g>
    <g v-else>
      <rect x="-50" y="-17" width="85" height="52" fill="#f6a774" />
      <circle cx="-19" cy="1" r="13" fill="#ffeeb9" />
      <path d="M-50 22L-6 8L15 22L35 16V35H-50Z" fill="#638494" />
      <path d="M-50 12H35V18H-50Z" fill="#a2bbc2" />
      <circle cx="49" cy="6" r="8" fill="#9c9385" />
    </g>
  </g>
</template>
