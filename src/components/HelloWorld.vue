<script setup>
import { ref } from 'vue'
import heroImg from '../assets/hero.png'
import viteLogo from '../assets/vite.svg'
import vueLogo from '../assets/vue.svg'
import { m } from '../lib/messages.js'

const count = ref(0)
</script>

<template>
  <section id="center">
    <div class="hero">
      <img :src="heroImg" class="base" width="170" height="179" alt="" />
      <img :src="vueLogo" class="framework" :alt="m.mobile_helloworld_vue_logo_1r5w4()" />
      <img :src="viteLogo" class="vite" :alt="m.mobile_helloworld_vite_logo_j19ym()" />
    </div>
    <div>
      <h1>{{ m.mobile_helloworld_pour_commencer_qgq2p() }}</h1>
      <p>{{ m.mobile_helloworld_edit_src_app_vue_and_1rq02() }}</code></p>
    </div>
    <button type="button" class="counter" @click="count++">
      {{ m.mobile_helloworld_count_is_bvuva() }} {{ count }}
    </button>
  </section>

  <div class="ticks"></div>

  <section id="next-steps">
    <div id="docs">
      <svg class="icon" role="presentation" aria-hidden="true">
        <use href="/icons.svg#documentation-icon"></use>
      </svg>
      <h2>{{ m.cookie_docs() }}</h2>
      <p>{{ m.mobile_helloworld_vos_questions_avec_des_reponses_lr4nh() }}</p>
      <ul>
        <li>
          <a href="https://vite.dev/" target="_blank">
            <img class="logo" :src="viteLogo" alt="" />
            {{ m.mobile_helloworld_explore_vite_iuz7l() }}
          </a>
        </li>
        <li>
          <a href="https://vuejs.org/" target="_blank">
            <img class="button-icon" :src="vueLogo" alt="" />
            {{ m.mobile_helloworld_learn_more_1sij1() }}
          </a>
        </li>
      </ul>
    </div>
    <div id="social">
      <svg class="icon" role="presentation" aria-hidden="true">
        <use href="/icons.svg#social-icon"></use>
      </svg>
      <h2>{{ m.mobile_helloworld_suivez_nous_1uec1() }}</h2>
      <p>{{ m.mobile_helloworld_rejoignez_la_communaute_vite_fsjre() }}</p>
      <ul>
        <li>
          <a href="https://github.com/vitejs/vite" target="_blank">
            <svg class="button-icon" role="presentation" aria-hidden="true">
              <use href="/icons.svg#github-icon"></use>
            </svg>
            {{ m.mobile_helloworld_github_1wmi5() }}
          </a>
        </li>
        <li>
          <a href="https://chat.vite.dev/" target="_blank">
            <svg class="button-icon" role="presentation" aria-hidden="true">
              <use href="/icons.svg#discord-icon"></use>
            </svg>
            {{ m.mobile_helloworld_discord_cyi4m() }}
          </a>
        </li>
        <li>
          <a href="https://x.com/vite_js" target="_blank">
            <svg class="button-icon" role="presentation" aria-hidden="true">
              <use href="/icons.svg#x-icon"></use>
            </svg>
            {{ m.mobile_helloworld_x_com_15f2s() }}
          </a>
        </li>
        <li>
          <a href="https://bsky.app/profile/vite.dev" target="_blank">
            <svg class="button-icon" role="presentation" aria-hidden="true">
              <use href="/icons.svg#bluesky-icon"></use>
            </svg>
            {{ m.mobile_helloworld_bluesky_7l5fw() }}
          </a>
        </li>
      </ul>
    </div>
  </section>

  <div class="ticks"></div>
  <section id="spacer"></section>
</template>
