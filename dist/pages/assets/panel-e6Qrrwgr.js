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
Vue.createTextVNode;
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
const scriptRel = "modulepreload";
const assetsURL = function(dep, importerUrl) {
  return new URL(dep, importerUrl).href;
};
const seen = {};
const __vitePreload = function preload(baseModule, deps, importerUrl) {
  let promise = Promise.resolve();
  if (deps && deps.length > 0) {
    const links = document.getElementsByTagName("link");
    const cspNonceMeta = document.querySelector(
      "meta[property=csp-nonce]"
    );
    const cspNonce = (cspNonceMeta == null ? void 0 : cspNonceMeta.nonce) || (cspNonceMeta == null ? void 0 : cspNonceMeta.getAttribute("nonce"));
    promise = Promise.allSettled(
      deps.map((dep) => {
        dep = assetsURL(dep, importerUrl);
        if (dep in seen) return;
        seen[dep] = true;
        const isCss = dep.endsWith(".css");
        const cssSelector = isCss ? '[rel="stylesheet"]' : "";
        const isBaseRelative = !!importerUrl;
        if (isBaseRelative) {
          for (let i = links.length - 1; i >= 0; i--) {
            const link2 = links[i];
            if (link2.href === dep && (!isCss || link2.rel === "stylesheet")) {
              return;
            }
          }
        } else if (document.querySelector(`link[href="${dep}"]${cssSelector}`)) {
          return;
        }
        const link = document.createElement("link");
        link.rel = isCss ? "stylesheet" : scriptRel;
        if (!isCss) {
          link.as = "script";
        }
        link.crossOrigin = "";
        link.href = dep;
        if (cspNonce) {
          link.setAttribute("nonce", cspNonce);
        }
        document.head.appendChild(link);
        if (isCss) {
          return new Promise((res, rej) => {
            link.addEventListener("load", res);
            link.addEventListener(
              "error",
              () => rej(new Error(`Unable to preload CSS for ${dep}`))
            );
          });
        }
      })
    );
  }
  function handlePreloadError(err) {
    const e = new Event("vite:preloadError", {
      cancelable: true
    });
    e.payload = err;
    window.dispatchEvent(e);
    if (!e.defaultPrevented) {
      throw err;
    }
  }
  return promise.then((res) => {
    for (const item of res || []) {
      if (item.status !== "rejected") continue;
      handlePreloadError(item.reason);
    }
    return baseModule().catch(handlePreloadError);
  });
};
const _hoisted_1$2 = ["width", "height", "stroke", "stroke-width"];
const _hoisted_2$2 = ["d"];
const _hoisted_3$2 = ["cx", "cy", "r"];
const _sfc_main$3 = /* @__PURE__ */ defineComponent({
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
                }, null, 8, _hoisted_2$2)) : createCommentVNode("v-if", true)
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
        }, null, 8, _hoisted_3$2)) : createCommentVNode("v-if", true)
      ], 8, _hoisted_1$2);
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
const Icon = /* @__PURE__ */ _export_sfc(_sfc_main$3, [["__scopeId", "data-v-522cc631"]]);
const _sfc_main$2 = /* @__PURE__ */ defineComponent({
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
const Spectrum = /* @__PURE__ */ _export_sfc(_sfc_main$2, [["__scopeId", "data-v-90209ee4"]]);
const _hoisted_1$1 = { class: "row" };
const _hoisted_2$1 = ["src"];
const _hoisted_3$1 = {
  key: 1,
  class: "cover-fallback"
};
const _hoisted_4$1 = { class: "wave" };
const _hoisted_5$1 = ["title"];
const _sfc_main$1 = /* @__PURE__ */ defineComponent({
  __name: "FloatLyric",
  props: {
    state: {},
    lyricLines: {},
    activeLyric: {},
    analyser: {},
    visible: { type: Boolean, default: true },
    top: { default: 120 },
    scale: { default: 1 },
    opacity: { default: 0.72 }
  },
  emits: ["moved"],
  setup(__props, { emit: __emit }) {
    const props = __props;
    const emit = __emit;
    const collapsed = ref(false);
    const dragging = ref(false);
    const lineShift = ref("line-up");
    const posTop = ref(props.top);
    const posLeft = ref(0);
    let startX = 0;
    let startY = 0;
    let originTop = 0;
    let originLeft = 0;
    let moved = false;
    watch(
      () => props.top,
      (value) => {
        if (!dragging.value) posTop.value = value;
      }
    );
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
    const placeholder = computed(() => props.state.error ? props.state.error : "选一首歌开始");
    const glowStyle = computed(() => {
      var _a;
      const cover = (_a = track.value) == null ? void 0 : _a.cover;
      return cover ? { backgroundImage: `url(${cover})` } : {};
    });
    const style = computed(() => ({
      top: `${posTop.value}px`,
      transform: `translateX(${posLeft.value}px) scale(${props.scale})`,
      "--lyric-alpha": String(props.opacity)
    }));
    function onDown(event) {
      if (event.button !== 0) return;
      dragging.value = true;
      moved = false;
      startX = event.clientX;
      startY = event.clientY;
      originTop = posTop.value;
      originLeft = posLeft.value;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    function onMove(event) {
      if (!dragging.value) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 4) moved = true;
      if (!moved) return;
      const maxTop = Math.max(0, window.innerHeight - 80);
      posTop.value = Math.min(maxTop, Math.max(0, originTop + dy));
      posLeft.value = Math.min(window.innerWidth * 0.3, Math.max(-window.innerWidth * 0.3, originLeft + dx));
    }
    function onUp(event) {
      if (!dragging.value) return;
      dragging.value = false;
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch (e) {
      }
      if (moved) emit("moved", { top: posTop.value, left: posLeft.value });
    }
    watch(
      () => props.activeLyric,
      (next, prev) => {
        lineShift.value = next >= prev ? "line-up" : "line-down";
      }
    );
    onUnmounted(() => {
      dragging.value = false;
    });
    return (_ctx, _cache) => {
      return __props.visible ? (openBlock(), createElementBlock(
        "div",
        {
          key: 0,
          class: normalizeClass(["float-lyric", { dragging: dragging.value, collapsed: collapsed.value }]),
          style: normalizeStyle(style.value),
          onPointerdown: onDown,
          onPointermove: onMove,
          onPointerup: onUp,
          onPointercancel: onUp
        },
        [
          createElementVNode(
            "div",
            {
              class: "glow",
              style: normalizeStyle(glowStyle.value)
            },
            null,
            4
            /* STYLE */
          ),
          createElementVNode("div", _hoisted_1$1, [
            createElementVNode(
              "div",
              {
                class: normalizeClass(["cover", { spinning: __props.state.playing }])
              },
              [
                track.value && track.value.cover ? (openBlock(), createElementBlock("img", {
                  key: 0,
                  src: track.value.cover,
                  alt: ""
                }, null, 8, _hoisted_2$1)) : (openBlock(), createElementBlock("span", _hoisted_3$1, [
                  createVNode(Icon, {
                    name: "disc",
                    size: 14
                  })
                ]))
              ],
              2
              /* CLASS */
            ),
            createVNode(Transition, {
              name: lineShift.value,
              mode: "out-in"
            }, {
              default: withCtx(() => [
                (openBlock(), createElementBlock(
                  "span",
                  {
                    key: lineKey.value,
                    class: "line"
                  },
                  toDisplayString(currentLine.value || placeholder.value),
                  1
                  /* TEXT */
                ))
              ]),
              _: 1
              /* STABLE */
            }, 8, ["name"]),
            createElementVNode("div", _hoisted_4$1, [
              createVNode(Spectrum, {
                analyser: __props.analyser,
                playing: __props.state.playing,
                height: 16,
                bars: 10,
                rounded: ""
              }, null, 8, ["analyser", "playing"])
            ]),
            createElementVNode("button", {
              class: "pin",
              title: collapsed.value ? "展开歌词" : "收起歌词",
              onPointerdown: _cache[0] || (_cache[0] = withModifiers(() => {
              }, ["stop"])),
              onClick: _cache[1] || (_cache[1] = withModifiers(($event) => collapsed.value = !collapsed.value, ["stop"]))
            }, [
              createVNode(Icon, {
                name: collapsed.value ? "expand" : "collapse",
                size: 11
              }, null, 8, ["name"])
            ], 40, _hoisted_5$1)
          ])
        ],
        38
        /* CLASS, STYLE, NEED_HYDRATION */
      )) : createCommentVNode("v-if", true);
    };
  }
});
const FloatLyric = /* @__PURE__ */ _export_sfc(_sfc_main$1, [["__scopeId", "data-v-73b8bb55"]]);
function useAudioEngine(onStatus) {
  const audio = shallowRef(null);
  const unlocked = ref(false);
  const analyserNode = shallowRef(null);
  let context = null;
  let source = null;
  function ensureGraph(element) {
    var _a;
    if (source) return;
    try {
      const Ctor = (_a = window.AudioContext) != null ? _a : window.webkitAudioContext;
      if (!Ctor) return;
      context = new Ctor();
      source = context.createMediaElementSource(element);
      const analyser2 = context.createAnalyser();
      analyser2.fftSize = 512;
      analyser2.smoothingTimeConstant = 0.8;
      source.connect(analyser2);
      analyser2.connect(context.destination);
      analyserNode.value = analyser2;
    } catch (e) {
      analyserNode.value = null;
    }
  }
  function ensure() {
    if (audio.value) return audio.value;
    const element = new Audio();
    element.preload = "auto";
    element.crossOrigin = "anonymous";
    element.addEventListener("timeupdate", () => {
      onStatus({ position: element.currentTime, duration: element.duration, playing: !element.paused });
    });
    element.addEventListener("durationchange", () => {
      if (Number.isFinite(element.duration)) onStatus({ duration: element.duration });
    });
    element.addEventListener("play", () => onStatus({ playing: true }));
    element.addEventListener("pause", () => onStatus({ playing: false }));
    element.addEventListener("ended", () => onStatus({ ended: true, playing: false }));
    element.addEventListener("error", () => {
      var _a;
      const code = (_a = element.error) == null ? void 0 : _a.code;
      onStatus({ error: code === 4 ? "音频格式不支持或地址失效" : "音频加载失败", playing: false });
    });
    audio.value = element;
    return element;
  }
  function unlock() {
    const element = ensure();
    ensureGraph(element);
    if (context && context.state === "suspended") void context.resume().catch(() => void 0);
    if (unlocked.value) return;
    unlocked.value = true;
    element.muted = true;
    const promise = element.play();
    if (promise) {
      promise.then(() => {
        element.pause();
        element.muted = false;
      }).catch(() => {
        unlocked.value = false;
        element.muted = false;
      });
    }
  }
  function loadAndPlay(element, url, autoplay, volume, muted) {
    element.pause();
    element.volume = Math.min(Math.max(volume, 0), 1);
    element.muted = muted;
    element.src = url;
    element.load();
    if (!autoplay) return;
    const start = (retry) => {
      const promise = element.play();
      if (!promise) return;
      promise.catch((error) => {
        if (error && (error.name === "AbortError" || error.name === "NotAllowedError")) {
          if (error.name === "NotAllowedError") onStatus({ playing: false });
          return;
        }
        if (!retry) {
          const once = () => {
            element.removeEventListener("canplay", once);
            start(true);
          };
          element.addEventListener("canplay", once);
          return;
        }
        onStatus({ playing: false, error: "音频无法播放：" + ((error == null ? void 0 : error.message) || "未知错误") });
      });
    };
    start(false);
  }
  function apply(command) {
    const element = ensure();
    if (context && context.state === "suspended") void context.resume().catch(() => void 0);
    switch (command.type) {
      case "audio.load": {
        if (command.localPath) {
          void loadLocal(element, command);
          break;
        }
        loadAndPlay(element, command.url, command.autoplay, command.volume, command.muted);
        break;
      }
      case "audio.play": {
        const promise = element.play();
        if (promise) promise.catch(() => onStatus({ playing: false }));
        break;
      }
      case "audio.pause":
        element.pause();
        break;
      case "audio.seek":
        if (Number.isFinite(command.position)) element.currentTime = command.position;
        break;
      case "audio.volume":
        element.volume = Math.min(Math.max(command.volume, 0), 1);
        element.muted = command.muted;
        break;
      case "audio.stop":
        element.pause();
        element.removeAttribute("src");
        element.load();
        break;
    }
  }
  function analyser() {
    return analyserNode.value;
  }
  let objectUrl = "";
  let localToken = 0;
  async function loadLocal(element, command) {
    var _a;
    const path = (_a = command.localPath) != null ? _a : "";
    if (!path) return;
    localToken += 1;
    const token = localToken;
    try {
      onStatus({ loading: true });
      const parts = [];
      let offset = 0;
      let total = 0;
      for (let guard = 0; guard < 420; guard += 1) {
        const chunk = await invokeChunk(path, offset);
        if (token !== localToken) return;
        total = chunk.size;
        if (!chunk.base64) break;
        parts.push(base64ToBytes(chunk.base64));
        offset += Math.max(1, bytesOf(chunk.base64));
        if (chunk.done || offset >= chunk.size) break;
      }
      if (token !== localToken) return;
      if (!parts.length) throw new Error("本地文件读取失败");
      const blob = new Blob(parts, { type: "audio/mpeg" });
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(blob);
      onStatus({ loading: false, duration: total ? total / 32e3 : 0 });
      loadAndPlay(element, objectUrl, command.autoplay, command.volume, command.muted);
    } catch (error) {
      if (token !== localToken) return;
      onStatus({ loading: false, error: error.message || "本地文件无法播放" });
    }
  }
  async function invokeChunk(path, offset) {
    return aicode.invoke("download.chunk", { path, offset });
  }
  function bytesOf(base64) {
    const clean = base64.replace(/\s/g, "");
    return Math.floor(clean.length * 3 / 4);
  }
  function base64ToBytes(base64) {
    const binary = atob(base64.replace(/\s/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  onUnmounted(() => {
    const element = audio.value;
    if (element) {
      element.pause();
      element.removeAttribute("src");
      element.load();
    }
    audio.value = null;
    analyserNode.value = null;
    source == null ? void 0 : source.disconnect();
    source = null;
    void (context == null ? void 0 : context.close().catch(() => void 0));
    context = null;
  });
  return { audio, unlocked, unlock, apply, analyser };
}
const _hoisted_1 = { class: "topbar" };
const _hoisted_2 = { class: "brand" };
const _hoisted_3 = { class: "brand-mark" };
const _hoisted_4 = { class: "brand-text" };
const _hoisted_5 = { class: "topbar-actions" };
const _hoisted_6 = ["title"];
const _hoisted_7 = ["disabled"];
const _hoisted_8 = {
  key: 1,
  class: "dot-spin"
};
const _hoisted_9 = { class: "tabs" };
const _hoisted_10 = ["onClick"];
const _hoisted_11 = {
  key: "notice",
  class: "notice"
};
const _hoisted_12 = {
  key: "home",
  class: "view"
};
const _hoisted_13 = { class: "chips" };
const _hoisted_14 = ["onClick"];
const _hoisted_15 = {
  key: 0,
  class: "section-head"
};
const _hoisted_16 = {
  key: 1,
  class: "chips"
};
const _hoisted_17 = ["onClick"];
const _hoisted_18 = { class: "section-head" };
const _hoisted_19 = { class: "section-hint" };
const _hoisted_20 = { class: "rank-grid" };
const _hoisted_21 = ["onClick"];
const _hoisted_22 = { class: "rank-badge" };
const _hoisted_23 = { class: "rank-info" };
const _hoisted_24 = { class: "rank-name" };
const _hoisted_25 = { class: "cover-grid" };
const _hoisted_26 = ["onClick"];
const _hoisted_27 = { class: "cover-img-wrap" };
const _hoisted_28 = ["src"];
const _hoisted_29 = {
  key: 1,
  class: "cover-fallback"
};
const _hoisted_30 = { class: "cover-play" };
const _hoisted_31 = { class: "cover-name" };
const _hoisted_32 = {
  key: "search",
  class: "view"
};
const _hoisted_33 = { class: "segmented" };
const _hoisted_34 = ["onClick"];
const _hoisted_35 = {
  key: 0,
  class: "list"
};
const _hoisted_36 = ["onClick"];
const _hoisted_37 = ["src"];
const _hoisted_38 = {
  key: 1,
  class: "cover-fallback small"
};
const _hoisted_39 = { class: "row-cover-mask" };
const _hoisted_40 = ["onClick"];
const _hoisted_41 = { class: "row-title" };
const _hoisted_42 = { class: "row-sub" };
const _hoisted_43 = {
  key: 0,
  class: "vip-tag"
};
const _hoisted_44 = { class: "row-time" };
const _hoisted_45 = ["title", "onClick"];
const _hoisted_46 = ["onClick"];
const _hoisted_47 = ["onClick"];
const _hoisted_48 = {
  key: 0,
  class: "empty"
};
const _hoisted_49 = {
  key: 1,
  class: "list"
};
const _hoisted_50 = ["onClick"];
const _hoisted_51 = ["src"];
const _hoisted_52 = {
  key: 1,
  class: "cover-fallback small"
};
const _hoisted_53 = ["onClick"];
const _hoisted_54 = { class: "row-title" };
const _hoisted_55 = { class: "row-sub" };
const _hoisted_56 = {
  key: 0,
  class: "empty"
};
const _hoisted_57 = {
  key: 2,
  class: "list"
};
const _hoisted_58 = ["onClick"];
const _hoisted_59 = ["src"];
const _hoisted_60 = {
  key: 1,
  class: "cover-fallback small"
};
const _hoisted_61 = ["onClick"];
const _hoisted_62 = { class: "row-title" };
const _hoisted_63 = { class: "row-sub" };
const _hoisted_64 = ["onClick"];
const _hoisted_65 = {
  key: 0,
  class: "empty"
};
const _hoisted_66 = {
  key: "detail",
  class: "view"
};
const _hoisted_67 = {
  key: 0,
  class: "detail-head"
};
const _hoisted_68 = { class: "detail-cover" };
const _hoisted_69 = ["src"];
const _hoisted_70 = {
  key: 1,
  class: "cover-fallback"
};
const _hoisted_71 = { class: "detail-info" };
const _hoisted_72 = { class: "detail-actions" };
const _hoisted_73 = { class: "list" };
const _hoisted_74 = { class: "row-index" };
const _hoisted_75 = ["onClick"];
const _hoisted_76 = { class: "row-title" };
const _hoisted_77 = { class: "row-sub" };
const _hoisted_78 = { class: "row-time" };
const _hoisted_79 = ["onClick"];
const _hoisted_80 = ["onClick"];
const _hoisted_81 = {
  key: 0,
  class: "empty"
};
const _hoisted_82 = {
  key: "library",
  class: "view"
};
const _hoisted_83 = { class: "segmented" };
const _hoisted_84 = ["onClick"];
const _hoisted_85 = { class: "section-head" };
const _hoisted_86 = { class: "list" };
const _hoisted_87 = ["onClick"];
const _hoisted_88 = ["src"];
const _hoisted_89 = {
  key: 1,
  class: "cover-fallback small"
};
const _hoisted_90 = ["onClick"];
const _hoisted_91 = { class: "row-title" };
const _hoisted_92 = { class: "row-sub" };
const _hoisted_93 = ["onClick"];
const _hoisted_94 = {
  key: 0,
  class: "empty"
};
const _hoisted_95 = { class: "section-head" };
const _hoisted_96 = { class: "list" };
const _hoisted_97 = { class: "row-cover" };
const _hoisted_98 = { class: "cover-fallback small" };
const _hoisted_99 = ["onClick"];
const _hoisted_100 = { class: "row-title" };
const _hoisted_101 = { class: "row-sub" };
const _hoisted_102 = ["onClick"];
const _hoisted_103 = ["onClick"];
const _hoisted_104 = {
  key: 0,
  class: "empty"
};
const _hoisted_105 = { class: "list" };
const _hoisted_106 = ["onClick"];
const _hoisted_107 = ["src"];
const _hoisted_108 = {
  key: 1,
  class: "cover-fallback small"
};
const _hoisted_109 = ["onClick"];
const _hoisted_110 = { class: "row-title" };
const _hoisted_111 = { class: "row-sub" };
const _hoisted_112 = ["onClick"];
const _hoisted_113 = { class: "list" };
const _hoisted_114 = ["onClick"];
const _hoisted_115 = ["src"];
const _hoisted_116 = {
  key: 1,
  class: "cover-fallback small"
};
const _hoisted_117 = ["onClick"];
const _hoisted_118 = { class: "row-title" };
const _hoisted_119 = { class: "row-sub" };
const _hoisted_120 = { class: "list" };
const _hoisted_121 = ["onClick"];
const _hoisted_122 = ["src"];
const _hoisted_123 = {
  key: 1,
  class: "cover-fallback small"
};
const _hoisted_124 = ["onClick"];
const _hoisted_125 = { class: "row-title" };
const _hoisted_126 = { class: "list" };
const _hoisted_127 = ["onClick"];
const _hoisted_128 = ["src"];
const _hoisted_129 = {
  key: 1,
  class: "cover-fallback small"
};
const _hoisted_130 = ["onClick"];
const _hoisted_131 = { class: "row-title" };
const _hoisted_132 = { class: "row-sub" };
const _hoisted_133 = { class: "section-head" };
const _hoisted_134 = { class: "list" };
const _hoisted_135 = ["onClick"];
const _hoisted_136 = { class: "row-title" };
const _hoisted_137 = { class: "row-sub" };
const _hoisted_138 = {
  key: 0,
  class: "empty"
};
const _hoisted_139 = { class: "section-head" };
const _hoisted_140 = { class: "section-hint" };
const _hoisted_141 = { class: "list" };
const _hoisted_142 = ["onClick"];
const _hoisted_143 = { class: "cover-fallback small" };
const _hoisted_144 = { class: "row-cover-mask" };
const _hoisted_145 = ["onClick"];
const _hoisted_146 = { class: "row-title" };
const _hoisted_147 = { class: "row-sub" };
const _hoisted_148 = ["onClick"];
const _hoisted_149 = ["onClick"];
const _hoisted_150 = {
  key: 0,
  class: "empty"
};
const _hoisted_151 = {
  key: "queue",
  class: "view"
};
const _hoisted_152 = { class: "section-head" };
const _hoisted_153 = { class: "list" };
const _hoisted_154 = { class: "row-index" };
const _hoisted_155 = ["onClick"];
const _hoisted_156 = { class: "row-title" };
const _hoisted_157 = { class: "row-sub" };
const _hoisted_158 = ["disabled", "onClick"];
const _hoisted_159 = ["onClick"];
const _hoisted_160 = {
  key: 0,
  class: "empty"
};
const _hoisted_161 = {
  key: "settings",
  class: "view"
};
const _hoisted_162 = { class: "card" };
const _hoisted_163 = { class: "card-head" };
const _hoisted_164 = { class: "card-desc" };
const _hoisted_165 = { class: "btn-row" };
const _hoisted_166 = { class: "manual" };
const _hoisted_167 = ["disabled"];
const _hoisted_168 = { class: "card" };
const _hoisted_169 = { class: "card-head" };
const _hoisted_170 = { class: "setting-row" };
const _hoisted_171 = { class: "setting-row" };
const _hoisted_172 = ["value"];
const _hoisted_173 = { class: "setting-row" };
const _hoisted_174 = { class: "setting-row" };
const _hoisted_175 = { class: "setting-row" };
const _hoisted_176 = { class: "inline-range" };
const _hoisted_177 = ["value"];
const _hoisted_178 = { class: "range-value" };
const _hoisted_179 = { class: "setting-row" };
const _hoisted_180 = { class: "inline-range" };
const _hoisted_181 = ["value"];
const _hoisted_182 = { class: "range-value" };
const _hoisted_183 = { class: "setting-row" };
const _hoisted_184 = { class: "inline-range" };
const _hoisted_185 = ["value"];
const _hoisted_186 = { class: "range-value" };
const _hoisted_187 = { class: "setting-row" };
const _hoisted_188 = { class: "card" };
const _hoisted_189 = { class: "card-head" };
const _hoisted_190 = { class: "theme-row" };
const _hoisted_191 = ["title", "onClick"];
const _hoisted_192 = { class: "card-desc" };
const _hoisted_193 = { class: "card" };
const _hoisted_194 = { class: "card-head" };
const _hoisted_195 = ["disabled"];
const _hoisted_196 = {
  key: 0,
  class: "card-desc"
};
const _hoisted_197 = { class: "card" };
const _hoisted_198 = { class: "card-head" };
const _hoisted_199 = { class: "setting-row" };
const _hoisted_200 = ["onMousedown"];
const _hoisted_201 = {
  key: 0,
  class: "player"
};
const _hoisted_202 = { class: "player-main" };
const _hoisted_203 = ["src"];
const _hoisted_204 = {
  key: 1,
  class: "cover-fallback small"
};
const _hoisted_205 = { class: "player-title" };
const _hoisted_206 = { class: "player-sub" };
const _hoisted_207 = { class: "player-actions" };
const _hoisted_208 = ["title"];
const _hoisted_209 = ["title"];
const _hoisted_210 = {
  key: 0,
  class: "dot-spin"
};
const _hoisted_211 = {
  key: 0,
  class: "player-spectrum"
};
const _hoisted_212 = {
  key: 0,
  class: "lyric-page"
};
const _hoisted_213 = { class: "lyric-top" };
const _hoisted_214 = { class: "lyric-top-meta" };
const _hoisted_215 = { class: "lyric-top-title" };
const _hoisted_216 = { class: "lyric-top-sub" };
const _hoisted_217 = { class: "lyric-stage" };
const _hoisted_218 = ["src"];
const _hoisted_219 = {
  key: 1,
  class: "cover-fallback"
};
const _hoisted_220 = { class: "lyric-wave" };
const _hoisted_221 = ["onClick"];
const _hoisted_222 = {
  key: 0,
  class: "empty"
};
const _hoisted_223 = { class: "lyric-bottom" };
const _hoisted_224 = { class: "lyric-times" };
const _hoisted_225 = { class: "lyric-controls" };
const _hoisted_226 = ["title"];
const _hoisted_227 = ["title"];
const _hoisted_228 = { class: "lyric-actions" };
const _hoisted_229 = { class: "sheet tall" };
const _hoisted_230 = { class: "sheet-title-row" };
const _hoisted_231 = { class: "comment-scroll" };
const _hoisted_232 = { class: "comment-avatar" };
const _hoisted_233 = ["src"];
const _hoisted_234 = { class: "comment-body" };
const _hoisted_235 = { class: "comment-user" };
const _hoisted_236 = { class: "comment-text" };
const _hoisted_237 = { class: "comment-meta" };
const _hoisted_238 = {
  key: 0,
  class: "empty"
};
const _hoisted_239 = { class: "sheet" };
const _hoisted_240 = { class: "sheet-title-row" };
const _hoisted_241 = { class: "qr-area" };
const _hoisted_242 = ["innerHTML"];
const _hoisted_243 = {
  key: 1,
  class: "qr-loading"
};
const _hoisted_244 = {
  key: 2,
  class: "qr-expired-mask"
};
const _hoisted_245 = { class: "qr-status" };
const _hoisted_246 = { class: "sheet small" };
const _hoisted_247 = { class: "sheet-title-row" };
const _hoisted_248 = ["disabled"];
const _hoisted_249 = { class: "sheet small" };
const _hoisted_250 = { class: "sheet-title-row" };
const _hoisted_251 = { class: "list compact" };
const _hoisted_252 = ["onClick"];
const _hoisted_253 = { class: "row-main" };
const _hoisted_254 = { class: "row-title" };
const _hoisted_255 = { class: "row-sub" };
const _hoisted_256 = {
  key: 0,
  class: "empty"
};
const _hoisted_257 = { class: "sheet tall" };
const _hoisted_258 = { class: "sheet-title-row" };
const _hoisted_259 = { class: "list" };
const _hoisted_260 = ["onClick"];
const _hoisted_261 = { class: "row-title" };
const _hoisted_262 = { class: "row-sub" };
const _hoisted_263 = ["onClick"];
const _hoisted_264 = {
  key: 1,
  class: "empty"
};
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "panel",
  setup(__props) {
    const view = ref("home");
    const previousView = ref("home");
    const transitionName = ref("fade-up");
    const searchType = ref("song");
    const libraryTab = ref("fav");
    const keyword = ref("");
    const searching = ref(false);
    const searchFocused = ref(false);
    const notice = ref("");
    const songs = ref([]);
    const playlists = ref([]);
    const artists = ref([]);
    const topLists = ref([]);
    const hotWords = ref([]);
    const suggestWords = ref([]);
    const recommend = ref([]);
    const remotePlaylists = ref([]);
    const detail = ref(null);
    const detailTracks = ref([]);
    const detailSaved = ref(false);
    const detailKind = ref("playlist");
    const account = ref({ loggedIn: false, nickname: "", userId: 0 });
    const cookieInput = ref("");
    const savingCookie = ref(false);
    const loadingDaily = ref(false);
    const showLyric = ref(false);
    const showComments = ref(false);
    const showLogin = ref(false);
    const showAddTo = ref(false);
    const showCreatePlaylist = ref(false);
    const showLocalPlaylist = ref(false);
    const showSpectrum = ref(true);
    const newPlaylistName = ref("");
    const activeLocal = ref(null);
    const pendingTrack = ref(null);
    const lyricLines = ref([]);
    const activeLyric = ref(0);
    const lyricBox = ref(null);
    const contentRef = ref(null);
    const comments = ref([]);
    const downloads = ref([]);
    const qrSvg = ref("");
    const qrKey = ref("");
    const qrUrl = ref("");
    const qrCode = ref(0);
    const qrMessage = ref("正在获取二维码");
    const qrExpired = ref(false);
    let qrTimer = 0;
    let suggestTimer = 0;
    let dataDir = "";
    const library = ref({
      favorites: [],
      playlists: [],
      history: [],
      recentSearches: [],
      savedPlaylists: [],
      savedAlbums: [],
      savedArtists: []
    });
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
      error: "",
      engine: "panel",
      overlayVisible: false,
      showLyric: true
    });
    const tabs = [
      { label: "首页", value: "home", icon: "home" },
      { label: "搜索", value: "search", icon: "search" },
      { label: "音乐库", value: "library", icon: "library" },
      { label: "队列", value: "queue", icon: "queue" },
      { label: "设置", value: "settings", icon: "settings" }
    ];
    const searchTypes = [
      { label: "歌曲", value: "song" },
      { label: "歌单", value: "playlist" },
      { label: "歌手", value: "artist" }
    ];
    const libraryTabs = [
      { label: "收藏", value: "fav" },
      { label: "歌单", value: "playlist" },
      { label: "历史", value: "history" },
      { label: "下载", value: "download" }
    ];
    const current = computed(() => {
      const index = state.value.index;
      if (index < 0 || index >= state.value.queue.length) return null;
      return state.value.queue[index];
    });
    const currentId = computed(() => current.value ? current.value.id : 0);
    const historyTracks = computed(() => library.value.history.map((item) => item.track));
    const progressPercent = computed(() => {
      if (!state.value.duration) return 0;
      return Math.min(100, state.value.position / state.value.duration * 100);
    });
    const modeLabel = computed(() => {
      var _a;
      const map = {
        order: "顺序播放",
        "repeat-all": "列表循环",
        "repeat-one": "单曲循环",
        shuffle: "随机播放"
      };
      return (_a = map[state.value.mode]) != null ? _a : "列表循环";
    });
    const modeIcon = computed(() => {
      var _a;
      const map = { order: "order", "repeat-all": "repeat-all", "repeat-one": "repeat-one", shuffle: "shuffle" };
      return (_a = map[state.value.mode]) != null ? _a : "repeat-all";
    });
    const engine = useAudioEngine((status) => {
      void invoke("player.status", { ...status, from: "panel" });
    });
    async function invoke(handler, args = {}) {
      return aicode.invoke(handler, args);
    }
    function formatTime(seconds) {
      if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
      const total = Math.floor(seconds);
      return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
    }
    function formatDate(timestamp) {
      const date = new Date(timestamp);
      return `${date.getMonth() + 1}/${date.getDate()}`;
    }
    function formatSize(bytes) {
      if (!bytes) return "0 MB";
      return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    }
    function isFav(id) {
      return library.value.favorites.some((item) => item.id === id);
    }
    function isArtistSaved(id) {
      return library.value.savedArtists.some((item) => item.id === id);
    }
    function indicatorStyle(value) {
      if (view.value !== value) return { opacity: "0" };
      return { opacity: "1" };
    }
    function switchView(next2) {
      if (view.value === next2) return;
      transitionName.value = next2 === "detail" ? "slide-left" : "fade-up";
      previousView.value = view.value;
      view.value = next2;
      void nextTick(() => {
        var _a;
        return (_a = contentRef.value) == null ? void 0 : _a.scrollTo({ top: 0 });
      });
    }
    function back() {
      transitionName.value = "slide-right";
      view.value = previousView.value === "detail" ? "home" : previousView.value;
    }
    async function loadLibrary() {
      library.value = await invoke("library.state");
    }
    async function loadDownloads() {
      const result = await invoke(
        "download.list"
      ).catch(() => ({ items: [] }));
      downloads.value = result.items.filter((item) => item.path);
    }
    async function loadAccount() {
      account.value = await invoke("account.status");
      if (account.value.loggedIn) {
        const result = await invoke("account.playlists").catch(() => ({ playlists: [] }));
        remotePlaylists.value = result.playlists;
      } else {
        remotePlaylists.value = [];
      }
    }
    async function loadState() {
      state.value = await invoke("player.state");
    }
    async function refreshAll() {
      await Promise.all([loadLibrary(), loadAccount(), loadState(), loadDownloads()]);
    }
    async function doSearch() {
      const word = keyword.value.trim();
      if (!word) return;
      searching.value = true;
      notice.value = "";
      suggestWords.value = [];
      try {
        if (searchType.value === "song") {
          songs.value = (await invoke("search.songs", { keyword: word })).tracks;
        } else if (searchType.value === "playlist") {
          playlists.value = (await invoke("search.playlists", { keyword: word })).playlists;
        } else {
          artists.value = (await invoke("search.artists", { keyword: word })).artists;
        }
        library.value.recentSearches = (await invoke("search.remember", { keyword: word })).recent;
        switchView("search");
      } catch (error) {
        notice.value = "搜索失败：" + error.message;
      } finally {
        searching.value = false;
      }
    }
    function searchWord(word) {
      keyword.value = word;
      searchFocused.value = false;
      void doSearch();
    }
    function onSearchBlur() {
      window.setTimeout(() => {
        searchFocused.value = false;
      }, 120);
    }
    const suggestStyle = ref({});
    function updateSuggestPosition() {
      const bar = document.querySelector(".searchbar");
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
    function closeSuggest() {
      searchFocused.value = false;
      suggestWords.value = [];
    }
    watch([searchFocused, suggestWords], () => {
      if (searchFocused.value && suggestWords.value.length) {
        void nextTick(updateSuggestPosition);
      }
    });
    function onWindowScroll() {
      if (searchFocused.value) closeSuggest();
    }
    function onWindowResize() {
      if (searchFocused.value) updateSuggestPosition();
    }
    watch(keyword, (value) => {
      window.clearTimeout(suggestTimer);
      if (!value.trim()) {
        suggestWords.value = [];
        return;
      }
      suggestTimer = window.setTimeout(async () => {
        const result = await invoke("search.suggest", { keyword: value.trim() }).catch(() => ({ words: [] }));
        suggestWords.value = result.words;
      }, 260);
    });
    async function switchSearchType(value) {
      if (searchType.value === value) return;
      searchType.value = value;
      const word = keyword.value.trim();
      if (word) await doSearch();
    }
    async function openPlaylist(id) {
      detailKind.value = "playlist";
      await openDetail(() => invoke("playlist.detail", { id }));
    }
    async function openAlbum(id) {
      detailKind.value = "album";
      await openDetail(() => invoke("album.detail", { id }));
    }
    async function openRank(list) {
      detailKind.value = "playlist";
      await openDetail(() => invoke("playlist.detail", { id: list.id }), list.name);
    }
    async function openDetail(loader, fallbackName) {
      var _a, _b;
      notice.value = "";
      try {
        const result = await loader();
        const meta = (_b = (_a = result.playlist) != null ? _a : result.album) != null ? _b : null;
        detail.value = meta != null ? meta : { id: 0, name: fallbackName != null ? fallbackName : "歌曲列表", cover: "", trackCount: result.tracks.length, creator: "" };
        detailTracks.value = result.tracks;
        detailSaved.value = meta ? library.value.savedPlaylists.some((item) => item.id === meta.id) || library.value.savedAlbums.some((item) => item.id === meta.id) : false;
        transitionName.value = "slide-left";
        previousView.value = view.value === "detail" ? "home" : view.value;
        view.value = "detail";
      } catch (error) {
        notice.value = "打开失败：" + error.message;
      }
    }
    async function openArtist(id) {
      notice.value = "";
      try {
        const result = await invoke("artist.songs", { id });
        detail.value = { id, name: "热门歌曲", cover: "", trackCount: result.tracks.length, creator: "" };
        detailTracks.value = result.tracks;
        detailSaved.value = false;
        detailKind.value = "playlist";
        transitionName.value = "slide-left";
        previousView.value = view.value === "detail" ? "home" : view.value;
        view.value = "detail";
      } catch (error) {
        notice.value = "获取歌手歌曲失败：" + error.message;
      }
    }
    async function toggleDetailSave() {
      if (!detail.value) return;
      if (detailKind.value === "album") {
        if (detailSaved.value) {
          await invoke("library.removeAlbumRef", { id: detail.value.id });
        } else {
          await invoke("library.saveAlbumRef", { album: detail.value });
        }
      } else {
        if (detailSaved.value) {
          await invoke("library.removePlaylistRef", { id: detail.value.id });
        } else {
          await invoke("library.savePlaylistRef", { playlist: detail.value });
        }
      }
      detailSaved.value = !detailSaved.value;
      await loadLibrary();
    }
    async function unsavePlaylist(id) {
      await invoke("library.removePlaylistRef", { id });
      await loadLibrary();
    }
    async function toggleArtist(item) {
      if (isArtistSaved(item.id)) {
        await invoke("library.removeArtistRef", { id: item.id });
      } else {
        await invoke("library.saveArtistRef", { artist: item });
      }
      await loadLibrary();
    }
    async function playQueue(tracks, index) {
      if (!tracks.length) return;
      engine.unlock();
      await command({ action: "playQueue", tracks, index, autoplay: true });
    }
    async function playShuffle() {
      if (!detailTracks.value.length) return;
      await command({ action: "mode", mode: "shuffle" });
      const start = Math.floor(Math.random() * detailTracks.value.length);
      await playQueue(detailTracks.value, start);
    }
    async function command(args) {
      const result = await invoke("player.command", {
        ...args,
        dataDir
      }).catch((error) => ({
        ok: false,
        message: error.message
      }));
      if (!result.ok && result.message) notice.value = result.message;
      await loadState();
      await syncLastCommand();
    }
    function togglePlay() {
      engine.unlock();
      void command({ action: "toggle" });
    }
    function next() {
      engine.unlock();
      void command({ action: "next" });
    }
    function prev() {
      engine.unlock();
      void command({ action: "prev" });
    }
    function onSeek(event) {
      const target = event.currentTarget;
      const rect = target.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      void command({ action: "seek", position: Math.round(ratio * state.value.duration) });
    }
    function seekTo(position) {
      void command({ action: "seek", position });
    }
    function onVolume(event) {
      void command({ action: "volume", volume: Number(event.target.value) });
    }
    async function toggleFav(track) {
      await invoke("library.favorite", { track });
      await loadLibrary();
    }
    async function download(track) {
      notice.value = "开始下载：" + track.name;
      try {
        await invoke("download.track", { track, dataDir });
        await loadDownloads();
        await aicode.toast("下载完成：" + track.name);
        notice.value = "";
      } catch (error) {
        notice.value = "下载失败：" + error.message;
      }
    }
    async function removeDownload(id) {
      await invoke("download.remove", { id });
      await loadDownloads();
    }
    async function playDownload(item) {
      await playAllDownloads(downloads.value.findIndex((entry) => entry.id === item.id));
    }
    async function playAllDownloads(startIndex) {
      if (!downloads.value.length) return;
      engine.unlock();
      const queue = downloads.value.map((item) => ({
        id: item.id,
        name: item.name,
        artist: item.artist,
        album: "本地下载",
        duration: 0,
        cover: "",
        fee: 0,
        artistIds: [],
        albumId: 0
      }));
      await command({ action: "playQueue", tracks: queue, index: Math.max(0, startIndex), autoplay: true });
    }
    const THEMES = [
      { id: "jade", label: "翡翠", accent: "#1f9d76", glow: "#40e0a0" },
      { id: "amber", label: "琥珀", accent: "#c8791f", glow: "#ffc46b" },
      { id: "violet", label: "紫罗兰", accent: "#7a5cd6", glow: "#b9a4ff" },
      { id: "ocean", label: "深海", accent: "#1f6f9d", glow: "#5ec8ff" },
      { id: "rose", label: "玖瑰", accent: "#c0395f", glow: "#ff8fa8" },
      { id: "mono", label: "墨白", accent: "#5b6470", glow: "#b9c2cc" }
    ];
    const themeId = ref("jade");
    const themeIndex = computed(() => Math.max(0, THEMES.findIndex((item) => item.id === themeId.value)));
    function applyTheme(id) {
      var _a;
      const theme = (_a = THEMES.find((item) => item.id === id)) != null ? _a : THEMES[0];
      themeId.value = theme.id;
      const root = document.documentElement;
      root.style.setProperty("--accent", theme.accent);
      root.style.setProperty("--accent-glow", theme.glow);
    }
    function cycleTheme() {
      const next2 = THEMES[(themeIndex.value + 1) % THEMES.length];
      applyTheme(next2.id);
      void aicode.fs.write("data://theme.json", JSON.stringify({ id: next2.id })).catch(() => void 0);
      void aicode.toast("主题：" + next2.label);
    }
    function pickTheme(id) {
      applyTheme(id);
      void aicode.fs.write("data://theme.json", JSON.stringify({ id })).catch(() => void 0);
    }
    async function loadTheme() {
      try {
        const file = await aicode.fs.read("data://theme.json");
        const saved = JSON.parse(file.content);
        if (saved.id && THEMES.some((item) => item.id === saved.id)) {
          applyTheme(saved.id);
          return;
        }
      } catch (e) {
      }
      applyTheme("jade");
    }
    async function resumeLastSession() {
      if (!state.value.queue.length || state.value.index < 0) return;
      const result = await invoke("player.autoResume", { dataDir }).catch(() => ({
        resumed: false
      }));
      await loadState();
      if (result.resumed) {
        await aicode.toast("已恢复上次播放，点播放继续").catch(() => void 0);
      }
    }
    function openAddTo(track) {
      pendingTrack.value = track;
      showAddTo.value = true;
    }
    async function addTo(playlistId) {
      if (!pendingTrack.value) return;
      await invoke("library.addToPlaylist", { playlistId, track: pendingTrack.value });
      await loadLibrary();
      showAddTo.value = false;
      await aicode.toast("已加入歌单");
    }
    async function createPlaylist() {
      await invoke("library.createPlaylist", { name: newPlaylistName.value });
      newPlaylistName.value = "";
      showCreatePlaylist.value = false;
      await loadLibrary();
    }
    async function renamePlaylist(item) {
      const name = window.prompt("新名称", item.name);
      if (!name) return;
      await invoke("library.renamePlaylist", { id: item.id, name });
      await loadLibrary();
    }
    async function deletePlaylist(id) {
      if (!window.confirm("确定删除这个歌单？")) return;
      await invoke("library.deletePlaylist", { id });
      await loadLibrary();
    }
    function openLocalPlaylist(item) {
      activeLocal.value = item;
      showLocalPlaylist.value = true;
    }
    async function removeFromLocal(playlistId, trackId) {
      var _a;
      await invoke("library.removeFromPlaylist", { playlistId, trackId });
      await loadLibrary();
      activeLocal.value = (_a = library.value.playlists.find((item) => item.id === playlistId)) != null ? _a : null;
    }
    async function clearHistory() {
      await invoke("library.clearHistory");
      await loadLibrary();
    }
    async function clearSearches() {
      await invoke("library.clearSearches");
      await loadLibrary();
    }
    async function moveTrack(from, to) {
      if (to < 0) return;
      await command({ action: "reorder", index: from, position: to });
    }
    async function removeTrack(index) {
      await command({ action: "removeFromQueue", index });
    }
    async function clearQueue() {
      await command({ action: "clearQueue" });
    }
    async function saveCookie() {
      savingCookie.value = true;
      try {
        const result = await invoke("account.saveCookie", { cookie: cookieInput.value });
        await loadAccount();
        await aicode.toast(result.nickname ? `已登录：${result.nickname}` : "已清除登录状态");
      } catch (error) {
        notice.value = "保存失败：" + error.message;
      } finally {
        savingCookie.value = false;
      }
    }
    async function logout() {
      await invoke("account.logout");
      await loadAccount();
      await aicode.toast("已退出登录");
    }
    async function loadDaily() {
      loadingDaily.value = true;
      try {
        const result = await invoke("account.daily");
        await playQueue(result.tracks, 0);
      } catch (error) {
        notice.value = "获取每日推荐失败：" + error.message;
      } finally {
        loadingDaily.value = false;
      }
    }
    const floatLyricEnabled = ref(true);
    const floatTop = ref(120);
    const floatLeft = ref(0);
    const floatScale = ref(1);
    const floatOpacity = ref(0.72);
    function clampNum(value, min, max, fallback) {
      const n = Number(value);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    }
    async function loadFloatLyric() {
      try {
        const file = await aicode.fs.read("data://float-lyric.json");
        const saved = JSON.parse(file.content);
        floatLyricEnabled.value = saved.enabled !== false;
        floatTop.value = clampNum(saved.top, 0, 500, 120);
        floatLeft.value = clampNum(saved.left, -120, 120, 0);
        floatScale.value = clampNum(saved.scale, 0.75, 1.35, 1);
        floatOpacity.value = clampNum(saved.opacity, 0.35, 1, 0.72);
      } catch (e) {
      }
    }
    function persistFloatLyric() {
      const payload = {
        enabled: floatLyricEnabled.value,
        top: floatTop.value,
        left: floatLeft.value,
        scale: floatScale.value,
        opacity: floatOpacity.value
      };
      void aicode.fs.write("data://float-lyric.json", JSON.stringify(payload)).catch(() => void 0);
    }
    function toggleFloatLyric() {
      floatLyricEnabled.value = !floatLyricEnabled.value;
      persistFloatLyric();
    }
    function onFloatMoved(payload) {
      floatTop.value = payload.top;
      floatLeft.value = payload.left;
      persistFloatLyric();
    }
    function onFloatTop(event) {
      floatTop.value = Number(event.target.value);
      persistFloatLyric();
    }
    function onFloatScale(event) {
      floatScale.value = Number(event.target.value);
      persistFloatLyric();
    }
    function onFloatOpacity(event) {
      floatOpacity.value = Number(event.target.value);
      persistFloatLyric();
    }
    async function startQrLogin() {
      showLogin.value = true;
      qrExpired.value = false;
      qrCode.value = 0;
      qrMessage.value = "正在获取二维码";
      qrSvg.value = "";
      window.clearInterval(qrTimer);
      try {
        const result = await invoke("account.qrStart");
        qrKey.value = result.key;
        qrUrl.value = result.url;
        qrSvg.value = await makeQrSvg(result.url);
        qrMessage.value = "等待扫码";
        qrTimer = window.setInterval(pollQr, 2e3);
      } catch (error) {
        qrMessage.value = "获取二维码失败：" + error.message;
      }
    }
    async function pollQr() {
      if (!qrKey.value) return;
      try {
        const result = await invoke(
          "account.qrCheck",
          { key: qrKey.value }
        );
        qrCode.value = result.code;
        qrMessage.value = result.message;
        if (result.code === 803) {
          window.clearInterval(qrTimer);
          await loadAccount();
          await aicode.toast("登录成功：" + (result.nickname || ""));
          showLogin.value = false;
        } else if (result.code === 800) {
          window.clearInterval(qrTimer);
          qrExpired.value = true;
        }
      } catch (error) {
        qrMessage.value = error.message;
      }
    }
    async function makeQrSvg(text) {
      var _a;
      const mod = await __vitePreload(() => import("./qrcode-BGhKOkmQ.js").then((n) => n.q), true ? [] : void 0, import.meta.url);
      const factory = (_a = mod.default) != null ? _a : mod;
      const qr = factory(0, "M");
      qr.addData(text);
      qr.make();
      return qr.createSvgTag({ cellSize: 4, margin: 1 });
    }
    async function openQrInBrowser() {
      if (!qrUrl.value) return;
      await aicode.ui.openUrl(qrUrl.value);
    }
    function closeLogin() {
      showLogin.value = false;
      window.clearInterval(qrTimer);
    }
    async function openComments() {
      if (!current.value) return;
      showComments.value = true;
      comments.value = [];
      const result = await invoke("song.comments", {
        id: current.value.id,
        limit: 30
      }).catch(() => ({ comments: [] }));
      comments.value = result.comments;
    }
    async function openSimilar() {
      if (!current.value) return;
      const result = await invoke("song.similar", { id: current.value.id }).catch(() => ({ tracks: [] }));
      if (!result.tracks.length) {
        await aicode.toast("没有相似歌曲");
        return;
      }
      detail.value = { id: 0, name: "相似歌曲", cover: "", trackCount: result.tracks.length, creator: "" };
      detailTracks.value = result.tracks;
      detailSaved.value = false;
      detailKind.value = "playlist";
      showLyric.value = false;
      transitionName.value = "slide-left";
      previousView.value = view.value === "detail" ? "home" : view.value;
      view.value = "detail";
    }
    async function loadLyric() {
      const track = current.value;
      if (!track) {
        lyricLines.value = [];
        return;
      }
      try {
        const result = await invoke("song.lyric", { id: track.id });
        lyricLines.value = parseLyric(result.lyric);
      } catch (e) {
        lyricLines.value = [];
      }
    }
    function parseLyric(raw) {
      var _a;
      const lines = [];
      const pattern = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
      for (const line of raw.split("\n")) {
        pattern.lastIndex = 0;
        const matches = [...line.matchAll(pattern)];
        if (!matches.length) continue;
        const text = line.replace(pattern, "").trim();
        if (!text) continue;
        for (const match of matches) {
          const minutes = Number(match[1]);
          const seconds = Number(match[2]);
          const ms = Number((_a = match[3]) != null ? _a : 0);
          lines.push({ time: minutes * 60 + seconds + ms / 1e3, text });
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
            const target = box.children[index];
            if (target) box.scrollTo({ top: target.offsetTop - box.clientHeight / 2 + 20, behavior: "smooth" });
          }
        }
      }
    );
    watch(currentId, () => {
      void loadLyric();
      void loadState();
    });
    let appliedSeq = 0;
    function applyAudioCommand(command2) {
      if (command2.target && command2.target !== "panel") return;
      if (typeof command2.seq === "number") {
        if (command2.seq <= appliedSeq) return;
        appliedSeq = command2.seq;
      }
      engine.apply(command2);
      if (command2.type === "audio.load" && command2.track) {
        const target = command2.track;
        const index = state.value.queue.findIndex((item) => item.id === target.id);
        if (index >= 0 && index !== state.value.index) {
          state.value = { ...state.value, index };
        }
      }
    }
    async function syncLastCommand() {
      const result = await invoke(
        "player.lastCommand"
      ).catch(() => ({ command: null }));
      if (result.command) applyAudioCommand(result.command);
    }
    let stateVersion = 0;
    const offEvents = aicode.events.on((event) => {
      if (event.name === "player.state") {
        const payload = event.payload;
        const version = typeof payload.version === "number" ? payload.version : 0;
        if (version > 0) {
          if (version < stateVersion) return;
          stateVersion = version;
        }
        state.value = payload;
      } else if (event.name === "audio.command") {
        applyAudioCommand(event.payload);
      }
    });
    onMounted(async () => {
      var _a;
      const context = await aicode.context();
      if (!("overlayId" in context)) dataDir = (_a = context.dataDir) != null ? _a : "";
      window.addEventListener("scroll", onWindowScroll, true);
      window.addEventListener("resize", onWindowResize);
      await loadTheme();
      await loadFloatLyric();
      await refreshAll();
      hotWords.value = (await invoke("search.hot").catch(() => ({ words: [] }))).words;
      topLists.value = (await invoke("playlist.toplists").catch(() => ({ lists: [] }))).lists;
      recommend.value = (await invoke("playlist.recommend").catch(() => ({ playlists: [] }))).playlists;
      await loadLyric();
      await syncLastCommand();
      await resumeLastSession();
    });
    onUnmounted(() => {
      offEvents();
      window.clearInterval(qrTimer);
      window.clearTimeout(suggestTimer);
      window.removeEventListener("scroll", onWindowScroll, true);
      window.removeEventListener("resize", onWindowResize);
    });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock(
        "div",
        {
          class: normalizeClass(["app", { "has-track": !!current.value }])
        },
        [
          createCommentVNode(" 顶部：标题与操作 "),
          createElementVNode("header", _hoisted_1, [
            createElementVNode("div", _hoisted_2, [
              createElementVNode("div", _hoisted_3, [
                createVNode(Icon, {
                  name: "disc",
                  size: 18
                })
              ]),
              createElementVNode("div", _hoisted_4, [
                _cache[30] || (_cache[30] = createElementVNode(
                  "h1",
                  null,
                  "云音乐",
                  -1
                  /* CACHED */
                )),
                createElementVNode(
                  "p",
                  null,
                  toDisplayString(account.value.loggedIn ? account.value.nickname : "未登录 · 免费曲库"),
                  1
                  /* TEXT */
                )
              ])
            ]),
            createElementVNode("div", _hoisted_5, [
              createElementVNode("button", {
                class: "ghost-btn",
                title: floatLyricEnabled.value ? "关闭悬浮歌词" : "开启悬浮歌词",
                onClick: toggleFloatLyric
              }, [
                createVNode(Icon, {
                  name: "lyrics",
                  size: 18
                })
              ], 8, _hoisted_6),
              createElementVNode("button", {
                class: "ghost-btn",
                title: "刷新",
                onClick: refreshAll
              }, [
                createVNode(Icon, {
                  name: "refresh",
                  size: 18
                })
              ])
            ])
          ]),
          createCommentVNode(" 搜索 "),
          createElementVNode(
            "div",
            {
              class: normalizeClass(["searchbar", { focused: searchFocused.value }])
            },
            [
              createVNode(Icon, {
                name: "search",
                size: 18,
                class: "search-icon"
              }),
              withDirectives(createElementVNode(
                "input",
                {
                  "onUpdate:modelValue": _cache[0] || (_cache[0] = ($event) => keyword.value = $event),
                  class: "search-input",
                  placeholder: "搜索歌曲、歌单、歌手",
                  onFocus: _cache[1] || (_cache[1] = ($event) => searchFocused.value = true),
                  onBlur: onSearchBlur,
                  onKeyup: withKeys(doSearch, ["enter"])
                },
                null,
                544
                /* NEED_HYDRATION, NEED_PATCH */
              ), [
                [vModelText, keyword.value]
              ]),
              keyword.value ? (openBlock(), createElementBlock("button", {
                key: 0,
                class: "clear-btn",
                title: "清空",
                onClick: _cache[2] || (_cache[2] = ($event) => keyword.value = "")
              }, [
                createVNode(Icon, {
                  name: "close",
                  size: 14
                })
              ])) : createCommentVNode("v-if", true),
              createElementVNode("button", {
                class: "search-go",
                disabled: searching.value,
                onClick: doSearch
              }, [
                !searching.value ? (openBlock(), createBlock(Icon, {
                  key: 0,
                  name: "arrowLeft",
                  size: 16,
                  class: "flip"
                })) : (openBlock(), createElementBlock("span", _hoisted_8))
              ], 8, _hoisted_7)
            ],
            2
            /* CLASS */
          ),
          createCommentVNode(" 主导航 "),
          createElementVNode("nav", _hoisted_9, [
            (openBlock(), createElementBlock(
              Fragment,
              null,
              renderList(tabs, (tab) => {
                return createElementVNode("button", {
                  key: tab.value,
                  class: normalizeClass(["tab", { active: view.value === tab.value }]),
                  onClick: ($event) => switchView(tab.value)
                }, [
                  createVNode(Icon, {
                    name: tab.icon,
                    size: 18
                  }, null, 8, ["name"]),
                  createElementVNode(
                    "span",
                    null,
                    toDisplayString(tab.label),
                    1
                    /* TEXT */
                  ),
                  createElementVNode(
                    "span",
                    {
                      class: "tab-indicator",
                      style: normalizeStyle(indicatorStyle(tab.value))
                    },
                    null,
                    4
                    /* STYLE */
                  )
                ], 10, _hoisted_10);
              }),
              64
              /* STABLE_FRAGMENT */
            ))
          ]),
          createVNode(Transition, {
            name: "fade-up",
            mode: "out-in"
          }, {
            default: withCtx(() => [
              notice.value ? (openBlock(), createElementBlock("p", _hoisted_11, [
                createVNode(Icon, {
                  name: "comment",
                  size: 14
                }),
                createElementVNode(
                  "span",
                  null,
                  toDisplayString(notice.value),
                  1
                  /* TEXT */
                ),
                createElementVNode("button", {
                  class: "notice-close",
                  onClick: _cache[3] || (_cache[3] = ($event) => notice.value = "")
                }, [
                  createVNode(Icon, {
                    name: "close",
                    size: 12
                  })
                ])
              ])) : createCommentVNode("v-if", true)
            ]),
            _: 1
            /* STABLE */
          }),
          createCommentVNode(" 内容区 "),
          createElementVNode(
            "main",
            {
              class: "content",
              ref_key: "contentRef",
              ref: contentRef
            },
            [
              createVNode(Transition, {
                name: transitionName.value,
                mode: "out-in"
              }, {
                default: withCtx(() => [
                  view.value === "home" ? (openBlock(), createElementBlock("section", _hoisted_12, [
                    createElementVNode("div", { class: "section-head" }, [
                      _cache[31] || (_cache[31] = createElementVNode(
                        "h2",
                        null,
                        "热门搜索",
                        -1
                        /* CACHED */
                      )),
                      createElementVNode("button", {
                        class: "text-btn",
                        onClick: clearSearches
                      }, "清空记录")
                    ]),
                    createElementVNode("div", _hoisted_13, [
                      (openBlock(true), createElementBlock(
                        Fragment,
                        null,
                        renderList(hotWords.value, (word) => {
                          return openBlock(), createElementBlock("button", {
                            key: word,
                            class: "chip",
                            onClick: ($event) => searchWord(word)
                          }, [
                            createVNode(Icon, {
                              name: "fire",
                              size: 13
                            }),
                            createElementVNode(
                              "span",
                              null,
                              toDisplayString(word),
                              1
                              /* TEXT */
                            )
                          ], 8, _hoisted_14);
                        }),
                        128
                        /* KEYED_FRAGMENT */
                      ))
                    ]),
                    library.value.recentSearches.length ? (openBlock(), createElementBlock("div", _hoisted_15, [..._cache[32] || (_cache[32] = [
                      createElementVNode(
                        "h2",
                        null,
                        "最近搜索",
                        -1
                        /* CACHED */
                      )
                    ])])) : createCommentVNode("v-if", true),
                    library.value.recentSearches.length ? (openBlock(), createElementBlock("div", _hoisted_16, [
                      (openBlock(true), createElementBlock(
                        Fragment,
                        null,
                        renderList(library.value.recentSearches, (word) => {
                          return openBlock(), createElementBlock("button", {
                            key: word,
                            class: "chip subtle",
                            onClick: ($event) => searchWord(word)
                          }, [
                            createVNode(Icon, {
                              name: "clock",
                              size: 13
                            }),
                            createElementVNode(
                              "span",
                              null,
                              toDisplayString(word),
                              1
                              /* TEXT */
                            )
                          ], 8, _hoisted_17);
                        }),
                        128
                        /* KEYED_FRAGMENT */
                      ))
                    ])) : createCommentVNode("v-if", true),
                    createElementVNode("div", _hoisted_18, [
                      _cache[33] || (_cache[33] = createElementVNode(
                        "h2",
                        null,
                        "排行榜",
                        -1
                        /* CACHED */
                      )),
                      createElementVNode(
                        "span",
                        _hoisted_19,
                        toDisplayString(topLists.value.length) + " 个",
                        1
                        /* TEXT */
                      )
                    ]),
                    createElementVNode("div", _hoisted_20, [
                      (openBlock(true), createElementBlock(
                        Fragment,
                        null,
                        renderList(topLists.value.slice(0, 12), (list, index) => {
                          return openBlock(), createElementBlock("button", {
                            key: list.id,
                            class: "rank-card",
                            style: normalizeStyle({ animationDelay: index * 40 + "ms" }),
                            onClick: ($event) => openRank(list)
                          }, [
                            createElementVNode(
                              "div",
                              _hoisted_22,
                              toDisplayString(index + 1),
                              1
                              /* TEXT */
                            ),
                            createElementVNode("div", _hoisted_23, [
                              createElementVNode(
                                "span",
                                _hoisted_24,
                                toDisplayString(list.name),
                                1
                                /* TEXT */
                              ),
                              _cache[34] || (_cache[34] = createElementVNode(
                                "span",
                                { class: "rank-sub" },
                                "查看歌曲",
                                -1
                                /* CACHED */
                              ))
                            ]),
                            createVNode(Icon, {
                              name: "chevronRight",
                              size: 16,
                              class: "rank-arrow"
                            })
                          ], 12, _hoisted_21);
                        }),
                        128
                        /* KEYED_FRAGMENT */
                      ))
                    ]),
                    _cache[35] || (_cache[35] = createElementVNode(
                      "div",
                      { class: "section-head" },
                      [
                        createElementVNode("h2", null, "推荐歌单")
                      ],
                      -1
                      /* CACHED */
                    )),
                    createElementVNode("div", _hoisted_25, [
                      (openBlock(true), createElementBlock(
                        Fragment,
                        null,
                        renderList(recommend.value, (item, index) => {
                          return openBlock(), createElementBlock("button", {
                            key: item.id,
                            class: "cover-card",
                            style: normalizeStyle({ animationDelay: index * 45 + "ms" }),
                            onClick: ($event) => openPlaylist(item.id)
                          }, [
                            createElementVNode("div", _hoisted_27, [
                              item.cover ? (openBlock(), createElementBlock("img", {
                                key: 0,
                                src: item.cover,
                                loading: "lazy",
                                alt: ""
                              }, null, 8, _hoisted_28)) : (openBlock(), createElementBlock("div", _hoisted_29, [
                                createVNode(Icon, {
                                  name: "disc",
                                  size: 22
                                })
                              ])),
                              createElementVNode("span", _hoisted_30, [
                                createVNode(Icon, {
                                  name: "play",
                                  size: 16
                                })
                              ])
                            ]),
                            createElementVNode(
                              "span",
                              _hoisted_31,
                              toDisplayString(item.name),
                              1
                              /* TEXT */
                            )
                          ], 12, _hoisted_26);
                        }),
                        128
                        /* KEYED_FRAGMENT */
                      ))
                    ])
                  ])) : view.value === "search" ? (openBlock(), createElementBlock("section", _hoisted_32, [
                    createElementVNode("div", _hoisted_33, [
                      (openBlock(), createElementBlock(
                        Fragment,
                        null,
                        renderList(searchTypes, (option) => {
                          return createElementVNode("button", {
                            key: option.value,
                            class: normalizeClass(["seg", { active: searchType.value === option.value }]),
                            onClick: ($event) => switchSearchType(option.value)
                          }, toDisplayString(option.label), 11, _hoisted_34);
                        }),
                        64
                        /* STABLE_FRAGMENT */
                      ))
                    ]),
                    searchType.value === "song" ? (openBlock(), createElementBlock("div", _hoisted_35, [
                      (openBlock(true), createElementBlock(
                        Fragment,
                        null,
                        renderList(songs.value, (track, index) => {
                          return openBlock(), createElementBlock(
                            "div",
                            {
                              key: track.id,
                              class: normalizeClass(["row", { playing: currentId.value === track.id }]),
                              style: normalizeStyle({ animationDelay: Math.min(index, 12) * 30 + "ms" })
                            },
                            [
                              createElementVNode("button", {
                                class: "row-cover",
                                onClick: ($event) => playQueue(songs.value, index)
                              }, [
                                track.cover ? (openBlock(), createElementBlock("img", {
                                  key: 0,
                                  src: track.cover,
                                  loading: "lazy",
                                  alt: ""
                                }, null, 8, _hoisted_37)) : (openBlock(), createElementBlock("span", _hoisted_38, [
                                  createVNode(Icon, {
                                    name: "disc",
                                    size: 16
                                  })
                                ])),
                                createElementVNode("span", _hoisted_39, [
                                  createVNode(Icon, {
                                    name: "play",
                                    size: 14
                                  })
                                ])
                              ], 8, _hoisted_36),
                              createElementVNode("div", {
                                class: "row-main",
                                onClick: ($event) => playQueue(songs.value, index)
                              }, [
                                createElementVNode(
                                  "span",
                                  _hoisted_41,
                                  toDisplayString(track.name),
                                  1
                                  /* TEXT */
                                ),
                                createElementVNode(
                                  "span",
                                  _hoisted_42,
                                  toDisplayString(track.artist) + " · " + toDisplayString(track.album),
                                  1
                                  /* TEXT */
                                )
                              ], 8, _hoisted_40),
                              track.fee === 1 ? (openBlock(), createElementBlock("span", _hoisted_43, "VIP")) : createCommentVNode("v-if", true),
                              createElementVNode(
                                "span",
                                _hoisted_44,
                                toDisplayString(formatTime(track.duration)),
                                1
                                /* TEXT */
                              ),
                              createElementVNode("button", {
                                class: "icon-act",
                                title: isFav(track.id) ? "取消收藏" : "收藏",
                                onClick: ($event) => toggleFav(track)
                              }, [
                                createVNode(Icon, {
                                  name: isFav(track.id) ? "heart-fill" : "heart",
                                  size: 17,
                                  class: normalizeClass({ liked: isFav(track.id) })
                                }, null, 8, ["name", "class"])
                              ], 8, _hoisted_45),
                              createElementVNode("button", {
                                class: "icon-act",
                                title: "下载",
                                onClick: ($event) => download(track)
                              }, [
                                createVNode(Icon, {
                                  name: "download",
                                  size: 17
                                })
                              ], 8, _hoisted_46),
                              createElementVNode("button", {
                                class: "icon-act",
                                title: "加入歌单",
                                onClick: ($event) => openAddTo(track)
                              }, [
                                createVNode(Icon, {
                                  name: "plus",
                                  size: 17
                                })
                              ], 8, _hoisted_47)
                            ],
                            6
                            /* CLASS, STYLE */
                          );
                        }),
                        128
                        /* KEYED_FRAGMENT */
                      )),
                      !songs.value.length && !searching.value ? (openBlock(), createElementBlock("div", _hoisted_48, [
                        createVNode(Icon, {
                          name: "search",
                          size: 28
                        }),
                        _cache[36] || (_cache[36] = createElementVNode(
                          "p",
                          null,
                          "没有找到结果",
                          -1
                          /* CACHED */
                        ))
                      ])) : createCommentVNode("v-if", true)
                    ])) : searchType.value === "playlist" ? (openBlock(), createElementBlock("div", _hoisted_49, [
                      (openBlock(true), createElementBlock(
                        Fragment,
                        null,
                        renderList(playlists.value, (item, index) => {
                          return openBlock(), createElementBlock(
                            "div",
                            {
                              key: item.id,
                              class: "row",
                              style: normalizeStyle({ animationDelay: Math.min(index, 12) * 30 + "ms" })
                            },
                            [
                              createElementVNode("button", {
                                class: "row-cover",
                                onClick: ($event) => openPlaylist(item.id)
                              }, [
                                item.cover ? (openBlock(), createElementBlock("img", {
                                  key: 0,
                                  src: item.cover,
                                  loading: "lazy",
                                  alt: ""
                                }, null, 8, _hoisted_51)) : (openBlock(), createElementBlock("span", _hoisted_52, [
                                  createVNode(Icon, {
                                    name: "folder",
                                    size: 16
                                  })
                                ]))
                              ], 8, _hoisted_50),
                              createElementVNode("div", {
                                class: "row-main",
                                onClick: ($event) => openPlaylist(item.id)
                              }, [
                                createElementVNode(
                                  "span",
                                  _hoisted_54,
                                  toDisplayString(item.name),
                                  1
                                  /* TEXT */
                                ),
                                createElementVNode(
                                  "span",
                                  _hoisted_55,
                                  toDisplayString(item.creator) + " · " + toDisplayString(item.trackCount) + " 首",
                                  1
                                  /* TEXT */
                                )
                              ], 8, _hoisted_53),
                              createVNode(Icon, {
                                name: "chevronRight",
                                size: 16,
                                class: "row-chevron"
                              })
                            ],
                            4
                            /* STYLE */
                          );
                        }),
                        128
                        /* KEYED_FRAGMENT */
                      )),
                      !playlists.value.length && !searching.value ? (openBlock(), createElementBlock("div", _hoisted_56, [
                        createVNode(Icon, {
                          name: "folder",
                          size: 28
                        }),
                        _cache[37] || (_cache[37] = createElementVNode(
                          "p",
                          null,
                          "没有找到歌单",
                          -1
                          /* CACHED */
                        ))
                      ])) : createCommentVNode("v-if", true)
                    ])) : (openBlock(), createElementBlock("div", _hoisted_57, [
                      (openBlock(true), createElementBlock(
                        Fragment,
                        null,
                        renderList(artists.value, (item, index) => {
                          return openBlock(), createElementBlock(
                            "div",
                            {
                              key: item.id,
                              class: "row",
                              style: normalizeStyle({ animationDelay: Math.min(index, 12) * 30 + "ms" })
                            },
                            [
                              createElementVNode("button", {
                                class: "row-cover round",
                                onClick: ($event) => openArtist(item.id)
                              }, [
                                item.cover ? (openBlock(), createElementBlock("img", {
                                  key: 0,
                                  src: item.cover,
                                  loading: "lazy",
                                  alt: ""
                                }, null, 8, _hoisted_59)) : (openBlock(), createElementBlock("span", _hoisted_60, [
                                  createVNode(Icon, {
                                    name: "user",
                                    size: 16
                                  })
                                ]))
                              ], 8, _hoisted_58),
                              createElementVNode("div", {
                                class: "row-main",
                                onClick: ($event) => openArtist(item.id)
                              }, [
                                createElementVNode(
                                  "span",
                                  _hoisted_62,
                                  toDisplayString(item.name),
                                  1
                                  /* TEXT */
                                ),
                                createElementVNode(
                                  "span",
                                  _hoisted_63,
                                  toDisplayString(item.albumSize) + " 张专辑",
                                  1
                                  /* TEXT */
                                )
                              ], 8, _hoisted_61),
                              createElementVNode("button", {
                                class: "icon-act",
                                title: "收藏歌手",
                                onClick: ($event) => toggleArtist(item)
                              }, [
                                createVNode(Icon, {
                                  name: isArtistSaved(item.id) ? "star-fill" : "star",
                                  size: 17
                                }, null, 8, ["name"])
                              ], 8, _hoisted_64),
                              createVNode(Icon, {
                                name: "chevronRight",
                                size: 16,
                                class: "row-chevron"
                              })
                            ],
                            4
                            /* STYLE */
                          );
                        }),
                        128
                        /* KEYED_FRAGMENT */
                      )),
                      !artists.value.length && !searching.value ? (openBlock(), createElementBlock("div", _hoisted_65, [
                        createVNode(Icon, {
                          name: "user",
                          size: 28
                        }),
                        _cache[38] || (_cache[38] = createElementVNode(
                          "p",
                          null,
                          "没有找到歌手",
                          -1
                          /* CACHED */
                        ))
                      ])) : createCommentVNode("v-if", true)
                    ]))
                  ])) : view.value === "detail" ? (openBlock(), createElementBlock("section", _hoisted_66, [
                    createElementVNode("button", {
                      class: "back-btn",
                      onClick: _cache[4] || (_cache[4] = ($event) => back())
                    }, [
                      createVNode(Icon, {
                        name: "arrowLeft",
                        size: 16
                      }),
                      _cache[39] || (_cache[39] = createElementVNode(
                        "span",
                        null,
                        "返回",
                        -1
                        /* CACHED */
                      ))
                    ]),
                    detail.value ? (openBlock(), createElementBlock("div", _hoisted_67, [
                      createElementVNode("div", _hoisted_68, [
                        detail.value.cover ? (openBlock(), createElementBlock("img", {
                          key: 0,
                          src: detail.value.cover,
                          alt: ""
                        }, null, 8, _hoisted_69)) : (openBlock(), createElementBlock("div", _hoisted_70, [
                          createVNode(Icon, {
                            name: "disc",
                            size: 24
                          })
                        ]))
                      ]),
                      createElementVNode("div", _hoisted_71, [
                        createElementVNode(
                          "h2",
                          null,
                          toDisplayString(detail.value.name),
                          1
                          /* TEXT */
                        ),
                        createElementVNode(
                          "p",
                          null,
                          toDisplayString(detail.value.creator || "网易云音乐") + " · " + toDisplayString(detailTracks.value.length) + " 首",
                          1
                          /* TEXT */
                        ),
                        createElementVNode("div", _hoisted_72, [
                          createElementVNode("button", {
                            class: "primary-btn",
                            onClick: _cache[5] || (_cache[5] = ($event) => playQueue(detailTracks.value, 0))
                          }, [
                            createVNode(Icon, {
                              name: "play",
                              size: 16
                            }),
                            _cache[40] || (_cache[40] = createElementVNode(
                              "span",
                              null,
                              "播放全部",
                              -1
                              /* CACHED */
                            ))
                          ]),
                          createElementVNode("button", {
                            class: "ghost-btn",
                            title: "随机播放",
                            onClick: playShuffle
                          }, [
                            createVNode(Icon, {
                              name: "shuffle",
                              size: 16
                            })
                          ]),
                          createElementVNode("button", {
                            class: "ghost-btn",
                            title: "收藏",
                            onClick: toggleDetailSave
                          }, [
                            createVNode(Icon, {
                              name: detailSaved.value ? "star-fill" : "star",
                              size: 16
                            }, null, 8, ["name"])
                          ])
                        ])
                      ])
                    ])) : createCommentVNode("v-if", true),
                    createElementVNode("div", _hoisted_73, [
                      (openBlock(true), createElementBlock(
                        Fragment,
                        null,
                        renderList(detailTracks.value, (track, index) => {
                          return openBlock(), createElementBlock(
                            "div",
                            {
                              key: track.id,
                              class: normalizeClass(["row", { playing: currentId.value === track.id }]),
                              style: normalizeStyle({ animationDelay: Math.min(index, 12) * 26 + "ms" })
                            },
                            [
                              createElementVNode(
                                "span",
                                _hoisted_74,
                                toDisplayString(index + 1),
                                1
                                /* TEXT */
                              ),
                              createElementVNode("div", {
                                class: "row-main",
                                onClick: ($event) => playQueue(detailTracks.value, index)
                              }, [
                                createElementVNode(
                                  "span",
                                  _hoisted_76,
                                  toDisplayString(track.name),
                                  1
                                  /* TEXT */
                                ),
                                createElementVNode(
                                  "span",
                                  _hoisted_77,
                                  toDisplayString(track.artist),
                                  1
                                  /* TEXT */
                                )
                              ], 8, _hoisted_75),
                              createElementVNode(
                                "span",
                                _hoisted_78,
                                toDisplayString(formatTime(track.duration)),
                                1
                                /* TEXT */
                              ),
                              createElementVNode("button", {
                                class: "icon-act",
                                onClick: ($event) => toggleFav(track)
                              }, [
                                createVNode(Icon, {
                                  name: isFav(track.id) ? "heart-fill" : "heart",
                                  size: 17,
                                  class: normalizeClass({ liked: isFav(track.id) })
                                }, null, 8, ["name", "class"])
                              ], 8, _hoisted_79),
                              createElementVNode("button", {
                                class: "icon-act",
                                title: "下载",
                                onClick: ($event) => download(track)
                              }, [
                                createVNode(Icon, {
                                  name: "download",
                                  size: 17
                                })
                              ], 8, _hoisted_80)
                            ],
                            6
                            /* CLASS, STYLE */
                          );
                        }),
                        128
                        /* KEYED_FRAGMENT */
                      )),
                      !detailTracks.value.length ? (openBlock(), createElementBlock("div", _hoisted_81, [
                        createVNode(Icon, {
                          name: "disc",
                          size: 28
                        }),
                        _cache[41] || (_cache[41] = createElementVNode(
                          "p",
                          null,
                          "暂无歌曲",
                          -1
                          /* CACHED */
                        ))
                      ])) : createCommentVNode("v-if", true)
                    ])
                  ])) : view.value === "library" ? (openBlock(), createElementBlock("section", _hoisted_82, [
                    createElementVNode("div", _hoisted_83, [
                      (openBlock(), createElementBlock(
                        Fragment,
                        null,
                        renderList(libraryTabs, (option) => {
                          return createElementVNode("button", {
                            key: option.value,
                            class: normalizeClass(["seg", { active: libraryTab.value === option.value }]),
                            onClick: ($event) => libraryTab.value = option.value
                          }, toDisplayString(option.label), 11, _hoisted_84);
                        }),
                        64
                        /* STABLE_FRAGMENT */
                      ))
                    ]),
                    libraryTab.value === "fav" ? (openBlock(), createElementBlock(
                      Fragment,
                      { key: 0 },
                      [
                        createElementVNode("div", _hoisted_85, [
                          _cache[42] || (_cache[42] = createElementVNode(
                            "h2",
                            null,
                            "我喜欢的音乐",
                            -1
                            /* CACHED */
                          )),
                          library.value.favorites.length ? (openBlock(), createElementBlock("button", {
                            key: 0,
                            class: "text-btn",
                            onClick: _cache[6] || (_cache[6] = ($event) => playQueue(library.value.favorites, 0))
                          }, " 播放全部 ")) : createCommentVNode("v-if", true)
                        ]),
                        createElementVNode("div", _hoisted_86, [
                          (openBlock(true), createElementBlock(
                            Fragment,
                            null,
                            renderList(library.value.favorites, (track, index) => {
                              return openBlock(), createElementBlock(
                                "div",
                                {
                                  key: track.id,
                                  class: normalizeClass(["row", { playing: currentId.value === track.id }])
                                },
                                [
                                  createElementVNode("button", {
                                    class: "row-cover",
                                    onClick: ($event) => playQueue(library.value.favorites, index)
                                  }, [
                                    track.cover ? (openBlock(), createElementBlock("img", {
                                      key: 0,
                                      src: track.cover,
                                      loading: "lazy",
                                      alt: ""
                                    }, null, 8, _hoisted_88)) : (openBlock(), createElementBlock("span", _hoisted_89, [
                                      createVNode(Icon, {
                                        name: "disc",
                                        size: 16
                                      })
                                    ]))
                                  ], 8, _hoisted_87),
                                  createElementVNode("div", {
                                    class: "row-main",
                                    onClick: ($event) => playQueue(library.value.favorites, index)
                                  }, [
                                    createElementVNode(
                                      "span",
                                      _hoisted_91,
                                      toDisplayString(track.name),
                                      1
                                      /* TEXT */
                                    ),
                                    createElementVNode(
                                      "span",
                                      _hoisted_92,
                                      toDisplayString(track.artist),
                                      1
                                      /* TEXT */
                                    )
                                  ], 8, _hoisted_90),
                                  createElementVNode("button", {
                                    class: "icon-act",
                                    onClick: ($event) => toggleFav(track)
                                  }, [
                                    createVNode(Icon, {
                                      name: "heart-fill",
                                      size: 17,
                                      class: "liked"
                                    })
                                  ], 8, _hoisted_93)
                                ],
                                2
                                /* CLASS */
                              );
                            }),
                            128
                            /* KEYED_FRAGMENT */
                          ))
                        ]),
                        !library.value.favorites.length ? (openBlock(), createElementBlock("div", _hoisted_94, [
                          createVNode(Icon, {
                            name: "heart",
                            size: 28
                          }),
                          _cache[43] || (_cache[43] = createElementVNode(
                            "p",
                            null,
                            "还没有收藏，点歌曲右侧的心形",
                            -1
                            /* CACHED */
                          ))
                        ])) : createCommentVNode("v-if", true)
                      ],
                      64
                      /* STABLE_FRAGMENT */
                    )) : libraryTab.value === "playlist" ? (openBlock(), createElementBlock(
                      Fragment,
                      { key: 1 },
                      [
                        createElementVNode("div", _hoisted_95, [
                          _cache[44] || (_cache[44] = createElementVNode(
                            "h2",
                            null,
                            "我的歌单",
                            -1
                            /* CACHED */
                          )),
                          createElementVNode("button", {
                            class: "text-btn",
                            onClick: _cache[7] || (_cache[7] = ($event) => showCreatePlaylist.value = true)
                          }, "新建")
                        ]),
                        createElementVNode("div", _hoisted_96, [
                          (openBlock(true), createElementBlock(
                            Fragment,
                            null,
                            renderList(library.value.playlists, (item) => {
                              return openBlock(), createElementBlock("div", {
                                key: item.id,
                                class: "row"
                              }, [
                                createElementVNode("div", _hoisted_97, [
                                  createElementVNode("span", _hoisted_98, [
                                    createVNode(Icon, {
                                      name: "folder",
                                      size: 16
                                    })
                                  ])
                                ]),
                                createElementVNode("div", {
                                  class: "row-main",
                                  onClick: ($event) => openLocalPlaylist(item)
                                }, [
                                  createElementVNode(
                                    "span",
                                    _hoisted_100,
                                    toDisplayString(item.name),
                                    1
                                    /* TEXT */
                                  ),
                                  createElementVNode(
                                    "span",
                                    _hoisted_101,
                                    toDisplayString(item.tracks.length) + " 首",
                                    1
                                    /* TEXT */
                                  )
                                ], 8, _hoisted_99),
                                createElementVNode("button", {
                                  class: "icon-act",
                                  title: "重命名",
                                  onClick: ($event) => renamePlaylist(item)
                                }, [
                                  createVNode(Icon, {
                                    name: "edit",
                                    size: 16
                                  })
                                ], 8, _hoisted_102),
                                createElementVNode("button", {
                                  class: "icon-act",
                                  title: "删除",
                                  onClick: ($event) => deletePlaylist(item.id)
                                }, [
                                  createVNode(Icon, {
                                    name: "trash",
                                    size: 16
                                  })
                                ], 8, _hoisted_103)
                              ]);
                            }),
                            128
                            /* KEYED_FRAGMENT */
                          ))
                        ]),
                        !library.value.playlists.length ? (openBlock(), createElementBlock("div", _hoisted_104, [
                          createVNode(Icon, {
                            name: "folder",
                            size: 28
                          }),
                          _cache[45] || (_cache[45] = createElementVNode(
                            "p",
                            null,
                            "还没有歌单",
                            -1
                            /* CACHED */
                          ))
                        ])) : createCommentVNode("v-if", true),
                        library.value.savedPlaylists.length ? (openBlock(), createElementBlock(
                          Fragment,
                          { key: 1 },
                          [
                            _cache[46] || (_cache[46] = createElementVNode(
                              "div",
                              { class: "section-head" },
                              [
                                createElementVNode("h2", null, "收藏的歌单")
                              ],
                              -1
                              /* CACHED */
                            )),
                            createElementVNode("div", _hoisted_105, [
                              (openBlock(true), createElementBlock(
                                Fragment,
                                null,
                                renderList(library.value.savedPlaylists, (item) => {
                                  return openBlock(), createElementBlock("div", {
                                    key: item.id,
                                    class: "row"
                                  }, [
                                    createElementVNode("button", {
                                      class: "row-cover",
                                      onClick: ($event) => openPlaylist(item.id)
                                    }, [
                                      item.cover ? (openBlock(), createElementBlock("img", {
                                        key: 0,
                                        src: item.cover,
                                        loading: "lazy",
                                        alt: ""
                                      }, null, 8, _hoisted_107)) : (openBlock(), createElementBlock("span", _hoisted_108, [
                                        createVNode(Icon, {
                                          name: "folder",
                                          size: 16
                                        })
                                      ]))
                                    ], 8, _hoisted_106),
                                    createElementVNode("div", {
                                      class: "row-main",
                                      onClick: ($event) => openPlaylist(item.id)
                                    }, [
                                      createElementVNode(
                                        "span",
                                        _hoisted_110,
                                        toDisplayString(item.name),
                                        1
                                        /* TEXT */
                                      ),
                                      createElementVNode(
                                        "span",
                                        _hoisted_111,
                                        toDisplayString(item.trackCount) + " 首",
                                        1
                                        /* TEXT */
                                      )
                                    ], 8, _hoisted_109),
                                    createElementVNode("button", {
                                      class: "icon-act",
                                      title: "取消收藏",
                                      onClick: ($event) => unsavePlaylist(item.id)
                                    }, [
                                      createVNode(Icon, {
                                        name: "star-fill",
                                        size: 16
                                      })
                                    ], 8, _hoisted_112)
                                  ]);
                                }),
                                128
                                /* KEYED_FRAGMENT */
                              ))
                            ])
                          ],
                          64
                          /* STABLE_FRAGMENT */
                        )) : createCommentVNode("v-if", true),
                        library.value.savedAlbums.length ? (openBlock(), createElementBlock(
                          Fragment,
                          { key: 2 },
                          [
                            _cache[47] || (_cache[47] = createElementVNode(
                              "div",
                              { class: "section-head" },
                              [
                                createElementVNode("h2", null, "收藏的专辑")
                              ],
                              -1
                              /* CACHED */
                            )),
                            createElementVNode("div", _hoisted_113, [
                              (openBlock(true), createElementBlock(
                                Fragment,
                                null,
                                renderList(library.value.savedAlbums, (item) => {
                                  return openBlock(), createElementBlock("div", {
                                    key: item.id,
                                    class: "row"
                                  }, [
                                    createElementVNode("button", {
                                      class: "row-cover",
                                      onClick: ($event) => openAlbum(item.id)
                                    }, [
                                      item.cover ? (openBlock(), createElementBlock("img", {
                                        key: 0,
                                        src: item.cover,
                                        loading: "lazy",
                                        alt: ""
                                      }, null, 8, _hoisted_115)) : (openBlock(), createElementBlock("span", _hoisted_116, [
                                        createVNode(Icon, {
                                          name: "disc",
                                          size: 16
                                        })
                                      ]))
                                    ], 8, _hoisted_114),
                                    createElementVNode("div", {
                                      class: "row-main",
                                      onClick: ($event) => openAlbum(item.id)
                                    }, [
                                      createElementVNode(
                                        "span",
                                        _hoisted_118,
                                        toDisplayString(item.name),
                                        1
                                        /* TEXT */
                                      ),
                                      createElementVNode(
                                        "span",
                                        _hoisted_119,
                                        toDisplayString(item.creator),
                                        1
                                        /* TEXT */
                                      )
                                    ], 8, _hoisted_117)
                                  ]);
                                }),
                                128
                                /* KEYED_FRAGMENT */
                              ))
                            ])
                          ],
                          64
                          /* STABLE_FRAGMENT */
                        )) : createCommentVNode("v-if", true),
                        library.value.savedArtists.length ? (openBlock(), createElementBlock(
                          Fragment,
                          { key: 3 },
                          [
                            _cache[49] || (_cache[49] = createElementVNode(
                              "div",
                              { class: "section-head" },
                              [
                                createElementVNode("h2", null, "收藏的歌手")
                              ],
                              -1
                              /* CACHED */
                            )),
                            createElementVNode("div", _hoisted_120, [
                              (openBlock(true), createElementBlock(
                                Fragment,
                                null,
                                renderList(library.value.savedArtists, (item) => {
                                  return openBlock(), createElementBlock("div", {
                                    key: item.id,
                                    class: "row"
                                  }, [
                                    createElementVNode("button", {
                                      class: "row-cover round",
                                      onClick: ($event) => openArtist(item.id)
                                    }, [
                                      item.cover ? (openBlock(), createElementBlock("img", {
                                        key: 0,
                                        src: item.cover,
                                        loading: "lazy",
                                        alt: ""
                                      }, null, 8, _hoisted_122)) : (openBlock(), createElementBlock("span", _hoisted_123, [
                                        createVNode(Icon, {
                                          name: "user",
                                          size: 16
                                        })
                                      ]))
                                    ], 8, _hoisted_121),
                                    createElementVNode("div", {
                                      class: "row-main",
                                      onClick: ($event) => openArtist(item.id)
                                    }, [
                                      createElementVNode(
                                        "span",
                                        _hoisted_125,
                                        toDisplayString(item.name),
                                        1
                                        /* TEXT */
                                      ),
                                      _cache[48] || (_cache[48] = createElementVNode(
                                        "span",
                                        { class: "row-sub" },
                                        "歌手",
                                        -1
                                        /* CACHED */
                                      ))
                                    ], 8, _hoisted_124)
                                  ]);
                                }),
                                128
                                /* KEYED_FRAGMENT */
                              ))
                            ])
                          ],
                          64
                          /* STABLE_FRAGMENT */
                        )) : createCommentVNode("v-if", true),
                        account.value.loggedIn && remotePlaylists.value.length ? (openBlock(), createElementBlock(
                          Fragment,
                          { key: 4 },
                          [
                            _cache[50] || (_cache[50] = createElementVNode(
                              "div",
                              { class: "section-head" },
                              [
                                createElementVNode("h2", null, "我的网易云歌单")
                              ],
                              -1
                              /* CACHED */
                            )),
                            createElementVNode("div", _hoisted_126, [
                              (openBlock(true), createElementBlock(
                                Fragment,
                                null,
                                renderList(remotePlaylists.value, (item) => {
                                  return openBlock(), createElementBlock("div", {
                                    key: item.id,
                                    class: "row"
                                  }, [
                                    createElementVNode("button", {
                                      class: "row-cover",
                                      onClick: ($event) => openPlaylist(item.id)
                                    }, [
                                      item.cover ? (openBlock(), createElementBlock("img", {
                                        key: 0,
                                        src: item.cover,
                                        loading: "lazy",
                                        alt: ""
                                      }, null, 8, _hoisted_128)) : (openBlock(), createElementBlock("span", _hoisted_129, [
                                        createVNode(Icon, {
                                          name: "folder",
                                          size: 16
                                        })
                                      ]))
                                    ], 8, _hoisted_127),
                                    createElementVNode("div", {
                                      class: "row-main",
                                      onClick: ($event) => openPlaylist(item.id)
                                    }, [
                                      createElementVNode(
                                        "span",
                                        _hoisted_131,
                                        toDisplayString(item.name),
                                        1
                                        /* TEXT */
                                      ),
                                      createElementVNode(
                                        "span",
                                        _hoisted_132,
                                        toDisplayString(item.trackCount) + " 首",
                                        1
                                        /* TEXT */
                                      )
                                    ], 8, _hoisted_130)
                                  ]);
                                }),
                                128
                                /* KEYED_FRAGMENT */
                              ))
                            ])
                          ],
                          64
                          /* STABLE_FRAGMENT */
                        )) : createCommentVNode("v-if", true)
                      ],
                      64
                      /* STABLE_FRAGMENT */
                    )) : libraryTab.value === "history" ? (openBlock(), createElementBlock(
                      Fragment,
                      { key: 2 },
                      [
                        createElementVNode("div", _hoisted_133, [
                          _cache[51] || (_cache[51] = createElementVNode(
                            "h2",
                            null,
                            "播放历史",
                            -1
                            /* CACHED */
                          )),
                          library.value.history.length ? (openBlock(), createElementBlock("button", {
                            key: 0,
                            class: "text-btn",
                            onClick: clearHistory
                          }, "清空")) : createCommentVNode("v-if", true)
                        ]),
                        createElementVNode("div", _hoisted_134, [
                          (openBlock(true), createElementBlock(
                            Fragment,
                            null,
                            renderList(library.value.history, (item, index) => {
                              return openBlock(), createElementBlock(
                                "div",
                                {
                                  key: item.track.id + "-" + item.playedAt,
                                  class: normalizeClass(["row", { playing: currentId.value === item.track.id }])
                                },
                                [
                                  createElementVNode("div", {
                                    class: "row-main",
                                    onClick: ($event) => playQueue(historyTracks.value, index)
                                  }, [
                                    createElementVNode(
                                      "span",
                                      _hoisted_136,
                                      toDisplayString(item.track.name),
                                      1
                                      /* TEXT */
                                    ),
                                    createElementVNode(
                                      "span",
                                      _hoisted_137,
                                      toDisplayString(item.track.artist) + " · " + toDisplayString(formatDate(item.playedAt)),
                                      1
                                      /* TEXT */
                                    )
                                  ], 8, _hoisted_135)
                                ],
                                2
                                /* CLASS */
                              );
                            }),
                            128
                            /* KEYED_FRAGMENT */
                          ))
                        ]),
                        !library.value.history.length ? (openBlock(), createElementBlock("div", _hoisted_138, [
                          createVNode(Icon, {
                            name: "clock",
                            size: 28
                          }),
                          _cache[52] || (_cache[52] = createElementVNode(
                            "p",
                            null,
                            "还没有播放记录",
                            -1
                            /* CACHED */
                          ))
                        ])) : createCommentVNode("v-if", true)
                      ],
                      64
                      /* STABLE_FRAGMENT */
                    )) : (openBlock(), createElementBlock(
                      Fragment,
                      { key: 3 },
                      [
                        createElementVNode("div", _hoisted_139, [
                          _cache[53] || (_cache[53] = createElementVNode(
                            "h2",
                            null,
                            "已下载",
                            -1
                            /* CACHED */
                          )),
                          createElementVNode(
                            "span",
                            _hoisted_140,
                            toDisplayString(downloads.value.length) + " 首",
                            1
                            /* TEXT */
                          )
                        ]),
                        createElementVNode("div", _hoisted_141, [
                          (openBlock(true), createElementBlock(
                            Fragment,
                            null,
                            renderList(downloads.value, (item, index) => {
                              return openBlock(), createElementBlock(
                                "div",
                                {
                                  key: item.id,
                                  class: normalizeClass(["row", { playing: currentId.value === item.id }])
                                },
                                [
                                  createElementVNode("button", {
                                    class: "row-cover",
                                    onClick: ($event) => playDownload(item)
                                  }, [
                                    createElementVNode("span", _hoisted_143, [
                                      createVNode(Icon, {
                                        name: "disc",
                                        size: 16
                                      })
                                    ]),
                                    createElementVNode("span", _hoisted_144, [
                                      createVNode(Icon, {
                                        name: "play",
                                        size: 14
                                      })
                                    ])
                                  ], 8, _hoisted_142),
                                  createElementVNode("div", {
                                    class: "row-main",
                                    onClick: ($event) => playDownload(item)
                                  }, [
                                    createElementVNode(
                                      "span",
                                      _hoisted_146,
                                      toDisplayString(item.name),
                                      1
                                      /* TEXT */
                                    ),
                                    createElementVNode(
                                      "span",
                                      _hoisted_147,
                                      toDisplayString(item.artist) + " · " + toDisplayString(formatSize(item.size)),
                                      1
                                      /* TEXT */
                                    )
                                  ], 8, _hoisted_145),
                                  createElementVNode("button", {
                                    class: "icon-act",
                                    title: "播放全部下载",
                                    onClick: ($event) => playAllDownloads(index)
                                  }, [
                                    createVNode(Icon, {
                                      name: "list",
                                      size: 16
                                    })
                                  ], 8, _hoisted_148),
                                  createElementVNode("button", {
                                    class: "icon-act",
                                    title: "删除",
                                    onClick: ($event) => removeDownload(item.id)
                                  }, [
                                    createVNode(Icon, {
                                      name: "trash",
                                      size: 16
                                    })
                                  ], 8, _hoisted_149)
                                ],
                                2
                                /* CLASS */
                              );
                            }),
                            128
                            /* KEYED_FRAGMENT */
                          ))
                        ]),
                        !downloads.value.length ? (openBlock(), createElementBlock("div", _hoisted_150, [
                          createVNode(Icon, {
                            name: "download",
                            size: 28
                          }),
                          _cache[54] || (_cache[54] = createElementVNode(
                            "p",
                            null,
                            "还没有下载，点歌曲右侧的下载图标",
                            -1
                            /* CACHED */
                          ))
                        ])) : createCommentVNode("v-if", true)
                      ],
                      64
                      /* STABLE_FRAGMENT */
                    ))
                  ])) : view.value === "queue" ? (openBlock(), createElementBlock("section", _hoisted_151, [
                    createElementVNode("div", _hoisted_152, [
                      _cache[55] || (_cache[55] = createElementVNode(
                        "h2",
                        null,
                        "播放队列",
                        -1
                        /* CACHED */
                      )),
                      state.value.queue.length ? (openBlock(), createElementBlock("button", {
                        key: 0,
                        class: "text-btn",
                        onClick: clearQueue
                      }, "清空")) : createCommentVNode("v-if", true)
                    ]),
                    createElementVNode("div", _hoisted_153, [
                      (openBlock(true), createElementBlock(
                        Fragment,
                        null,
                        renderList(state.value.queue, (track, index) => {
                          return openBlock(), createElementBlock(
                            "div",
                            {
                              key: track.id + "-" + index,
                              class: normalizeClass(["row", { playing: state.value.index === index }])
                            },
                            [
                              createElementVNode(
                                "span",
                                _hoisted_154,
                                toDisplayString(index + 1),
                                1
                                /* TEXT */
                              ),
                              createElementVNode("div", {
                                class: "row-main",
                                onClick: ($event) => playQueue(state.value.queue, index)
                              }, [
                                createElementVNode(
                                  "span",
                                  _hoisted_156,
                                  toDisplayString(track.name),
                                  1
                                  /* TEXT */
                                ),
                                createElementVNode(
                                  "span",
                                  _hoisted_157,
                                  toDisplayString(track.artist),
                                  1
                                  /* TEXT */
                                )
                              ], 8, _hoisted_155),
                              createElementVNode("button", {
                                class: "icon-act",
                                disabled: index === 0,
                                title: "上移",
                                onClick: ($event) => moveTrack(index, index - 1)
                              }, [
                                createVNode(Icon, {
                                  name: "chevronUp",
                                  size: 16
                                })
                              ], 8, _hoisted_158),
                              createElementVNode("button", {
                                class: "icon-act",
                                title: "移除",
                                onClick: ($event) => removeTrack(index)
                              }, [
                                createVNode(Icon, {
                                  name: "close",
                                  size: 16
                                })
                              ], 8, _hoisted_159)
                            ],
                            2
                            /* CLASS */
                          );
                        }),
                        128
                        /* KEYED_FRAGMENT */
                      ))
                    ]),
                    !state.value.queue.length ? (openBlock(), createElementBlock("div", _hoisted_160, [
                      createVNode(Icon, {
                        name: "queue",
                        size: 28
                      }),
                      _cache[56] || (_cache[56] = createElementVNode(
                        "p",
                        null,
                        "队列为空",
                        -1
                        /* CACHED */
                      ))
                    ])) : createCommentVNode("v-if", true)
                  ])) : (openBlock(), createElementBlock("section", _hoisted_161, [
                    createElementVNode("div", _hoisted_162, [
                      createElementVNode("div", _hoisted_163, [
                        createVNode(Icon, {
                          name: "user",
                          size: 18
                        }),
                        _cache[57] || (_cache[57] = createElementVNode(
                          "h2",
                          null,
                          "网易云账号",
                          -1
                          /* CACHED */
                        ))
                      ]),
                      createElementVNode(
                        "p",
                        _hoisted_164,
                        toDisplayString(account.value.loggedIn ? "已登录：" + account.value.nickname : "未登录，只能播放免费曲目"),
                        1
                        /* TEXT */
                      ),
                      createElementVNode("div", _hoisted_165, [
                        createElementVNode("button", {
                          class: "primary-btn",
                          onClick: startQrLogin
                        }, [
                          createVNode(Icon, {
                            name: "qr",
                            size: 16
                          }),
                          createElementVNode(
                            "span",
                            null,
                            toDisplayString(account.value.loggedIn ? "重新扫码登录" : "扫码登录"),
                            1
                            /* TEXT */
                          )
                        ]),
                        account.value.loggedIn ? (openBlock(), createElementBlock("button", {
                          key: 0,
                          class: "ghost-btn wide",
                          onClick: logout
                        }, [
                          createVNode(Icon, {
                            name: "logout",
                            size: 16
                          }),
                          _cache[58] || (_cache[58] = createElementVNode(
                            "span",
                            null,
                            "退出登录",
                            -1
                            /* CACHED */
                          ))
                        ])) : createCommentVNode("v-if", true)
                      ]),
                      createElementVNode("details", _hoisted_166, [
                        _cache[59] || (_cache[59] = createElementVNode(
                          "summary",
                          null,
                          "手动粘贴 Cookie",
                          -1
                          /* CACHED */
                        )),
                        withDirectives(createElementVNode(
                          "textarea",
                          {
                            "onUpdate:modelValue": _cache[8] || (_cache[8] = ($event) => cookieInput.value = $event),
                            class: "manual-input",
                            placeholder: "MUSIC_U=..."
                          },
                          null,
                          512
                          /* NEED_PATCH */
                        ), [
                          [vModelText, cookieInput.value]
                        ]),
                        createElementVNode("button", {
                          class: "ghost-btn wide",
                          disabled: savingCookie.value,
                          onClick: saveCookie
                        }, "保存", 8, _hoisted_167)
                      ])
                    ]),
                    createElementVNode("div", _hoisted_168, [
                      createElementVNode("div", _hoisted_169, [
                        createVNode(Icon, {
                          name: "equalizer",
                          size: 18
                        }),
                        _cache[60] || (_cache[60] = createElementVNode(
                          "h2",
                          null,
                          "播放",
                          -1
                          /* CACHED */
                        ))
                      ]),
                      createElementVNode("div", _hoisted_170, [
                        _cache[61] || (_cache[61] = createElementVNode(
                          "span",
                          null,
                          "播放模式",
                          -1
                          /* CACHED */
                        )),
                        createElementVNode(
                          "button",
                          {
                            class: "pill",
                            onClick: _cache[9] || (_cache[9] = ($event) => command({ action: "mode" }))
                          },
                          toDisplayString(modeLabel.value),
                          1
                          /* TEXT */
                        )
                      ]),
                      createElementVNode("div", _hoisted_171, [
                        _cache[62] || (_cache[62] = createElementVNode(
                          "span",
                          null,
                          "音量",
                          -1
                          /* CACHED */
                        )),
                        createElementVNode("input", {
                          class: "slider",
                          type: "range",
                          min: "0",
                          max: "1",
                          step: "0.05",
                          value: state.value.volume,
                          onInput: onVolume
                        }, null, 40, _hoisted_172)
                      ]),
                      createElementVNode("div", _hoisted_173, [
                        _cache[63] || (_cache[63] = createElementVNode(
                          "span",
                          null,
                          "静音",
                          -1
                          /* CACHED */
                        )),
                        createElementVNode(
                          "button",
                          {
                            class: "pill",
                            onClick: _cache[10] || (_cache[10] = ($event) => command({ action: "mute" }))
                          },
                          toDisplayString(state.value.muted ? "已静音" : "正常"),
                          1
                          /* TEXT */
                        )
                      ]),
                      createElementVNode("div", _hoisted_174, [
                        _cache[64] || (_cache[64] = createElementVNode(
                          "span",
                          null,
                          "悬浮歌词",
                          -1
                          /* CACHED */
                        )),
                        createElementVNode(
                          "button",
                          {
                            class: "pill",
                            onClick: toggleFloatLyric
                          },
                          toDisplayString(floatLyricEnabled.value ? "已开启" : "已关闭"),
                          1
                          /* TEXT */
                        )
                      ]),
                      createElementVNode("div", _hoisted_175, [
                        _cache[65] || (_cache[65] = createElementVNode(
                          "span",
                          null,
                          "纵向位置",
                          -1
                          /* CACHED */
                        )),
                        createElementVNode("div", _hoisted_176, [
                          createElementVNode("input", {
                            class: "slider",
                            type: "range",
                            min: "0",
                            max: "500",
                            step: "4",
                            value: floatTop.value,
                            onInput: onFloatTop
                          }, null, 40, _hoisted_177),
                          createElementVNode(
                            "span",
                            _hoisted_178,
                            toDisplayString(Math.round(floatTop.value)) + "px",
                            1
                            /* TEXT */
                          )
                        ])
                      ]),
                      createElementVNode("div", _hoisted_179, [
                        _cache[66] || (_cache[66] = createElementVNode(
                          "span",
                          null,
                          "大小",
                          -1
                          /* CACHED */
                        )),
                        createElementVNode("div", _hoisted_180, [
                          createElementVNode("input", {
                            class: "slider",
                            type: "range",
                            min: "0.75",
                            max: "1.35",
                            step: "0.05",
                            value: floatScale.value,
                            onInput: onFloatScale
                          }, null, 40, _hoisted_181),
                          createElementVNode(
                            "span",
                            _hoisted_182,
                            toDisplayString(Math.round(floatScale.value * 100)) + "%",
                            1
                            /* TEXT */
                          )
                        ])
                      ]),
                      createElementVNode("div", _hoisted_183, [
                        _cache[67] || (_cache[67] = createElementVNode(
                          "span",
                          null,
                          "透明度",
                          -1
                          /* CACHED */
                        )),
                        createElementVNode("div", _hoisted_184, [
                          createElementVNode("input", {
                            class: "slider",
                            type: "range",
                            min: "0.35",
                            max: "1",
                            step: "0.05",
                            value: floatOpacity.value,
                            onInput: onFloatOpacity
                          }, null, 40, _hoisted_185),
                          createElementVNode(
                            "span",
                            _hoisted_186,
                            toDisplayString(Math.round(floatOpacity.value * 100)) + "%",
                            1
                            /* TEXT */
                          )
                        ])
                      ]),
                      _cache[69] || (_cache[69] = createElementVNode(
                        "p",
                        { class: "card-desc" },
                        "拖动悬浮歌词可改变位置，点右侧小箭头收起或展开。",
                        -1
                        /* CACHED */
                      )),
                      createElementVNode("div", _hoisted_187, [
                        _cache[68] || (_cache[68] = createElementVNode(
                          "span",
                          null,
                          "频谱",
                          -1
                          /* CACHED */
                        )),
                        createElementVNode(
                          "button",
                          {
                            class: "pill",
                            onClick: _cache[11] || (_cache[11] = ($event) => showSpectrum.value = !showSpectrum.value)
                          },
                          toDisplayString(showSpectrum.value ? "显示" : "隐藏"),
                          1
                          /* TEXT */
                        )
                      ])
                    ]),
                    createElementVNode("div", _hoisted_188, [
                      createElementVNode("div", _hoisted_189, [
                        createVNode(Icon, {
                          name: "star",
                          size: 18
                        }),
                        _cache[70] || (_cache[70] = createElementVNode(
                          "h2",
                          null,
                          "主题",
                          -1
                          /* CACHED */
                        ))
                      ]),
                      createElementVNode("div", _hoisted_190, [
                        (openBlock(), createElementBlock(
                          Fragment,
                          null,
                          renderList(THEMES, (theme) => {
                            return createElementVNode("button", {
                              key: theme.id,
                              class: normalizeClass(["theme-dot", { active: themeId.value === theme.id }]),
                              style: normalizeStyle({ "--dot": theme.accent, "--dot-glow": theme.glow }),
                              title: theme.label,
                              onClick: ($event) => pickTheme(theme.id)
                            }, [..._cache[71] || (_cache[71] = [
                              createElementVNode(
                                "span",
                                { class: "theme-dot-inner" },
                                null,
                                -1
                                /* CACHED */
                              )
                            ])], 14, _hoisted_191);
                          }),
                          64
                          /* STABLE_FRAGMENT */
                        ))
                      ]),
                      createElementVNode(
                        "p",
                        _hoisted_192,
                        "当前：" + toDisplayString(THEMES[themeIndex.value].label) + "，会同步影响歌词发光与灵动岛配色。",
                        1
                        /* TEXT */
                      )
                    ]),
                    createElementVNode("div", _hoisted_193, [
                      createElementVNode("div", _hoisted_194, [
                        createVNode(Icon, {
                          name: "star",
                          size: 18
                        }),
                        _cache[72] || (_cache[72] = createElementVNode(
                          "h2",
                          null,
                          "每日推荐",
                          -1
                          /* CACHED */
                        ))
                      ]),
                      createElementVNode("button", {
                        class: "primary-btn",
                        disabled: !account.value.loggedIn || loadingDaily.value,
                        onClick: loadDaily
                      }, [
                        createVNode(Icon, {
                          name: "fire",
                          size: 16
                        }),
                        createElementVNode(
                          "span",
                          null,
                          toDisplayString(loadingDaily.value ? "加载中" : "获取每日推荐"),
                          1
                          /* TEXT */
                        )
                      ], 8, _hoisted_195),
                      !account.value.loggedIn ? (openBlock(), createElementBlock("p", _hoisted_196, "需要登录后使用。")) : createCommentVNode("v-if", true)
                    ]),
                    createElementVNode("div", _hoisted_197, [
                      createElementVNode("div", _hoisted_198, [
                        createVNode(Icon, {
                          name: "headphones",
                          size: 18
                        }),
                        _cache[73] || (_cache[73] = createElementVNode(
                          "h2",
                          null,
                          "关于",
                          -1
                          /* CACHED */
                        ))
                      ]),
                      _cache[75] || (_cache[75] = createElementVNode(
                        "div",
                        { class: "setting-row" },
                        [
                          createElementVNode("span", null, "版本"),
                          createElementVNode("span", { class: "mono" }, "1.1.0")
                        ],
                        -1
                        /* CACHED */
                      )),
                      _cache[76] || (_cache[76] = createElementVNode(
                        "div",
                        { class: "setting-row" },
                        [
                          createElementVNode("span", null, "数据来源"),
                          createElementVNode("span", null, "网易云音乐公开接口")
                        ],
                        -1
                        /* CACHED */
                      )),
                      _cache[77] || (_cache[77] = createElementVNode(
                        "div",
                        { class: "setting-row" },
                        [
                          createElementVNode("span", null, "存储位置"),
                          createElementVNode("span", { class: "mono" }, "data://")
                        ],
                        -1
                        /* CACHED */
                      )),
                      createElementVNode("div", _hoisted_199, [
                        _cache[74] || (_cache[74] = createElementVNode(
                          "span",
                          null,
                          "已下载",
                          -1
                          /* CACHED */
                        )),
                        createElementVNode(
                          "span",
                          null,
                          toDisplayString(downloads.value.length) + " 首",
                          1
                          /* TEXT */
                        )
                      ])
                    ])
                  ]))
                ]),
                _: 1
                /* STABLE */
              }, 8, ["name"])
            ],
            512
            /* NEED_PATCH */
          ),
          createCommentVNode("\n      搜索建议挂在页面根节点下，不放在搜索框里：\n      搜索框有 backdrop-filter，会形成层叠上下文并把子元素的 z-index 关在里面，\n      而页面根节点有 overflow-x: hidden，任何祖先的 overflow 裁剪都会把下拉切掉。\n      用固定定位 + 顶部偏移直接脱离这两层限制。\n    "),
          createVNode(Transition, { name: "suggest" }, {
            default: withCtx(() => [
              searchFocused.value && suggestWords.value.length ? (openBlock(), createElementBlock(
                "ul",
                {
                  key: 0,
                  class: "suggest-list",
                  style: normalizeStyle(suggestStyle.value)
                },
                [
                  (openBlock(true), createElementBlock(
                    Fragment,
                    null,
                    renderList(suggestWords.value, (word) => {
                      return openBlock(), createElementBlock("li", {
                        key: word,
                        onMousedown: withModifiers(($event) => searchWord(word), ["prevent"])
                      }, [
                        createVNode(Icon, {
                          name: "search",
                          size: 14
                        }),
                        createElementVNode(
                          "span",
                          null,
                          toDisplayString(word),
                          1
                          /* TEXT */
                        )
                      ], 40, _hoisted_200);
                    }),
                    128
                    /* KEYED_FRAGMENT */
                  ))
                ],
                4
                /* STYLE */
              )) : createCommentVNode("v-if", true)
            ]),
            _: 1
            /* STABLE */
          }),
          createCommentVNode(" 悬浮歌词：页面内自行拖动，不依赖宿主浮层与拖拽层 "),
          createVNode(FloatLyric, {
            state: state.value,
            "lyric-lines": lyricLines.value,
            "active-lyric": activeLyric.value,
            analyser: unref(engine).analyser,
            visible: floatLyricEnabled.value && !!current.value,
            top: floatTop.value,
            scale: floatScale.value,
            opacity: floatOpacity.value,
            onMoved: onFloatMoved
          }, null, 8, ["state", "lyric-lines", "active-lyric", "analyser", "visible", "top", "scale", "opacity"]),
          createCommentVNode(" 播放条 "),
          createVNode(Transition, { name: "slide-up" }, {
            default: withCtx(() => [
              current.value ? (openBlock(), createElementBlock("footer", _hoisted_201, [
                createElementVNode("div", {
                  class: "player-progress",
                  onClick: onSeek
                }, [
                  createElementVNode(
                    "div",
                    {
                      class: "player-progress-fill",
                      style: normalizeStyle({ width: progressPercent.value + "%" })
                    },
                    null,
                    4
                    /* STYLE */
                  )
                ]),
                createElementVNode("div", _hoisted_202, [
                  createElementVNode("button", {
                    class: "player-cover",
                    onClick: _cache[12] || (_cache[12] = ($event) => showLyric.value = true)
                  }, [
                    current.value.cover ? (openBlock(), createElementBlock("img", {
                      key: 0,
                      src: current.value.cover,
                      alt: ""
                    }, null, 8, _hoisted_203)) : (openBlock(), createElementBlock("span", _hoisted_204, [
                      createVNode(Icon, {
                        name: "disc",
                        size: 16
                      })
                    ])),
                    createElementVNode(
                      "span",
                      {
                        class: normalizeClass(["player-cover-ring", { spinning: state.value.playing }])
                      },
                      null,
                      2
                      /* CLASS */
                    )
                  ]),
                  createElementVNode("div", {
                    class: "player-text",
                    onClick: _cache[13] || (_cache[13] = ($event) => showLyric.value = true)
                  }, [
                    createElementVNode(
                      "span",
                      _hoisted_205,
                      toDisplayString(current.value.name),
                      1
                      /* TEXT */
                    ),
                    createElementVNode(
                      "span",
                      _hoisted_206,
                      toDisplayString(state.value.error || current.value.artist),
                      1
                      /* TEXT */
                    )
                  ]),
                  createElementVNode("div", _hoisted_207, [
                    createElementVNode("button", {
                      class: "icon-act",
                      title: modeLabel.value,
                      onClick: _cache[14] || (_cache[14] = ($event) => command({ action: "mode" }))
                    }, [
                      createVNode(Icon, {
                        name: modeIcon.value,
                        size: 18
                      }, null, 8, ["name"])
                    ], 8, _hoisted_208),
                    createElementVNode("button", {
                      class: "icon-act",
                      title: "上一首",
                      onClick: prev
                    }, [
                      createVNode(Icon, {
                        name: "prev",
                        size: 20
                      })
                    ]),
                    createElementVNode("button", {
                      class: "play-btn",
                      title: state.value.playing ? "暂停" : "播放",
                      onClick: togglePlay
                    }, [
                      state.value.loading ? (openBlock(), createElementBlock("span", _hoisted_210)) : (openBlock(), createBlock(Icon, {
                        key: 1,
                        name: state.value.playing ? "pause" : "play",
                        size: 20
                      }, null, 8, ["name"]))
                    ], 8, _hoisted_209),
                    createElementVNode("button", {
                      class: "icon-act",
                      title: "下一首",
                      onClick: next
                    }, [
                      createVNode(Icon, {
                        name: "next",
                        size: 20
                      })
                    ]),
                    createElementVNode("button", {
                      class: "icon-act",
                      title: "歌词",
                      onClick: _cache[15] || (_cache[15] = ($event) => showLyric.value = true)
                    }, [
                      createVNode(Icon, {
                        name: "lyrics",
                        size: 18
                      })
                    ])
                  ])
                ]),
                showSpectrum.value ? (openBlock(), createElementBlock("div", _hoisted_211, [
                  createVNode(Spectrum, {
                    analyser: unref(engine).analyser,
                    playing: state.value.playing,
                    height: 28,
                    bars: 56
                  }, null, 8, ["analyser", "playing"])
                ])) : createCommentVNode("v-if", true)
              ])) : createCommentVNode("v-if", true)
            ]),
            _: 1
            /* STABLE */
          }),
          createCommentVNode(" 歌词全屏页：模仿音乐软件，从顶部开始排，不参与居中弹窗布局 "),
          createVNode(Transition, { name: "lyric-page" }, {
            default: withCtx(() => [
              showLyric.value ? (openBlock(), createElementBlock("div", _hoisted_212, [
                createElementVNode(
                  "div",
                  {
                    class: "lyric-glow",
                    style: normalizeStyle(_ctx.glowStyle)
                  },
                  null,
                  4
                  /* STYLE */
                ),
                createElementVNode("header", _hoisted_213, [
                  createElementVNode("button", {
                    class: "lyric-close",
                    title: "收起",
                    onClick: _cache[16] || (_cache[16] = ($event) => showLyric.value = false)
                  }, [
                    createVNode(Icon, {
                      name: "collapse",
                      size: 18
                    })
                  ]),
                  createElementVNode("div", _hoisted_214, [
                    createElementVNode(
                      "span",
                      _hoisted_215,
                      toDisplayString(current.value ? current.value.name : "未在播放"),
                      1
                      /* TEXT */
                    ),
                    createElementVNode(
                      "span",
                      _hoisted_216,
                      toDisplayString(current.value ? current.value.artist : ""),
                      1
                      /* TEXT */
                    )
                  ]),
                  createElementVNode("button", {
                    class: "lyric-close",
                    title: "评论",
                    onClick: openComments
                  }, [
                    createVNode(Icon, {
                      name: "comment",
                      size: 18
                    })
                  ])
                ]),
                createElementVNode("div", _hoisted_217, [
                  createElementVNode(
                    "div",
                    {
                      class: normalizeClass(["lyric-art", { spinning: state.value.playing }])
                    },
                    [
                      current.value && current.value.cover ? (openBlock(), createElementBlock("img", {
                        key: 0,
                        src: current.value.cover,
                        alt: ""
                      }, null, 8, _hoisted_218)) : (openBlock(), createElementBlock("span", _hoisted_219, [
                        createVNode(Icon, {
                          name: "disc",
                          size: 30
                        })
                      ]))
                    ],
                    2
                    /* CLASS */
                  ),
                  createElementVNode("div", _hoisted_220, [
                    createVNode(Spectrum, {
                      analyser: unref(engine).analyser,
                      playing: state.value.playing,
                      height: 44,
                      bars: 72
                    }, null, 8, ["analyser", "playing"])
                  ])
                ]),
                createElementVNode(
                  "div",
                  {
                    class: "lyric-scroll",
                    ref_key: "lyricBox",
                    ref: lyricBox
                  },
                  [
                    (openBlock(true), createElementBlock(
                      Fragment,
                      null,
                      renderList(lyricLines.value, (line, index) => {
                        return openBlock(), createElementBlock("p", {
                          key: index,
                          class: normalizeClass(["lyric-line", { active: index === activeLyric.value, near: Math.abs(index - activeLyric.value) === 1 }]),
                          onClick: ($event) => seekTo(line.time)
                        }, toDisplayString(line.text), 11, _hoisted_221);
                      }),
                      128
                      /* KEYED_FRAGMENT */
                    )),
                    !lyricLines.value.length ? (openBlock(), createElementBlock("div", _hoisted_222, [
                      createVNode(Icon, {
                        name: "lyrics",
                        size: 26
                      }),
                      _cache[78] || (_cache[78] = createElementVNode(
                        "p",
                        null,
                        "暂无歌词",
                        -1
                        /* CACHED */
                      ))
                    ])) : createCommentVNode("v-if", true)
                  ],
                  512
                  /* NEED_PATCH */
                ),
                createElementVNode("footer", _hoisted_223, [
                  createElementVNode("div", {
                    class: "lyric-progress",
                    onClick: onSeek
                  }, [
                    createElementVNode(
                      "div",
                      {
                        class: "lyric-progress-fill",
                        style: normalizeStyle({ width: progressPercent.value + "%" })
                      },
                      null,
                      4
                      /* STYLE */
                    )
                  ]),
                  createElementVNode("div", _hoisted_224, [
                    createElementVNode(
                      "span",
                      null,
                      toDisplayString(formatTime(state.value.position)),
                      1
                      /* TEXT */
                    ),
                    createElementVNode(
                      "span",
                      null,
                      toDisplayString(formatTime(state.value.duration)),
                      1
                      /* TEXT */
                    )
                  ]),
                  createElementVNode("div", _hoisted_225, [
                    createElementVNode("button", {
                      class: "ghost-btn",
                      title: modeLabel.value,
                      onClick: _cache[17] || (_cache[17] = ($event) => command({ action: "mode" }))
                    }, [
                      createVNode(Icon, {
                        name: modeIcon.value,
                        size: 18
                      }, null, 8, ["name"])
                    ], 8, _hoisted_226),
                    createElementVNode("button", {
                      class: "ghost-btn",
                      title: "上一首",
                      onClick: prev
                    }, [
                      createVNode(Icon, {
                        name: "prev",
                        size: 20
                      })
                    ]),
                    createElementVNode("button", {
                      class: "play-btn",
                      title: state.value.playing ? "暂停" : "播放",
                      onClick: togglePlay
                    }, [
                      createVNode(Icon, {
                        name: state.value.playing ? "pause" : "play",
                        size: 22
                      }, null, 8, ["name"])
                    ], 8, _hoisted_227),
                    createElementVNode("button", {
                      class: "ghost-btn",
                      title: "下一首",
                      onClick: next
                    }, [
                      createVNode(Icon, {
                        name: "next",
                        size: 20
                      })
                    ]),
                    createElementVNode("button", {
                      class: "ghost-btn",
                      title: "收藏",
                      onClick: _cache[18] || (_cache[18] = ($event) => current.value && toggleFav(current.value))
                    }, [
                      createVNode(Icon, {
                        name: current.value && isFav(current.value.id) ? "heart-fill" : "heart",
                        size: 18
                      }, null, 8, ["name"])
                    ])
                  ]),
                  createElementVNode("div", _hoisted_228, [
                    createElementVNode("button", {
                      class: "ghost-btn",
                      title: "下载",
                      onClick: _cache[19] || (_cache[19] = ($event) => current.value && download(current.value))
                    }, [
                      createVNode(Icon, {
                        name: "download",
                        size: 17
                      })
                    ]),
                    createElementVNode("button", {
                      class: "ghost-btn",
                      title: "相似歌曲",
                      onClick: openSimilar
                    }, [
                      createVNode(Icon, {
                        name: "spectrum",
                        size: 17
                      })
                    ]),
                    createElementVNode("button", {
                      class: "ghost-btn",
                      title: "主题",
                      onClick: cycleTheme
                    }, [
                      createVNode(Icon, {
                        name: "star",
                        size: 17
                      })
                    ])
                  ])
                ])
              ])) : createCommentVNode("v-if", true)
            ]),
            _: 1
            /* STABLE */
          }),
          createCommentVNode(" 评论 "),
          createVNode(Transition, { name: "sheet" }, {
            default: withCtx(() => [
              showComments.value ? (openBlock(), createElementBlock("div", {
                key: 0,
                class: "sheet-mask",
                onClick: _cache[21] || (_cache[21] = withModifiers(($event) => showComments.value = false, ["self"]))
              }, [
                createElementVNode("div", _hoisted_229, [
                  _cache[81] || (_cache[81] = createElementVNode(
                    "div",
                    { class: "sheet-grab" },
                    null,
                    -1
                    /* CACHED */
                  )),
                  createElementVNode("div", _hoisted_230, [
                    _cache[79] || (_cache[79] = createElementVNode(
                      "h3",
                      null,
                      "评论",
                      -1
                      /* CACHED */
                    )),
                    createElementVNode("button", {
                      class: "ghost-btn",
                      onClick: _cache[20] || (_cache[20] = ($event) => showComments.value = false)
                    }, [
                      createVNode(Icon, {
                        name: "close",
                        size: 18
                      })
                    ])
                  ]),
                  createElementVNode("div", _hoisted_231, [
                    (openBlock(true), createElementBlock(
                      Fragment,
                      null,
                      renderList(comments.value, (item) => {
                        return openBlock(), createElementBlock("div", {
                          key: item.id,
                          class: "comment"
                        }, [
                          createElementVNode("div", _hoisted_232, [
                            item.avatar ? (openBlock(), createElementBlock("img", {
                              key: 0,
                              src: item.avatar,
                              loading: "lazy",
                              alt: ""
                            }, null, 8, _hoisted_233)) : (openBlock(), createBlock(Icon, {
                              key: 1,
                              name: "user",
                              size: 14
                            }))
                          ]),
                          createElementVNode("div", _hoisted_234, [
                            createElementVNode(
                              "span",
                              _hoisted_235,
                              toDisplayString(item.user),
                              1
                              /* TEXT */
                            ),
                            createElementVNode(
                              "p",
                              _hoisted_236,
                              toDisplayString(item.content),
                              1
                              /* TEXT */
                            ),
                            createElementVNode(
                              "span",
                              _hoisted_237,
                              toDisplayString(item.liked) + " 赞",
                              1
                              /* TEXT */
                            )
                          ])
                        ]);
                      }),
                      128
                      /* KEYED_FRAGMENT */
                    )),
                    !comments.value.length ? (openBlock(), createElementBlock("div", _hoisted_238, [
                      createVNode(Icon, {
                        name: "comment",
                        size: 26
                      }),
                      _cache[80] || (_cache[80] = createElementVNode(
                        "p",
                        null,
                        "暂无评论",
                        -1
                        /* CACHED */
                      ))
                    ])) : createCommentVNode("v-if", true)
                  ])
                ])
              ])) : createCommentVNode("v-if", true)
            ]),
            _: 1
            /* STABLE */
          }),
          createCommentVNode(" 扫码登录 "),
          createVNode(Transition, { name: "sheet" }, {
            default: withCtx(() => [
              showLogin.value ? (openBlock(), createElementBlock("div", {
                key: 0,
                class: "sheet-mask",
                onClick: withModifiers(closeLogin, ["self"])
              }, [
                createElementVNode("div", _hoisted_239, [
                  _cache[87] || (_cache[87] = createElementVNode(
                    "div",
                    { class: "sheet-grab" },
                    null,
                    -1
                    /* CACHED */
                  )),
                  createElementVNode("div", _hoisted_240, [
                    _cache[82] || (_cache[82] = createElementVNode(
                      "h3",
                      null,
                      "扫码登录",
                      -1
                      /* CACHED */
                    )),
                    createElementVNode("button", {
                      class: "ghost-btn",
                      onClick: closeLogin
                    }, [
                      createVNode(Icon, {
                        name: "close",
                        size: 18
                      })
                    ])
                  ]),
                  createElementVNode("div", _hoisted_241, [
                    createElementVNode(
                      "div",
                      {
                        class: normalizeClass(["qr-frame", { expired: qrExpired.value }])
                      },
                      [
                        qrSvg.value ? (openBlock(), createElementBlock("div", {
                          key: 0,
                          class: "qr-svg",
                          innerHTML: qrSvg.value
                        }, null, 8, _hoisted_242)) : (openBlock(), createElementBlock("div", _hoisted_243, [..._cache[83] || (_cache[83] = [
                          createElementVNode(
                            "span",
                            { class: "dot-spin" },
                            null,
                            -1
                            /* CACHED */
                          )
                        ])])),
                        qrExpired.value ? (openBlock(), createElementBlock("div", _hoisted_244, [
                          _cache[84] || (_cache[84] = createElementVNode(
                            "p",
                            null,
                            "二维码已过期",
                            -1
                            /* CACHED */
                          )),
                          createElementVNode("button", {
                            class: "primary-btn",
                            onClick: startQrLogin
                          }, "刷新")
                        ])) : createCommentVNode("v-if", true)
                      ],
                      2
                      /* CLASS */
                    ),
                    createElementVNode("p", _hoisted_245, [
                      createVNode(Icon, {
                        name: qrCode.value === 802 ? "check" : "qr",
                        size: 15
                      }, null, 8, ["name"]),
                      createElementVNode(
                        "span",
                        null,
                        toDisplayString(qrMessage.value),
                        1
                        /* TEXT */
                      )
                    ]),
                    createElementVNode("button", {
                      class: "ghost-btn wide",
                      onClick: openQrInBrowser
                    }, [
                      createVNode(Icon, {
                        name: "login",
                        size: 15
                      }),
                      _cache[85] || (_cache[85] = createElementVNode(
                        "span",
                        null,
                        "在浏览器中打开登录页",
                        -1
                        /* CACHED */
                      ))
                    ]),
                    _cache[86] || (_cache[86] = createElementVNode(
                      "p",
                      { class: "qr-hint" },
                      " 用网易云音乐 App 扫码并确认。插件页面无法跳转外部网页，所以登录页需要到系统浏览器打开；确认后这里会自动拿到登录态。 ",
                      -1
                      /* CACHED */
                    ))
                  ])
                ])
              ])) : createCommentVNode("v-if", true)
            ]),
            _: 1
            /* STABLE */
          }),
          createCommentVNode(" 新建歌单 "),
          createVNode(Transition, { name: "sheet" }, {
            default: withCtx(() => [
              showCreatePlaylist.value ? (openBlock(), createElementBlock("div", {
                key: 0,
                class: "sheet-mask",
                onClick: _cache[24] || (_cache[24] = withModifiers(($event) => showCreatePlaylist.value = false, ["self"]))
              }, [
                createElementVNode("div", _hoisted_246, [
                  _cache[89] || (_cache[89] = createElementVNode(
                    "div",
                    { class: "sheet-grab" },
                    null,
                    -1
                    /* CACHED */
                  )),
                  createElementVNode("div", _hoisted_247, [
                    _cache[88] || (_cache[88] = createElementVNode(
                      "h3",
                      null,
                      "新建歌单",
                      -1
                      /* CACHED */
                    )),
                    createElementVNode("button", {
                      class: "ghost-btn",
                      onClick: _cache[22] || (_cache[22] = ($event) => showCreatePlaylist.value = false)
                    }, [
                      createVNode(Icon, {
                        name: "close",
                        size: 18
                      })
                    ])
                  ]),
                  withDirectives(createElementVNode(
                    "input",
                    {
                      "onUpdate:modelValue": _cache[23] || (_cache[23] = ($event) => newPlaylistName.value = $event),
                      class: "text-input",
                      placeholder: "歌单名称"
                    },
                    null,
                    512
                    /* NEED_PATCH */
                  ), [
                    [vModelText, newPlaylistName.value]
                  ]),
                  createElementVNode("button", {
                    class: "primary-btn full",
                    disabled: !newPlaylistName.value.trim(),
                    onClick: createPlaylist
                  }, "创建", 8, _hoisted_248)
                ])
              ])) : createCommentVNode("v-if", true)
            ]),
            _: 1
            /* STABLE */
          }),
          createCommentVNode(" 加入歌单 "),
          createVNode(Transition, { name: "sheet" }, {
            default: withCtx(() => [
              showAddTo.value ? (openBlock(), createElementBlock("div", {
                key: 0,
                class: "sheet-mask",
                onClick: _cache[26] || (_cache[26] = withModifiers(($event) => showAddTo.value = false, ["self"]))
              }, [
                createElementVNode("div", _hoisted_249, [
                  _cache[92] || (_cache[92] = createElementVNode(
                    "div",
                    { class: "sheet-grab" },
                    null,
                    -1
                    /* CACHED */
                  )),
                  createElementVNode("div", _hoisted_250, [
                    _cache[90] || (_cache[90] = createElementVNode(
                      "h3",
                      null,
                      "加入歌单",
                      -1
                      /* CACHED */
                    )),
                    createElementVNode("button", {
                      class: "ghost-btn",
                      onClick: _cache[25] || (_cache[25] = ($event) => showAddTo.value = false)
                    }, [
                      createVNode(Icon, {
                        name: "close",
                        size: 18
                      })
                    ])
                  ]),
                  createElementVNode("div", _hoisted_251, [
                    (openBlock(true), createElementBlock(
                      Fragment,
                      null,
                      renderList(library.value.playlists, (item) => {
                        return openBlock(), createElementBlock("div", {
                          key: item.id,
                          class: "row",
                          onClick: ($event) => addTo(item.id)
                        }, [
                          createElementVNode("div", _hoisted_253, [
                            createElementVNode(
                              "span",
                              _hoisted_254,
                              toDisplayString(item.name),
                              1
                              /* TEXT */
                            ),
                            createElementVNode(
                              "span",
                              _hoisted_255,
                              toDisplayString(item.tracks.length) + " 首",
                              1
                              /* TEXT */
                            )
                          ]),
                          createVNode(Icon, {
                            name: "plus",
                            size: 16
                          })
                        ], 8, _hoisted_252);
                      }),
                      128
                      /* KEYED_FRAGMENT */
                    ))
                  ]),
                  !library.value.playlists.length ? (openBlock(), createElementBlock("div", _hoisted_256, [
                    createVNode(Icon, {
                      name: "folder",
                      size: 26
                    }),
                    _cache[91] || (_cache[91] = createElementVNode(
                      "p",
                      null,
                      "先在音乐库新建歌单",
                      -1
                      /* CACHED */
                    ))
                  ])) : createCommentVNode("v-if", true)
                ])
              ])) : createCommentVNode("v-if", true)
            ]),
            _: 1
            /* STABLE */
          }),
          createCommentVNode(" 本地歌单 "),
          createVNode(Transition, { name: "sheet" }, {
            default: withCtx(() => [
              showLocalPlaylist.value ? (openBlock(), createElementBlock("div", {
                key: 0,
                class: "sheet-mask",
                onClick: _cache[29] || (_cache[29] = withModifiers(($event) => showLocalPlaylist.value = false, ["self"]))
              }, [
                createElementVNode("div", _hoisted_257, [
                  _cache[95] || (_cache[95] = createElementVNode(
                    "div",
                    { class: "sheet-grab" },
                    null,
                    -1
                    /* CACHED */
                  )),
                  createElementVNode("div", _hoisted_258, [
                    createElementVNode(
                      "h3",
                      null,
                      toDisplayString(activeLocal.value ? activeLocal.value.name : ""),
                      1
                      /* TEXT */
                    ),
                    createElementVNode("button", {
                      class: "ghost-btn",
                      onClick: _cache[27] || (_cache[27] = ($event) => showLocalPlaylist.value = false)
                    }, [
                      createVNode(Icon, {
                        name: "close",
                        size: 18
                      })
                    ])
                  ]),
                  activeLocal.value && activeLocal.value.tracks.length ? (openBlock(), createElementBlock("button", {
                    key: 0,
                    class: "primary-btn full",
                    onClick: _cache[28] || (_cache[28] = ($event) => playQueue(activeLocal.value.tracks, 0))
                  }, [
                    createVNode(Icon, {
                      name: "play",
                      size: 16
                    }),
                    _cache[93] || (_cache[93] = createElementVNode(
                      "span",
                      null,
                      "播放全部",
                      -1
                      /* CACHED */
                    ))
                  ])) : createCommentVNode("v-if", true),
                  createElementVNode("div", _hoisted_259, [
                    (openBlock(true), createElementBlock(
                      Fragment,
                      null,
                      renderList(activeLocal.value ? activeLocal.value.tracks : [], (track, index) => {
                        return openBlock(), createElementBlock("div", {
                          key: track.id,
                          class: "row"
                        }, [
                          createElementVNode("div", {
                            class: "row-main",
                            onClick: ($event) => activeLocal.value && playQueue(activeLocal.value.tracks, index)
                          }, [
                            createElementVNode(
                              "span",
                              _hoisted_261,
                              toDisplayString(track.name),
                              1
                              /* TEXT */
                            ),
                            createElementVNode(
                              "span",
                              _hoisted_262,
                              toDisplayString(track.artist),
                              1
                              /* TEXT */
                            )
                          ], 8, _hoisted_260),
                          createElementVNode("button", {
                            class: "icon-act",
                            onClick: ($event) => activeLocal.value && removeFromLocal(activeLocal.value.id, track.id)
                          }, [
                            createVNode(Icon, {
                              name: "close",
                              size: 16
                            })
                          ], 8, _hoisted_263)
                        ]);
                      }),
                      128
                      /* KEYED_FRAGMENT */
                    ))
                  ]),
                  !activeLocal.value || !activeLocal.value.tracks.length ? (openBlock(), createElementBlock("div", _hoisted_264, [
                    createVNode(Icon, {
                      name: "folder",
                      size: 26
                    }),
                    _cache[94] || (_cache[94] = createElementVNode(
                      "p",
                      null,
                      "歌单为空",
                      -1
                      /* CACHED */
                    ))
                  ])) : createCommentVNode("v-if", true)
                ])
              ])) : createCommentVNode("v-if", true)
            ]),
            _: 1
            /* STABLE */
          })
        ],
        2
        /* CLASS */
      );
    };
  }
});
const App = /* @__PURE__ */ _export_sfc(_sfc_main, [["__scopeId", "data-v-36fa3db1"]]);
const app = createApp(App);
if (window.AicodeUI) app.use(window.AicodeUI);
app.mount("#app");
