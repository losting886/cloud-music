(function polyfill() {
  const relList = document.createElement("link").relList;
  if (relList && relList.supports && relList.supports("modulepreload")) {
    return;
  }
  for (const link of document.querySelectorAll('link[rel="modulepreload"]')) {
    processPreload(link);
  }
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type !== "childList") {
        continue;
      }
      for (const node of mutation.addedNodes) {
        if (node.tagName === "LINK" && node.rel === "modulepreload")
          processPreload(node);
      }
    }
  }).observe(document, { childList: true, subtree: true });
  function getFetchOpts(link) {
    const fetchOpts = {};
    if (link.integrity) fetchOpts.integrity = link.integrity;
    if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
    if (link.crossOrigin === "use-credentials")
      fetchOpts.credentials = "include";
    else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
    else fetchOpts.credentials = "same-origin";
    return fetchOpts;
  }
  function processPreload(link) {
    if (link.ep)
      return;
    link.ep = true;
    const fetchOpts = getFetchOpts(link);
    fetch(link.href, fetchOpts);
  }
})();
const Vue = window.Vue;
if (!Vue) throw new Error("Aicode page requires /__aicode/vue.global.prod.js");
Vue.BaseTransition;
Vue.BaseTransitionPropsValidators;
Vue.Comment;
Vue.DeprecationTypes;
Vue.EffectScope;
Vue.ErrorCodes;
Vue.ErrorTypeStrings;
const Fragment = Vue.Fragment;
Vue.KeepAlive;
Vue.ReactiveEffect;
Vue.Static;
Vue.Suspense;
Vue.Teleport;
Vue.Text;
Vue.TrackOpTypes;
const Transition = Vue.Transition;
Vue.TransitionGroup;
Vue.TriggerOpTypes;
Vue.VueElement;
Vue.__esModule;
Vue.assertNumber;
Vue.callWithAsyncErrorHandling;
Vue.callWithErrorHandling;
Vue.camelize;
Vue.capitalize;
Vue.cloneVNode;
Vue.compatUtils;
Vue.compile;
const computed = Vue.computed;
const createApp = Vue.createApp;
const createBlock = Vue.createBlock;
const createCommentVNode = Vue.createCommentVNode;
const createElementBlock = Vue.createElementBlock;
const createElementVNode = Vue.createElementVNode;
Vue.createHydrationRenderer;
Vue.createPropsRestProxy;
Vue.createRenderer;
Vue.createSSRApp;
Vue.createSlots;
Vue.createStaticVNode;
const createTextVNode = Vue.createTextVNode;
const createVNode = Vue.createVNode;
Vue.customRef;
Vue.defineAsyncComponent;
const defineComponent = Vue.defineComponent;
Vue.defineCustomElement;
Vue.defineEmits;
Vue.defineExpose;
Vue.defineModel;
Vue.defineOptions;
Vue.defineProps;
Vue.defineSSRCustomElement;
Vue.defineSlots;
Vue.devtools;
Vue.effect;
Vue.effectScope;
Vue.getCurrentInstance;
Vue.getCurrentScope;
Vue.getCurrentWatcher;
Vue.getTransitionRawChildren;
Vue.guardReactiveProps;
Vue.h;
Vue.handleError;
Vue.hasInjectionContext;
Vue.hydrate;
Vue.hydrateOnIdle;
Vue.hydrateOnInteraction;
Vue.hydrateOnMediaQuery;
Vue.hydrateOnVisible;
Vue.initCustomFormatter;
Vue.initDirectivesForSSR;
Vue.inject;
Vue.isMemoSame;
Vue.isProxy;
Vue.isReactive;
Vue.isReadonly;
Vue.isRef;
Vue.isRuntimeOnly;
Vue.isShallow;
Vue.isVNode;
Vue.markRaw;
Vue.mergeDefaults;
Vue.mergeModels;
Vue.mergeProps;
const nextTick = Vue.nextTick;
Vue.nodeOps;
const normalizeClass = Vue.normalizeClass;
Vue.normalizeProps;
const normalizeStyle = Vue.normalizeStyle;
Vue.onActivated;
Vue.onBeforeMount;
Vue.onBeforeUnmount;
Vue.onBeforeUpdate;
Vue.onDeactivated;
Vue.onErrorCaptured;
const onMounted = Vue.onMounted;
Vue.onRenderTracked;
Vue.onRenderTriggered;
Vue.onScopeDispose;
Vue.onServerPrefetch;
const onUnmounted = Vue.onUnmounted;
Vue.onUpdated;
Vue.onWatcherCleanup;
const openBlock = Vue.openBlock;
Vue.patchProp;
Vue.popScopeId;
Vue.provide;
Vue.proxyRefs;
Vue.pushScopeId;
Vue.queuePostFlushCb;
Vue.reactive;
Vue.readonly;
const ref = Vue.ref;
Vue.registerRuntimeCompiler;
Vue.render;
const renderList = Vue.renderList;
Vue.renderSlot;
Vue.resolveComponent;
Vue.resolveDirective;
Vue.resolveDynamicComponent;
Vue.resolveFilter;
Vue.resolveTransitionHooks;
Vue.setBlockTracking;
Vue.setDevtoolsHook;
Vue.setTransitionHooks;
Vue.shallowReactive;
Vue.shallowReadonly;
const shallowRef = Vue.shallowRef;
Vue.ssrContextKey;
Vue.ssrUtils;
Vue.stop;
const toDisplayString = Vue.toDisplayString;
Vue.toHandlerKey;
Vue.toHandlers;
Vue.toRaw;
Vue.toRef;
Vue.toRefs;
Vue.toValue;
Vue.transformVNodeArgs;
Vue.triggerRef;
const unref = Vue.unref;
Vue.useAttrs;
Vue.useCssModule;
Vue.useCssVars;
Vue.useHost;
Vue.useId;
Vue.useModel;
Vue.useSSRContext;
Vue.useShadowRoot;
Vue.useSlots;
Vue.useTemplateRef;
Vue.useTransitionState;
Vue.vModelCheckbox;
Vue.vModelDynamic;
Vue.vModelRadio;
Vue.vModelSelect;
const vModelText = Vue.vModelText;
Vue.vShow;
Vue.version;
Vue.warn;
const watch = Vue.watch;
Vue.watchEffect;
Vue.watchPostEffect;
Vue.watchSyncEffect;
Vue.withAsyncContext;
const withCtx = Vue.withCtx;
Vue.withDefaults;
const withDirectives = Vue.withDirectives;
const withKeys = Vue.withKeys;
Vue.withMemo;
const withModifiers = Vue.withModifiers;
Vue.withScopeId;
const _hoisted_1$1 = ["width", "height", "stroke", "stroke-width"];
const _hoisted_2$1 = ["d"];
const _hoisted_3$1 = ["cx", "cy", "r"];
const _sfc_main$2 = /* @__PURE__ */ defineComponent({
  __name: "Icon",
  props: {
    name: {},
    size: { default: 20 },
    color: { default: "currentColor" },
    strokeWidth: { default: 1.8 }
  },
  setup(__props) {
    const props = __props;
    const ICONS = {
      play: ["M8 5.2v13.6a.6.6 0 0 0 .92.51l10.4-6.8a.6.6 0 0 0 0-1.02L8.92 4.69A.6.6 0 0 0 8 5.2z"],
      pause: ["M9 5.5v13", "M15 5.5v13"],
      next: ["M6 5.5v13", "M18 5.5v13", "M6 12l8-6.5", "M6 12l8 6.5"],
      prev: ["M18 5.5v13", "M6 5.5v13", "M18 12l-8-6.5", "M18 12l-8 6.5"],
      "repeat-all": ["M4 10a6 6 0 0 1 6-6h9", "M19 4l-2.5-2.5", "M19 4l-2.5 2.5", "M20 14a6 6 0 0 1-6 6H5", "M5 20l2.5 2.5", "M5 20l2.5-2.5"],
      "repeat-one": ["M4 10a6 6 0 0 1 6-6h9", "M19 4l-2.5-2.5", "M19 4l-2.5 2.5", "M20 14a6 6 0 0 1-6 6H5", "M5 20l2.5 2.5", "M5 20l2.5-2.5", "M12 9.5v5", "M11 10.2l1-.7"],
      order: ["M4 6h10", "M4 12h10", "M4 18h10", "M18 5v14", "M15.5 16.5L18 19l2.5-2.5"],
      shuffle: ["M3 7h4l10 10h4", "M21 7h-4L7 17H3", "M18 4l3 3-3 3", "M18 14l3 3-3 3"],
      search: ["M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z", "M15.5 15.5L20 20"],
      heart: ["M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 4.65-7 9-7 9z"],
      "heart-fill": ["M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 4.65-7 9-7 9z"],
      plus: ["M12 5v14", "M5 12h14"],
      minus: ["M5 12h14"],
      close: ["M6 6l12 12", "M18 6L6 18"],
      check: ["M5 12.5l4.5 4.5L19 7"],
      chevronRight: ["M9 5l7 7-7 7"],
      chevronDown: ["M5 9l7 7 7-7"],
      chevronUp: ["M5 15l7-7 7 7"],
      arrowLeft: ["M19 12H5", "M11 6l-6 6 6 6"],
      home: ["M4 11l8-7 8 7", "M6.5 9.5V20h11V9.5"],
      library: ["M4 5h4v14H4z", "M11 5h4v14h-4z", "M18 5l2.5 13.5-3.4.6L17 5z"],
      queue: ["M4 6h11", "M4 12h11", "M4 18h7", "M18 10v8", "M15.5 16l2.5 2 2.5-2"],
      settings: ["M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z", "M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.06a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.06a1.7 1.7 0 0 0 1.56-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.56V3a2 2 0 1 1 4 0v.06a1.7 1.7 0 0 0 1 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.56 1H21a2 2 0 1 1 0 4h-.06a1.7 1.7 0 0 0-1.56 1z"],
      volume: ["M4 9.5h3.5L13 5v14L7.5 14.5H4z", "M16.5 8.5a5 5 0 0 1 0 7", "M19 6a8.5 8.5 0 0 1 0 12"],
      mute: ["M4 9.5h3.5L13 5v14L7.5 14.5H4z", "M16.5 9.5l5 5", "M21.5 9.5l-5 5"],
      download: ["M12 4v10", "M8 10.5l4 4 4-4", "M4.5 19h15"],
      lyrics: ["M5 6h9", "M5 11h14", "M5 16h7", "M17.5 13.5v5.2", "M20 14.2v3.8"],
      overlay: ["M4 5h16v11H4z", "M8 20h8", "M12 16v4"],
      refresh: ["M20 12a8 8 0 1 1-2.34-5.66", "M20 4v4.5h-4.5"],
      trash: ["M4.5 7h15", "M9.5 7V4.8h5V7", "M6.5 7l1 13h9l1-13", "M10.5 11v5.5", "M13.5 11v5.5"],
      list: ["M4 6.5h2", "M4 12h2", "M4 17.5h2", "M9 6.5h11", "M9 12h11", "M9 17.5h11"],
      clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7.5V12l3 2"],
      user: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4.5 20.5a7.5 7.5 0 0 1 15 0"],
      qr: ["M4 4h6v6H4z", "M14 4h6v6h-6z", "M4 14h6v6H4z", "M14 14h2v2h-2z", "M18 14h2v2h-2z", "M14 18h2v2h-2z", "M18 18h2v2h-2z"],
      disc: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"],
      mic: ["M12 15a3.5 3.5 0 0 0 3.5-3.5V6a3.5 3.5 0 1 0-7 0v5.5A3.5 3.5 0 0 0 12 15z", "M5.5 11.5a6.5 6.5 0 0 0 13 0", "M12 18v3"],
      comment: ["M4.5 5.5h15v10h-9L6 19v-3.5H4.5z"],
      spectrum: ["M4 14v4", "M7.5 10v8", "M11 6v12", "M14.5 9v9", "M18 12v6", "M21 15v3"],
      folder: ["M4 6.5h6l2 2.5h8v10H4z"],
      share: ["M12 4v10", "M8 7.5L12 4l4 3.5", "M5 13v6h14v-6"],
      more: ["M6 12h.01", "M12 12h.01", "M18 12h.01"],
      fire: ["M12 3.5s5.5 4 5.5 9a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 1.5 0 1.5-4 1.5-7.5z"],
      star: ["M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 9.7l5.4-.8z"],
      "star-fill": ["M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 9.7l5.4-.8z"],
      edit: ["M4.5 19.5h4L19 9a2.1 2.1 0 0 0-3-3L5.5 16.5z", "M14.5 7.5l2 2"],
      login: ["M14 4h5v16h-5", "M10 8l-4 4 4 4", "M6 12h9"],
      logout: ["M10 4H5v16h5", "M14 8l4 4-4 4", "M18 12H9"],
      collapse: ["M6 9l6 6 6-6"],
      expand: ["M6 15l6-6 6 6"],
      headphones: ["M4.5 15v-3a7.5 7.5 0 0 1 15 0v3", "M4.5 14h2.5v6H4.5z", "M17 14h2.5v6H17z"],
      equalizer: ["M5 19V9", "M5 6.5v.5", "M10 19v-6", "M10 10.5v-.5", "M15 19v-9", "M15 7.5v-.5", "M20 19v-4", "M20 12.5v-.5"]
    };
    const paths = computed(() => {
      var _a;
      return (_a = ICONS[props.name]) != null ? _a : ICONS.more;
    });
    const circle = computed(() => {
      if (props.name === "more") return null;
      return null;
    });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("svg", {
        class: "ico",
        width: __props.size,
        height: __props.size,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: __props.color,
        "stroke-width": __props.strokeWidth,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "aria-hidden": "true"
      }, [
        (openBlock(true), createElementBlock(
          Fragment,
          null,
          renderList(paths.value, (d, index) => {
            return openBlock(), createElementBlock(
              Fragment,
              { key: index },
              [
                d ? (openBlock(), createElementBlock("path", {
                  key: 0,
                  d
                }, null, 8, _hoisted_2$1)) : createCommentVNode("v-if", true)
              ],
              64
              /* STABLE_FRAGMENT */
            );
          }),
          128
          /* KEYED_FRAGMENT */
        )),
        circle.value ? (openBlock(), createElementBlock("circle", {
          key: 0,
          cx: circle.value[0],
          cy: circle.value[1],
          r: circle.value[2]
        }, null, 8, _hoisted_3$1)) : createCommentVNode("v-if", true)
      ], 8, _hoisted_1$1);
    };
  }
});
const _export_sfc = (sfc, props) => {
  const target = sfc.__vccOpts || sfc;
  for (const [key, val] of props) {
    target[key] = val;
  }
  return target;
};
const Icon = /* @__PURE__ */ _export_sfc(_sfc_main$2, [["__scopeId", "data-v-522cc631"]]);
const _sfc_main$1 = /* @__PURE__ */ defineComponent({
  __name: "Spectrum",
  props: {
    analyser: {},
    height: { default: 56 },
    bars: { default: 48 },
    rounded: { type: Boolean, default: false },
    playing: { type: Boolean, default: false }
  },
  setup(__props) {
    const props = __props;
    const canvas = ref(null);
    let frame = 0;
    let data = null;
    function resize() {
      const element = canvas.value;
      if (!element) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = element.clientWidth || 240;
      element.width = Math.max(1, Math.floor(width * dpr));
      element.height = Math.max(1, Math.floor(props.height * dpr));
      const ctx = element.getContext("2d");
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function draw() {
      const element = canvas.value;
      if (!element) return;
      const ctx = element.getContext("2d");
      if (!ctx) return;
      const width = element.clientWidth || 240;
      const height = props.height;
      ctx.clearRect(0, 0, width, height);
      const analyser = props.analyser();
      const style = getComputedStyle(element);
      const accent = style.getPropertyValue("--aicode-primary").trim() || "#4d6bfe";
      const idle = style.getPropertyValue("--aicode-on-surface").trim() || "#888";
      const count = props.bars;
      const gap = 2;
      const barWidth = Math.max(1.5, (width - gap * (count - 1)) / count);
      if (analyser && props.playing) {
        if (!data || data.length !== analyser.frequencyBinCount) {
          data = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteFrequencyData(data);
      }
      for (let i = 0; i < count; i += 1) {
        let value = 0;
        if (data && props.playing) {
          const from = Math.floor(Math.pow(i / count, 1.7) * data.length);
          const to = Math.max(from + 1, Math.floor(Math.pow((i + 1) / count, 1.7) * data.length));
          let sum = 0;
          for (let k = from; k < to && k < data.length; k += 1) sum += data[k];
          value = sum / Math.max(1, to - from) / 255;
        }
        const eased = Math.pow(value, 1.4);
        const barHeight = Math.max(2, eased * height);
        const x = i * (barWidth + gap);
        const y = height - barHeight;
        ctx.fillStyle = value > 0.02 ? accent : idle;
        ctx.globalAlpha = value > 0.02 ? 0.95 : 0.16;
        if (props.rounded) {
          const radius = barWidth / 2;
          ctx.beginPath();
          ctx.moveTo(x + radius, y);
          ctx.lineTo(x + barWidth - radius, y);
          ctx.arc(x + barWidth - radius, y + radius, radius, -Math.PI / 2, Math.PI / 2);
          ctx.lineTo(x + radius, y + barWidth);
          ctx.arc(x + radius, y + radius, radius, Math.PI / 2, -Math.PI / 2);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(x, y, barWidth, barHeight);
        }
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    }
    let observer = null;
    onMounted(() => {
      resize();
      frame = requestAnimationFrame(draw);
      if (typeof ResizeObserver !== "undefined" && canvas.value) {
        observer = new ResizeObserver(() => resize());
        observer.observe(canvas.value);
      }
    });
    onUnmounted(() => {
      cancelAnimationFrame(frame);
      observer == null ? void 0 : observer.disconnect();
      observer = null;
    });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock(
        "canvas",
        {
          ref_key: "canvas",
          ref: canvas,
          class: "spectrum",
          style: normalizeStyle({ height: __props.height + "px" })
        },
        null,
        4
        /* STYLE */
      );
    };
  }
});
const Spectrum = /* @__PURE__ */ _export_sfc(_sfc_main$1, [["__scopeId", "data-v-90209ee4"]]);
const _hoisted_1 = ["src"];
const _hoisted_2 = {
  key: 1,
  class: "island-fallback"
};
const _hoisted_3 = { class: "island-lyric" };
const _hoisted_4 = { class: "island-wave" };
const _hoisted_5 = {
  key: 0,
  class: "island-panel"
};
const _hoisted_6 = { class: "panel-top" };
const _hoisted_7 = { class: "panel-cover" };
const _hoisted_8 = ["src"];
const _hoisted_9 = {
  key: 1,
  class: "island-fallback"
};
const _hoisted_10 = { class: "panel-meta" };
const _hoisted_11 = { class: "panel-title" };
const _hoisted_12 = { class: "panel-artist" };
const _hoisted_13 = { class: "panel-wave" };
const _hoisted_14 = { class: "panel-times" };
const _hoisted_15 = { class: "panel-controls" };
const _hoisted_16 = ["title"];
const _hoisted_17 = ["title"];
const _hoisted_18 = {
  key: 0,
  class: "panel-spin"
};
const _hoisted_19 = ["title"];
const _hoisted_20 = { class: "panel-tabs" };
const _hoisted_21 = ["onClick"];
const _hoisted_22 = { class: "panel-tab-count" };
const _hoisted_23 = { class: "panel-list" };
const _hoisted_24 = ["onClick"];
const _hoisted_25 = { class: "panel-row-index" };
const _hoisted_26 = { class: "panel-row-main" };
const _hoisted_27 = { class: "panel-row-title" };
const _hoisted_28 = { class: "panel-row-sub" };
const _hoisted_29 = {
  key: 0,
  class: "panel-empty"
};
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "Island",
  props: {
    state: {},
    lyricLines: {},
    activeLyric: {},
    analyser: {},
    favorites: {},
    inline: { type: Boolean, default: true },
    offsetTop: { default: 8 },
    scale: { default: 1 },
    opacity: { default: 0.62 }
  },
  emits: ["command", "seek", "playAt"],
  setup(__props, { emit: __emit }) {
    const props = __props;
    const emit = __emit;
    const expanded = ref(false);
    const activeTab = ref("queue");
    const lineShift = ref("line-up");
    const track = computed(() => {
      const index = props.state.index;
      if (index < 0 || index >= props.state.queue.length) return null;
      return props.state.queue[index];
    });
    const currentLine = computed(() => {
      const line = props.lyricLines[props.activeLyric];
      return line ? line.text : "";
    });
    const lineKey = computed(() => `${props.activeLyric}-${currentLine.value}`);
    const emptyText = computed(() => props.state.error ? props.state.error : "选一首歌开始");
    const percent = computed(() => {
      if (!props.state.duration) return 0;
      return Math.min(100, Math.max(0, props.state.position / props.state.duration * 100));
    });
    const modeLabel = computed(() => {
      var _a;
      const map = {
        order: "顺序播放",
        "repeat-all": "列表循环",
        "repeat-one": "单曲循环",
        shuffle: "随机播放"
      };
      return (_a = map[props.state.mode]) != null ? _a : "列表循环";
    });
    const modeIcon = computed(() => {
      var _a;
      const map = {
        order: "order",
        "repeat-all": "repeat-all",
        "repeat-one": "repeat-one",
        shuffle: "shuffle"
      };
      return (_a = map[props.state.mode]) != null ? _a : "repeat-all";
    });
    const glowStyle = computed(() => {
      var _a;
      const cover = (_a = track.value) == null ? void 0 : _a.cover;
      return cover ? { backgroundImage: `url(${cover})` } : {};
    });
    const rootStyle = computed(() => {
      if (!props.inline) return {};
      return {
        top: `calc(${props.offsetTop}px + env(safe-area-inset-top, 0px))`,
        transform: `scale(${props.scale})`,
        transformOrigin: "top center"
      };
    });
    const capsuleStyle = computed(() => ({
      "--island-alpha": String(props.opacity)
    }));
    const tabs = [
      { label: "队列", value: "queue" },
      { label: "收藏", value: "favorites" }
    ];
    const visibleTracks = computed(
      () => activeTab.value === "queue" ? props.state.queue : props.favorites
    );
    function isCurrent(id, index) {
      var _a;
      if (activeTab.value === "queue") return props.state.index === index;
      return ((_a = track.value) == null ? void 0 : _a.id) === id;
    }
    function formatTime(seconds) {
      if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
      const total = Math.floor(seconds);
      return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
    }
    function send(command) {
      emit("command", command);
    }
    function toggle() {
      emit("command", { action: "toggle" });
    }
    function onSeek(event) {
      const target = event.currentTarget;
      const rect = target.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      emit("seek", Math.round(ratio * props.state.duration));
    }
    function playAt(index) {
      emit("playAt", { list: activeTab.value, index });
    }
    function open() {
      expanded.value = true;
      void nextTick(() => syncDragRegion());
    }
    function close() {
      expanded.value = false;
      void nextTick(() => syncDragRegion());
    }
    watch(
      () => props.activeLyric,
      (next, prev) => {
        lineShift.value = next >= prev ? "line-up" : "line-down";
      }
    );
    let offBack = null;
    const dragArea = ref(null);
    async function syncDragRegion() {
      if (props.inline) return;
      if (expanded.value) {
        await aicode.overlay.setDragRegion({ left: 0, top: 0, width: 1, height: 1 }).catch(() => void 0);
        return;
      }
      const area = dragArea.value;
      if (!area) return;
      const rect = area.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      await aicode.overlay.setDragRegion({ left: rect.left, top: rect.top, width: rect.width, height: rect.height }).catch(() => void 0);
    }
    onMounted(async () => {
      if (props.inline) {
        offBack = await aicode.ui.onBack(() => {
          if (expanded.value) {
            expanded.value = false;
            return true;
          }
          return false;
        });
        return;
      }
      await nextTick();
      window.setTimeout(() => void syncDragRegion(), 60);
    });
    onUnmounted(() => {
      offBack == null ? void 0 : offBack();
    });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock(
        Fragment,
        null,
        [
          createCommentVNode("\n    灵动岛。\n    `inline` 为 true 时是应用内嵌版本（不需要任何权限）；\n    为 false 时是系统浮层页面，由宿主窗口承载，页面本身只画内容。\n  "),
          createElementVNode(
            "div",
            {
              class: normalizeClass(["island-root", { "as-overlay": !__props.inline, expanded: expanded.value }]),
              style: normalizeStyle(rootStyle.value)
            },
            [
              createVNode(Transition, { name: "island" }, {
                default: withCtx(() => [
                  !expanded.value ? (openBlock(), createElementBlock(
                    "div",
                    {
                      key: 0,
                      class: normalizeClass(["island", { playing: __props.state.playing, loading: __props.state.loading }]),
                      style: normalizeStyle(capsuleStyle.value),
                      onClick: open
                    },
                    [
                      createElementVNode(
                        "div",
                        {
                          class: normalizeClass(["island-cover", { spinning: __props.state.playing }]),
                          ref_key: "dragArea",
                          ref: dragArea
                        },
                        [
                          track.value && track.value.cover ? (openBlock(), createElementBlock("img", {
                            key: 0,
                            src: track.value.cover,
                            alt: ""
                          }, null, 8, _hoisted_1)) : (openBlock(), createElementBlock("span", _hoisted_2, [
                            createVNode(Icon, {
                              name: "disc",
                              size: 16
                            })
                          ])),
                          _cache[4] || (_cache[4] = createElementVNode(
                            "span",
                            { class: "island-cover-ring" },
                            null,
                            -1
                            /* CACHED */
                          ))
                        ],
                        2
                        /* CLASS */
                      ),
                      createElementVNode("div", _hoisted_3, [
                        createVNode(Transition, {
                          name: lineShift.value,
                          mode: "out-in"
                        }, {
                          default: withCtx(() => [
                            (openBlock(), createElementBlock(
                              "span",
                              {
                                key: lineKey.value,
                                class: "island-line"
                              },
                              toDisplayString(currentLine.value || emptyText.value),
                              1
                              /* TEXT */
                            ))
                          ]),
                          _: 1
                          /* STABLE */
                        }, 8, ["name"])
                      ]),
                      createElementVNode("div", _hoisted_4, [
                        createVNode(Spectrum, {
                          analyser: __props.analyser,
                          playing: __props.state.playing,
                          height: 20,
                          bars: 12,
                          rounded: ""
                        }, null, 8, ["analyser", "playing"])
                      ]),
                      createElementVNode("button", {
                        class: "island-expand",
                        title: "展开",
                        onClick: withModifiers(open, ["stop"])
                      }, [
                        createVNode(Icon, {
                          name: "expand",
                          size: 12
                        })
                      ])
                    ],
                    6
                    /* CLASS, STYLE */
                  )) : createCommentVNode("v-if", true)
                ]),
                _: 1
                /* STABLE */
              }),
              createVNode(Transition, { name: "panel" }, {
                default: withCtx(() => [
                  expanded.value ? (openBlock(), createElementBlock("div", _hoisted_5, [
                    createElementVNode(
                      "div",
                      {
                        class: "panel-glow",
                        style: normalizeStyle(glowStyle.value)
                      },
                      null,
                      4
                      /* STYLE */
                    ),
                    createElementVNode("header", _hoisted_6, [
                      createElementVNode("div", _hoisted_7, [
                        track.value && track.value.cover ? (openBlock(), createElementBlock("img", {
                          key: 0,
                          src: track.value.cover,
                          alt: ""
                        }, null, 8, _hoisted_8)) : (openBlock(), createElementBlock("span", _hoisted_9, [
                          createVNode(Icon, {
                            name: "disc",
                            size: 22
                          })
                        ]))
                      ]),
                      createElementVNode("div", _hoisted_10, [
                        createElementVNode(
                          "span",
                          _hoisted_11,
                          toDisplayString(track.value ? track.value.name : "未在播放"),
                          1
                          /* TEXT */
                        ),
                        createElementVNode(
                          "span",
                          _hoisted_12,
                          toDisplayString(track.value ? track.value.artist : emptyText.value),
                          1
                          /* TEXT */
                        )
                      ]),
                      createElementVNode("button", {
                        class: "panel-icon",
                        title: "收起",
                        onClick: close
                      }, [
                        createVNode(Icon, {
                          name: "collapse",
                          size: 16
                        })
                      ])
                    ]),
                    createElementVNode("div", _hoisted_13, [
                      createVNode(Spectrum, {
                        analyser: __props.analyser,
                        playing: __props.state.playing,
                        height: 28,
                        bars: 36
                      }, null, 8, ["analyser", "playing"])
                    ]),
                    createElementVNode("div", {
                      class: "panel-progress",
                      onClick: onSeek
                    }, [
                      createElementVNode(
                        "div",
                        {
                          class: "panel-progress-fill",
                          style: normalizeStyle({ width: percent.value + "%" })
                        },
                        null,
                        4
                        /* STYLE */
                      ),
                      createElementVNode(
                        "div",
                        {
                          class: "panel-progress-knob",
                          style: normalizeStyle({ left: percent.value + "%" })
                        },
                        null,
                        4
                        /* STYLE */
                      )
                    ]),
                    createElementVNode("div", _hoisted_14, [
                      createElementVNode(
                        "span",
                        null,
                        toDisplayString(formatTime(__props.state.position)),
                        1
                        /* TEXT */
                      ),
                      createElementVNode(
                        "span",
                        null,
                        toDisplayString(formatTime(__props.state.duration)),
                        1
                        /* TEXT */
                      )
                    ]),
                    createElementVNode("div", _hoisted_15, [
                      createElementVNode("button", {
                        class: "panel-icon",
                        title: modeLabel.value,
                        onClick: _cache[0] || (_cache[0] = ($event) => send({ action: "mode" }))
                      }, [
                        createVNode(Icon, {
                          name: modeIcon.value,
                          size: 17
                        }, null, 8, ["name"])
                      ], 8, _hoisted_16),
                      createElementVNode("button", {
                        class: "panel-icon",
                        title: "上一首",
                        onClick: _cache[1] || (_cache[1] = ($event) => send({ action: "prev" }))
                      }, [
                        createVNode(Icon, {
                          name: "prev",
                          size: 19
                        })
                      ]),
                      createElementVNode("button", {
                        class: "panel-play",
                        title: __props.state.playing ? "暂停" : "播放",
                        onClick: toggle
                      }, [
                        __props.state.loading ? (openBlock(), createElementBlock("span", _hoisted_18)) : (openBlock(), createBlock(Icon, {
                          key: 1,
                          name: __props.state.playing ? "pause" : "play",
                          size: 20
                        }, null, 8, ["name"]))
                      ], 8, _hoisted_17),
                      createElementVNode("button", {
                        class: "panel-icon",
                        title: "下一首",
                        onClick: _cache[2] || (_cache[2] = ($event) => send({ action: "next" }))
                      }, [
                        createVNode(Icon, {
                          name: "next",
                          size: 19
                        })
                      ]),
                      createElementVNode("button", {
                        class: "panel-icon",
                        title: __props.state.muted ? "取消静音" : "静音",
                        onClick: _cache[3] || (_cache[3] = ($event) => send({ action: "mute" }))
                      }, [
                        createVNode(Icon, {
                          name: __props.state.muted ? "mute" : "volume",
                          size: 17
                        }, null, 8, ["name"])
                      ], 8, _hoisted_19)
                    ]),
                    createElementVNode("div", _hoisted_20, [
                      (openBlock(), createElementBlock(
                        Fragment,
                        null,
                        renderList(tabs, (tab) => {
                          return createElementVNode("button", {
                            key: tab.value,
                            class: normalizeClass(["panel-tab", { active: activeTab.value === tab.value }]),
                            onClick: ($event) => activeTab.value = tab.value
                          }, [
                            createTextVNode(
                              toDisplayString(tab.label) + " ",
                              1
                              /* TEXT */
                            ),
                            createElementVNode(
                              "span",
                              _hoisted_22,
                              toDisplayString(tab.value === "queue" ? __props.state.queue.length : __props.favorites.length),
                              1
                              /* TEXT */
                            )
                          ], 10, _hoisted_21);
                        }),
                        64
                        /* STABLE_FRAGMENT */
                      ))
                    ]),
                    createElementVNode("div", _hoisted_23, [
                      (openBlock(true), createElementBlock(
                        Fragment,
                        null,
                        renderList(visibleTracks.value, (item, index) => {
                          return openBlock(), createElementBlock("div", {
                            key: item.id + "-" + index,
                            class: normalizeClass(["panel-row", { playing: isCurrent(item.id, index) }]),
                            onClick: ($event) => playAt(index)
                          }, [
                            createElementVNode(
                              "span",
                              _hoisted_25,
                              toDisplayString(index + 1),
                              1
                              /* TEXT */
                            ),
                            createElementVNode("div", _hoisted_26, [
                              createElementVNode(
                                "span",
                                _hoisted_27,
                                toDisplayString(item.name),
                                1
                                /* TEXT */
                              ),
                              createElementVNode(
                                "span",
                                _hoisted_28,
                                toDisplayString(item.artist),
                                1
                                /* TEXT */
                              )
                            ]),
                            _cache[5] || (_cache[5] = createElementVNode(
                              "span",
                              { class: "panel-row-dot" },
                              null,
                              -1
                              /* CACHED */
                            ))
                          ], 10, _hoisted_24);
                        }),
                        128
                        /* KEYED_FRAGMENT */
                      )),
                      !visibleTracks.value.length ? (openBlock(), createElementBlock(
                        "div",
                        _hoisted_29,
                        toDisplayString(activeTab.value === "queue" ? "队列为空" : "还没有收藏"),
                        1
                        /* TEXT */
                      )) : createCommentVNode("v-if", true)
                    ])
                  ])) : createCommentVNode("v-if", true)
                ]),
                _: 1
                /* STABLE */
              })
            ],
            6
            /* CLASS, STYLE */
          )
        ],
        2112
        /* STABLE_FRAGMENT, DEV_ROOT_FRAGMENT */
      );
    };
  }
});
const Island = /* @__PURE__ */ _export_sfc(_sfc_main, [["__scopeId", "data-v-0fcc85ed"]]);
export {
  Fragment as F,
  Island as I,
  Spectrum as S,
  Transition as T,
  _export_sfc as _,
  onUnmounted as a,
  openBlock as b,
  createBlock as c,
  defineComponent as d,
  createApp as e,
  computed as f,
  createElementBlock as g,
  normalizeClass as h,
  createCommentVNode as i,
  createElementVNode as j,
  createVNode as k,
  Icon as l,
  withDirectives as m,
  nextTick as n,
  onMounted as o,
  withKeys as p,
  renderList as q,
  ref as r,
  shallowRef as s,
  toDisplayString as t,
  normalizeStyle as u,
  vModelText as v,
  watch as w,
  withCtx as x,
  withModifiers as y,
  unref as z
};
