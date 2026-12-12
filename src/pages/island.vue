<template>
  <Island
    :state="state"
    :lyric-lines="lyricLines"
    :active-lyric="activeLyric"
    :analyser="noAnalyser"
    :favorites="favorites"
    :inline="false"
    @command="onCommand"
    @seek="onSeek"
    @play-at="onPlayAt"
  />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import Island from './shared/Island.vue';

interface Track {
  id: number;
  name: string;
  artist: string;
  cover: string;
}

interface PlayerState {
  queue: Track[];
  index: number;
  playing: boolean;
  loading: boolean;
  position: number;
  duration: number;
  mode: string;
  volume: number;
  muted: boolean;
  url: string;
  error: string;
}

/**
 * 系统浮层版灵动岛。
 *
 * 浮层只做显示与操作入口，不持有音频：
 * 音频始终由主面板的引擎播放，否则两个引擎会各放一遍、进度也各算一份，
 * 表现就是浮层里的歌词和进度一直对不上。
 *
 * 浮层桥没有 fs 与 invoke，状态全部靠进程 postMessage 推过来。
 */
const state = ref<PlayerState>({
  queue: [],
  index: -1,
  playing: false,
  loading: false,
  position: 0,
  duration: 0,
  mode: 'repeat-all',
  volume: 0.8,
  muted: false,
  url: '',
  error: ''
});
const lyricLines = ref<Array<{ time: number; text: string }>>([]);
const activeLyric = ref(0);
const favorites = ref<Track[]>([]);

/** 浮层不建音频图，频谱留空；主面板那边才有真实数据。 */
function noAnalyser(): AnalyserNode | null {
  return null;
}

async function post(payload: Record<string, unknown>): Promise<void> {
  await aicode.overlay.postMessage(payload).catch(() => undefined);
}

function onCommand(command: Record<string, unknown>): void {
  void post({ type: 'player.command', command });
}

function onSeek(position: number): void {
  void post({ type: 'player.command', command: { action: 'seek', position } });
}

function onPlayAt(payload: { list: 'queue' | 'favorites'; index: number }): void {
  void post({ type: 'play.at', payload });
}

function pickLyric(position: number): number {
  if (!lyricLines.value.length) return 0;
  let index = 0;
  for (let i = 0; i < lyricLines.value.length; i += 1) {
    if (lyricLines.value[i].time <= position + 0.2) index = i;
    else break;
  }
  return index;
}

const offMessage = aicode.overlay.onMessage((message) => {
  const payload = message as unknown as {
    type?: string;
    state?: PlayerState;
    lyricLines?: Array<{ time: number; text: string }>;
    favorites?: Track[];
  };
  if (!payload || !payload.type) return;
  if (payload.type === 'player.state' && payload.state) {
    state.value = payload.state;
    activeLyric.value = pickLyric(payload.state.position);
  }
  if (payload.type === 'player.lyric' && Array.isArray(payload.lyricLines)) {
    lyricLines.value = payload.lyricLines;
    activeLyric.value = pickLyric(state.value.position);
  }
  if (payload.type === 'player.favorites' && Array.isArray(payload.favorites)) {
    favorites.value = payload.favorites;
  }
});

onMounted(async () => {
  // 告诉进程浮层已就绪，请它推一次全量状态。
  await post({ type: 'overlay.ready' });
});

onUnmounted(() => {
  offMessage();
});
</script>
