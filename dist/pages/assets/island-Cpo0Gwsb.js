import { d as defineComponent, r as ref, o as onMounted, a as onUnmounted, b as openBlock, c as createBlock, I as Island, e as createApp } from "./Island-DLJXKuLo.js";
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "island",
  setup(__props) {
    const state = ref({
      queue: [],
      index: -1,
      playing: false,
      loading: false,
      position: 0,
      duration: 0,
      mode: "repeat-all",
      volume: 0.8,
      muted: false,
      url: "",
      error: ""
    });
    const lyricLines = ref([]);
    const activeLyric = ref(0);
    const favorites = ref([]);
    function noAnalyser() {
      return null;
    }
    async function post(payload) {
      await aicode.overlay.postMessage(payload).catch(() => void 0);
    }
    function onCommand(command) {
      void post({ type: "player.command", command });
    }
    function onSeek(position) {
      void post({ type: "player.command", command: { action: "seek", position } });
    }
    function onPlayAt(payload) {
      void post({ type: "play.at", payload });
    }
    function pickLyric(position) {
      if (!lyricLines.value.length) return 0;
      let index = 0;
      for (let i = 0; i < lyricLines.value.length; i += 1) {
        if (lyricLines.value[i].time <= position + 0.2) index = i;
        else break;
      }
      return index;
    }
    const offMessage = aicode.overlay.onMessage((message) => {
      const payload = message;
      if (!payload || !payload.type) return;
      if (payload.type === "player.state" && payload.state) {
        state.value = payload.state;
        activeLyric.value = pickLyric(payload.state.position);
      }
      if (payload.type === "player.lyric" && Array.isArray(payload.lyricLines)) {
        lyricLines.value = payload.lyricLines;
        activeLyric.value = pickLyric(state.value.position);
      }
      if (payload.type === "player.favorites" && Array.isArray(payload.favorites)) {
        favorites.value = payload.favorites;
      }
    });
    onMounted(async () => {
      await post({ type: "overlay.ready" });
    });
    onUnmounted(() => {
      offMessage();
    });
    return (_ctx, _cache) => {
      return openBlock(), createBlock(Island, {
        state: state.value,
        "lyric-lines": lyricLines.value,
        "active-lyric": activeLyric.value,
        analyser: noAnalyser,
        favorites: favorites.value,
        inline: false,
        onCommand,
        onSeek,
        onPlayAt
      }, null, 8, ["state", "lyric-lines", "active-lyric", "favorites"]);
    };
  }
});
createApp(_sfc_main).mount("#app");
