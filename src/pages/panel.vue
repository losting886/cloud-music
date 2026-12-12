<template>
  <div class="app" :class="{ 'has-track': !!current }">
    <!-- 顶部：标题与操作 -->
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark">
          <Icon name="disc" :size="18" />
        </div>
        <div class="brand-text">
          <h1>云音乐</h1>
          <p>{{ account.loggedIn ? account.nickname : '未登录 · 免费曲库' }}</p>
        </div>
      </div>
      <div class="topbar-actions">
        <button class="ghost-btn" :title="islandEnabled ? '关闭灵动岛' : '开启灵动岛'" @click="toggleIsland">
          <Icon name="overlay" :size="18" />
        </button>
        <button class="ghost-btn" title="刷新" @click="refreshAll">
          <Icon name="refresh" :size="18" />
        </button>
      </div>
    </header>

    <!-- 搜索 -->
    <div class="searchbar" :class="{ focused: searchFocused }">
      <Icon name="search" :size="18" class="search-icon" />
      <input
        v-model="keyword"
        class="search-input"
        placeholder="搜索歌曲、歌单、歌手"
        @focus="searchFocused = true"
        @blur="onSearchBlur"
        @keyup.enter="doSearch"
      />
      <button v-if="keyword" class="clear-btn" title="清空" @click="keyword = ''">
        <Icon name="close" :size="14" />
      </button>
      <button class="search-go" :disabled="searching" @click="doSearch">
        <Icon v-if="!searching" name="arrowLeft" :size="16" class="flip" />
        <span v-else class="dot-spin"></span>
      </button>
    </div>

    <!-- 主导航 -->
    <nav class="tabs">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        class="tab"
        :class="{ active: view === tab.value }"
        @click="switchView(tab.value)"
      >
        <Icon :name="tab.icon" :size="18" />
        <span>{{ tab.label }}</span>
        <span class="tab-indicator" :style="indicatorStyle(tab.value)"></span>
      </button>
    </nav>

    <transition name="fade-up" mode="out-in">
      <p v-if="notice" key="notice" class="notice">
        <Icon name="comment" :size="14" />
        <span>{{ notice }}</span>
        <button class="notice-close" @click="notice = ''"><Icon name="close" :size="12" /></button>
      </p>
    </transition>

    <!-- 内容区 -->
    <main class="content" ref="contentRef">
      <transition :name="transitionName" mode="out-in">
        <!-- 首页 -->
        <section v-if="view === 'home'" key="home" class="view">
          <div class="section-head">
            <h2>热门搜索</h2>
            <button class="text-btn" @click="clearSearches">清空记录</button>
          </div>
          <div class="chips">
            <button v-for="word in hotWords" :key="word" class="chip" @click="searchWord(word)">
              <Icon name="fire" :size="13" />
              <span>{{ word }}</span>
            </button>
          </div>

          <div v-if="library.recentSearches.length" class="section-head">
            <h2>最近搜索</h2>
          </div>
          <div v-if="library.recentSearches.length" class="chips">
            <button v-for="word in library.recentSearches" :key="word" class="chip subtle" @click="searchWord(word)">
              <Icon name="clock" :size="13" />
              <span>{{ word }}</span>
            </button>
          </div>

          <div class="section-head">
            <h2>排行榜</h2>
            <span class="section-hint">{{ topLists.length }} 个</span>
          </div>
          <div class="rank-grid">
            <button
              v-for="(list, index) in topLists.slice(0, 12)"
              :key="list.id"
              class="rank-card"
              :style="{ animationDelay: index * 40 + 'ms' }"
              @click="openRank(list)"
            >
              <div class="rank-badge">{{ index + 1 }}</div>
              <div class="rank-info">
                <span class="rank-name">{{ list.name }}</span>
                <span class="rank-sub">查看歌曲</span>
              </div>
              <Icon name="chevronRight" :size="16" class="rank-arrow" />
            </button>
          </div>

          <div class="section-head">
            <h2>推荐歌单</h2>
          </div>
          <div class="cover-grid">
            <button
              v-for="(item, index) in recommend"
              :key="item.id"
              class="cover-card"
              :style="{ animationDelay: index * 45 + 'ms' }"
              @click="openPlaylist(item.id)"
            >
              <div class="cover-img-wrap">
                <img v-if="item.cover" :src="item.cover" loading="lazy" alt="" />
                <div v-else class="cover-fallback"><Icon name="disc" :size="22" /></div>
                <span class="cover-play"><Icon name="play" :size="16" /></span>
              </div>
              <span class="cover-name">{{ item.name }}</span>
            </button>
          </div>
        </section>

        <!-- 搜索结果 -->
        <section v-else-if="view === 'search'" key="search" class="view">
          <div class="segmented">
            <button
              v-for="option in searchTypes"
              :key="option.value"
              class="seg"
              :class="{ active: searchType === option.value }"
              @click="switchSearchType(option.value)"
            >
              {{ option.label }}
            </button>
          </div>

          <div v-if="searchType === 'song'" class="list">
            <div
              v-for="(track, index) in songs"
              :key="track.id"
              class="row"
              :class="{ playing: currentId === track.id }"
              :style="{ animationDelay: Math.min(index, 12) * 30 + 'ms' }"
            >
              <button class="row-cover" @click="playQueue(songs, index)">
                <img v-if="track.cover" :src="track.cover" loading="lazy" alt="" />
                <span v-else class="cover-fallback small"><Icon name="disc" :size="16" /></span>
                <span class="row-cover-mask"><Icon name="play" :size="14" /></span>
              </button>
              <div class="row-main" @click="playQueue(songs, index)">
                <span class="row-title">{{ track.name }}</span>
                <span class="row-sub">{{ track.artist }} · {{ track.album }}</span>
              </div>
              <span v-if="track.fee === 1" class="vip-tag">VIP</span>
              <span class="row-time">{{ formatTime(track.duration) }}</span>
              <button class="icon-act" :title="isFav(track.id) ? '取消收藏' : '收藏'" @click="toggleFav(track)">
                <Icon :name="isFav(track.id) ? 'heart-fill' : 'heart'" :size="17" :class="{ liked: isFav(track.id) }" />
              </button>
              <button class="icon-act" title="下载" @click="download(track)">
                <Icon name="download" :size="17" />
              </button>
              <button class="icon-act" title="加入歌单" @click="openAddTo(track)">
                <Icon name="plus" :size="17" />
              </button>
            </div>
            <div v-if="!songs.length && !searching" class="empty">
              <Icon name="search" :size="28" />
              <p>没有找到结果</p>
            </div>
          </div>

          <div v-else-if="searchType === 'playlist'" class="list">
            <div
              v-for="(item, index) in playlists"
              :key="item.id"
              class="row"
              :style="{ animationDelay: Math.min(index, 12) * 30 + 'ms' }"
            >
              <button class="row-cover" @click="openPlaylist(item.id)">
                <img v-if="item.cover" :src="item.cover" loading="lazy" alt="" />
                <span v-else class="cover-fallback small"><Icon name="folder" :size="16" /></span>
              </button>
              <div class="row-main" @click="openPlaylist(item.id)">
                <span class="row-title">{{ item.name }}</span>
                <span class="row-sub">{{ item.creator }} · {{ item.trackCount }} 首</span>
              </div>
              <Icon name="chevronRight" :size="16" class="row-chevron" />
            </div>
            <div v-if="!playlists.length && !searching" class="empty">
              <Icon name="folder" :size="28" />
              <p>没有找到歌单</p>
            </div>
          </div>

          <div v-else class="list">
            <div
              v-for="(item, index) in artists"
              :key="item.id"
              class="row"
              :style="{ animationDelay: Math.min(index, 12) * 30 + 'ms' }"
            >
              <button class="row-cover round" @click="openArtist(item.id)">
                <img v-if="item.cover" :src="item.cover" loading="lazy" alt="" />
                <span v-else class="cover-fallback small"><Icon name="user" :size="16" /></span>
              </button>
              <div class="row-main" @click="openArtist(item.id)">
                <span class="row-title">{{ item.name }}</span>
                <span class="row-sub">{{ item.albumSize }} 张专辑</span>
              </div>
              <button class="icon-act" title="收藏歌手" @click="toggleArtist(item)">
                <Icon :name="isArtistSaved(item.id) ? 'star-fill' : 'star'" :size="17" />
              </button>
              <Icon name="chevronRight" :size="16" class="row-chevron" />
            </div>
            <div v-if="!artists.length && !searching" class="empty">
              <Icon name="user" :size="28" />
              <p>没有找到歌手</p>
            </div>
          </div>
        </section>

        <!-- 详情：歌单 / 榜单 / 专辑 -->
        <section v-else-if="view === 'detail'" key="detail" class="view">
          <button class="back-btn" @click="back()">
            <Icon name="arrowLeft" :size="16" />
            <span>返回</span>
          </button>

          <div v-if="detail" class="detail-head">
            <div class="detail-cover">
              <img v-if="detail.cover" :src="detail.cover" alt="" />
              <div v-else class="cover-fallback"><Icon name="disc" :size="24" /></div>
            </div>
            <div class="detail-info">
              <h2>{{ detail.name }}</h2>
              <p>{{ detail.creator || '网易云音乐' }} · {{ detailTracks.length }} 首</p>
              <div class="detail-actions">
                <button class="primary-btn" @click="playQueue(detailTracks, 0)">
                  <Icon name="play" :size="16" />
                  <span>播放全部</span>
                </button>
                <button class="ghost-btn" title="随机播放" @click="playShuffle">
                  <Icon name="shuffle" :size="16" />
                </button>
                <button class="ghost-btn" title="收藏" @click="toggleDetailSave">
                  <Icon :name="detailSaved ? 'star-fill' : 'star'" :size="16" />
                </button>
              </div>
            </div>
          </div>

          <div class="list">
            <div
              v-for="(track, index) in detailTracks"
              :key="track.id"
              class="row"
              :class="{ playing: currentId === track.id }"
              :style="{ animationDelay: Math.min(index, 12) * 26 + 'ms' }"
            >
              <span class="row-index">{{ index + 1 }}</span>
              <div class="row-main" @click="playQueue(detailTracks, index)">
                <span class="row-title">{{ track.name }}</span>
                <span class="row-sub">{{ track.artist }}</span>
              </div>
              <span class="row-time">{{ formatTime(track.duration) }}</span>
              <button class="icon-act" @click="toggleFav(track)">
                <Icon :name="isFav(track.id) ? 'heart-fill' : 'heart'" :size="17" :class="{ liked: isFav(track.id) }" />
              </button>
              <button class="icon-act" title="下载" @click="download(track)">
                <Icon name="download" :size="17" />
              </button>
            </div>
            <div v-if="!detailTracks.length" class="empty">
              <Icon name="disc" :size="28" />
              <p>暂无歌曲</p>
            </div>
          </div>
        </section>

        <!-- 音乐库 -->
        <section v-else-if="view === 'library'" key="library" class="view">
          <div class="segmented">
            <button
              v-for="option in libraryTabs"
              :key="option.value"
              class="seg"
              :class="{ active: libraryTab === option.value }"
              @click="libraryTab = option.value"
            >
              {{ option.label }}
            </button>
          </div>

          <template v-if="libraryTab === 'fav'">
            <div class="section-head">
              <h2>我喜欢的音乐</h2>
              <button v-if="library.favorites.length" class="text-btn" @click="playQueue(library.favorites, 0)">
                播放全部
              </button>
            </div>
            <div class="list">
              <div
                v-for="(track, index) in library.favorites"
                :key="track.id"
                class="row"
                :class="{ playing: currentId === track.id }"
              >
                <button class="row-cover" @click="playQueue(library.favorites, index)">
                  <img v-if="track.cover" :src="track.cover" loading="lazy" alt="" />
                  <span v-else class="cover-fallback small"><Icon name="disc" :size="16" /></span>
                </button>
                <div class="row-main" @click="playQueue(library.favorites, index)">
                  <span class="row-title">{{ track.name }}</span>
                  <span class="row-sub">{{ track.artist }}</span>
                </div>
                <button class="icon-act" @click="toggleFav(track)">
                  <Icon name="heart-fill" :size="17" class="liked" />
                </button>
              </div>
            </div>
            <div v-if="!library.favorites.length" class="empty">
              <Icon name="heart" :size="28" />
              <p>还没有收藏，点歌曲右侧的心形</p>
            </div>
          </template>

          <template v-else-if="libraryTab === 'playlist'">
            <div class="section-head">
              <h2>我的歌单</h2>
              <button class="text-btn" @click="showCreatePlaylist = true">新建</button>
            </div>
            <div class="list">
              <div v-for="item in library.playlists" :key="item.id" class="row">
                <div class="row-cover">
                  <span class="cover-fallback small"><Icon name="folder" :size="16" /></span>
                </div>
                <div class="row-main" @click="openLocalPlaylist(item)">
                  <span class="row-title">{{ item.name }}</span>
                  <span class="row-sub">{{ item.tracks.length }} 首</span>
                </div>
                <button class="icon-act" title="重命名" @click="renamePlaylist(item)">
                  <Icon name="edit" :size="16" />
                </button>
                <button class="icon-act" title="删除" @click="deletePlaylist(item.id)">
                  <Icon name="trash" :size="16" />
                </button>
              </div>
            </div>
            <div v-if="!library.playlists.length" class="empty">
              <Icon name="folder" :size="28" />
              <p>还没有歌单</p>
            </div>

            <template v-if="library.savedPlaylists.length">
              <div class="section-head"><h2>收藏的歌单</h2></div>
              <div class="list">
                <div v-for="item in library.savedPlaylists" :key="item.id" class="row">
                  <button class="row-cover" @click="openPlaylist(item.id)">
                    <img v-if="item.cover" :src="item.cover" loading="lazy" alt="" />
                    <span v-else class="cover-fallback small"><Icon name="folder" :size="16" /></span>
                  </button>
                  <div class="row-main" @click="openPlaylist(item.id)">
                    <span class="row-title">{{ item.name }}</span>
                    <span class="row-sub">{{ item.trackCount }} 首</span>
                  </div>
                  <button class="icon-act" title="取消收藏" @click="unsavePlaylist(item.id)">
                    <Icon name="star-fill" :size="16" />
                  </button>
                </div>
              </div>
            </template>

            <template v-if="library.savedAlbums.length">
              <div class="section-head"><h2>收藏的专辑</h2></div>
              <div class="list">
                <div v-for="item in library.savedAlbums" :key="item.id" class="row">
                  <button class="row-cover" @click="openAlbum(item.id)">
                    <img v-if="item.cover" :src="item.cover" loading="lazy" alt="" />
                    <span v-else class="cover-fallback small"><Icon name="disc" :size="16" /></span>
                  </button>
                  <div class="row-main" @click="openAlbum(item.id)">
                    <span class="row-title">{{ item.name }}</span>
                    <span class="row-sub">{{ item.creator }}</span>
                  </div>
                </div>
              </div>
            </template>

            <template v-if="library.savedArtists.length">
              <div class="section-head"><h2>收藏的歌手</h2></div>
              <div class="list">
                <div v-for="item in library.savedArtists" :key="item.id" class="row">
                  <button class="row-cover round" @click="openArtist(item.id)">
                    <img v-if="item.cover" :src="item.cover" loading="lazy" alt="" />
                    <span v-else class="cover-fallback small"><Icon name="user" :size="16" /></span>
                  </button>
                  <div class="row-main" @click="openArtist(item.id)">
                    <span class="row-title">{{ item.name }}</span>
                    <span class="row-sub">歌手</span>
                  </div>
                </div>
              </div>
            </template>

            <template v-if="account.loggedIn && remotePlaylists.length">
              <div class="section-head"><h2>我的网易云歌单</h2></div>
              <div class="list">
                <div v-for="item in remotePlaylists" :key="item.id" class="row">
                  <button class="row-cover" @click="openPlaylist(item.id)">
                    <img v-if="item.cover" :src="item.cover" loading="lazy" alt="" />
                    <span v-else class="cover-fallback small"><Icon name="folder" :size="16" /></span>
                  </button>
                  <div class="row-main" @click="openPlaylist(item.id)">
                    <span class="row-title">{{ item.name }}</span>
                    <span class="row-sub">{{ item.trackCount }} 首</span>
                  </div>
                </div>
              </div>
            </template>
          </template>

          <template v-else-if="libraryTab === 'history'">
            <div class="section-head">
              <h2>播放历史</h2>
              <button v-if="library.history.length" class="text-btn" @click="clearHistory">清空</button>
            </div>
            <div class="list">
              <div
                v-for="(item, index) in library.history"
                :key="item.track.id + '-' + item.playedAt"
                class="row"
                :class="{ playing: currentId === item.track.id }"
              >
                <div class="row-main" @click="playQueue(historyTracks, index)">
                  <span class="row-title">{{ item.track.name }}</span>
                  <span class="row-sub">{{ item.track.artist }} · {{ formatDate(item.playedAt) }}</span>
                </div>
              </div>
            </div>
            <div v-if="!library.history.length" class="empty">
              <Icon name="clock" :size="28" />
              <p>还没有播放记录</p>
            </div>
          </template>

          <template v-else>
            <div class="section-head">
              <h2>已下载</h2>
              <span class="section-hint">{{ downloads.length }} 首</span>
            </div>
            <div class="list">
              <div v-for="(item, index) in downloads" :key="item.id" class="row" :class="{ playing: currentId === item.id }">
                <button class="row-cover" @click="playDownload(item)">
                  <span class="cover-fallback small"><Icon name="disc" :size="16" /></span>
                  <span class="row-cover-mask"><Icon name="play" :size="14" /></span>
                </button>
                <div class="row-main" @click="playDownload(item)">
                  <span class="row-title">{{ item.name }}</span>
                  <span class="row-sub">{{ item.artist }} · {{ formatSize(item.size) }}</span>
                </div>
                <button class="icon-act" title="播放全部下载" @click="playAllDownloads(index)">
                  <Icon name="list" :size="16" />
                </button>
                <button class="icon-act" title="删除" @click="removeDownload(item.id)">
                  <Icon name="trash" :size="16" />
                </button>
              </div>
            </div>
            <div v-if="!downloads.length" class="empty">
              <Icon name="download" :size="28" />
              <p>还没有下载，点歌曲右侧的下载图标</p>
            </div>
          </template>
        </section>

        <!-- 队列 -->
        <section v-else-if="view === 'queue'" key="queue" class="view">
          <div class="section-head">
            <h2>播放队列</h2>
            <button v-if="state.queue.length" class="text-btn" @click="clearQueue">清空</button>
          </div>
          <div class="list">
            <div
              v-for="(track, index) in state.queue"
              :key="track.id + '-' + index"
              class="row"
              :class="{ playing: state.index === index }"
            >
              <span class="row-index">{{ index + 1 }}</span>
              <div class="row-main" @click="playQueue(state.queue, index)">
                <span class="row-title">{{ track.name }}</span>
                <span class="row-sub">{{ track.artist }}</span>
              </div>
              <button class="icon-act" :disabled="index === 0" title="上移" @click="moveTrack(index, index - 1)">
                <Icon name="chevronUp" :size="16" />
              </button>
              <button class="icon-act" title="移除" @click="removeTrack(index)">
                <Icon name="close" :size="16" />
              </button>
            </div>
          </div>
          <div v-if="!state.queue.length" class="empty">
            <Icon name="queue" :size="28" />
            <p>队列为空</p>
          </div>
        </section>

        <!-- 设置 -->
        <section v-else key="settings" class="view">
          <div class="card">
            <div class="card-head">
              <Icon name="user" :size="18" />
              <h2>网易云账号</h2>
            </div>
            <p class="card-desc">
              {{ account.loggedIn ? '已登录：' + account.nickname : '未登录，只能播放免费曲目' }}
            </p>
            <div class="btn-row">
              <button class="primary-btn" @click="startQrLogin">
                <Icon name="qr" :size="16" />
                <span>{{ account.loggedIn ? '重新扫码登录' : '扫码登录' }}</span>
              </button>
              <button v-if="account.loggedIn" class="ghost-btn wide" @click="logout">
                <Icon name="logout" :size="16" />
                <span>退出登录</span>
              </button>
            </div>
            <details class="manual">
              <summary>手动粘贴 Cookie</summary>
              <textarea v-model="cookieInput" class="manual-input" placeholder="MUSIC_U=..."></textarea>
              <button class="ghost-btn wide" :disabled="savingCookie" @click="saveCookie">保存</button>
            </details>
          </div>

          <div class="card">
            <div class="card-head">
              <Icon name="equalizer" :size="18" />
              <h2>播放</h2>
            </div>
            <div class="setting-row">
              <span>播放模式</span>
              <button class="pill" @click="command({ action: 'mode' })">{{ modeLabel }}</button>
            </div>
            <div class="setting-row">
              <span>音量</span>
              <input
                class="slider"
                type="range"
                min="0"
                max="1"
                step="0.05"
                :value="state.volume"
                @input="onVolume"
              />
            </div>
            <div class="setting-row">
              <span>静音</span>
              <button class="pill" @click="command({ action: 'mute' })">{{ state.muted ? '已静音' : '正常' }}</button>
            </div>
            <div class="setting-row">
              <span>灵动岛</span>
              <button class="pill" @click="toggleIsland">{{ islandEnabled ? '已开启' : '已关闭' }}</button>
            </div>
            <div class="setting-row">
              <span>显示位置</span>
              <button class="pill" @click="retryIslandOverlay">{{ islandModeLabel }}</button>
            </div>
            <div class="setting-row">
              <span>顶部偏移</span>
              <div class="inline-range">
                <input
                  class="slider"
                  type="range"
                  min="0"
                  max="120"
                  step="2"
                  :value="islandTop"
                  @input="onIslandTop"
                />
                <span class="range-value">{{ islandTop }}px</span>
              </div>
            </div>
            <div class="setting-row">
              <span>大小</span>
              <div class="inline-range">
                <input
                  class="slider"
                  type="range"
                  min="0.7"
                  max="1.4"
                  step="0.05"
                  :value="islandScale"
                  @input="onIslandScale"
                />
                <span class="range-value">{{ Math.round(islandScale * 100) }}%</span>
              </div>
            </div>
            <div class="setting-row">
              <span>透明度</span>
              <div class="inline-range">
                <input
                  class="slider"
                  type="range"
                  min="0.3"
                  max="1"
                  step="0.05"
                  :value="islandOpacity"
                  @input="onIslandOpacity"
                />
                <span class="range-value">{{ Math.round(islandOpacity * 100) }}%</span>
              </div>
            </div>
            <p v-if="islandError" class="card-desc island-error">{{ islandError }}</p>
            <div class="setting-row">
              <span>频谱</span>
              <button class="pill" @click="showSpectrum = !showSpectrum">{{ showSpectrum ? '显示' : '隐藏' }}</button>
            </div>
          </div>

          <div class="card">
            <div class="card-head">
              <Icon name="star" :size="18" />
              <h2>主题</h2>
            </div>
            <div class="theme-row">
              <button
                v-for="theme in THEMES"
                :key="theme.id"
                class="theme-dot"
                :class="{ active: themeId === theme.id }"
                :style="{ '--dot': theme.accent, '--dot-glow': theme.glow }"
                :title="theme.label"
                @click="pickTheme(theme.id)"
              >
                <span class="theme-dot-inner"></span>
              </button>
            </div>
            <p class="card-desc">当前：{{ THEMES[themeIndex].label }}，会同步影响歌词发光与灵动岛配色。</p>
          </div>

          <div class="card">
            <div class="card-head">
              <Icon name="star" :size="18" />
              <h2>每日推荐</h2>
            </div>
            <button class="primary-btn" :disabled="!account.loggedIn || loadingDaily" @click="loadDaily">
              <Icon name="fire" :size="16" />
              <span>{{ loadingDaily ? '加载中' : '获取每日推荐' }}</span>
            </button>
            <p v-if="!account.loggedIn" class="card-desc">需要登录后使用。</p>
          </div>

          <div class="card">
            <div class="card-head">
              <Icon name="headphones" :size="18" />
              <h2>关于</h2>
            </div>
            <div class="setting-row"><span>版本</span><span class="mono">1.1.0</span></div>
            <div class="setting-row"><span>数据来源</span><span>网易云音乐公开接口</span></div>
            <div class="setting-row"><span>存储位置</span><span class="mono">data://</span></div>
            <div class="setting-row"><span>已下载</span><span>{{ downloads.length }} 首</span></div>
          </div>
        </section>
      </transition>
    </main>

    <!--
      搜索建议挂在页面根节点下，不放在搜索框里：
      搜索框有 backdrop-filter，会形成层叠上下文并把子元素的 z-index 关在里面，
      而页面根节点有 overflow-x: hidden，任何祖先的 overflow 裁剪都会把下拉切掉。
      用固定定位 + 顶部偏移直接脱离这两层限制。
    -->
    <transition name="suggest">
      <ul
        v-if="searchFocused && suggestWords.length"
        class="suggest-list"
        :style="suggestStyle"
      >
        <li v-for="word in suggestWords" :key="word" @mousedown.prevent="searchWord(word)">
          <Icon name="search" :size="14" />
          <span>{{ word }}</span>
        </li>
      </ul>
    </transition>

    <!-- 灵动岛：不依赖系统浮层权限，直接嵌在应用内 -->
    <Island
      v-if="current && islandEnabled"
      :state="state"
      :lyric-lines="lyricLines"
      :active-lyric="activeLyric"
      :analyser="engine.analyser"
      :favorites="library.favorites"
      :offset-top="islandTop"
      :scale="islandScale"
      :opacity="islandOpacity"
      @command="command"
      @seek="seekTo"
      @play-at="onIslandPlayAt"
    />

    <!-- 播放条 -->
    <transition name="slide-up">
      <footer v-if="current" class="player">
        <div class="player-progress" @click="onSeek">
          <div class="player-progress-fill" :style="{ width: progressPercent + '%' }"></div>
        </div>
        <div class="player-main">
          <button class="player-cover" @click="showLyric = true">
            <img v-if="current.cover" :src="current.cover" alt="" />
            <span v-else class="cover-fallback small"><Icon name="disc" :size="16" /></span>
            <span class="player-cover-ring" :class="{ spinning: state.playing }"></span>
          </button>
          <div class="player-text" @click="showLyric = true">
            <span class="player-title">{{ current.name }}</span>
            <span class="player-sub">{{ state.error || current.artist }}</span>
          </div>
          <div class="player-actions">
            <button class="icon-act" :title="modeLabel" @click="command({ action: 'mode' })">
              <Icon :name="modeIcon" :size="18" />
            </button>
            <button class="icon-act" title="上一首" @click="prev"><Icon name="prev" :size="20" /></button>
            <button class="play-btn" :title="state.playing ? '暂停' : '播放'" @click="togglePlay">
              <span v-if="state.loading" class="dot-spin"></span>
              <Icon v-else :name="state.playing ? 'pause' : 'play'" :size="20" />
            </button>
            <button class="icon-act" title="下一首" @click="next"><Icon name="next" :size="20" /></button>
            <button class="icon-act" title="歌词" @click="showLyric = true"><Icon name="lyrics" :size="18" /></button>
          </div>
        </div>
        <div v-if="showSpectrum" class="player-spectrum">
          <Spectrum :analyser="engine.analyser" :playing="state.playing" :height="28" :bars="56" />
        </div>
      </footer>
    </transition>

    <!-- 歌词全屏页：模仿音乐软件，从顶部开始排，不参与居中弹窗布局 -->
    <transition name="lyric-page">
      <div v-if="showLyric" class="lyric-page">
        <div class="lyric-glow" :style="glowStyle"></div>

        <header class="lyric-top">
          <button class="lyric-close" title="收起" @click="showLyric = false">
            <Icon name="collapse" :size="18" />
          </button>
          <div class="lyric-top-meta">
            <span class="lyric-top-title">{{ current ? current.name : '未在播放' }}</span>
            <span class="lyric-top-sub">{{ current ? current.artist : '' }}</span>
          </div>
          <button class="lyric-close" title="评论" @click="openComments">
            <Icon name="comment" :size="18" />
          </button>
        </header>

        <div class="lyric-stage">
          <div class="lyric-art" :class="{ spinning: state.playing }">
            <img v-if="current && current.cover" :src="current.cover" alt="" />
            <span v-else class="cover-fallback"><Icon name="disc" :size="30" /></span>
          </div>
          <div class="lyric-wave">
            <Spectrum :analyser="engine.analyser" :playing="state.playing" :height="44" :bars="72" />
          </div>
        </div>

        <div class="lyric-scroll" ref="lyricBox">
          <p
            v-for="(line, index) in lyricLines"
            :key="index"
            class="lyric-line"
            :class="{ active: index === activeLyric, near: Math.abs(index - activeLyric) === 1 }"
            @click="seekTo(line.time)"
          >
            {{ line.text }}
          </p>
          <div v-if="!lyricLines.length" class="empty">
            <Icon name="lyrics" :size="26" />
            <p>暂无歌词</p>
          </div>
        </div>

        <footer class="lyric-bottom">
          <div class="lyric-progress" @click="onSeek">
            <div class="lyric-progress-fill" :style="{ width: progressPercent + '%' }"></div>
          </div>
          <div class="lyric-times">
            <span>{{ formatTime(state.position) }}</span>
            <span>{{ formatTime(state.duration) }}</span>
          </div>
          <div class="lyric-controls">
            <button class="ghost-btn" :title="modeLabel" @click="command({ action: 'mode' })">
              <Icon :name="modeIcon" :size="18" />
            </button>
            <button class="ghost-btn" title="上一首" @click="prev"><Icon name="prev" :size="20" /></button>
            <button class="play-btn" :title="state.playing ? '暂停' : '播放'" @click="togglePlay">
              <Icon :name="state.playing ? 'pause' : 'play'" :size="22" />
            </button>
            <button class="ghost-btn" title="下一首" @click="next"><Icon name="next" :size="20" /></button>
            <button class="ghost-btn" title="收藏" @click="current && toggleFav(current)">
              <Icon :name="current && isFav(current.id) ? 'heart-fill' : 'heart'" :size="18" />
            </button>
          </div>
          <div class="lyric-actions">
            <button class="ghost-btn" title="下载" @click="current && download(current)">
              <Icon name="download" :size="17" />
            </button>
            <button class="ghost-btn" title="相似歌曲" @click="openSimilar">
              <Icon name="spectrum" :size="17" />
            </button>
            <button class="ghost-btn" title="主题" @click="cycleTheme">
              <Icon name="star" :size="17" />
            </button>
          </div>
        </footer>
      </div>
    </transition>

    <!-- 评论 -->
    <transition name="sheet">
      <div v-if="showComments" class="sheet-mask" @click.self="showComments = false">
        <div class="sheet tall">
          <div class="sheet-grab"></div>
          <div class="sheet-title-row">
            <h3>评论</h3>
            <button class="ghost-btn" @click="showComments = false"><Icon name="close" :size="18" /></button>
          </div>
          <div class="comment-scroll">
            <div v-for="item in comments" :key="item.id" class="comment">
              <div class="comment-avatar">
                <img v-if="item.avatar" :src="item.avatar" loading="lazy" alt="" />
                <Icon v-else name="user" :size="14" />
              </div>
              <div class="comment-body">
                <span class="comment-user">{{ item.user }}</span>
                <p class="comment-text">{{ item.content }}</p>
                <span class="comment-meta">{{ item.liked }} 赞</span>
              </div>
            </div>
            <div v-if="!comments.length" class="empty"><Icon name="comment" :size="26" /><p>暂无评论</p></div>
          </div>
        </div>
      </div>
    </transition>

    <!-- 扫码登录 -->
    <transition name="sheet">
      <div v-if="showLogin" class="sheet-mask" @click.self="closeLogin">
        <div class="sheet">
          <div class="sheet-grab"></div>
          <div class="sheet-title-row">
            <h3>扫码登录</h3>
            <button class="ghost-btn" @click="closeLogin"><Icon name="close" :size="18" /></button>
          </div>
          <div class="qr-area">
            <div class="qr-frame" :class="{ expired: qrExpired }">
              <div v-if="qrSvg" class="qr-svg" v-html="qrSvg"></div>
              <div v-else class="qr-loading"><span class="dot-spin"></span></div>
              <div v-if="qrExpired" class="qr-expired-mask">
                <p>二维码已过期</p>
                <button class="primary-btn" @click="startQrLogin">刷新</button>
              </div>
            </div>
            <p class="qr-status">
              <Icon :name="qrCode === 802 ? 'check' : 'qr'" :size="15" />
              <span>{{ qrMessage }}</span>
            </p>
            <button class="ghost-btn wide" @click="openQrInBrowser">
              <Icon name="login" :size="15" />
              <span>在浏览器中打开登录页</span>
            </button>
            <p class="qr-hint">
              用网易云音乐 App 扫码并确认。插件页面无法跳转外部网页，所以登录页需要到系统浏览器打开；确认后这里会自动拿到登录态。
            </p>
          </div>
        </div>
      </div>
    </transition>

    <!-- 新建歌单 -->
    <transition name="sheet">
      <div v-if="showCreatePlaylist" class="sheet-mask" @click.self="showCreatePlaylist = false">
        <div class="sheet small">
          <div class="sheet-grab"></div>
          <div class="sheet-title-row">
            <h3>新建歌单</h3>
            <button class="ghost-btn" @click="showCreatePlaylist = false"><Icon name="close" :size="18" /></button>
          </div>
          <input v-model="newPlaylistName" class="text-input" placeholder="歌单名称" />
          <button class="primary-btn full" :disabled="!newPlaylistName.trim()" @click="createPlaylist">创建</button>
        </div>
      </div>
    </transition>

    <!-- 加入歌单 -->
    <transition name="sheet">
      <div v-if="showAddTo" class="sheet-mask" @click.self="showAddTo = false">
        <div class="sheet small">
          <div class="sheet-grab"></div>
          <div class="sheet-title-row">
            <h3>加入歌单</h3>
            <button class="ghost-btn" @click="showAddTo = false"><Icon name="close" :size="18" /></button>
          </div>
          <div class="list compact">
            <div v-for="item in library.playlists" :key="item.id" class="row" @click="addTo(item.id)">
              <div class="row-main">
                <span class="row-title">{{ item.name }}</span>
                <span class="row-sub">{{ item.tracks.length }} 首</span>
              </div>
              <Icon name="plus" :size="16" />
            </div>
          </div>
          <div v-if="!library.playlists.length" class="empty"><Icon name="folder" :size="26" /><p>先在音乐库新建歌单</p></div>
        </div>
      </div>
    </transition>

    <!-- 本地歌单 -->
    <transition name="sheet">
      <div v-if="showLocalPlaylist" class="sheet-mask" @click.self="showLocalPlaylist = false">
        <div class="sheet tall">
          <div class="sheet-grab"></div>
          <div class="sheet-title-row">
            <h3>{{ activeLocal ? activeLocal.name : '' }}</h3>
            <button class="ghost-btn" @click="showLocalPlaylist = false"><Icon name="close" :size="18" /></button>
          </div>
          <button
            v-if="activeLocal && activeLocal.tracks.length"
            class="primary-btn full"
            @click="playQueue(activeLocal.tracks, 0)"
          >
            <Icon name="play" :size="16" /><span>播放全部</span>
          </button>
          <div class="list">
            <div v-for="(track, index) in activeLocal ? activeLocal.tracks : []" :key="track.id" class="row">
              <div class="row-main" @click="activeLocal && playQueue(activeLocal.tracks, index)">
                <span class="row-title">{{ track.name }}</span>
                <span class="row-sub">{{ track.artist }}</span>
              </div>
              <button class="icon-act" @click="activeLocal && removeFromLocal(activeLocal.id, track.id)">
                <Icon name="close" :size="16" />
              </button>
            </div>
          </div>
          <div v-if="!activeLocal || !activeLocal.tracks.length" class="empty">
            <Icon name="folder" :size="26" /><p>歌单为空</p>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import Icon from './shared/Icon.vue';
import Spectrum from './shared/Spectrum.vue';
import Island from './shared/Island.vue';
import { useAudioEngine, type EngineCommand } from './shared/engine';

interface Track {
  id: number;
  name: string;
  artist: string;
  album: string;
  duration: number;
  cover: string;
  fee: number;
  artistIds: number[];
  albumId: number;
}

interface PlaylistRef {
  id: number;
  name: string;
  cover: string;
  trackCount: number;
  creator: string;
}

interface LocalPlaylist {
  id: string;
  name: string;
  createdAt: number;
  tracks: Track[];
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
  engine: string;
  overlayVisible: boolean;
  showLyric: boolean;
}

const view = ref('home');
const previousView = ref('home');
const transitionName = ref('fade-up');
const searchType = ref('song');
const libraryTab = ref('fav');
const keyword = ref('');
const searching = ref(false);
const searchFocused = ref(false);
const notice = ref('');
const songs = ref<Track[]>([]);
const playlists = ref<PlaylistRef[]>([]);
const artists = ref<Array<{ id: number; name: string; cover: string; albumSize: number }>>([]);
const topLists = ref<Array<{ id: number; name: string }>>([]);
const hotWords = ref<string[]>([]);
const suggestWords = ref<string[]>([]);
const recommend = ref<PlaylistRef[]>([]);
const remotePlaylists = ref<PlaylistRef[]>([]);
const detail = ref<PlaylistRef | null>(null);
const detailTracks = ref<Track[]>([]);
const detailSaved = ref(false);
const detailKind = ref<'playlist' | 'album'>('playlist');
const account = ref({ loggedIn: false, nickname: '', userId: 0 });
const cookieInput = ref('');
const savingCookie = ref(false);
const loadingDaily = ref(false);
const showLyric = ref(false);
const showComments = ref(false);
const showLogin = ref(false);
const showAddTo = ref(false);
const showCreatePlaylist = ref(false);
const showLocalPlaylist = ref(false);
const showSpectrum = ref(true);
const newPlaylistName = ref('');
const activeLocal = ref<LocalPlaylist | null>(null);
const pendingTrack = ref<Track | null>(null);
const lyricLines = ref<Array<{ time: number; text: string }>>([]);
const activeLyric = ref(0);
const lyricBox = ref<HTMLElement | null>(null);
const contentRef = ref<HTMLElement | null>(null);
const comments = ref<Array<{ id: number; user: string; avatar: string; content: string; liked: number }>>([]);
const downloads = ref<Array<{ id: number; name: string; artist: string; size: number; path: string }>>([]);
const qrSvg = ref('');
const qrKey = ref('');
const qrUrl = ref('');
const qrCode = ref(0);
const qrMessage = ref('正在获取二维码');
const qrExpired = ref(false);
let qrTimer = 0;
let suggestTimer = 0;
let dataDir = '';

const library = ref<{
  favorites: Track[];
  playlists: LocalPlaylist[];
  history: Array<{ track: Track; playedAt: number }>;
  recentSearches: string[];
  savedPlaylists: PlaylistRef[];
  savedAlbums: PlaylistRef[];
  savedArtists: Array<{ id: number; name: string; cover: string }>;
}>({
  favorites: [],
  playlists: [],
  history: [],
  recentSearches: [],
  savedPlaylists: [],
  savedAlbums: [],
  savedArtists: []
});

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
  error: '',
  engine: 'panel',
  overlayVisible: false,
  showLyric: true
});

const tabs = [
  { label: '首页', value: 'home', icon: 'home' },
  { label: '搜索', value: 'search', icon: 'search' },
  { label: '音乐库', value: 'library', icon: 'library' },
  { label: '队列', value: 'queue', icon: 'queue' },
  { label: '设置', value: 'settings', icon: 'settings' }
];
const searchTypes = [
  { label: '歌曲', value: 'song' },
  { label: '歌单', value: 'playlist' },
  { label: '歌手', value: 'artist' }
];
const libraryTabs = [
  { label: '收藏', value: 'fav' },
  { label: '歌单', value: 'playlist' },
  { label: '历史', value: 'history' },
  { label: '下载', value: 'download' }
];

const current = computed<Track | null>(() => {
  const index = state.value.index;
  if (index < 0 || index >= state.value.queue.length) return null;
  return state.value.queue[index];
});
const currentId = computed(() => (current.value ? current.value.id : 0));
const historyTracks = computed(() => library.value.history.map((item) => item.track));
const progressPercent = computed(() => {
  if (!state.value.duration) return 0;
  return Math.min(100, (state.value.position / state.value.duration) * 100);
});
const modeLabel = computed(() => {
  const map: Record<string, string> = {
    order: '顺序播放',
    'repeat-all': '列表循环',
    'repeat-one': '单曲循环',
    shuffle: '随机播放'
  };
  return map[state.value.mode] ?? '列表循环';
});
const modeIcon = computed(() => {
  const map: Record<string, string> = { order: 'order', 'repeat-all': 'repeat-all', 'repeat-one': 'repeat-one', shuffle: 'shuffle' };
  return map[state.value.mode] ?? 'repeat-all';
});

const engine = useAudioEngine((status) => {
  void invoke('player.status', { ...status, from: 'panel' });
});

async function invoke<T>(handler: string, args: Record<string, unknown> = {}): Promise<T> {
  return aicode.invoke<T>(handler, args);
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function formatSize(bytes: number): string {
  if (!bytes) return '0 MB';
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function isFav(id: number): boolean {
  return library.value.favorites.some((item) => item.id === id);
}

function isArtistSaved(id: number): boolean {
  return library.value.savedArtists.some((item) => item.id === id);
}

function indicatorStyle(value: string): Record<string, string> {
  if (view.value !== value) return { opacity: '0' };
  return { opacity: '1' };
}

function switchView(next: string): void {
  if (view.value === next) return;
  transitionName.value = next === 'detail' ? 'slide-left' : 'fade-up';
  previousView.value = view.value;
  view.value = next;
  void nextTick(() => contentRef.value?.scrollTo({ top: 0 }));
}

function back(): void {
  transitionName.value = 'slide-right';
  view.value = previousView.value === 'detail' ? 'home' : previousView.value;
}

async function loadLibrary(): Promise<void> {
  library.value = await invoke('library.state');
}

async function loadDownloads(): Promise<void> {
  const result = await invoke<{ items: Array<{ id: number; name: string; artist: string; size: number; path: string }> }>(
    'download.list'
  ).catch(() => ({ items: [] }));
  downloads.value = result.items.filter((item) => item.path);
}

async function loadAccount(): Promise<void> {
  account.value = await invoke('account.status');
  if (account.value.loggedIn) {
    const result = await invoke<{ playlists: PlaylistRef[] }>('account.playlists').catch(() => ({ playlists: [] }));
    remotePlaylists.value = result.playlists;
  } else {
    remotePlaylists.value = [];
  }
}

async function loadState(): Promise<void> {
  state.value = await invoke<PlayerState>('player.state');
}

async function refreshAll(): Promise<void> {
  await Promise.all([loadLibrary(), loadAccount(), loadState(), loadDownloads()]);
}

async function doSearch(): Promise<void> {
  const word = keyword.value.trim();
  if (!word) return;
  searching.value = true;
  notice.value = '';
  suggestWords.value = [];
  try {
    if (searchType.value === 'song') {
      songs.value = (await invoke<{ tracks: Track[] }>('search.songs', { keyword: word })).tracks;
    } else if (searchType.value === 'playlist') {
      playlists.value = (await invoke<{ playlists: PlaylistRef[] }>('search.playlists', { keyword: word })).playlists;
    } else {
      artists.value = (await invoke<{ artists: typeof artists.value }>('search.artists', { keyword: word })).artists;
    }
    library.value.recentSearches = (await invoke<{ recent: string[] }>('search.remember', { keyword: word })).recent;
    switchView('search');
  } catch (error) {
    notice.value = '搜索失败：' + (error as Error).message;
  } finally {
    searching.value = false;
  }
}

function searchWord(word: string): void {
  keyword.value = word;
  searchFocused.value = false;
  void doSearch();
}

function onSearchBlur(): void {
  window.setTimeout(() => {
    searchFocused.value = false;
  }, 120);
}

/**
 * 下拉提示用固定定位，所以要自己量搜索框的位置。
 * 页面在 WebView 里滚动时固定定位不会跟着动，滚一下就关掉，避免提示错位。
 */
const suggestStyle = ref<Record<string, string>>({});

function updateSuggestPosition(): void {
  const bar = document.querySelector('.searchbar') as HTMLElement | null;
  if (!bar) return;
  const rect = bar.getBoundingClientRect();
  const gap = 6;
  const maxHeight = Math.min(window.innerHeight * 0.46, window.innerHeight - rect.bottom - gap - 12);
  suggestStyle.value = {
    top: `${Math.round(rect.bottom + gap)}px`,
    left: `${Math.round(rect.left)}px`,
    width: `${Math.round(rect.width)}px`,
    maxHeight: `${Math.max(96, Math.round(maxHeight))}px`
  };
}

function closeSuggest(): void {
  searchFocused.value = false;
  suggestWords.value = [];
}

watch([searchFocused, suggestWords], () => {
  if (searchFocused.value && suggestWords.value.length) {
    void nextTick(updateSuggestPosition);
  }
});

function onWindowScroll(): void {
  if (searchFocused.value) closeSuggest();
}

function onWindowResize(): void {
  if (searchFocused.value) updateSuggestPosition();
}

watch(keyword, (value) => {
  window.clearTimeout(suggestTimer);
  if (!value.trim()) {
    suggestWords.value = [];
    return;
  }
  suggestTimer = window.setTimeout(async () => {
    const result = await invoke<{ words: string[] }>('search.suggest', { keyword: value.trim() }).catch(() => ({ words: [] }));
    suggestWords.value = result.words;
  }, 260);
});

async function switchSearchType(value: string): Promise<void> {
  if (searchType.value === value) return;
  searchType.value = value;
  const word = keyword.value.trim();
  if (word) await doSearch();
}

async function openPlaylist(id: number): Promise<void> {
  detailKind.value = 'playlist';
  await openDetail(() => invoke<{ playlist: PlaylistRef; tracks: Track[] }>('playlist.detail', { id }));
}

async function openAlbum(id: number): Promise<void> {
  detailKind.value = 'album';
  await openDetail(() => invoke<{ album: PlaylistRef; tracks: Track[] }>('album.detail', { id }));
}

async function openRank(list: { id: number; name: string }): Promise<void> {
  detailKind.value = 'playlist';
  await openDetail(() => invoke<{ playlist: PlaylistRef; tracks: Track[] }>('playlist.detail', { id: list.id }), list.name);
}

async function openDetail(
  loader: () => Promise<{ playlist?: PlaylistRef; album?: PlaylistRef; tracks: Track[] }>,
  fallbackName?: string
): Promise<void> {
  notice.value = '';
  try {
    const result = await loader();
    const meta = result.playlist ?? result.album ?? null;
    detail.value = meta ?? { id: 0, name: fallbackName ?? '歌曲列表', cover: '', trackCount: result.tracks.length, creator: '' };
    detailTracks.value = result.tracks;
    detailSaved.value = meta
      ? library.value.savedPlaylists.some((item) => item.id === meta.id) ||
        library.value.savedAlbums.some((item) => item.id === meta.id)
      : false;
    transitionName.value = 'slide-left';
    previousView.value = view.value === 'detail' ? 'home' : view.value;
    view.value = 'detail';
  } catch (error) {
    notice.value = '打开失败：' + (error as Error).message;
  }
}

async function openArtist(id: number): Promise<void> {
  notice.value = '';
  try {
    const result = await invoke<{ tracks: Track[] }>('artist.songs', { id });
    detail.value = { id, name: '热门歌曲', cover: '', trackCount: result.tracks.length, creator: '' };
    detailTracks.value = result.tracks;
    detailSaved.value = false;
    detailKind.value = 'playlist';
    transitionName.value = 'slide-left';
    previousView.value = view.value === 'detail' ? 'home' : view.value;
    view.value = 'detail';
  } catch (error) {
    notice.value = '获取歌手歌曲失败：' + (error as Error).message;
  }
}

async function toggleDetailSave(): Promise<void> {
  if (!detail.value) return;
  if (detailKind.value === 'album') {
    if (detailSaved.value) {
      await invoke('library.removeAlbumRef', { id: detail.value.id });
    } else {
      await invoke('library.saveAlbumRef', { album: detail.value });
    }
  } else {
    if (detailSaved.value) {
      await invoke('library.removePlaylistRef', { id: detail.value.id });
    } else {
      await invoke('library.savePlaylistRef', { playlist: detail.value });
    }
  }
  detailSaved.value = !detailSaved.value;
  await loadLibrary();
}

async function unsavePlaylist(id: number): Promise<void> {
  await invoke('library.removePlaylistRef', { id });
  await loadLibrary();
}

async function toggleArtist(item: { id: number; name: string; cover: string }): Promise<void> {
  if (isArtistSaved(item.id)) {
    await invoke('library.removeArtistRef', { id: item.id });
  } else {
    await invoke('library.saveArtistRef', { artist: item });
  }
  await loadLibrary();
}

async function playQueue(tracks: Track[], index: number): Promise<void> {
  if (!tracks.length) return;
  engine.unlock();
  await command({ action: 'playQueue', tracks, index, autoplay: true });
}

async function playShuffle(): Promise<void> {
  if (!detailTracks.value.length) return;
  await command({ action: 'mode', mode: 'shuffle' });
  const start = Math.floor(Math.random() * detailTracks.value.length);
  await playQueue(detailTracks.value, start);
}

async function command(args: Record<string, unknown>): Promise<void> {
  const result = await invoke<{ ok: boolean; message?: string }>('player.command', {
    ...args,
    dataDir
  }).catch((error) => ({
    ok: false,
    message: (error as Error).message
  }));
  if (!result.ok && result.message) notice.value = result.message;
  await loadState();
  // 事件可能因为时序错过，执行完主动拉一次指令，保证一定能加载音频。
  await syncLastCommand();
}

function togglePlay(): void {
  engine.unlock();
  void command({ action: 'toggle' });
}

function next(): void {
  engine.unlock();
  void command({ action: 'next' });
}

function prev(): void {
  engine.unlock();
  void command({ action: 'prev' });
}

function onSeek(event: MouseEvent): void {
  const target = event.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  void command({ action: 'seek', position: Math.round(ratio * state.value.duration) });
}

function seekTo(position: number): void {
  void command({ action: 'seek', position });
}

function onVolume(event: Event): void {
  void command({ action: 'volume', volume: Number((event.target as HTMLInputElement).value) });
}

async function toggleFav(track: Track): Promise<void> {
  await invoke('library.favorite', { track });
  await loadLibrary();
}

async function download(track: Track): Promise<void> {
  notice.value = '开始下载：' + track.name;
  try {
    await invoke('download.track', { track, dataDir });
    await loadDownloads();
    await aicode.toast('下载完成：' + track.name);
    notice.value = '';
  } catch (error) {
    notice.value = '下载失败：' + (error as Error).message;
  }
}

async function removeDownload(id: number): Promise<void> {
  await invoke('download.remove', { id });
  await loadDownloads();
}

/** 已下载文件由本地媒体服务器按 Range 提供，可拖动播放。 */
async function playDownload(item: { id: number; name: string; artist: string }): Promise<void> {
  await playAllDownloads(downloads.value.findIndex((entry) => entry.id === item.id));
}

async function playAllDownloads(startIndex: number): Promise<void> {
  if (!downloads.value.length) return;
  engine.unlock();
  const queue: Track[] = downloads.value.map((item) => ({
    id: item.id,
    name: item.name,
    artist: item.artist,
    album: '本地下载',
    duration: 0,
    cover: '',
    fee: 0,
    artistIds: [],
    albumId: 0
  }));
  await command({ action: 'playQueue', tracks: queue, index: Math.max(0, startIndex), autoplay: true });
}

/** 灵动岛面板里的列表点击：队列与收藏各自成队列。 */
async function onIslandPlayAt(payload: { list: 'queue' | 'favorites'; index: number }): Promise<void> {
  const list = payload.list === 'queue' ? state.value.queue : library.value.favorites;
  if (!list.length) return;
  engine.unlock();
  await playQueue(list, Math.max(0, Math.min(payload.index, list.length - 1)));
}

// ---------------------------------------------------------------------------
// 主题
// ---------------------------------------------------------------------------

type ThemeId = 'jade' | 'amber' | 'violet' | 'ocean' | 'rose' | 'mono';

const THEMES: Array<{ id: ThemeId; label: string; accent: string; glow: string }> = [
  { id: 'jade', label: '翡翠', accent: '#1f9d76', glow: '#40e0a0' },
  { id: 'amber', label: '琥珀', accent: '#c8791f', glow: '#ffc46b' },
  { id: 'violet', label: '紫罗兰', accent: '#7a5cd6', glow: '#b9a4ff' },
  { id: 'ocean', label: '深海', accent: '#1f6f9d', glow: '#5ec8ff' },
  { id: 'rose', label: '玖瑰', accent: '#c0395f', glow: '#ff8fa8' },
  { id: 'mono', label: '墨白', accent: '#5b6470', glow: '#b9c2cc' }
];

const themeId = ref<ThemeId>('jade');
const themeIndex = computed(() => Math.max(0, THEMES.findIndex((item) => item.id === themeId.value)));

function applyTheme(id: ThemeId): void {
  const theme = THEMES.find((item) => item.id === id) ?? THEMES[0];
  themeId.value = theme.id;
  const root = document.documentElement;
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--accent-glow', theme.glow);
}

function cycleTheme(): void {
  const next = THEMES[(themeIndex.value + 1) % THEMES.length];
  applyTheme(next.id);
  void aicode.fs
    .write('data://theme.json', JSON.stringify({ id: next.id }))
    .catch(() => undefined);
  void aicode.toast('主题：' + next.label);
}

function pickTheme(id: ThemeId): void {
  applyTheme(id);
  void aicode.fs.write('data://theme.json', JSON.stringify({ id })).catch(() => undefined);
}

async function loadTheme(): Promise<void> {
  try {
    const file = await aicode.fs.read('data://theme.json');
    const saved = JSON.parse(file.content) as { id?: ThemeId };
    if (saved.id && THEMES.some((item) => item.id === saved.id)) {
      applyTheme(saved.id);
      return;
    }
  } catch {
    // 没有存档时用默认主题。
  }
  applyTheme('jade');
}

// ---------------------------------------------------------------------------
// 启动恢复
// ---------------------------------------------------------------------------

/**
 * 恢复上次的播放会话。
 *
 * 队列、当前曲目、播放位置、音量与模式都存在 data://player.json；
 * 进页面时直接把当前曲目重新加载并 seek 回上次位置。
 * 浏览器策略要求用户手势才能出声，所以恢复后先处于就绪状态，
 * 由用户点一下播放键继续，不假装已经自动出声。
 */
async function resumeLastSession(): Promise<void> {
  if (!state.value.queue.length || state.value.index < 0) return;
  // 进程侧已有完整存档，交给它重新加载并 seek 回上次位置。
  const result = await invoke<{ resumed: boolean }>('player.autoResume', { dataDir }).catch(() => ({
    resumed: false
  }));
  await loadState();
  if (result.resumed) {
    await aicode.toast('已恢复上次播放，点播放继续').catch(() => undefined);
  }
}

function openAddTo(track: Track): void {
  pendingTrack.value = track;
  showAddTo.value = true;
}

async function addTo(playlistId: string): Promise<void> {
  if (!pendingTrack.value) return;
  await invoke('library.addToPlaylist', { playlistId, track: pendingTrack.value });
  await loadLibrary();
  showAddTo.value = false;
  await aicode.toast('已加入歌单');
}

async function createPlaylist(): Promise<void> {
  await invoke('library.createPlaylist', { name: newPlaylistName.value });
  newPlaylistName.value = '';
  showCreatePlaylist.value = false;
  await loadLibrary();
}

async function renamePlaylist(item: LocalPlaylist): Promise<void> {
  const name = window.prompt('新名称', item.name);
  if (!name) return;
  await invoke('library.renamePlaylist', { id: item.id, name });
  await loadLibrary();
}

async function deletePlaylist(id: string): Promise<void> {
  if (!window.confirm('确定删除这个歌单？')) return;
  await invoke('library.deletePlaylist', { id });
  await loadLibrary();
}

function openLocalPlaylist(item: LocalPlaylist): void {
  activeLocal.value = item;
  showLocalPlaylist.value = true;
}

async function removeFromLocal(playlistId: string, trackId: number): Promise<void> {
  await invoke('library.removeFromPlaylist', { playlistId, trackId });
  await loadLibrary();
  activeLocal.value = library.value.playlists.find((item) => item.id === playlistId) ?? null;
}

async function clearHistory(): Promise<void> {
  await invoke('library.clearHistory');
  await loadLibrary();
}

async function clearSearches(): Promise<void> {
  await invoke('library.clearSearches');
  await loadLibrary();
}

async function moveTrack(from: number, to: number): Promise<void> {
  if (to < 0) return;
  await command({ action: 'reorder', index: from, position: to });
}

async function removeTrack(index: number): Promise<void> {
  await command({ action: 'removeFromQueue', index });
}

async function clearQueue(): Promise<void> {
  await command({ action: 'clearQueue' });
}

async function saveCookie(): Promise<void> {
  savingCookie.value = true;
  try {
    const result = await invoke<{ nickname: string }>('account.saveCookie', { cookie: cookieInput.value });
    await loadAccount();
    await aicode.toast(result.nickname ? `已登录：${result.nickname}` : '已清除登录状态');
  } catch (error) {
    notice.value = '保存失败：' + (error as Error).message;
  } finally {
    savingCookie.value = false;
  }
}

async function logout(): Promise<void> {
  await invoke('account.logout');
  await loadAccount();
  await aicode.toast('已退出登录');
}

async function loadDaily(): Promise<void> {
  loadingDaily.value = true;
  try {
    const result = await invoke<{ tracks: Track[] }>('account.daily');
    await playQueue(result.tracks, 0);
  } catch (error) {
    notice.value = '获取每日推荐失败：' + (error as Error).message;
  } finally {
    loadingDaily.value = false;
  }
}

// ---------------------------------------------------------------------------
// 灵动岛
// ---------------------------------------------------------------------------

const islandEnabled = ref(true);
const islandMode = ref<'overlay' | 'inApp'>('inApp');
const islandError = ref('');
const islandTop = ref(8);
const islandScale = ref(1);
const islandOpacity = ref(0.62);

const islandModeLabel = computed(() =>
  islandMode.value === 'overlay' ? '系统浮层（跨应用）' : '应用内（点此重试浮层）'
);

async function loadIsland(): Promise<void> {
  const settings = await invoke<{
    enabled: boolean;
    effective: 'overlay' | 'inApp';
    lastError: string;
    offsetTop: number;
    scale: number;
    opacity: number;
  }>('island.settings').catch(() => ({
    enabled: true,
    effective: 'inApp' as const,
    lastError: '',
    offsetTop: 8,
    scale: 1,
    opacity: 0.62
  }));
  islandEnabled.value = settings.enabled;
  islandMode.value = settings.effective;
  islandError.value = settings.lastError;
  islandTop.value = settings.offsetTop;
  islandScale.value = settings.scale;
  islandOpacity.value = settings.opacity;
}

/** 位置/大小/透明度只在本地持久化，不需要重建浮层。 */
function persistIslandLook(): void {
  void invoke('island.update', {
    offsetTop: islandTop.value,
    scale: islandScale.value,
    opacity: islandOpacity.value
  }).catch(() => undefined);
}

function onIslandTop(event: Event): void {
  islandTop.value = Number((event.target as HTMLInputElement).value);
  persistIslandLook();
}

function onIslandScale(event: Event): void {
  islandScale.value = Number((event.target as HTMLInputElement).value);
  persistIslandLook();
}

function onIslandOpacity(event: Event): void {
  islandOpacity.value = Number((event.target as HTMLInputElement).value);
  persistIslandLook();
}

/** 开关灵动岛；开启时优先尝试系统浮层，没权限就留在应用内。 */
async function toggleIsland(): Promise<void> {
  const next = !islandEnabled.value;
  await invoke('island.update', { enabled: next }).catch(() => undefined);
  islandEnabled.value = next;
  if (next) {
    await retryIslandOverlay();
  } else {
    islandMode.value = 'inApp';
    islandError.value = '';
  }
}

/** 手动重试浮层：用户在系统里给了权限后，点这里切到跨应用。 */
async function retryIslandOverlay(): Promise<void> {
  if (!islandEnabled.value) return;
  const result = await invoke<{ mode: 'overlay' | 'inApp'; error: string }>('island.ensure', {
    force: true
  }).catch((error) => ({ mode: 'inApp' as const, error: (error as Error).message }));
  islandMode.value = result.mode;
  islandError.value = result.error;
  await aicode
    .toast(result.mode === 'overlay' ? '灵动岛已显示在其他应用上层' : '灵动岛仅在本应用内显示')
    .catch(() => undefined);
}


// ---------------------------------------------------------------------------
// 扫码登录
// ---------------------------------------------------------------------------

async function startQrLogin(): Promise<void> {
  showLogin.value = true;
  qrExpired.value = false;
  qrCode.value = 0;
  qrMessage.value = '正在获取二维码';
  qrSvg.value = '';
  window.clearInterval(qrTimer);
  try {
    const result = await invoke<{ key: string; url: string }>('account.qrStart');
    qrKey.value = result.key;
    qrUrl.value = result.url;
    qrSvg.value = await makeQrSvg(result.url);
    qrMessage.value = '等待扫码';
    qrTimer = window.setInterval(pollQr, 2000);
  } catch (error) {
    qrMessage.value = '获取二维码失败：' + (error as Error).message;
  }
}

async function pollQr(): Promise<void> {
  if (!qrKey.value) return;
  try {
    const result = await invoke<{ code: number; message: string; loggedIn?: boolean; nickname?: string }>(
      'account.qrCheck',
      { key: qrKey.value }
    );
    qrCode.value = result.code;
    qrMessage.value = result.message;
    if (result.code === 803) {
      window.clearInterval(qrTimer);
      await loadAccount();
      await aicode.toast('登录成功：' + (result.nickname || ''));
      showLogin.value = false;
    } else if (result.code === 800) {
      window.clearInterval(qrTimer);
      qrExpired.value = true;
    }
  } catch (error) {
    qrMessage.value = (error as Error).message;
  }
}

async function makeQrSvg(text: string): Promise<string> {
  const mod = await import('qrcode-generator');
  const factory = (mod.default ?? mod) as unknown as (typeNumber: number, level: string) => {
    addData(data: string): void;
    make(): void;
    createSvgTag(options: { cellSize: number; margin: number }): string;
  };
  const qr = factory(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 1 });
}

async function openQrInBrowser(): Promise<void> {
  if (!qrUrl.value) return;
  await aicode.ui.openUrl(qrUrl.value);
}

function closeLogin(): void {
  showLogin.value = false;
  window.clearInterval(qrTimer);
}

// ---------------------------------------------------------------------------
// 评论与相似
// ---------------------------------------------------------------------------

async function openComments(): Promise<void> {
  if (!current.value) return;
  showComments.value = true;
  comments.value = [];
  const result = await invoke<{ comments: typeof comments.value }>('song.comments', {
    id: current.value.id,
    limit: 30
  }).catch(() => ({ comments: [] }));
  comments.value = result.comments;
}

async function openSimilar(): Promise<void> {
  if (!current.value) return;
  const result = await invoke<{ tracks: Track[] }>('song.similar', { id: current.value.id }).catch(() => ({ tracks: [] }));
  if (!result.tracks.length) {
    await aicode.toast('没有相似歌曲');
    return;
  }
  detail.value = { id: 0, name: '相似歌曲', cover: '', trackCount: result.tracks.length, creator: '' };
  detailTracks.value = result.tracks;
  detailSaved.value = false;
  detailKind.value = 'playlist';
  showLyric.value = false;
  transitionName.value = 'slide-left';
  previousView.value = view.value === 'detail' ? 'home' : view.value;
  view.value = 'detail';
}

// ---------------------------------------------------------------------------
// 歌词
// ---------------------------------------------------------------------------

async function loadLyric(): Promise<void> {
  const track = current.value;
  if (!track) {
    lyricLines.value = [];
    return;
  }
  try {
    const result = await invoke<{ lyric: string }>('song.lyric', { id: track.id });
    lyricLines.value = parseLyric(result.lyric);
  } catch {
    lyricLines.value = [];
  }
}

function parseLyric(raw: string): Array<{ time: number; text: string }> {
  const lines: Array<{ time: number; text: string }> = [];
  const pattern = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
  for (const line of raw.split('\n')) {
    pattern.lastIndex = 0;
    const matches = [...line.matchAll(pattern)];
    if (!matches.length) continue;
    const text = line.replace(pattern, '').trim();
    if (!text) continue;
    for (const match of matches) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const ms = Number(match[3] ?? 0);
      lines.push({ time: minutes * 60 + seconds + ms / 1000, text });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

watch(
  () => state.value.position,
  (position) => {
    if (!showLyric.value || !lyricLines.value.length) return;
    let index = 0;
    for (let i = 0; i < lyricLines.value.length; i += 1) {
      if (lyricLines.value[i].time <= position + 0.2) index = i;
      else break;
    }
    if (index !== activeLyric.value) {
      activeLyric.value = index;
      const box = lyricBox.value;
      if (box) {
        const target = box.children[index] as HTMLElement | undefined;
        if (target) box.scrollTo({ top: target.offsetTop - box.clientHeight / 2 + 20, behavior: 'smooth' });
      }
    }
  }
);

watch(currentId, () => {
  void loadLyric();
  void loadState();
});

/**
 * 页面刚打开时可能错过进程已经发出的 audio.command，
 * 所以监听建好后主动拉一次最后一条指令补上。
 */
let appliedSeq = 0;

function applyAudioCommand(command: EngineCommand & { target?: string; seq?: number }): void {
  if (command.target && command.target !== 'panel') return;
  if (typeof command.seq === 'number') {
    if (command.seq <= appliedSeq) return;
    appliedSeq = command.seq;
  }
  engine.apply(command);
}

async function syncLastCommand(): Promise<void> {
  const result = await invoke<{ command: (EngineCommand & { target?: string; seq?: number }) | null }>(
    'player.lastCommand'
  ).catch(() => ({ command: null }));
  if (result.command) applyAudioCommand(result.command);
}

const offEvents = aicode.events.on((event) => {
  if (event.name === 'player.state') {
    state.value = event.payload as unknown as PlayerState;
  } else if (event.name === 'audio.command') {
    applyAudioCommand(event.payload as unknown as EngineCommand & { target?: string; seq?: number });
  } else if (event.name === 'overlay.action') {
    // 浮层里的列表点击转回主面板执行。
    const payload = event.payload as { type?: string; payload?: { list?: 'queue' | 'favorites'; index?: number } };
    if (payload.type === 'play.at' && payload.payload) {
      void onIslandPlayAt({
        list: payload.payload.list === 'favorites' ? 'favorites' : 'queue',
        index: Number(payload.payload.index ?? 0)
      });
    }
  }
});

onMounted(async () => {
  const context = await aicode.context();
  if (!('overlayId' in context)) dataDir = context.dataDir ?? '';
  // 提示层是固定定位，页面滚动或键盘弹出时要重新对齐。
  window.addEventListener('scroll', onWindowScroll, true);
  window.addEventListener('resize', onWindowResize);
  await loadTheme();
  await loadIsland();
  await refreshAll();
  hotWords.value = (await invoke<{ words: string[] }>('search.hot').catch(() => ({ words: [] }))).words;
  topLists.value = (await invoke<{ lists: Array<{ id: number; name: string }> }>('playlist.toplists').catch(() => ({ lists: [] }))).lists;
  recommend.value = (await invoke<{ playlists: PlaylistRef[] }>('playlist.recommend').catch(() => ({ playlists: [] }))).playlists;
  await loadLyric();
  // 先补上启动阶段可能错过的音频指令，再尝试恢复上次播放。
  await syncLastCommand();
  await resumeLastSession();
});

onUnmounted(() => {
  offEvents();
  window.clearInterval(qrTimer);
  window.clearTimeout(suggestTimer);
  window.removeEventListener('scroll', onWindowScroll, true);
  window.removeEventListener('resize', onWindowResize);
});
</script>

<style>
/* 主题变量挂在 :root，切换主题只需改这几个变量。 */
:root {
  --accent: #1f9d76;
  --accent-glow: #40e0a0;
}
</style>

<style scoped>
.app {
  --pad: 14px;
  /* 主题色由 :root 上的 --accent 提供，这里只定义派生变量。 */
  --accent-soft: color-mix(in srgb, var(--accent) 14%, transparent);
  --accent-line: color-mix(in srgb, var(--accent) 32%, transparent);
  --glass: color-mix(in srgb, var(--aicode-bg) 72%, transparent);
  --glass-strong: color-mix(in srgb, var(--aicode-bg) 88%, transparent);
  box-sizing: border-box;
  position: relative;
  width: 100%;
  max-width: 860px;
  margin: 0 auto;
  min-height: 100%;
  padding: var(--pad) var(--pad) 28px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: var(--aicode-on-surface);
  background: var(--aicode-bg);
}

/* 顶部环境光：大半径模糊色块，只做背景氛围，不参与布局。 */
.app::before {
  content: '';
  position: fixed;
  top: -180px;
  left: 50%;
  width: 520px;
  height: 520px;
  margin-left: -260px;
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--accent) 26%, transparent), transparent 68%);
  filter: blur(60px);
  pointer-events: none;
  z-index: 0;
  animation: auraFloat 14s ease-in-out infinite;
}

.app > * {
  position: relative;
  z-index: 1;
}

.app.has-track {
  /* 播放条 + 灵动岛 + 系统手势区，三项都要留出来。 */
  padding-bottom: calc(196px + env(safe-area-inset-bottom, 0px));
}

/* ---------- 顶栏 ---------- */
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.brand-mark {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 14%, transparent);
  flex: none;
}

.brand-text {
  min-width: 0;
}

.brand-text h1 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

.brand-text p {
  margin: 2px 0 0;
  font-size: 11px;
  color: color-mix(in srgb, var(--aicode-on-surface) 58%, transparent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topbar-actions {
  display: flex;
  gap: 6px;
  flex: none;
}

.ghost-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 34px;
  height: 34px;
  padding: 0 10px;
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 12%, transparent);
  border-radius: 10px;
  background: transparent;
  color: var(--aicode-on-surface);
  transition: background 180ms ease, border-color 180ms ease, transform 180ms ease;
}

.ghost-btn:active {
  transform: scale(0.94);
  background: color-mix(in srgb, var(--aicode-on-surface) 8%, transparent);
}

.ghost-btn.wide {
  width: 100%;
}

/* ---------- 搜索 ---------- */
.searchbar {
  position: relative;
  /* 高于同级的导航栏与内容区：否则下拉提示会被它们盖住。 */
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 6px 0 12px;
  border-radius: 14px;
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 11%, transparent);
  background: var(--glass);
  backdrop-filter: blur(16px) saturate(1.5);
  transition: border-color 200ms ease, background 200ms ease, box-shadow 200ms ease;
}

.searchbar.focused {
  border-color: color-mix(in srgb, var(--accent) 60%, transparent);
  background: color-mix(in srgb, var(--accent) 6%, transparent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent);
}

.search-icon {
  color: color-mix(in srgb, var(--aicode-on-surface) 55%, transparent);
  flex: none;
}

.search-input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: inherit;
  font-size: 14px;
  height: 100%;
}

.search-input::placeholder {
  color: color-mix(in srgb, var(--aicode-on-surface) 42%, transparent);
}

.clear-btn {
  border: 0;
  background: transparent;
  color: color-mix(in srgb, var(--aicode-on-surface) 50%, transparent);
  padding: 4px;
  display: grid;
  place-items: center;
}

.search-go {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 9px;
  background: var(--accent);
  color: #fff;
  display: grid;
  place-items: center;
  flex: none;
  transition: transform 160ms ease, opacity 160ms ease;
}

.search-go:disabled {
  opacity: 0.55;
}

.search-go:active {
  transform: scale(0.92);
}

.flip {
  transform: rotate(180deg);
}

.suggest-list {
  /* 固定定位，不参与页面流，也不受祖先 overflow 与层叠上下文影响。 */
  position: fixed;
  z-index: 40;
  margin: 0;
  padding: 6px;
  list-style: none;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 12%, transparent);
  background: var(--aicode-bg);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.2);
  max-height: 46vh;
  overflow-y: auto;
}

.suggest-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 8px;
  font-size: 13px;
  color: color-mix(in srgb, var(--aicode-on-surface) 82%, transparent);
}

.suggest-list li:active {
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}

/* ---------- 导航 ---------- */
.tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 14px;
  background: var(--glass);
  backdrop-filter: blur(16px) saturate(1.4);
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 8%, transparent);
}

.tab {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 7px 4px 6px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: color-mix(in srgb, var(--aicode-on-surface) 58%, transparent);
  font-size: 11px;
  transition: color 200ms ease, background 200ms ease, transform 160ms ease;
}

.tab.active {
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 10%, transparent);
}

.tab:active {
  transform: scale(0.95);
}

.tab-indicator {
  position: absolute;
  bottom: 2px;
  width: 14px;
  height: 2px;
  border-radius: 2px;
  background: currentColor;
  transition: opacity 220ms ease;
}

/* ---------- 通用 ---------- */
.notice {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 9px 12px;
  border-radius: 10px;
  font-size: 12.5px;
  line-height: 1.5;
  background: color-mix(in srgb, var(--aicode-warning, #b8860b) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--aicode-warning, #b8860b) 26%, transparent);
}

.notice span {
  flex: 1;
}

.notice-close {
  border: 0;
  background: transparent;
  color: inherit;
  padding: 2px;
  opacity: 0.6;
}

.content {
  flex: 1;
  min-height: 0;
}

.view {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 4px;
}

.section-head h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

.section-hint {
  font-size: 11px;
  color: color-mix(in srgb, var(--aicode-on-surface) 52%, transparent);
}

.text-btn {
  border: 0;
  background: transparent;
  color: var(--accent);
  font-size: 12px;
  padding: 2px 0;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 11px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 13%, transparent);
  background: transparent;
  color: var(--aicode-on-surface);
  font-size: 12.5px;
  transition: transform 160ms ease, background 180ms ease, border-color 180ms ease;
}

.chip.subtle {
  color: color-mix(in srgb, var(--aicode-on-surface) 72%, transparent);
}

.chip:active {
  transform: scale(0.95);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}

/* 榜单 */
.rank-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 8px;
}

.rank-card {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 11px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 10%, transparent);
  background: var(--glass);
  backdrop-filter: blur(12px) saturate(1.3);
  color: var(--aicode-on-surface);
  text-align: left;
  animation: cardIn 340ms cubic-bezier(0.22, 1, 0.36, 1) both;
  transition: transform 180ms ease, border-color 180ms ease;
}

.rank-card:active {
  transform: scale(0.97);
  border-color: color-mix(in srgb, var(--accent) 40%, transparent);
}

.rank-badge {
  width: 24px;
  height: 24px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 600;
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  flex: none;
}

.rank-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.rank-name {
  font-size: 12.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-sub {
  font-size: 10.5px;
  color: color-mix(in srgb, var(--aicode-on-surface) 52%, transparent);
}

.rank-arrow {
  color: color-mix(in srgb, var(--aicode-on-surface) 34%, transparent);
  flex: none;
}

/* 封面网格 */
.cover-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 10px;
}

.cover-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--aicode-on-surface);
  text-align: left;
  animation: cardIn 360ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.cover-img-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: 12px;
  overflow: hidden;
  background: color-mix(in srgb, var(--aicode-on-surface) 7%, transparent);
}

.cover-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
}

.cover-card:active .cover-img-wrap img {
  transform: scale(1.06);
}

.cover-play {
  position: absolute;
  right: 7px;
  bottom: 7px;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #fff;
  background: color-mix(in srgb, var(--accent) 88%, transparent);
  opacity: 0;
  transform: translateY(4px);
  transition: opacity 200ms ease, transform 200ms ease;
}

.cover-card:active .cover-play,
.cover-card:hover .cover-play {
  opacity: 1;
  transform: translateY(0);
}

.cover-name {
  font-size: 12px;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.cover-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  color: color-mix(in srgb, var(--aicode-on-surface) 40%, transparent);
}

.cover-fallback.small {
  width: 100%;
  height: 100%;
}

/* 列表 */
.list {
  display: flex;
  flex-direction: column;
}

.list.compact .row {
  padding: 10px 0;
}

.row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid color-mix(in srgb, var(--aicode-on-surface) 7%, transparent);
  animation: rowIn 300ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.row.playing .row-title {
  color: var(--accent);
  font-weight: 600;
}

.row-cover {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  overflow: hidden;
  border: 0;
  padding: 0;
  flex: none;
  background: color-mix(in srgb, var(--aicode-on-surface) 7%, transparent);
}

.row-cover.round {
  border-radius: 50%;
}

.row-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.row-cover-mask {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #fff;
  background: rgba(0, 0, 0, 0.36);
  opacity: 0;
  transition: opacity 180ms ease;
}

.row-cover:active .row-cover-mask {
  opacity: 1;
}

.row-index {
  width: 22px;
  text-align: center;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--aicode-on-surface) 48%, transparent);
  flex: none;
}

.row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.row-title {
  font-size: 13.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-sub {
  font-size: 11.5px;
  color: color-mix(in srgb, var(--aicode-on-surface) 56%, transparent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-time {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--aicode-on-surface) 48%, transparent);
  flex: none;
}

.row-chevron {
  color: color-mix(in srgb, var(--aicode-on-surface) 32%, transparent);
  flex: none;
}

.vip-tag {
  font-size: 9.5px;
  padding: 1px 5px;
  border-radius: 4px;
  color: #d48806;
  border: 1px solid color-mix(in srgb, #d48806 46%, transparent);
  flex: none;
}

.icon-act {
  border: 0;
  background: transparent;
  color: color-mix(in srgb, var(--aicode-on-surface) 62%, transparent);
  padding: 6px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  transition: color 160ms ease, transform 160ms ease, background 160ms ease;
  flex: none;
}

.icon-act:disabled {
  opacity: 0.3;
}

.icon-act:active {
  transform: scale(0.88);
  background: color-mix(in srgb, var(--aicode-on-surface) 8%, transparent);
}

.liked {
  color: var(--aicode-error, #e5484d);
  fill: currentColor;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 36px 12px;
  color: color-mix(in srgb, var(--aicode-on-surface) 42%, transparent);
  font-size: 12.5px;
}

.empty p {
  margin: 0;
}

/* 分段控件 */
.segmented {
  display: flex;
  gap: 4px;
  padding: 3px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--aicode-on-surface) 5%, transparent);
}

.seg {
  flex: 1;
  padding: 7px 6px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: color-mix(in srgb, var(--aicode-on-surface) 58%, transparent);
  font-size: 12.5px;
  transition: color 180ms ease, background 180ms ease;
}

.seg.active {
  color: var(--accent);
  background: color-mix(in srgb, var(--aicode-bg) 92%, var(--aicode-on-surface));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

/* 详情头 */
.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  padding: 6px 10px 6px 6px;
  border: 0;
  border-radius: 9px;
  background: color-mix(in srgb, var(--aicode-on-surface) 6%, transparent);
  color: var(--aicode-on-surface);
  font-size: 12.5px;
  transition: transform 160ms ease;
}

.back-btn:active {
  transform: scale(0.95);
}

.detail-head {
  display: flex;
  gap: 12px;
  align-items: flex-end;
}

.detail-cover {
  width: 108px;
  height: 108px;
  border-radius: 14px;
  overflow: hidden;
  flex: none;
  background: color-mix(in srgb, var(--aicode-on-surface) 7%, transparent);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
}

.detail-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.detail-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.detail-info h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.detail-info p {
  margin: 0;
  font-size: 11.5px;
  color: color-mix(in srgb, var(--aicode-on-surface) 56%, transparent);
}

.detail-actions {
  display: flex;
  gap: 6px;
  align-items: center;
}

.primary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 14px;
  height: 34px;
  border: 0;
  border-radius: 10px;
  background: var(--accent);
  color: #fff;
  font-size: 12.5px;
  font-weight: 500;
  transition: transform 160ms ease, opacity 160ms ease;
}

.primary-btn:disabled {
  opacity: 0.5;
}

.primary-btn:active {
  transform: scale(0.95);
}

.primary-btn.full {
  width: 100%;
}

/* 卡片 */
.card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 14px;
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 9%, transparent);
  background: var(--glass);
  backdrop-filter: blur(14px) saturate(1.3);
}

.card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--accent);
}

.card-head h2 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--aicode-on-surface);
}

.card-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: color-mix(in srgb, var(--aicode-on-surface) 60%, transparent);
}

.btn-row {
  display: flex;
  gap: 8px;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
  padding: 4px 0;
}

.setting-row > span:first-child {
  color: color-mix(in srgb, var(--aicode-on-surface) 78%, transparent);
}

.pill {
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 14%, transparent);
  background: transparent;
  color: var(--accent);
  font-size: 12px;
}

.theme-row {
  display: flex;
  gap: 10px;
  padding: 4px 0 2px;
}

.theme-dot {
  width: 34px;
  height: 34px;
  padding: 3px;
  border-radius: 50%;
  border: 1.5px solid transparent;
  background: transparent;
  transition: border-color 200ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.theme-dot-inner {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: radial-gradient(circle at 32% 28%, var(--dot-glow), var(--dot));
  box-shadow: 0 0 14px color-mix(in srgb, var(--dot) 55%, transparent);
  transition: transform 200ms ease, box-shadow 200ms ease;
}

.theme-dot:active {
  transform: scale(0.9);
}

.theme-dot.active {
  border-color: var(--dot);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dot) 22%, transparent);
}

.theme-dot.active .theme-dot-inner {
  transform: scale(1.06);
  box-shadow: 0 0 20px color-mix(in srgb, var(--dot) 75%, transparent);
}

.slider {
  flex: 1;
  max-width: 180px;
  accent-color: var(--accent);
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11.5px;
  color: color-mix(in srgb, var(--aicode-on-surface) 62%, transparent);
}

.inline-range {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  justify-content: flex-end;
}

.inline-range .slider {
  flex: 1;
  max-width: 130px;
}

.range-value {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
  min-width: 38px;
  text-align: right;
}

.island-error {
  color: var(--aicode-warning, #b8860b);
}

.manual summary {
  font-size: 12px;
  color: color-mix(in srgb, var(--aicode-on-surface) 60%, transparent);
  cursor: pointer;
}

.manual-input {
  width: 100%;
  min-height: 64px;
  margin: 8px 0;
  padding: 10px;
  box-sizing: border-box;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 14%, transparent);
  background: transparent;
  color: inherit;
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  resize: vertical;
}

.text-input {
  width: 100%;
  box-sizing: border-box;
  padding: 11px 12px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 14%, transparent);
  background: transparent;
  color: inherit;
  font-size: 13px;
}

/* ---------- 播放条 ---------- */
.player {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  /* 安全区与手势条取较大值，避免底部被系统条压住或留白不齐。 */
  padding: 0 var(--pad) max(14px, env(safe-area-inset-bottom, 0px));
  background: var(--glass-strong);
  backdrop-filter: blur(26px) saturate(1.7);
  border-top: 1px solid color-mix(in srgb, var(--aicode-on-surface) 9%, transparent);
}

.player-progress {
  position: relative;
  height: 3px;
  margin: 0 calc(var(--pad) * -1) 8px;
  background: color-mix(in srgb, var(--aicode-on-surface) 10%, transparent);
  overflow: hidden;
}

.player-progress-fill {
  height: 100%;
  background: var(--accent);
  transition: width 220ms linear;
}

.player-main {
  display: flex;
  align-items: center;
  gap: 10px;
}

.player-cover {
  position: relative;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  overflow: hidden;
  border: 0;
  padding: 0;
  flex: none;
  background: color-mix(in srgb, var(--aicode-on-surface) 8%, transparent);
}

.player-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.player-cover-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1.5px solid color-mix(in srgb, var(--accent) 60%, transparent);
  opacity: 0;
}

.player-cover-ring.spinning {
  opacity: 1;
  animation: pulseRing 2.4s ease-in-out infinite;
}

.player-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.player-title {
  font-size: 13px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-sub {
  font-size: 11px;
  color: color-mix(in srgb, var(--aicode-on-surface) 56%, transparent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: none;
}

.play-btn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 0;
  display: grid;
  place-items: center;
  background: var(--accent);
  color: #fff;
  transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}

.play-btn:active {
  transform: scale(0.9);
}

.player-spectrum {
  margin-top: 6px;
  opacity: 0.9;
}

/* ---------- 弹层 ---------- */
.sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 50;
  /*
   * 不用 flex 居中：旧版 WebView 的 align-items: center 会把 flex 子项
   * 按内容高度压缩，弹窗背景会被压成一条细条、内容溢出到外面。
   * 改成可滚动的块容器 + 子项 margin: auto，在 Android 10 上稳定居中。
   */
  display: block;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 20px 16px calc(20px + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.38);
  backdrop-filter: blur(14px) saturate(1.2);
}

.sheet {
  box-sizing: border-box;
  width: 100%;
  max-width: 640px;
  /* 上下 margin auto 配合块容器实现垂直居中，且不参与高度压缩。 */
  margin: auto;
  max-height: 78vh;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px 18px;
  border-radius: 20px;
  background: var(--aicode-bg);
  border: 1px solid color-mix(in srgb, var(--aicode-on-surface) 10%, transparent);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  overflow-y: auto;
}

/* 弹窗内容不允许被 flex 压缩，否则二维码、按钮会被压扁。 */
.sheet > * {
  flex: 0 0 auto;
  min-height: 0;
}

.sheet.tall {
  max-height: 84vh;
}

.sheet.small {
  gap: 10px;
}

.sheet-grab {
  /* 居中弹窗不再是从底部拖升的面板，这条拖拽柄没有意义，改成顶部装饰线。 */
  display: none;
}

.sheet-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sheet-title-row h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

/* ---------- 全屏歌词页 ---------- */
.lyric-page {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: calc(14px + env(safe-area-inset-top, 0px)) 16px calc(16px + env(safe-area-inset-bottom, 0px));
  background: var(--aicode-bg);
  overflow: hidden;
}

/* 封面取色大光斑，带呼吸；保留模糊背景的观感。 */
.lyric-glow {
  position: absolute;
  inset: -30% -20% auto -20%;
  height: 62vh;
  background-size: cover;
  background-position: center;
  filter: blur(64px) saturate(1.8);
  opacity: 0.42;
  pointer-events: none;
  animation: auraFloat 12s ease-in-out infinite;
}

.lyric-page > *:not(.lyric-glow) {
  position: relative;
  z-index: 1;
}

.lyric-top {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
}

.lyric-top-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: center;
}

.lyric-top-title {
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.lyric-top-sub {
  font-size: 11.5px;
  color: color-mix(in srgb, var(--aicode-on-surface) 56%, transparent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.lyric-close {
  border: 0;
  background: color-mix(in srgb, var(--aicode-on-surface) 7%, transparent);
  color: var(--aicode-on-surface);
  width: 34px;
  height: 34px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  flex: none;
  transition: transform 160ms ease, background 160ms ease;
}

.lyric-close:active {
  transform: scale(0.9);
  background: color-mix(in srgb, var(--accent) 16%, transparent);
}

.lyric-stage {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: none;
  padding: 4px 0;
}

.lyric-art {
  width: 74px;
  height: 74px;
  border-radius: 50%;
  overflow: hidden;
  flex: none;
  background: color-mix(in srgb, var(--aicode-on-surface) 8%, transparent);
  box-shadow: 0 8px 30px color-mix(in srgb, var(--accent) 28%, rgba(0, 0, 0, 0.2));
}

.lyric-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.lyric-art.spinning img {
  animation: spin 16s linear infinite;
}

.lyric-wave {
  flex: 1;
  min-width: 0;
  border-radius: 10px;
  padding: 4px 8px;
  background: color-mix(in srgb, var(--aicode-on-surface) 5%, transparent);
}

/* 歌词区：从顶部开始排，当前行居中高亮，上下行渐隐 */
.lyric-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 0;
  scroll-behavior: smooth;
  text-align: center;
  mask-image: linear-gradient(to bottom, transparent, #000 12%, #000 88%, transparent);
  -webkit-mask-image: linear-gradient(to bottom, transparent, #000 12%, #000 88%, transparent);
}

.lyric-line {
  margin: 0;
  padding: 9px 4px;
  font-size: 14.5px;
  line-height: 1.6;
  text-align: center;
  color: color-mix(in srgb, var(--aicode-on-surface) 42%, transparent);
  transition: color 260ms ease, transform 260ms ease, text-shadow 260ms ease;
}

.lyric-line.near {
  color: color-mix(in srgb, var(--aicode-on-surface) 62%, transparent);
}

.lyric-line.active {
  color: var(--accent);
  font-weight: 600;
  transform: scale(1.04);
  text-shadow:
    0 0 12px color-mix(in srgb, var(--accent) 70%, transparent),
    0 0 28px color-mix(in srgb, var(--accent-glow, var(--accent)) 45%, transparent),
    0 0 46px color-mix(in srgb, var(--accent-glow, var(--accent)) 22%, transparent);
}

.lyric-bottom {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.lyric-progress {
  position: relative;
  height: 3px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--aicode-on-surface) 16%, transparent);
  cursor: pointer;
}

.lyric-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--accent);
  box-shadow: 0 0 14px color-mix(in srgb, var(--accent) 70%, transparent);
  transition: width 220ms linear;
}

.lyric-times {
  display: flex;
  justify-content: space-between;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--aicode-on-surface) 55%, transparent);
}

.lyric-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
}

.lyric-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
}

.lyric-page-enter-active,
.lyric-page-leave-active {
  transition: opacity 280ms ease, transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
}

.lyric-page-enter-from,
.lyric-page-leave-to {
  opacity: 0;
  transform: translateY(24px) scale(0.98);
}

.comment-scroll {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.comment {
  display: flex;
  gap: 9px;
}

.comment-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  overflow: hidden;
  flex: none;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--aicode-on-surface) 8%, transparent);
  color: color-mix(in srgb, var(--aicode-on-surface) 50%, transparent);
}

.comment-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.comment-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.comment-user {
  font-size: 11.5px;
  color: var(--accent);
}

.comment-text {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  word-break: break-word;
}

.comment-meta {
  font-size: 10.5px;
  color: color-mix(in srgb, var(--aicode-on-surface) 46%, transparent);
}

/* 二维码 */
.qr-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.qr-frame {
  position: relative;
  width: 190px;
  height: 190px;
  padding: 10px;
  border-radius: 14px;
  background: #fff;
  display: grid;
  place-items: center;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.14);
}

.qr-svg :deep(svg) {
  width: 100%;
  height: 100%;
  display: block;
}

.qr-loading {
  display: grid;
  place-items: center;
}

.qr-expired-mask {
  position: absolute;
  inset: 0;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: rgba(255, 255, 255, 0.94);
  color: #333;
  font-size: 12.5px;
}

.qr-expired-mask p {
  margin: 0;
}

.qr-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 12.5px;
  color: var(--accent);
}

.qr-hint {
  margin: 0;
  font-size: 11px;
  line-height: 1.6;
  text-align: center;
  color: color-mix(in srgb, var(--aicode-on-surface) 52%, transparent);
}

/* 加载点 */
.dot-spin {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
  animation: spin 700ms linear infinite;
}

/* ---------- 过渡 ---------- */
.fade-up-enter-active,
.fade-up-leave-active {
  transition: opacity 220ms ease, transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}

.fade-up-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.fade-up-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.slide-left-enter-active,
.slide-left-leave-active,
.slide-right-enter-active,
.slide-right-leave-active {
  transition: opacity 220ms ease, transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.slide-left-enter-from {
  opacity: 0;
  transform: translateX(22px);
}

.slide-left-leave-to {
  opacity: 0;
  transform: translateX(-14px);
}

.slide-right-enter-from {
  opacity: 0;
  transform: translateX(-22px);
}

.slide-right-leave-to {
  opacity: 0;
  transform: translateX(14px);
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 240ms ease;
}

.sheet-enter-active .sheet,
.sheet-leave-active .sheet {
  transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
}

.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}

.sheet-enter-from .sheet,
.sheet-leave-to .sheet {
  /* 居中弹窗用缩放淡入，不再从屏幕底部滑上来。 */
  transform: scale(0.94) translateY(10px);
  opacity: 0;
}

.suggest-enter-active,
.suggest-leave-active {
  transition: opacity 160ms ease, transform 180ms ease;
}

.suggest-enter-from,
.suggest-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@keyframes cardIn {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes rowIn {
  from {
    opacity: 0;
    transform: translateX(-6px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes pulseRing {
  0%,
  100% {
    opacity: 0.35;
    transform: scale(1);
  }
  50% {
    opacity: 0.9;
    transform: scale(1.06);
  }
}

@keyframes auraFloat {
  0%,
  100% {
    transform: translate3d(0, 0, 0) scale(1);
    opacity: 0.55;
  }
  33% {
    transform: translate3d(24px, 18px, 0) scale(1.08);
    opacity: 0.75;
  }
  66% {
    transform: translate3d(-18px, 26px, 0) scale(0.96);
    opacity: 0.6;
  }
}

/* 按钮光泽：按下时从左侧扫过一道亮带。 */
.primary-btn,
.play-btn,
.search-go {
  position: relative;
  overflow: hidden;
}

.primary-btn::after,
.play-btn::after,
.search-go::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(115deg, transparent 30%, rgba(255, 255, 255, 0.42) 50%, transparent 70%);
  transform: translateX(-120%);
  pointer-events: none;
}

.primary-btn:active::after,
.play-btn:active::after,
.search-go:active::after {
  animation: sheen 520ms ease;
}

@keyframes sheen {
  to {
    transform: translateX(120%);
  }
}

/* 列表行悬停微亮，点击时下沉。 */
.row {
  transition: background 200ms ease, transform 180ms ease;
}

.row:active {
  background: color-mix(in srgb, var(--accent) 7%, transparent);
  transform: scale(0.995);
}

/* 封面卡片悬停阴影与抬升。 */
.cover-card,
.rank-card {
  transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 240ms ease;
}

.cover-card:hover,
.rank-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.14);
}

/* 正在播放的行左侧强调条。 */
.row.playing {
  position: relative;
}

.row.playing::before {
  content: '';
  position: absolute;
  left: -8px;
  top: 50%;
  width: 3px;
  height: 18px;
  margin-top: -9px;
  border-radius: 2px;
  background: var(--accent);
  animation: barPulse 1.6s ease-in-out infinite;
}

@keyframes barPulse {
  0%,
  100% {
    opacity: 0.55;
    transform: scaleY(0.7);
  }
  50% {
    opacity: 1;
    transform: scaleY(1);
  }
}

/* 歌词当前行轻微发光。 */
.lyric-line.active {
  text-shadow: 0 0 18px color-mix(in srgb, var(--accent) 45%, transparent);
}

/* 播放条封面外发光。 */
.player-cover {
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 22%, transparent);
}

@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 1ms !important;
    transition-duration: 1ms !important;
  }
}
</style>
