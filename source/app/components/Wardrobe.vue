<script setup lang="ts">
defineProps<{ n: number; skin: string; shade: string }>()
</script>
<template>
  <g>
    <path v-if="n === 0" d="M152 237L321 241 347 329 125 326Z" fill="#303348" />
    <path
      :fill="skin"
      d="M210 200L208 249Q205 266 160 276L110 303L197 390H314L370 296L292 267Q273 259 272 236L271 200Z"
    />
    <path
      :fill="shade"
      d="M210 202H271L272 242L233 277L221 255L210 248Z M172 280L217 295L225 306 M263 301L302 275L270 287"
    />
    <path d="M143 534H336L358 644H114Z" :fill="['#25283d', '#302b30', '#cea6a0', '#ae895f'][n]" />
    <g v-if="n === 0">
      <path d="M97 302L173 265Q232 308 305 263L387 305L373 565L108 582Z" fill="#28283c" />
      <path d="M166 285L243 344L219 406L191 362M328 448L216 514L306 498L271 540L339 531" fill="#3a394f" />
      <path
        d="M90 291L157 263L205 319L221 419L188 594L98 594L106 539L82 505L107 380Z M384 290L318 256L281 326L264 446L292 592L385 592L370 541L392 524L366 380Z"
        fill="#454f69"
      />
      <path
        d="M102 366L159 416L131 337L203 412L181 326L110 276Z M190 449L112 484L136 435 M283 342L318 314L347 448L298 414L291 482L272 452Z M318 457L370 516L310 502"
        fill="#5d6a86"
      />
      <path
        d="M110 365L153 469L121 443L102 529L79 462M199 464L179 554L111 552M353 371L350 455L310 404L372 552L390 422M272 432L353 557L287 551"
        fill="#35384f"
      />
      <path
        d="M99 313Q75 262 106 253L123 228L177 227L196 257L180 266L212 330L142 289Z M370 319Q403 279 361 249L345 227L289 229L281 251L298 264L274 328L327 284Z"
        fill="#67738d"
      />
      <path
        d="M117 248L178 238L191 253L165 252L208 323Z M291 238L347 247L306 257L278 320L292 256"
        fill="#35394f"
      />
      <path d="M93 271L155 280L180 307L116 290ZM312 282L388 271L346 289L289 318Z" fill="#7d89a0" />
      <path d="M100 552L187 554L187 591L94 591Z M289 551L377 550L386 593L296 593Z" fill="#393e57" />
      <path
        d="M168 296L212 338L218 425L186 596 M318 287L275 337L268 423L295 596"
        stroke="#d2c7bc"
        stroke-width="5"
        stroke-dasharray="4 1"
        fill="none"
      />
      <path d="M161 289L157 393 M323 287L327 397" stroke="#eee7da" stroke-width="6" stroke-linecap="round" />
      <path d="M157 385v17M327 390v17" stroke="#f6c68f" stroke-width="7" />
    </g>
    <g v-if="n === 1">
      <path
        d="M87 314L175 257Q185 287 242 286Q293 281 300 253L389 298L355 532L323 574L138 582L107 531Z"
        fill="#fff4df"
      />
      <path
        d="M166 302L249 358L208 300L274 331L234 299L333 296L252 412L205 377 M326 473L199 532L270 518L193 555L328 538"
        fill="#e9cdbb"
      />
      <path d="M176 246Q245 393 292 245" stroke="#705e53" stroke-width="6" fill="none" />
      <path
        d="M176 246Q245 393 292 245"
        stroke="#ffefc9"
        stroke-width="4.4"
        stroke-dasharray="5 4"
        fill="none"
      />
      <path
        d="M62 302L160 252L197 281L202 390L181 618L75 626L102 537L70 479L100 390Z M312 266L383 281L415 312L367 424L397 518L362 611L319 564L306 483L308 328Z"
        fill="#56593c"
      />
      <path
        d="M72 304L126 278L180 331L140 324L184 452L118 411Z M327 307L376 287L368 388L353 345L352 441L314 403Z M93 476L159 542L115 526L170 581L85 591"
        fill="#74754a"
      />
      <path
        d="M97 322L117 398L164 485L144 474L170 513L89 453M175 345L193 376L184 528L155 386 M355 327L323 430L377 471L333 450L384 564L401 412"
        fill="#393b30"
      />
      <path
        d="M113 299L145 231L182 219L208 334L156 287Z M284 222L329 229L366 297L318 276L284 317L297 270Z"
        fill="#393631"
      />
      <path d="M116 286L147 231L182 219L157 248L152 267 M296 222L329 229L354 275L320 248Z" fill="#7d694c" />
      <path d="M353 264L382 275L247 537L218 515Z" fill="#2a2729" />
      <path d="M311 344L342 359L328 385L297 370Z" stroke="#ffd9ac" stroke-width="4" fill="none" />
      <g v-for="y in [364, 432, 500, 568]" :key="y">
        <circle :cx="196 - (y - 311) * 0.07" :cy="y" r="6.8" fill="#272735" />
        <circle :cx="195 - (y - 311) * 0.07" :cy="y - 1" r="5.7" fill="#c8ab84" />
      </g>
    </g>
    <g v-if="n === 2">
      <path d="M155 525L117 618H362L326 525Z" fill="#edc2b6" />
      <path
        v-for="x in [148, 181, 214, 247, 280, 313]"
        :key="x"
        :d="'M' + x + ' 538l' + (x - 231) * 0.35 + ' 80h12Z'"
        fill="#b58380"
      />
      <path
        d="M116 297L161 267L181 319Q235 337 301 318L315 265L368 299L354 407L322 488L332 536Q240 557 144 535L157 485L120 404Z"
        fill="#ffecd4"
      />
      <path
        d="M126 325L170 390L151 340L181 391L207 450L237 466L303 438L327 348L354 355L331 461L303 485L323 521L147 517L175 503L146 451"
        fill="#f1ccb8"
      />
      <path d="M165 421L233 449L292 438L262 477L298 469L247 495L172 474Z" fill="#e5b6a6" />
      <path
        v-for="x in 16"
        :key="x"
        :d="'M' + (158 + x * 9.6) + ' 334q' + (x - 8) * 3 + ' 85 0 175v28'"
        stroke="#c48c74"
        opacity=".32"
        fill="none"
        stroke-width="1.5"
      />
      <path
        d="M163 276L181 319Q235 337 301 318L313 276"
        stroke="#edbaa6"
        stroke-width="7"
        stroke-dasharray="2 3"
        fill="none"
      />
      <path d="M188 262Q240 351 290 262" stroke="#b87a37" stroke-width="2" fill="none" />
      <circle cx="240" cy="303" r="7" fill="#d58e40" />
      <circle cx="238" cy="301" r="4" fill="#fffbc9" />
      <path d="M334 271Q268 419 149 583" stroke="#97384c" stroke-width="13" fill="none" />
      <path d="M340 271Q274 419 155 583" stroke="#d4787f" stroke-width="3" fill="none" />
      <path d="M91 529L178 538L164 620H58Z" fill="#a23753" />
      <path d="M91 529L178 538L157 579L69 570Z" fill="#c55667" />
      <path d="M110 561L130 563L124 584L105 582Z" fill="#efb959" />
      <path d="M167 504L182 515L168 537L152 526Z" stroke="#ffc773" stroke-width="4" fill="none" />
    </g>
    <g v-if="n === 3">
      <path d="M145 532L114 620H370L337 532Z" fill="#c7a377" />
      <path d="M188 548L167 622H185M252 549L249 619L262 620M284 547L315 618H339" fill="#9e7650" />
      <path d="M105 308L183 265L248 328L290 258L358 290L336 550H132Z" fill="#fff4e3" />
      <path
        d="M168 270L219 346L232 317L254 341L296 295L280 316L319 303L298 274 M148 387L216 500L276 482L229 520L168 543"
        fill="#e5c6ac"
      />
      <path
        d="M198 233L247 326L207 295L178 328L172 267Z M278 234L248 327L290 293L315 314L302 261Z"
        fill="#fffaf0"
      />
      <path d="M245 330V535" stroke="#ddc2a8" stroke-width="2" />
      <circle v-for="y in [351, 401, 451, 501]" :key="y" cx="253" :cy="y" r="4" fill="#d5b896" />
      <path d="M150 531H334V551H150Z" fill="#624338" />
      <rect x="218" y="528" width="46" height="27" rx="4" fill="none" stroke="#e8b363" stroke-width="5" />
      <path
        d="M86 317L119 291L170 262L206 475L184 610L92 610L119 465Z M310 267L385 310L364 430L388 601H319L294 455Z"
        fill="#8daa91"
      />
      <path
        d="M110 355L179 467L134 441L178 533L110 507M313 376L339 320L339 477L367 423L353 537L315 510"
        fill="#668671"
      />
      <path
        d="M155 275L176 267L208 475L190 615H168L187 470Z M301 262L319 268L311 456L341 608H314L289 456Z"
        fill="#bac6a2"
      />
      <path d="M142 282L85 545" stroke="#c89f7c" stroke-width="25" />
      <path d="M142 282L85 545" stroke="#f6dfbc" stroke-width="19" />
      <path d="M26 497L141 503L158 619H31Z" fill="#f6e4c9" />
      <path d="M26 497L58 551L67 615H21Z" fill="#d6b794" />
      <path d="M84 600L110 549L109 567L127 555L110 580L84 601L82 564L94 578Z" fill="#829174" />
      <circle
        v-for="y in [390, 471, 552]"
        :key="y"
        :cx="302 + Math.abs(y - 430) * 0.16"
        :cy="y"
        r="6"
        fill="#79533c"
      />
    </g>
  </g>
</template>
