"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/@jieapi/plugin-sdk/dist/ipc.js
var require_ipc = __commonJS({
  "node_modules/@jieapi/plugin-sdk/dist/ipc.js"(exports2) {
    "use strict";
    var __createBinding = exports2 && exports2.__createBinding || (Object.create ? (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      var desc = Object.getOwnPropertyDescriptor(m, k);
      if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
        desc = { enumerable: true, get: function() {
          return m[k];
        } };
      }
      Object.defineProperty(o, k2, desc);
    }) : (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      o[k2] = m[k];
    }));
    var __setModuleDefault = exports2 && exports2.__setModuleDefault || (Object.create ? (function(o, v) {
      Object.defineProperty(o, "default", { enumerable: true, value: v });
    }) : function(o, v) {
      o["default"] = v;
    });
    var __importStar = exports2 && exports2.__importStar || /* @__PURE__ */ (function() {
      var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function(o2) {
          var ar = [];
          for (var k in o2) if (Object.prototype.hasOwnProperty.call(o2, k)) ar[ar.length] = k;
          return ar;
        };
        return ownKeys(o);
      };
      return function(mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) {
          for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        }
        __setModuleDefault(result, mod);
        return result;
      };
    })();
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.CoalescedEventSender = exports2.PluginIpcServer = exports2.FrameDecoder = exports2.IpcError = exports2.FrameType = exports2.DEFAULT_CHUNK_BYTES = exports2.STREAM_WINDOW_BYTES = exports2.MAX_PAYLOAD_BYTES = exports2.MAX_META_BYTES = exports2.IPC_HEADER_BYTES = exports2.IPC_VERSION = exports2.IPC_MAGIC = void 0;
    exports2.isBinaryResult = isBinaryResult;
    exports2.isAsyncIterable = isAsyncIterable;
    exports2.binaryResult = binaryResult;
    exports2.encodeFrame = encodeFrame;
    var node_crypto_1 = require("crypto");
    var fs = __importStar(require("fs"));
    var node_net_1 = require("net");
    var path = __importStar(require("path"));
    exports2.IPC_MAGIC = 16707;
    exports2.IPC_VERSION = 1;
    exports2.IPC_HEADER_BYTES = 16;
    exports2.MAX_META_BYTES = 1024 * 1024;
    exports2.MAX_PAYLOAD_BYTES = 16 * 1024 * 1024;
    exports2.STREAM_WINDOW_BYTES = 256 * 1024;
    exports2.DEFAULT_CHUNK_BYTES = 64 * 1024;
    var MIN_STREAM_FRAME_COST = 4 * 1024;
    var MAX_CALLS = 8;
    var BUFFER_BUDGET = 48 * 1024 * 1024;
    var DEFAULT_REQUEST_TIMEOUT_MS = 12e4;
    var MAX_REQUEST_TIMEOUT_MS = 18e5;
    var WRITE_TIMEOUT_MS = 1e4;
    exports2.FrameType = {
      REQ: 1,
      RESP: 2,
      ERR: 3,
      STREAM_DATA: 4,
      STREAM_END: 5,
      EVENT: 6,
      PING: 7,
      PONG: 8,
      WINDOW_UPDATE: 9
    };
    var IpcError = class extends Error {
      constructor(code, message) {
        super(message);
        this.name = "IpcError";
        this.code = code;
      }
    };
    exports2.IpcError = IpcError;
    var EMPTY_BUFFER = Buffer.alloc(0);
    var TEXT_MERGE_FIELDS = ["text", "delta", "chunk", "content", "data"];
    function isValidFrameType(type) {
      return Number.isInteger(type) && type >= exports2.FrameType.REQ && type <= exports2.FrameType.WINDOW_UPDATE;
    }
    function toBuffer(data) {
      return Buffer.isBuffer(data) ? data : Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    }
    function isPlainObject(value) {
      return value !== null && typeof value === "object" && !Array.isArray(value) && !(value instanceof Uint8Array);
    }
    function errorMessage(error) {
      return String((error === null || error === void 0 ? void 0 : error.message) || error);
    }
    function errorCode(error) {
      const code = error === null || error === void 0 ? void 0 : error.code;
      return typeof code === "string" && code ? code : "PLUGIN_ERROR";
    }
    function tokensEqual(a, b) {
      if (typeof a !== "string")
        return false;
      const bufA = Buffer.from(a, "utf8");
      const bufB = Buffer.from(b, "utf8");
      if (bufA.length !== bufB.length)
        return false;
      return (0, node_crypto_1.timingSafeEqual)(bufA, bufB);
    }
    function isBinaryResult(value) {
      if (value === null || typeof value !== "object")
        return false;
      const candidate = value;
      return candidate.payload instanceof Uint8Array;
    }
    function isAsyncIterable(value) {
      if (value === null || typeof value !== "object")
        return false;
      return typeof value[Symbol.asyncIterator] === "function";
    }
    function binaryResult(payload, meta) {
      return meta === void 0 ? { payload } : { meta, payload };
    }
    function encodeFrame(frame) {
      if (!isValidFrameType(frame.type)) {
        throw new IpcError("INVALID_FRAME_TYPE", "Invalid IPC frame type: " + String(frame.type));
      }
      if (!Number.isInteger(frame.streamId) || frame.streamId < 0 || frame.streamId > 4294967295) {
        throw new IpcError("INVALID_STREAM_ID", "Invalid IPC streamId: " + String(frame.streamId));
      }
      const metaBuf = frame.meta === void 0 ? EMPTY_BUFFER : Buffer.from(JSON.stringify(frame.meta), "utf8");
      if (metaBuf.length > exports2.MAX_META_BYTES) {
        throw new IpcError("META_TOO_LARGE", `Frame metadata exceeds ${exports2.MAX_META_BYTES} bytes`);
      }
      const payloadBuf = frame.payload == null ? EMPTY_BUFFER : toBuffer(frame.payload);
      if (payloadBuf.length > exports2.MAX_PAYLOAD_BYTES) {
        throw new IpcError("PAYLOAD_TOO_LARGE", `Frame payload exceeds ${exports2.MAX_PAYLOAD_BYTES} bytes`);
      }
      const out = Buffer.allocUnsafe(exports2.IPC_HEADER_BYTES + metaBuf.length + payloadBuf.length);
      out.writeUInt16BE(exports2.IPC_MAGIC, 0);
      out.writeUInt8(exports2.IPC_VERSION, 2);
      out.writeUInt8(frame.type, 3);
      out.writeUInt32BE(frame.streamId >>> 0, 4);
      out.writeUInt32BE(metaBuf.length >>> 0, 8);
      out.writeUInt32BE(payloadBuf.length >>> 0, 12);
      if (metaBuf.length > 0)
        metaBuf.copy(out, exports2.IPC_HEADER_BYTES);
      if (payloadBuf.length > 0)
        payloadBuf.copy(out, exports2.IPC_HEADER_BYTES + metaBuf.length);
      return out;
    }
    var frameMetadataSizes = /* @__PURE__ */ new WeakMap();
    var FrameDecoder = class {
      constructor(options) {
        var _a, _b;
        this.chunks = [];
        this.headOffset = 0;
        this.bufferedBytes = 0;
        this.header = null;
        this.maxMetaBytes = (_a = options === null || options === void 0 ? void 0 : options.maxMetaBytes) !== null && _a !== void 0 ? _a : exports2.MAX_META_BYTES;
        this.maxPayloadBytes = (_b = options === null || options === void 0 ? void 0 : options.maxPayloadBytes) !== null && _b !== void 0 ? _b : exports2.MAX_PAYLOAD_BYTES;
      }
      reset() {
        this.chunks = [];
        this.headOffset = 0;
        this.bufferedBytes = 0;
        this.header = null;
      }
      push(chunk) {
        const buf = toBuffer(chunk);
        if (buf.length > 0) {
          this.chunks.push(buf);
          this.bufferedBytes += buf.length;
        }
        const frames = [];
        while (true) {
          if (!this.header) {
            if (this.bufferedBytes < exports2.IPC_HEADER_BYTES)
              break;
            const hdr = this.consume(exports2.IPC_HEADER_BYTES);
            const magic = hdr.readUInt16BE(0);
            if (magic !== exports2.IPC_MAGIC) {
              this.reset();
              throw new IpcError("INVALID_MAGIC", `Invalid IPC magic: 0x${magic.toString(16)}`);
            }
            const version = hdr.readUInt8(2);
            if (version !== exports2.IPC_VERSION) {
              this.reset();
              throw new IpcError("UNSUPPORTED_VERSION", `Unsupported IPC version: ${version}`);
            }
            const type = hdr.readUInt8(3);
            if (!isValidFrameType(type)) {
              this.reset();
              throw new IpcError("INVALID_FRAME_TYPE", `Invalid IPC frame type: ${type}`);
            }
            const streamId = hdr.readUInt32BE(4);
            const metaLen = hdr.readUInt32BE(8);
            if (metaLen > this.maxMetaBytes) {
              this.reset();
              throw new IpcError("META_TOO_LARGE", `Frame metadata exceeds ${this.maxMetaBytes} bytes`);
            }
            const payloadLen = hdr.readUInt32BE(12);
            if (payloadLen > this.maxPayloadBytes) {
              this.reset();
              throw new IpcError("PAYLOAD_TOO_LARGE", `Frame payload exceeds ${this.maxPayloadBytes} bytes`);
            }
            this.header = { type, streamId, metaLen, payloadLen };
          }
          const needed = this.header.metaLen + this.header.payloadLen;
          if (this.bufferedBytes < needed)
            break;
          const metaBuf = this.header.metaLen > 0 ? this.consume(this.header.metaLen) : EMPTY_BUFFER;
          const payload = this.header.payloadLen > 0 ? this.consume(this.header.payloadLen) : EMPTY_BUFFER;
          let meta;
          if (metaBuf.length > 0) {
            try {
              const decoded = JSON.parse(metaBuf.toString("utf8"));
              if (!isPlainObject(decoded))
                throw new Error("Metadata must be a JSON object");
              meta = decoded;
            } catch (error) {
              this.reset();
              throw new IpcError("INVALID_META_JSON", "Invalid frame metadata JSON: " + errorMessage(error));
            }
          }
          const frame = {
            type: this.header.type,
            streamId: this.header.streamId,
            ...meta !== void 0 ? { meta } : {},
            payload
          };
          frameMetadataSizes.set(frame, metaBuf.length);
          frames.push(frame);
          this.header = null;
        }
        return frames;
      }
      consume(n) {
        if (n === 0)
          return EMPTY_BUFFER;
        const first = this.chunks[0];
        const avail = first.length - this.headOffset;
        if (avail >= n) {
          const slice = first.subarray(this.headOffset, this.headOffset + n);
          this.headOffset += n;
          this.bufferedBytes -= n;
          if (this.headOffset === first.length) {
            this.chunks.shift();
            this.headOffset = 0;
          }
          return slice;
        }
        const out = Buffer.allocUnsafe(n);
        let copied = 0;
        while (copied < n) {
          const head = this.chunks[0];
          const headAvail = head.length - this.headOffset;
          const toCopy = Math.min(n - copied, headAvail);
          head.copy(out, copied, this.headOffset, this.headOffset + toCopy);
          copied += toCopy;
          this.headOffset += toCopy;
          if (this.headOffset === head.length) {
            this.chunks.shift();
            this.headOffset = 0;
          }
        }
        this.bufferedBytes -= n;
        return out;
      }
    };
    exports2.FrameDecoder = FrameDecoder;
    var MAX_WRITE_BYTES = 4 * 1024 * 1024;
    var MAX_EVENT_WRITE_BYTES = 2 * 1024 * 1024;
    function frameCost(bytes) {
      return Math.max(MIN_STREAM_FRAME_COST, bytes);
    }
    function limitError() {
      return new IpcError("IPC_LIMIT", "IPC concurrency or buffer budget exceeded");
    }
    function terminalError(meta) {
      var _a;
      const result = isPlainObject(meta === null || meta === void 0 ? void 0 : meta.result) ? meta.result : void 0;
      const statuses = [meta === null || meta === void 0 ? void 0 : meta.status, result === null || result === void 0 ? void 0 : result.status, result === null || result === void 0 ? void 0 : result.type];
      if ((meta === null || meta === void 0 ? void 0 : meta.cancelled) === true || (meta === null || meta === void 0 ? void 0 : meta.cancel) === true || (result === null || result === void 0 ? void 0 : result.cancelled) === true || statuses.some((status) => status === "cancelled" || status === "canceled" || status === "aborted")) {
        return new IpcError("IPC_CANCELLED", "IPC stream cancelled");
      }
      const error = (_a = meta === null || meta === void 0 ? void 0 : meta.error) !== null && _a !== void 0 ? _a : result === null || result === void 0 ? void 0 : result.error;
      if (error != null || (meta === null || meta === void 0 ? void 0 : meta.ok) === false || (result === null || result === void 0 ? void 0 : result.ok) === false || statuses.some((status) => status === "failed" || status === "error")) {
        const detail = isPlainObject(error) ? error : result !== null && result !== void 0 ? result : meta;
        return new IpcError(typeof (detail === null || detail === void 0 ? void 0 : detail.code) === "string" ? detail.code : "IPC_STREAM_FAILED", typeof (detail === null || detail === void 0 ? void 0 : detail.message) === "string" ? detail.message : typeof error === "string" ? error : "IPC stream failed");
      }
    }
    var UploadBody = class {
      constructor(update) {
        this.update = update;
        this.queue = [];
        this.credit = exports2.STREAM_WINDOW_BYTES;
        this.ended = false;
        this.claimed = false;
        this.consumed = false;
      }
      push(frame) {
        var _a;
        if (this.ended || frame.meta !== void 0 || frame.payload.length === 0) {
          throw new IpcError("IPC_PROTOCOL_ERROR", "Invalid upload data frame");
        }
        const cost = frameCost(exports2.IPC_HEADER_BYTES + frame.payload.length);
        if (cost > this.credit)
          throw limitError();
        this.credit -= cost;
        this.queue.push({ payload: frame.payload, cost });
        (_a = this.wake) === null || _a === void 0 ? void 0 : _a.call(this);
      }
      finish(error) {
        var _a;
        this.ended = true;
        if (error) {
          this.error = error;
          this.queue = [];
        }
        (_a = this.wake) === null || _a === void 0 ? void 0 : _a.call(this);
      }
      async *[Symbol.asyncIterator]() {
        if (this.claimed)
          throw new IpcError("IPC_PROTOCOL_ERROR", "Upload body can only be consumed once");
        this.claimed = true;
        while (true) {
          if (this.error)
            throw this.error;
          const entry = this.queue.shift();
          if (entry) {
            yield entry.payload;
            this.credit += entry.cost;
            if (!this.ended)
              this.update(entry.cost);
          } else if (this.ended) {
            this.consumed = true;
            return;
          } else {
            await new Promise((resolve) => {
              this.wake = resolve;
            });
            this.wake = void 0;
          }
        }
      }
    };
    var SocketWriter = class {
      constructor(socket) {
        this.socket = socket;
        this.control = [];
        this.data = [];
        this.bytes = 0;
      }
      send(bytes, data, live) {
        return new Promise((resolve, reject) => this.enqueue({ bytes, resolve, reject, live }, data));
      }
      immediate(bytes, event = false) {
        if (event && this.bytes + bytes.length > MAX_EVENT_WRITE_BYTES)
          throw limitError();
        this.enqueue({ bytes }, false);
      }
      enqueue(packet, data) {
        var _a;
        if (this.closed || this.socket.destroyed)
          throw (_a = this.closed) !== null && _a !== void 0 ? _a : new IpcError("IPC_CLOSED", "IPC socket closed");
        if (this.control.length + this.data.length >= 64 || this.bytes + packet.bytes.length > MAX_WRITE_BYTES) {
          throw limitError();
        }
        this.bytes += packet.bytes.length;
        (data ? this.data : this.control).push(packet);
        this.pump();
      }
      pump() {
        var _a, _b, _c;
        var _d;
        if (this.closed || this.current)
          return;
        while (true) {
          const packet = (_d = this.control.shift()) !== null && _d !== void 0 ? _d : this.data.shift();
          if (!packet)
            return;
          if (packet.live && !packet.live()) {
            this.bytes -= packet.bytes.length;
            (_a = packet.reject) === null || _a === void 0 ? void 0 : _a.call(packet, new IpcError("IPC_CANCELLED", "IPC write cancelled"));
            continue;
          }
          this.current = packet;
          this.timer = setTimeout(() => this.socket.destroy(new IpcError("IPC_TIMEOUT", "IPC socket write timed out")), WRITE_TIMEOUT_MS);
          (_c = (_b = this.timer).unref) === null || _c === void 0 ? void 0 : _c.call(_b);
          this.socket.write(packet.bytes, (error) => {
            var _a2, _b2;
            if (this.current !== packet)
              return;
            clearTimeout(this.timer);
            this.current = void 0;
            this.bytes -= packet.bytes.length;
            if (error) {
              (_a2 = packet.reject) === null || _a2 === void 0 ? void 0 : _a2.call(packet, error);
              this.socket.destroy(error);
            } else {
              (_b2 = packet.resolve) === null || _b2 === void 0 ? void 0 : _b2.call(packet);
              this.pump();
            }
          });
          return;
        }
      }
      close(error) {
        var _a, _b, _c;
        this.closed = error;
        clearTimeout(this.timer);
        (_b = (_a = this.current) === null || _a === void 0 ? void 0 : _a.reject) === null || _b === void 0 ? void 0 : _b.call(_a, error);
        this.current = void 0;
        for (const packet of [...this.control.splice(0), ...this.data.splice(0)])
          (_c = packet.reject) === null || _c === void 0 ? void 0 : _c.call(packet, error);
        this.bytes = 0;
      }
    };
    var PluginIpcServer = class {
      constructor(options) {
        this.options = options;
        this.server = null;
        this.activeSocket = null;
        this.sockets = /* @__PURE__ */ new Map();
        this.closed = false;
        this.windowNegotiated = false;
        this.nextStreamId = 2147483649;
        this.bufferedBytes = 0;
        this.runningHandlers = 0;
        this.outbound = /* @__PURE__ */ new Map();
        this.inbound = /* @__PURE__ */ new Map();
        if (!options.socketPath)
          throw new IpcError("PARAM_MISSING", "socketPath is required");
        if (!options.token)
          throw new IpcError("PARAM_MISSING", "token is required");
        this.chunkBytes = Math.max(1, Math.min(exports2.DEFAULT_CHUNK_BYTES, Math.floor(options.chunkBytes || exports2.DEFAULT_CHUNK_BYTES)));
      }
      get isReady() {
        return this.activeSocket !== null && !this.activeSocket.destroyed;
      }
      get activeRequests() {
        return this.outbound.size + this.inbound.size;
      }
      async start() {
        if (this.server)
          return;
        this.closed = false;
        const { socketPath } = this.options;
        fs.mkdirSync(path.dirname(socketPath), { recursive: true });
        try {
          fs.unlinkSync(socketPath);
        } catch (error) {
          if (errorCode(error) !== "ENOENT")
            throw error;
        }
        const server = (0, node_net_1.createServer)((socket) => this.handleConnection(socket));
        this.server = server;
        await new Promise((resolve, reject) => {
          const onError = (error) => {
            server.off("listening", onListen);
            reject(error);
          };
          const onListen = () => {
            server.off("error", onError);
            try {
              fs.chmodSync(socketPath, 384);
              resolve();
            } catch (error) {
              reject(error);
            }
          };
          server.once("error", onError);
          server.once("listening", onListen);
          server.listen(socketPath);
        });
        server.on("error", (error) => {
          var _a, _b;
          return (_b = (_a = this.options).onError) === null || _b === void 0 ? void 0 : _b.call(_a, error);
        });
      }
      async close() {
        this.closed = true;
        if (this.activeSocket)
          this.disconnect(this.activeSocket, new IpcError("IPC_CLOSED", "IPC server closed"));
        for (const socket of this.sockets.keys())
          socket.destroy();
        const server = this.server;
        this.server = null;
        if (server)
          await new Promise((resolve) => server.close(() => resolve()));
      }
      async sendRequest(method, params, payload, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS) {
        const socket = this.activeSocket;
        if (!socket || socket.destroyed)
          throw new IpcError("IPC_NOT_READY", "IPC channel is not ready");
        const data = payload == null ? EMPTY_BUFFER : toBuffer(payload);
        if (data.length > exports2.MAX_PAYLOAD_BYTES)
          throw new IpcError("PAYLOAD_TOO_LARGE", "RPC payload exceeds 16 MiB");
        if (this.outbound.size >= MAX_CALLS)
          throw limitError();
        const id = this.nextStreamId;
        this.nextStreamId = id === 4294967295 ? 2147483649 : id + 1;
        const fragmented = data.length > this.chunkBytes;
        const request = encodeFrame({
          type: exports2.FrameType.REQ,
          streamId: id,
          meta: { method, params: params !== null && params !== void 0 ? params : {}, ...fragmented ? { streamed: true } : {} },
          payload: fragmented ? void 0 : data
        });
        const reserved = data.length + request.length;
        this.reserve(reserved);
        const timeout = Math.max(1, Math.min(timeoutMs || DEFAULT_REQUEST_TIMEOUT_MS, MAX_REQUEST_TIMEOUT_MS));
        return new Promise((resolve, reject) => {
          var _a;
          const timer = setTimeout(() => this.failOutbound(socket, id, new IpcError("IPC_TIMEOUT", `IPC request ${method} timed out`), true), timeout);
          (_a = timer.unref) === null || _a === void 0 ? void 0 : _a.call(timer);
          const pending = {
            resolve,
            reject,
            timer,
            chunks: [],
            bytes: 0,
            reserved,
            sent: false
          };
          this.outbound.set(id, pending);
          const live = () => this.outbound.get(id) === pending;
          void (async () => {
            await this.writer(socket).send(request, false, () => {
              if (!live())
                return false;
              pending.sent = true;
              return true;
            });
            if (!fragmented)
              return;
            for (let offset = 0; live() && offset < data.length; offset += this.chunkBytes) {
              await this.send(socket, {
                type: exports2.FrameType.STREAM_DATA,
                streamId: id,
                payload: data.subarray(offset, offset + this.chunkBytes)
              }, live);
            }
            if (live())
              await this.send(socket, { type: exports2.FrameType.STREAM_END, streamId: id }, live);
          })().catch((error) => this.failOutbound(socket, id, error, true));
        });
      }
      sendEvent(name, payloadJson = null, rawPayload) {
        const socket = this.activeSocket;
        if (!socket || socket.destroyed)
          return false;
        this.writer(socket).immediate(encodeFrame({
          type: exports2.FrameType.EVENT,
          streamId: 0,
          meta: { name, payload: payloadJson },
          payload: rawPayload
        }), true);
        return true;
      }
      handleConnection(socket) {
        var _a;
        if (this.closed || this.sockets.size >= 4) {
          socket.destroy();
          return;
        }
        const writer = new SocketWriter(socket);
        this.sockets.set(socket, writer);
        const decoder = new FrameDecoder();
        let authenticated = false;
        const handshake = setTimeout(() => socket.destroy(), WRITE_TIMEOUT_MS);
        (_a = handshake.unref) === null || _a === void 0 ? void 0 : _a.call(handshake);
        socket.on("data", (chunk) => {
          var _a2, _b, _c, _d;
          try {
            for (const frame of decoder.push(chunk)) {
              if (!authenticated) {
                if (frame.type !== exports2.FrameType.PING || frame.payload.length || !tokensEqual((_a2 = frame.meta) === null || _a2 === void 0 ? void 0 : _a2.token, this.options.token)) {
                  socket.destroy();
                  return;
                }
                clearTimeout(handshake);
                authenticated = true;
                const previous = this.activeSocket;
                if (previous) {
                  this.disconnect(previous, new IpcError("IPC_REPLACED", "IPC connection replaced"));
                  previous.destroy();
                }
                this.activeSocket = socket;
                this.windowNegotiated = ((_b = frame.meta) === null || _b === void 0 ? void 0 : _b.window) === exports2.STREAM_WINDOW_BYTES;
                this.control(socket, {
                  type: exports2.FrameType.PONG,
                  streamId: frame.streamId,
                  meta: this.windowNegotiated ? { ok: true, window: exports2.STREAM_WINDOW_BYTES } : { ok: true }
                });
                (_d = (_c = this.options).onReady) === null || _d === void 0 ? void 0 : _d.call(_c);
              } else if (this.activeSocket === socket && !socket.destroyed) {
                this.dispatch(socket, frame);
              }
            }
          } catch (error) {
            socket.destroy(error instanceof Error ? error : new Error(errorMessage(error)));
          }
        });
        socket.on("error", (error) => {
          var _a2, _b;
          return (_b = (_a2 = this.options).onError) === null || _b === void 0 ? void 0 : _b.call(_a2, error);
        });
        socket.on("close", () => {
          var _a2, _b;
          clearTimeout(handshake);
          const error = new IpcError("IPC_CLOSED", "IPC connection closed");
          writer.close(error);
          this.sockets.delete(socket);
          if (this.activeSocket === socket) {
            this.disconnect(socket, error);
            (_b = (_a2 = this.options).onClose) === null || _b === void 0 ? void 0 : _b.call(_a2);
          }
        });
      }
      disconnect(socket, error) {
        this.activeSocket = null;
        for (const id of this.inbound.keys())
          this.abortInbound(id, error);
        for (const id of this.outbound.keys())
          this.failOutbound(socket, id, error, false);
      }
      dispatch(socket, frame) {
        var _a, _b, _c;
        const { type, streamId: id, meta } = frame;
        if (type === exports2.FrameType.PING) {
          this.control(socket, { type: exports2.FrameType.PONG, streamId: id, meta });
        } else if (type === exports2.FrameType.EVENT) {
          const name = typeof (meta === null || meta === void 0 ? void 0 : meta.name) === "string" ? meta.name : typeof (meta === null || meta === void 0 ? void 0 : meta.method) === "string" ? meta.method : "";
          if (name && this.options.onEvent)
            this.options.onEvent(name, meta === null || meta === void 0 ? void 0 : meta.payload, frame.payload);
          else if (frame.payload.length)
            (_b = (_a = this.options).onError) === null || _b === void 0 ? void 0 : _b.call(_a, new IpcError("BINARY_UNSUPPORTED", `Unhandled binary event ${name}`));
        } else if (type === exports2.FrameType.REQ) {
          this.receiveRequest(socket, frame);
        } else if (this.outbound.has(id)) {
          this.receiveResult(socket, frame);
        } else {
          const call = this.inbound.get(id);
          if (!call || call.controller.signal.aborted)
            return;
          try {
            if (type === exports2.FrameType.ERR || type === exports2.FrameType.STREAM_END && ((meta === null || meta === void 0 ? void 0 : meta.cancelled) === true || (meta === null || meta === void 0 ? void 0 : meta.cancel) === true)) {
              this.abortInbound(id, new IpcError("IPC_CANCELLED", "IPC request cancelled"));
              this.control(socket, { type: exports2.FrameType.STREAM_END, streamId: id, meta: { cancelled: true } });
            } else if (type === exports2.FrameType.WINDOW_UPDATE) {
              const bytes = Number(meta === null || meta === void 0 ? void 0 : meta.bytes);
              if (!this.windowNegotiated || frame.payload.length || !Number.isInteger(bytes) || typeof (meta === null || meta === void 0 ? void 0 : meta.bytes) !== "number" || bytes <= 0 || bytes > exports2.STREAM_WINDOW_BYTES)
                throw limitError();
              if (call.responseStream && call.credit + bytes <= exports2.STREAM_WINDOW_BYTES) {
                call.credit += bytes;
                (_c = call.wakeCredit) === null || _c === void 0 ? void 0 : _c.call(call);
              }
            } else if (type === exports2.FrameType.STREAM_DATA || type === exports2.FrameType.STREAM_END) {
              this.receiveBody(socket, call, frame);
            }
          } catch (error) {
            this.abortInbound(id, error);
            this.replyError(socket, id, error);
          }
        }
      }
      receiveRequest(socket, frame) {
        var _a;
        var _b;
        const { streamId: id, meta, payload } = frame;
        try {
          if (!id || id > 2147483647 || this.inbound.has(id))
            throw new IpcError("IPC_PROTOCOL_ERROR", "Invalid or duplicate request ID");
          const method = typeof (meta === null || meta === void 0 ? void 0 : meta.method) === "string" ? meta.method : "";
          if (!method || !this.options.onRequest)
            throw new IpcError("METHOD_UNKNOWN", method || "Missing method");
          if (this.inbound.size >= MAX_CALLS || this.runningHandlers >= MAX_CALLS)
            throw limitError();
          const upload = (meta === null || meta === void 0 ? void 0 : meta.upload) === true;
          const fragmented = (meta === null || meta === void 0 ? void 0 : meta.streamed) === true;
          if (upload && (!this.windowNegotiated || fragmented || payload.length)) {
            throw new IpcError("BINARY_UNSUPPORTED", "Invalid or unsupported streaming upload");
          }
          const params = isPlainObject(meta === null || meta === void 0 ? void 0 : meta.args) ? meta.args : isPlainObject(meta === null || meta === void 0 ? void 0 : meta.params) ? meta.params : {};
          const reserved = ((_b = frameMetadataSizes.get(frame)) !== null && _b !== void 0 ? _b : 0) + payload.length;
          this.reserve(reserved);
          const requestedTimeout = typeof (meta === null || meta === void 0 ? void 0 : meta.timeoutMs) === "number" ? meta.timeoutMs : DEFAULT_REQUEST_TIMEOUT_MS;
          const timeout = Math.max(1, Math.min(requestedTimeout, MAX_REQUEST_TIMEOUT_MS));
          const timer = setTimeout(() => {
            this.abortInbound(id, new IpcError("IPC_TIMEOUT", "IPC handler timed out"));
            this.replyError(socket, id, new IpcError("IPC_TIMEOUT", "IPC handler timed out"));
          }, timeout);
          (_a = timer.unref) === null || _a === void 0 ? void 0 : _a.call(timer);
          const call = {
            method,
            params,
            controller: new AbortController(),
            timer,
            responseStream: true,
            running: false,
            reserved,
            fragmentBytes: payload.length,
            credit: exports2.STREAM_WINDOW_BYTES
          };
          this.inbound.set(id, call);
          if (upload) {
            call.upload = new UploadBody((bytes) => this.control(socket, { type: exports2.FrameType.WINDOW_UPDATE, streamId: id, meta: { bytes } }));
            this.runHandler(socket, id, call, EMPTY_BUFFER);
          } else if (fragmented) {
            call.fragments = payload.length ? [payload] : [];
          } else {
            this.runHandler(socket, id, call, payload);
          }
        } catch (error) {
          this.replyError(socket, id, error);
        }
      }
      receiveBody(socket, call, frame) {
        const final = frame.type === exports2.FrameType.STREAM_END;
        const error = final ? terminalError(frame.meta) : void 0;
        if (error)
          throw error;
        if (call.upload) {
          if (final) {
            if (frame.payload.length)
              throw new IpcError("IPC_PROTOCOL_ERROR", "Upload end must not contain bytes");
            call.upload.finish();
          } else
            call.upload.push(frame);
          return;
        }
        if (!call.fragments || !final && frame.meta !== void 0)
          throw new IpcError("IPC_PROTOCOL_ERROR", "Unexpected request body");
        const bytes = frame.payload.length;
        if (call.fragmentBytes + bytes > exports2.MAX_PAYLOAD_BYTES)
          throw new IpcError("PAYLOAD_TOO_LARGE", "RPC payload exceeds 16 MiB");
        if (bytes) {
          const cost = frameCost(bytes);
          this.reserve(cost);
          call.reserved += cost;
          call.fragmentBytes += bytes;
          call.fragments.push(frame.payload);
        }
        if (final) {
          const payload = Buffer.concat(call.fragments, call.fragmentBytes);
          call.fragments = void 0;
          this.runHandler(socket, frame.streamId, call, payload);
        }
      }
      runHandler(socket, id, call, payload) {
        call.running = true;
        this.runningHandlers++;
        const signal = call.controller.signal;
        const live = () => !signal.aborted && this.activeSocket === socket;
        void (async () => {
          var _a;
          try {
            const result = await this.options.onRequest(call.method, call.params, {
              method: call.method,
              streamId: id,
              signal,
              payload,
              ...call.upload ? { payloadStream: call.upload } : {}
            });
            if (!live())
              return;
            if (call.upload && !call.upload.consumed)
              throw new IpcError("UPLOAD_INCOMPLETE", "Handler returned before consuming the upload");
            if (isAsyncIterable(result)) {
              await this.sendIterable(socket, id, call, result, live);
            } else if (result instanceof Uint8Array || isBinaryResult(result)) {
              const binary = result instanceof Uint8Array ? { payload: result } : result;
              await this.sendBinary(socket, id, call, binary, live);
            } else {
              const normalized = result !== null && result !== void 0 ? result : null;
              const json = JSON.stringify(normalized);
              if (Buffer.byteLength(json) <= this.chunkBytes - 16) {
                await this.send(socket, { type: exports2.FrameType.RESP, streamId: id, meta: { result: normalized } }, live);
              } else {
                await this.sendBinary(socket, id, call, { meta: { encoding: "json" }, payload: Buffer.from(json) }, live);
              }
            }
          } catch (error) {
            if (live()) {
              (_a = call.upload) === null || _a === void 0 ? void 0 : _a.finish(error);
              this.replyError(socket, id, error);
            }
          } finally {
            this.runningHandlers--;
            this.finishInbound(id, call);
          }
        })();
      }
      async sendIterable(socket, id, call, iterable, live) {
        var _a;
        const iterator = iterable[Symbol.asyncIterator]();
        let done = false;
        try {
          while (live()) {
            const step2 = await raceWithAbort(iterator.next(), call.controller.signal);
            if (step2.aborted)
              return;
            if (step2.value.done) {
              done = true;
              const meta = step2.value.value === void 0 ? { ok: true } : { ok: true, result: step2.value.value };
              const bytes = encodeFrame({ type: exports2.FrameType.STREAM_END, streamId: id, meta });
              if (bytes.length > exports2.STREAM_WINDOW_BYTES)
                throw limitError();
              await this.send(socket, { type: exports2.FrameType.STREAM_END, streamId: id, meta }, live, call.responseStream ? call : void 0);
              return;
            }
            const chunk = step2.value.value;
            if (chunk instanceof Uint8Array)
              await this.sendData(socket, id, call, chunk, void 0, live);
            else if (isPlainObject(chunk) && Object.keys(chunk).length > 0 && Object.keys(chunk).every((k) => k === "meta" || k === "payload") && (chunk.payload == null || chunk.payload instanceof Uint8Array) && (chunk.meta === void 0 || isPlainObject(chunk.meta))) {
              await this.sendData(socket, id, call, chunk.payload, chunk.meta, live);
            } else if (chunk !== void 0) {
              await this.sendData(socket, id, call, void 0, isPlainObject(chunk) ? chunk : { value: chunk }, live);
            }
          }
        } finally {
          if (!done)
            await ((_a = iterator.return) === null || _a === void 0 ? void 0 : _a.call(iterator).catch(() => void 0));
        }
      }
      async sendBinary(socket, id, call, result, live) {
        const { payload, meta } = result;
        if (payload.length > exports2.MAX_PAYLOAD_BYTES)
          throw new IpcError("PAYLOAD_TOO_LARGE", "Use an AsyncIterable for bytes beyond 16 MiB");
        this.reserve(payload.length);
        try {
          if (payload.length <= this.chunkBytes) {
            const bytes = encodeFrame({ type: exports2.FrameType.RESP, streamId: id, meta, payload });
            if (call.responseStream && bytes.length > exports2.STREAM_WINDOW_BYTES)
              throw limitError();
            await this.writer(socket).send(bytes, false, live);
          } else {
            await this.send(socket, { type: exports2.FrameType.RESP, streamId: id, meta: { ...meta, streamed: true } }, live, call.responseStream && meta && Object.keys(meta).length ? call : void 0);
            await this.sendData(socket, id, call, payload, void 0, live);
            await this.send(socket, { type: exports2.FrameType.STREAM_END, streamId: id, meta: { ok: true } }, live);
          }
        } finally {
          this.bufferedBytes -= payload.length;
        }
      }
      async sendData(socket, id, call, bytes, meta, live) {
        const payload = bytes == null ? EMPTY_BUFFER : bytes;
        let offset = 0;
        do {
          const end = Math.min(offset + this.chunkBytes, payload.length);
          await this.send(socket, {
            type: exports2.FrameType.STREAM_DATA,
            streamId: id,
            meta: offset === 0 ? meta : void 0,
            payload: payload.subarray(offset, end)
          }, live, call.responseStream ? call : void 0);
          offset = end;
        } while (offset < payload.length && live());
      }
      receiveResult(socket, frame) {
        var _a, _b;
        const { streamId: id, type, meta, payload } = frame;
        const pending = this.outbound.get(id);
        try {
          if (type === exports2.FrameType.ERR) {
            const code = typeof (meta === null || meta === void 0 ? void 0 : meta.code) === "string" ? meta.code : "HOST_ERROR";
            throw new IpcError(["IPC_CLOSED", "IPC_NOT_READY"].includes(code) ? "IPC_REMOTE_ERROR" : code, typeof (meta === null || meta === void 0 ? void 0 : meta.message) === "string" ? meta.message : "IPC request failed");
          }
          if (type === exports2.FrameType.RESP && !pending.meta && (meta === null || meta === void 0 ? void 0 : meta.streamed) !== true) {
            this.completeOutbound(id, meta, payload);
            return;
          }
          if (type === exports2.FrameType.RESP && !pending.meta) {
            const { streamed: _, ...header } = meta;
            pending.meta = header;
          } else if (type === exports2.FrameType.STREAM_END) {
            const error = terminalError(meta);
            if (error)
              throw error;
            if (!pending.meta)
              throw new IpcError("STREAM_REQUIRED", "RPC received a byte stream instead of a finite response");
          } else if (type !== exports2.FrameType.STREAM_DATA || !pending.meta || meta !== void 0) {
            throw new IpcError("IPC_PROTOCOL_ERROR", "Unexpected RPC response frame");
          }
          if (pending.bytes + payload.length > exports2.MAX_PAYLOAD_BYTES)
            throw new IpcError("PAYLOAD_TOO_LARGE", "RPC response exceeds 16 MiB");
          const cost = ((_a = frameMetadataSizes.get(frame)) !== null && _a !== void 0 ? _a : 0) + (payload.length ? frameCost(payload.length) : 0);
          this.reserve(cost);
          pending.reserved += cost;
          pending.bytes += payload.length;
          if (payload.length)
            pending.chunks.push(payload);
          if (this.windowNegotiated && (type === exports2.FrameType.STREAM_DATA || type === exports2.FrameType.STREAM_END || type === exports2.FrameType.RESP && (meta === null || meta === void 0 ? void 0 : meta.streamed) === true)) {
            const cost2 = frameCost(exports2.IPC_HEADER_BYTES + ((_b = frameMetadataSizes.get(frame)) !== null && _b !== void 0 ? _b : 0) + payload.length);
            this.control(socket, { type: exports2.FrameType.WINDOW_UPDATE, streamId: id, meta: { bytes: cost2 } });
          }
          if (type === exports2.FrameType.STREAM_END)
            this.completeOutbound(id, { ...pending.meta, ...meta }, Buffer.concat(pending.chunks, pending.bytes));
        } catch (error) {
          this.failOutbound(socket, id, error, type !== exports2.FrameType.ERR && type !== exports2.FrameType.STREAM_END);
        }
      }
      completeOutbound(id, meta, payload) {
        var _a;
        let value;
        if ((meta === null || meta === void 0 ? void 0 : meta.encoding) === "json" && payload.length)
          value = JSON.parse(payload.toString("utf8"));
        else if (payload.length)
          value = { meta: meta !== null && meta !== void 0 ? meta : {}, payload };
        else if (meta && Object.prototype.hasOwnProperty.call(meta, "result"))
          value = meta.result;
        else
          value = meta !== null && meta !== void 0 ? meta : null;
        (_a = this.removeOutbound(id)) === null || _a === void 0 ? void 0 : _a.resolve(value);
      }
      removeOutbound(id) {
        const entry = this.outbound.get(id);
        if (!entry)
          return;
        this.outbound.delete(id);
        clearTimeout(entry.timer);
        this.bufferedBytes -= entry.reserved;
        return entry;
      }
      failOutbound(socket, id, error, cancel) {
        const entry = this.removeOutbound(id);
        if (!entry)
          return;
        entry.reject(error);
        if (cancel && entry.sent) {
          setImmediate(() => {
            if (this.activeSocket === socket && !socket.destroyed) {
              this.control(socket, { type: exports2.FrameType.STREAM_END, streamId: id, meta: { cancelled: true } });
            }
          });
        }
      }
      abortInbound(id, error) {
        var _a, _b;
        const call = this.inbound.get(id);
        if (!call)
          return;
        (_a = call.upload) === null || _a === void 0 ? void 0 : _a.finish(error);
        call.controller.abort();
        (_b = call.wakeCredit) === null || _b === void 0 ? void 0 : _b.call(call);
        this.finishInbound(id, call);
      }
      finishInbound(id, call) {
        if (this.inbound.get(id) !== call)
          return;
        this.inbound.delete(id);
        clearTimeout(call.timer);
        this.bufferedBytes -= call.reserved;
      }
      reserve(bytes) {
        if (this.bufferedBytes + bytes > BUFFER_BUDGET)
          throw limitError();
        this.bufferedBytes += bytes;
      }
      writer(socket) {
        const writer = this.sockets.get(socket);
        if (!writer)
          throw new IpcError("IPC_CLOSED", "IPC connection closed");
        return writer;
      }
      async send(socket, frame, live, credit) {
        const bytes = encodeFrame(frame);
        if (credit && this.windowNegotiated) {
          const cost = frameCost(bytes.length);
          if (cost > exports2.STREAM_WINDOW_BYTES)
            throw limitError();
          while (live() && credit.credit < cost) {
            await new Promise((resolve) => {
              credit.wakeCredit = resolve;
            });
            credit.wakeCredit = void 0;
          }
          if (!live())
            throw new IpcError("IPC_CANCELLED", "IPC stream cancelled");
          credit.credit -= cost;
        }
        await this.writer(socket).send(bytes, frame.type === exports2.FrameType.STREAM_DATA, live);
      }
      control(socket, frame) {
        if (socket.destroyed || this.activeSocket !== socket)
          return;
        try {
          this.writer(socket).immediate(encodeFrame(frame));
        } catch (error) {
          socket.destroy(error);
        }
      }
      replyError(socket, id, error) {
        this.control(socket, { type: exports2.FrameType.ERR, streamId: id, meta: {
          code: errorCode(error).slice(0, 128),
          message: errorMessage(error).slice(0, 2e3)
        } });
      }
    };
    exports2.PluginIpcServer = PluginIpcServer;
    function raceWithAbort(promise, signal) {
      if (signal.aborted) {
        return Promise.resolve({ aborted: true });
      }
      return new Promise((resolve, reject) => {
        const onAbort = () => {
          resolve({ aborted: true });
        };
        signal.addEventListener("abort", onAbort, { once: true });
        promise.then((value) => {
          signal.removeEventListener("abort", onAbort);
          resolve({ aborted: false, value });
        }, (error) => {
          signal.removeEventListener("abort", onAbort);
          if (signal.aborted)
            resolve({ aborted: true });
          else
            reject(error);
        });
      });
    }
    function defaultMergePayload(previous, incoming) {
      if (typeof previous === "string" && typeof incoming === "string") {
        return previous + incoming;
      }
      if (isPlainObject(previous) && isPlainObject(incoming)) {
        for (const field of TEXT_MERGE_FIELDS) {
          const prevVal = previous[field];
          const nextVal = incoming[field];
          if (typeof prevVal === "string" && typeof nextVal === "string") {
            return { ...previous, ...incoming, [field]: prevVal + nextVal };
          }
        }
        return { ...previous, ...incoming };
      }
      return incoming;
    }
    var CoalescedEventSender = class {
      constructor(options) {
        var _a, _b;
        this.buffer = /* @__PURE__ */ new Map();
        this.windowMs = (_a = options.windowMs) !== null && _a !== void 0 ? _a : 16;
        this.send = options.send;
        this.merge = (_b = options.merge) !== null && _b !== void 0 ? _b : ((prev, next) => defaultMergePayload(prev, next));
      }
      get pendingSize() {
        return this.buffer.size;
      }
      push(name, payload, keyOrOptions) {
        var _a, _b;
        const key = typeof keyOrOptions === "string" ? keyOrOptions : keyOrOptions === null || keyOrOptions === void 0 ? void 0 : keyOrOptions.key;
        const rawPayload = typeof keyOrOptions === "object" && keyOrOptions !== null ? keyOrOptions.rawPayload : void 0;
        if (!key || rawPayload !== void 0 || this.windowMs <= 0) {
          this.flush();
          this.send(name, payload, rawPayload);
          return;
        }
        const existing = this.buffer.get(key);
        if (existing) {
          if (existing.name !== name) {
            this.flush(key);
            this.buffer.set(key, { name, payload });
          } else {
            existing.payload = this.merge(existing.payload, payload, key);
          }
        } else {
          this.buffer.set(key, { name, payload });
        }
        if (!this.timer) {
          this.timer = setTimeout(() => {
            this.timer = void 0;
            this.flush();
          }, this.windowMs);
          (_b = (_a = this.timer).unref) === null || _b === void 0 ? void 0 : _b.call(_a);
        }
      }
      flush(key) {
        if (key !== void 0) {
          const entry = this.buffer.get(key);
          if (!entry)
            return;
          this.buffer.delete(key);
          if (this.buffer.size === 0 && this.timer) {
            clearTimeout(this.timer);
            this.timer = void 0;
          }
          this.send(entry.name, entry.payload);
          return;
        }
        if (this.timer) {
          clearTimeout(this.timer);
          this.timer = void 0;
        }
        if (this.buffer.size === 0)
          return;
        const entries = Array.from(this.buffer.values());
        this.buffer.clear();
        for (const entry of entries) {
          this.send(entry.name, entry.payload);
        }
      }
      dispose(flushRemaining = true) {
        if (flushRemaining) {
          this.flush();
        } else {
          if (this.timer) {
            clearTimeout(this.timer);
            this.timer = void 0;
          }
          this.buffer.clear();
        }
      }
    };
    exports2.CoalescedEventSender = CoalescedEventSender;
  }
});

// node_modules/@jieapi/plugin-sdk/dist/index.js
var require_dist = __commonJS({
  "node_modules/@jieapi/plugin-sdk/dist/index.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.sessions = exports2.workspaces = exports2.permissions = exports2.isBinaryResult = exports2.isAsyncIterable = exports2.encodeFrame = exports2.binaryResult = exports2.PluginIpcServer = exports2.MAX_PAYLOAD_BYTES = exports2.MAX_META_BYTES = exports2.IpcError = exports2.IPC_VERSION = exports2.IPC_MAGIC = exports2.IPC_HEADER_BYTES = exports2.FrameType = exports2.FrameDecoder = exports2.DEFAULT_CHUNK_BYTES = exports2.CoalescedEventSender = void 0;
    exports2.toolDelegate = toolDelegate;
    exports2.hostCall = hostCall8;
    exports2.emit = emit3;
    exports2.emitWorkflowEvent = emitWorkflowEvent;
    exports2.createEventCoalescer = createEventCoalescer;
    exports2.log = log;
    exports2.definePlugin = definePlugin2;
    var readline_1 = require("readline");
    var ipc_js_1 = require_ipc();
    var ipc_js_2 = require_ipc();
    Object.defineProperty(exports2, "CoalescedEventSender", { enumerable: true, get: function() {
      return ipc_js_2.CoalescedEventSender;
    } });
    Object.defineProperty(exports2, "DEFAULT_CHUNK_BYTES", { enumerable: true, get: function() {
      return ipc_js_2.DEFAULT_CHUNK_BYTES;
    } });
    Object.defineProperty(exports2, "FrameDecoder", { enumerable: true, get: function() {
      return ipc_js_2.FrameDecoder;
    } });
    Object.defineProperty(exports2, "FrameType", { enumerable: true, get: function() {
      return ipc_js_2.FrameType;
    } });
    Object.defineProperty(exports2, "IPC_HEADER_BYTES", { enumerable: true, get: function() {
      return ipc_js_2.IPC_HEADER_BYTES;
    } });
    Object.defineProperty(exports2, "IPC_MAGIC", { enumerable: true, get: function() {
      return ipc_js_2.IPC_MAGIC;
    } });
    Object.defineProperty(exports2, "IPC_VERSION", { enumerable: true, get: function() {
      return ipc_js_2.IPC_VERSION;
    } });
    Object.defineProperty(exports2, "IpcError", { enumerable: true, get: function() {
      return ipc_js_2.IpcError;
    } });
    Object.defineProperty(exports2, "MAX_META_BYTES", { enumerable: true, get: function() {
      return ipc_js_2.MAX_META_BYTES;
    } });
    Object.defineProperty(exports2, "MAX_PAYLOAD_BYTES", { enumerable: true, get: function() {
      return ipc_js_2.MAX_PAYLOAD_BYTES;
    } });
    Object.defineProperty(exports2, "PluginIpcServer", { enumerable: true, get: function() {
      return ipc_js_2.PluginIpcServer;
    } });
    Object.defineProperty(exports2, "binaryResult", { enumerable: true, get: function() {
      return ipc_js_2.binaryResult;
    } });
    Object.defineProperty(exports2, "encodeFrame", { enumerable: true, get: function() {
      return ipc_js_2.encodeFrame;
    } });
    Object.defineProperty(exports2, "isAsyncIterable", { enumerable: true, get: function() {
      return ipc_js_2.isAsyncIterable;
    } });
    Object.defineProperty(exports2, "isBinaryResult", { enumerable: true, get: function() {
      return ipc_js_2.isBinaryResult;
    } });
    exports2.permissions = {
      request: (options) => hostCall8("host.permissions.request", options),
      cancel: (requestId) => hostCall8("host.permissions.cancel", { requestId })
    };
    exports2.workspaces = {
      upsert: (backendId, workspaceList) => hostCall8("host.workspaces.upsert", { backendId, workspaces: workspaceList }),
      remove: (backendId, workspaceIds) => hostCall8("host.workspaces.remove", { backendId, workspaceIds }),
      set: (backendId, workspaceList) => hostCall8("host.workspaces.set", { backendId, workspaces: workspaceList })
    };
    exports2.sessions = {
      upsert: (sourceId, sessionList) => hostCall8("host.sessions.upsert", { sourceId, sessions: sessionList }),
      remove: (sourceId, sessionIds) => hostCall8("host.sessions.remove", { sourceId, sessionIds }),
      replaceAll: (sourceId, sessionList) => hostCall8("host.sessions.replaceAll", { sourceId, sessions: sessionList }),
      setLoading: (sourceId, loading) => hostCall8("host.sessions.setLoading", { sourceId, loading }),
      setError: (sourceId, error) => hostCall8("host.sessions.setError", error === void 0 ? { sourceId } : { sourceId, error }),
      setThinking: (sourceId, sessionId, visible, text) => hostCall8("host.sessions.setThinking", text === void 0 ? { sourceId, sessionId, visible } : { sourceId, sessionId, visible, text })
    };
    function toolDelegate(execute) {
      const executions = /* @__PURE__ */ new Map();
      const retired = /* @__PURE__ */ new Map();
      function retire(id) {
        retired.set(id, Date.now() + 31 * 6e4);
      }
      function release(id, execution) {
        executions.delete(id);
        retire(id);
        clearTimeout(execution.timer);
        execution.controller.abort();
        void execution.iterator.return(null).catch(() => void 0);
      }
      return async (args) => {
        var _a, _b;
        const { executionId, runId, callId, toolName, operation } = args;
        if (typeof executionId !== "string" || !executionId || typeof runId !== "string" || typeof callId !== "string" || typeof toolName !== "string") {
          throw new Error("Invalid tool delegation identity");
        }
        let execution = executions.get(executionId);
        if (operation === "start") {
          const now = Date.now();
          for (const [id, until] of retired) {
            if (until <= now)
              retired.delete(id);
          }
          if (execution || retired.has(executionId))
            throw new Error("Duplicate tool delegation");
          if (retired.size >= 4096)
            throw new Error("Too many recent tool delegations");
          if (executions.size >= 64)
            throw new Error("Too many tool delegations");
          if (!args.arguments || typeof args.arguments !== "object" || Array.isArray(args.arguments)) {
            throw new Error("Invalid tool delegation arguments");
          }
          const controller = new AbortController();
          execution = {
            controller,
            iterator: execute({
              executionId,
              runId,
              callId,
              toolName,
              arguments: args.arguments,
              signal: controller.signal
            }),
            reading: false,
            timer: setTimeout(() => {
              const current = executions.get(executionId);
              if (current)
                release(executionId, current);
            }, 31 * 6e4),
            runId,
            callId,
            toolName
          };
          execution.timer.unref();
          executions.set(executionId, execution);
        }
        if (!execution || execution.runId !== runId || execution.callId !== callId || execution.toolName !== toolName) {
          throw new Error("Unknown tool delegation");
        }
        if (operation === "cancel") {
          release(executionId, execution);
          return { executionId, type: "completed", data: null };
        }
        if (operation !== "start" && operation !== "next")
          throw new Error("Invalid delegation operation");
        if (execution.reading)
          throw new Error("Concurrent delegation read");
        execution.reading = true;
        let timer;
        try {
          (_a = execution.pending) !== null && _a !== void 0 ? _a : execution.pending = Promise.resolve().then(() => {
            if (execution.controller.signal.aborted)
              throw new Error("Tool delegation cancelled");
            return execution.iterator.next();
          });
          const result = await Promise.race([
            execution.pending,
            new Promise((resolve) => {
              timer = setTimeout(() => resolve(null), 25e3);
            })
          ]);
          if (execution.controller.signal.aborted)
            throw new Error("Tool delegation cancelled");
          if (result === null)
            return { executionId, type: "pending" };
          execution.pending = void 0;
          if (result.done) {
            executions.delete(executionId);
            retire(executionId);
            clearTimeout(execution.timer);
            return { executionId, type: "completed", data: (_b = result.value) !== null && _b !== void 0 ? _b : null };
          }
          if (typeof result.value !== "string" || result.value.length > 64 * 1024) {
            throw new Error("Invalid delegation progress");
          }
          return { executionId, type: "progress", chunk: result.value };
        } catch (error) {
          release(executionId, execution);
          return { executionId, type: "error", message: errorMessage(error) };
        } finally {
          if (timer)
            clearTimeout(timer);
          execution.reading = false;
        }
      };
    }
    var SUPPORTED_METHODS = /* @__PURE__ */ new Set([
      "tool.invoke",
      "hook.invoke",
      "ui.invoke",
      "backend.invoke",
      "workflow.invoke",
      "sessions.invoke"
    ]);
    var pending = /* @__PURE__ */ new Map();
    var hostSeq = 0;
    var started = false;
    var ipcServer = null;
    function send(message) {
      process.stdout.write(JSON.stringify(message) + "\n");
    }
    function errorMessage(error) {
      return String((error === null || error === void 0 ? void 0 : error.message) || error);
    }
    function errorCode(error) {
      const code = error === null || error === void 0 ? void 0 : error.code;
      return typeof code === "string" && code ? code : "PLUGIN_ERROR";
    }
    function hostCall8(method, ...args) {
      const params = args[0];
      if (ipcServer && ipcServer.isReady) {
        return ipcServer.sendRequest(method, params !== null && params !== void 0 ? params : {});
      }
      const id = "host-" + ++hostSeq;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        send({ jsonrpc: "2.0", id, method, params: params !== null && params !== void 0 ? params : {} });
      });
    }
    function emit3(name, payload = null, rawPayload) {
      if (ipcServer && ipcServer.isReady) {
        ipcServer.sendEvent(name, payload, rawPayload);
        return;
      }
      send({ jsonrpc: "2.0", method: "plugin.event", params: { name, payload } });
    }
    function emitWorkflowEvent(turnId, event) {
      emit3("workflow.event", { turnId, ...event });
    }
    function createEventCoalescer(options) {
      var _a;
      return new ipc_js_1.CoalescedEventSender({
        windowMs: options === null || options === void 0 ? void 0 : options.windowMs,
        merge: options === null || options === void 0 ? void 0 : options.merge,
        send: (_a = options === null || options === void 0 ? void 0 : options.send) !== null && _a !== void 0 ? _a : ((name, payload, rawPayload) => emit3(name, payload, rawPayload))
      });
    }
    function log(message) {
      process.stderr.write("[plugin] " + message + "\n");
    }
    function resolveHandlerInvocation(method, params, handlers2) {
      if (typeof params.handler === "string") {
        const handler = handlers2[params.handler];
        if (typeof handler !== "function") {
          const err2 = new Error(params.handler);
          err2.code = "HANDLER_NOT_FOUND";
          throw err2;
        }
        const args = params.args && typeof params.args === "object" && !Array.isArray(params.args) ? params.args : {};
        return { handler, args };
      }
      if (SUPPORTED_METHODS.has(method)) {
        const err2 = new Error("");
        err2.code = "HANDLER_NOT_FOUND";
        throw err2;
      }
      const direct = handlers2[method];
      if (typeof direct === "function") {
        return { handler: direct, args: params };
      }
      const err = new Error(method);
      err.code = "METHOD_UNKNOWN";
      throw err;
    }
    function handleRequest(id, method, params, handlers2) {
      let invocation;
      try {
        invocation = resolveHandlerInvocation(method, params, handlers2);
      } catch (error) {
        send({
          jsonrpc: "2.0",
          id,
          error: {
            code: errorCode(error),
            message: error instanceof Error ? error.message : errorMessage(error)
          }
        });
        return;
      }
      Promise.resolve().then(() => invocation.handler(invocation.args)).then(async (result) => {
        if (method === "workflow.invoke" && (0, ipc_js_1.isAsyncIterable)(result)) {
          const turnId = typeof invocation.args.turnId === "string" ? invocation.args.turnId : "";
          const iterator = result[Symbol.asyncIterator]();
          while (true) {
            const step2 = await iterator.next();
            if (step2.done) {
              send({
                jsonrpc: "2.0",
                id,
                result: step2.value === void 0 ? null : step2.value
              });
              return;
            }
            const item = step2.value;
            if (item !== null && typeof item === "object" && !Array.isArray(item)) {
              emitWorkflowEvent(turnId, item);
            }
          }
        }
        send({ jsonrpc: "2.0", id, result: result === void 0 ? null : result });
      }).catch((error) => send({
        jsonrpc: "2.0",
        id,
        error: { code: errorCode(error), message: errorMessage(error) }
      }));
    }
    function handleResponse(message) {
      const id = String(message.id);
      const waiter = pending.get(id);
      if (!waiter)
        return;
      pending.delete(id);
      if (message.error) {
        const error = new Error(message.error.message || "host error");
        error.code = message.error.code || "HOST_ERROR";
        waiter.reject(error);
      } else {
        waiter.resolve(message.result === void 0 ? null : message.result);
      }
    }
    function definePlugin2(definition) {
      if (started)
        throw new Error("definePlugin \u53EA\u80FD\u8C03\u7528\u4E00\u6B21");
      started = true;
      const handlers2 = definition.handlers;
      const socketPath = process.env.AICODE_IPC_SOCKET;
      const token = process.env.AICODE_IPC_TOKEN;
      if (socketPath && token) {
        const server = new ipc_js_1.PluginIpcServer({
          socketPath,
          token,
          onRequest: (method, params, context) => {
            const invocation = resolveHandlerInvocation(method, params, handlers2);
            return invocation.handler(invocation.args, context);
          },
          onError: (error) => log("IPC \u9519\u8BEF: " + errorMessage(error))
        });
        ipcServer = server;
        void server.start().then(() => {
          if (ipcServer !== server)
            return;
          send({ jsonrpc: "2.0", method: "ipc.ready", params: { socket: socketPath } });
        }).catch((error) => {
          if (ipcServer === server)
            ipcServer = null;
          log("IPC \u542F\u52A8\u5931\u8D25: " + errorMessage(error));
        });
      }
      const rl = (0, readline_1.createInterface)({ input: process.stdin });
      rl.on("line", (line) => {
        var _a;
        if (!line.trim())
          return;
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          return;
        }
        if (message.method && message.id !== void 0) {
          handleRequest(message.id, message.method, (_a = message.params) !== null && _a !== void 0 ? _a : {}, handlers2);
        } else if (message.method) {
          return;
        } else if (message.id !== void 0) {
          handleResponse(message);
        }
      });
      rl.on("close", () => {
        if (ipcServer) {
          const server = ipcServer;
          ipcServer = null;
          void server.close().catch(() => void 0);
        }
      });
    }
  }
});

// src/index.ts
var import_plugin_sdk8 = __toESM(require_dist());

// src/handlers/index.ts
var import_plugin_sdk7 = __toESM(require_dist());

// src/runtime/netease.ts
var import_plugin_sdk2 = __toESM(require_dist());

// src/runtime/net.ts
var import_plugin_sdk = __toESM(require_dist());
async function httpRequest(url, options = {}) {
  var _a, _b, _c, _d;
  const result = await (0, import_plugin_sdk.hostCall)("host.http.request", {
    url,
    method: (_a = options.method) != null ? _a : "GET",
    headers: (_b = options.headers) != null ? _b : {},
    ...options.body === void 0 ? {} : { body: options.body },
    timeout: (_c = options.timeout) != null ? _c : 15
  });
  const headers = {};
  for (const [name, value] of Object.entries((_d = result.headers) != null ? _d : {})) {
    headers[name.toLowerCase()] = String(value);
  }
  return { status: result.status, headers, body: result.body };
}
async function requestJson(url, options = {}) {
  var _a;
  const headers = {
    "User-Agent": "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
    Referer: "https://music.163.com/",
    ...(_a = options.headers) != null ? _a : {}
  };
  if (options.cookie) headers.Cookie = options.cookie;
  const response = await httpRequest(url, { headers });
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`HTTP ${response.status}`);
  }
  if (typeof response.body !== "string" || !response.body.trim()) {
    throw new Error("\u63A5\u53E3\u8FD4\u56DE\u4E3A\u7A7A");
  }
  try {
    return JSON.parse(response.body);
  } catch {
    throw new Error("\u63A5\u53E3\u8FD4\u56DE\u4E0D\u662F\u6709\u6548 JSON");
  }
}

// src/runtime/netease.ts
var BASE = "https://music.163.com";
var API = `${BASE}/api`;
var UA = "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";
function normalizeCover(url) {
  if (!url) return "";
  return url.replace(/^http:\/\//, "https://") + (url.includes("?") ? "&" : "?") + "param=300y300";
}
function resolveCover(raw) {
  var _a, _b, _c;
  const album = (_a = raw.al) != null ? _a : raw.album;
  const direct = (_c = album == null ? void 0 : album.picUrl) != null ? _c : (_b = raw.album) == null ? void 0 : _b.blurPicUrl;
  return direct ? normalizeCover(direct) : "";
}
function toTrack(raw) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i;
  const artists = (_b = (_a = raw.ar) != null ? _a : raw.artists) != null ? _b : [];
  const album = (_c = raw.al) != null ? _c : raw.album;
  return {
    id: raw.id,
    name: (_d = raw.name) != null ? _d : "",
    artist: artists.map((item) => item.name).join(" / "),
    album: (_e = album == null ? void 0 : album.name) != null ? _e : "",
    duration: Math.round(((_g = (_f = raw.dt) != null ? _f : raw.duration) != null ? _g : 0) / 1e3),
    cover: resolveCover(raw),
    fee: (_h = raw.fee) != null ? _h : 0,
    artistIds: artists.map((item) => item.id),
    albumId: (_i = album == null ? void 0 : album.id) != null ? _i : 0
  };
}
async function searchSongs(keyword, limit = 30, offset = 0) {
  var _a, _b;
  const url = `${API}/search/get/web?s=${encodeURIComponent(keyword)}&type=1&limit=${limit}&offset=${offset}`;
  const data = await requestJson(url);
  const tracks = ((_b = (_a = data.result) == null ? void 0 : _a.songs) != null ? _b : []).map(toTrack);
  return enrichCovers(tracks);
}
async function enrichCovers(tracks) {
  var _a;
  const missing = tracks.filter((item) => !item.cover).map((item) => item.id);
  if (missing.length === 0) return tracks;
  try {
    const url = `${API}/song/detail/?ids=${encodeURIComponent(JSON.stringify(missing.slice(0, 100)))}`;
    const data = await requestJson(url);
    const covers = /* @__PURE__ */ new Map();
    for (const raw of (_a = data.songs) != null ? _a : []) {
      const cover = resolveCover(raw);
      if (cover) covers.set(raw.id, cover);
    }
    return tracks.map((item) => {
      var _a2;
      return item.cover ? item : { ...item, cover: (_a2 = covers.get(item.id)) != null ? _a2 : "" };
    });
  } catch {
    return tracks;
  }
}
async function searchPlaylists(keyword, limit = 20) {
  var _a, _b;
  const url = `${API}/search/get/web?s=${encodeURIComponent(keyword)}&type=1000&limit=${limit}`;
  const data = await requestJson(url);
  return ((_b = (_a = data.result) == null ? void 0 : _a.playlists) != null ? _b : []).map((item) => {
    var _a2, _b2, _c;
    return {
      id: item.id,
      name: item.name,
      cover: normalizeCover(item.coverImgUrl),
      trackCount: (_a2 = item.trackCount) != null ? _a2 : 0,
      creator: (_c = (_b2 = item.creator) == null ? void 0 : _b2.nickname) != null ? _c : ""
    };
  });
}
async function searchArtists(keyword, limit = 20) {
  var _a, _b;
  const url = `${API}/search/get/web?s=${encodeURIComponent(keyword)}&type=100&limit=${limit}`;
  const data = await requestJson(url);
  return ((_b = (_a = data.result) == null ? void 0 : _a.artists) != null ? _b : []).map((item) => {
    var _a2;
    return {
      id: item.id,
      name: item.name,
      cover: normalizeCover(item.picUrl),
      albumSize: (_a2 = item.albumSize) != null ? _a2 : 0
    };
  });
}
async function searchSuggest(keyword) {
  var _a, _b, _c, _d, _e, _f, _g, _h;
  const url = `${API}/search/suggest/web?limit=8&s=${encodeURIComponent(keyword)}`;
  const data = await requestJson(url);
  const words = [
    ...((_b = (_a = data.result) == null ? void 0 : _a.songs) != null ? _b : []).map((item) => item.name),
    ...((_d = (_c = data.result) == null ? void 0 : _c.artists) != null ? _d : []).map((item) => item.name),
    ...((_f = (_e = data.result) == null ? void 0 : _e.albums) != null ? _f : []).map((item) => item.name),
    ...((_h = (_g = data.result) == null ? void 0 : _g.playlists) != null ? _h : []).map((item) => item.name)
  ];
  return Array.from(new Set(words.filter(Boolean))).slice(0, 8);
}
async function songDetail(ids) {
  var _a;
  if (ids.length === 0) return [];
  const c = JSON.stringify(ids.map((id) => ({ id })));
  const url = `${API}/v3/song/detail?c=${encodeURIComponent(c)}`;
  const data = await requestJson(url);
  return ((_a = data.songs) != null ? _a : []).map(toTrack);
}
async function playlistDetail(id) {
  var _a, _b, _c, _d, _e, _f;
  const url = `${API}/v6/playlist/detail?id=${id}&n=1000&s=0`;
  const data = await requestJson(url);
  const playlist = data.playlist;
  if (!playlist) throw new Error("\u6B4C\u5355\u4E0D\u5B58\u5728\u6216\u5DF2\u4E0B\u67B6");
  return {
    playlist: {
      id: playlist.id,
      name: playlist.name,
      cover: normalizeCover(playlist.coverImgUrl),
      trackCount: (_c = (_b = playlist.trackCount) != null ? _b : (_a = playlist.tracks) == null ? void 0 : _a.length) != null ? _c : 0,
      creator: (_e = (_d = playlist.creator) == null ? void 0 : _d.nickname) != null ? _e : ""
    },
    tracks: ((_f = playlist.tracks) != null ? _f : []).map(toTrack)
  };
}
async function albumDetail(id) {
  var _a, _b, _c, _d, _e, _f;
  const url = `${API}/v1/album/${id}`;
  const data = await requestJson(url);
  const album = data.album;
  if (!album) throw new Error("\u4E13\u8F91\u4E0D\u5B58\u5728");
  return {
    album: {
      id: album.id,
      name: album.name,
      cover: normalizeCover(album.picUrl),
      trackCount: (_c = (_b = album.size) != null ? _b : (_a = data.songs) == null ? void 0 : _a.length) != null ? _c : 0,
      creator: (_e = (_d = album.artist) == null ? void 0 : _d.name) != null ? _e : ""
    },
    tracks: ((_f = data.songs) != null ? _f : []).map(toTrack)
  };
}
async function artistTopSongs(id) {
  var _a;
  const url = `${API}/v1/artist/songs?id=${id}&offset=0&limit=50`;
  const data = await requestJson(url);
  return ((_a = data.songs) != null ? _a : []).map(toTrack);
}
async function artistAlbums(id) {
  var _a;
  const url = `${API}/artist/albums/${id}?limit=50&offset=0`;
  const data = await requestJson(url);
  return ((_a = data.hotAlbums) != null ? _a : []).map((item) => {
    var _a2;
    return {
      id: item.id,
      name: item.name,
      cover: normalizeCover(item.picUrl),
      trackCount: (_a2 = item.size) != null ? _a2 : 0,
      creator: ""
    };
  });
}
async function lyric(id) {
  var _a, _b, _c, _d;
  const url = `${API}/song/lyric?id=${id}&lv=-1&kv=-1&tv=-1`;
  const data = await requestJson(url);
  return {
    lyric: (_b = (_a = data.lrc) == null ? void 0 : _a.lyric) != null ? _b : "",
    translation: (_d = (_c = data.tlyric) == null ? void 0 : _c.lyric) != null ? _d : ""
  };
}
async function comments(songId, offset = 0, limit = 20) {
  var _a, _b, _c, _d, _e, _f, _g, _h;
  const url = `${API}/v1/resource/comments/R_SO_4_${songId}?limit=${limit}&offset=${offset}`;
  const data = await requestJson(url);
  const raw = [...(_a = data.hotComments) != null ? _a : [], ...(_b = data.comments) != null ? _b : []];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const item of raw) {
    if (seen.has(item.commentId)) continue;
    seen.add(item.commentId);
    result.push({
      id: item.commentId,
      user: (_d = (_c = item.user) == null ? void 0 : _c.nickname) != null ? _d : "\u533F\u540D\u7528\u6237",
      avatar: normalizeCover((_e = item.user) == null ? void 0 : _e.avatarUrl),
      content: (_f = item.content) != null ? _f : "",
      liked: (_g = item.likedCount) != null ? _g : 0,
      time: (_h = item.time) != null ? _h : 0
    });
  }
  return result.slice(0, limit);
}
async function topLists() {
  var _a;
  const data = await requestJson(`${API}/toplist`);
  return ((_a = data.list) != null ? _a : []).map((item) => ({ id: item.id, name: item.name }));
}
async function hotSearch() {
  var _a;
  const url = `${API}/search/hot/detail`;
  const data = await requestJson(url);
  return ((_a = data.data) != null ? _a : []).map((item) => {
    var _a2;
    return (_a2 = item.searchWord) != null ? _a2 : "";
  }).filter(Boolean);
}
async function recommendPlaylists(limit = 12) {
  var _a;
  const url = `${API}/personalized/playlist?limit=${limit}`;
  const data = await requestJson(url);
  return ((_a = data.result) != null ? _a : []).map((item) => {
    var _a2, _b;
    return {
      id: item.id,
      name: item.name,
      cover: normalizeCover(item.picUrl),
      trackCount: (_a2 = item.trackCount) != null ? _a2 : 0,
      creator: (_b = item.copywriter) != null ? _b : ""
    };
  });
}
async function similarSongs(id) {
  var _a;
  const data = await requestJson(
    `${API}/discovery/simiSong?limit=30&songid=${id}`
  );
  return ((_a = data.songs) != null ? _a : []).map(toTrack);
}
async function similarPlaylists(id) {
  var _a;
  const data = await requestJson(`${API}/discovery/simiPlaylist?limit=6&songid=${id}`);
  return ((_a = data.playlists) != null ? _a : []).map((item) => {
    var _a2, _b, _c;
    return {
      id: item.id,
      name: item.name,
      cover: normalizeCover(item.coverImgUrl),
      trackCount: (_a2 = item.trackCount) != null ? _a2 : 0,
      creator: (_c = (_b = item.creator) == null ? void 0 : _b.nickname) != null ? _c : ""
    };
  });
}
async function resolvePlayUrl(id, cookie, level = "exhigh") {
  var _a, _b;
  if (cookie) {
    const br = level === "standard" ? 128e3 : level === "higher" ? 192e3 : 32e4;
    const url = `${API}/song/enhance/player/url?ids=%5B${id}%5D&br=${br}`;
    try {
      const data = await requestJson(url, { headers: { Cookie: `os=pc; appver=8.9.70; ${cookie}` } });
      const direct = (_b = (_a = data.data) == null ? void 0 : _a[0]) == null ? void 0 : _b.url;
      if (direct) return { url: upgradeToHttps(direct), free: false };
    } catch {
    }
  }
  const response = await httpRequest(`${BASE}/song/media/outer/url?id=${id}.mp3`, {
    headers: {
      "User-Agent": UA,
      Referer: `${BASE}/`,
      ...cookie ? { Cookie: cookie } : {}
    }
  });
  const location = response.headers.location;
  if (response.status >= 300 && response.status < 400 && location) {
    if (/\/404(?:\?|$)/.test(location) || !/\/\/[^/]+\//.test(location)) {
      throw new Error("\u8BE5\u66F2\u76EE\u9700\u8981 VIP \u6216\u5DF2\u4E0B\u67B6\uFF0C\u626B\u7801\u767B\u5F55\u540E\u53EF\u5C1D\u8BD5\u64AD\u653E");
    }
    return { url: upgradeToHttps(location), free: true };
  }
  throw new Error("\u8BE5\u66F2\u76EE\u9700\u8981 VIP \u6216\u5DF2\u4E0B\u67B6\uFF0C\u626B\u7801\u767B\u5F55\u540E\u53EF\u5C1D\u8BD5\u64AD\u653E");
}
function upgradeToHttps(url) {
  if (url.startsWith("http://")) return "https://" + url.slice("http://".length);
  return url;
}
async function accountInfo(cookie) {
  var _a, _b, _c, _d, _e;
  const data = await requestJson(`${API}/nuser/account/get`, { cookie });
  return {
    ok: Boolean((_a = data.account) == null ? void 0 : _a.id),
    nickname: (_c = (_b = data.profile) == null ? void 0 : _b.nickname) != null ? _c : "",
    userId: (_e = (_d = data.account) == null ? void 0 : _d.id) != null ? _e : 0
  };
}
async function userPlaylists(cookie, userId) {
  var _a;
  const url = `${API}/user/playlist?uid=${userId}&limit=100&offset=0`;
  const data = await requestJson(url, { cookie });
  return ((_a = data.playlist) != null ? _a : []).map((item) => {
    var _a2, _b, _c;
    return {
      id: item.id,
      name: item.name,
      cover: normalizeCover(item.coverImgUrl),
      trackCount: (_a2 = item.trackCount) != null ? _a2 : 0,
      creator: (_c = (_b = item.creator) == null ? void 0 : _b.nickname) != null ? _c : ""
    };
  });
}
async function dailyRecommend(cookie) {
  var _a, _b;
  const data = await requestJson(
    `${API}/discovery/recommend/songs`,
    { cookie }
  );
  return ((_b = (_a = data.data) == null ? void 0 : _a.dailySongs) != null ? _b : []).map(toTrack);
}
async function qrUnikey() {
  const data = await requestJson(
    `${API}/login/qrcode/unikey?type=1`
  );
  if (!data.unikey) throw new Error("\u83B7\u53D6\u767B\u5F55\u4E8C\u7EF4\u7801\u5931\u8D25");
  return { key: data.unikey, url: `${BASE}/login?codekey=${data.unikey}` };
}
async function qrCheck(key) {
  var _a, _b, _c;
  const url = `${API}/login/qrcode/client/login?key=${encodeURIComponent(key)}&type=1`;
  const response = await httpRequest(url, {
    headers: { "User-Agent": UA, Referer: `${BASE}/` }
  });
  let body = {};
  try {
    body = JSON.parse(response.body);
  } catch {
    throw new Error("\u767B\u5F55\u72B6\u6001\u89E3\u6790\u5931\u8D25");
  }
  const code = (_a = body.code) != null ? _a : 0;
  const state2 = {
    code,
    message: (_b = body.message) != null ? _b : code === 803 ? "\u767B\u5F55\u6210\u529F" : code === 802 ? "\u5DF2\u626B\u7801\uFF0C\u8BF7\u5728\u624B\u673A\u4E0A\u786E\u8BA4" : code === 800 ? "\u4E8C\u7EF4\u7801\u5DF2\u8FC7\u671F" : "\u7B49\u5F85\u626B\u7801"
  };
  if (code === 803) {
    const cookie = collectCookies(response.headers);
    if (!cookie.includes("MUSIC_U=")) throw new Error("\u767B\u5F55\u6210\u529F\u4F46\u672A\u62FF\u5230\u51ED\u636E\uFF0C\u8BF7\u91CD\u8BD5");
    state2.cookie = cookie;
    state2.nickname = (_c = body.nickname) != null ? _c : "";
  }
  return state2;
}
function collectCookies(headers) {
  var _a, _b;
  const raw = (_a = headers["set-cookie"]) != null ? _a : "";
  if (!raw) return "";
  const wanted = /* @__PURE__ */ new Set(["MUSIC_U", "MUSIC_A", "__csrf", "NMTID", "__remember_me"]);
  const parts = [];
  for (const chunk of raw.split(/,(?=\s*[A-Za-z_][A-Za-z0-9_-]*=)/)) {
    const pair = chunk.trim().split(";")[0];
    const name = (_b = pair.split("=")[0]) == null ? void 0 : _b.trim();
    if (!name || !wanted.has(name)) continue;
    parts.push(pair);
  }
  return parts.join("; ");
}
async function saveCookie(cookie) {
  if (cookie) {
    await (0, import_plugin_sdk2.hostCall)("host.secrets.set", { key: "netease_cookie", value: cookie });
  } else {
    await (0, import_plugin_sdk2.hostCall)("host.secrets.delete", { key: "netease_cookie" }).catch(() => void 0);
  }
}
async function loadCookie() {
  var _a;
  try {
    const result = await (0, import_plugin_sdk2.hostCall)("host.secrets.get", { key: "netease_cookie" });
    return (_a = result.value) != null ? _a : "";
  } catch {
    return "";
  }
}

// src/runtime/library.ts
var import_plugin_sdk3 = __toESM(require_dist());
var LIBRARY_PATH = "data://library.json";
var MAX_HISTORY = 200;
var MAX_SEARCHES = 20;
function emptyLibrary() {
  return {
    favorites: [],
    playlists: [],
    history: [],
    recentSearches: [],
    savedPlaylists: [],
    savedAlbums: [],
    savedArtists: []
  };
}
async function readLibrary() {
  var _a, _b, _c, _d, _e, _f, _g;
  try {
    const file = await (0, import_plugin_sdk3.hostCall)("host.fs.read", { path: LIBRARY_PATH });
    const parsed = JSON.parse(file.content);
    return {
      favorites: (_a = parsed.favorites) != null ? _a : [],
      playlists: (_b = parsed.playlists) != null ? _b : [],
      history: (_c = parsed.history) != null ? _c : [],
      recentSearches: (_d = parsed.recentSearches) != null ? _d : [],
      savedPlaylists: (_e = parsed.savedPlaylists) != null ? _e : [],
      savedAlbums: (_f = parsed.savedAlbums) != null ? _f : [],
      savedArtists: (_g = parsed.savedArtists) != null ? _g : []
    };
  } catch {
    return emptyLibrary();
  }
}
async function writeLibrary(state2) {
  await (0, import_plugin_sdk3.hostCall)("host.fs.write", {
    path: LIBRARY_PATH,
    content: JSON.stringify(state2)
  });
}
async function toggleFavorite(track) {
  const state2 = await readLibrary();
  const index = state2.favorites.findIndex((item) => item.id === track.id);
  if (index >= 0) {
    state2.favorites.splice(index, 1);
  } else {
    state2.favorites.unshift(track);
  }
  await writeLibrary(state2);
  return { favorite: index < 0, total: state2.favorites.length };
}
async function recordPlay(track) {
  const state2 = await readLibrary();
  state2.history = [
    { track, playedAt: Date.now() },
    ...state2.history.filter((item) => item.track.id !== track.id)
  ].slice(0, MAX_HISTORY);
  await writeLibrary(state2);
}
async function addRecentSearch(keyword) {
  const trimmed = keyword.trim();
  if (!trimmed) return (await readLibrary()).recentSearches;
  const state2 = await readLibrary();
  state2.recentSearches = [trimmed, ...state2.recentSearches.filter((item) => item !== trimmed)].slice(
    0,
    MAX_SEARCHES
  );
  await writeLibrary(state2);
  return state2.recentSearches;
}
async function clearHistory() {
  const state2 = await readLibrary();
  state2.history = [];
  await writeLibrary(state2);
}
async function createPlaylist(name) {
  const state2 = await readLibrary();
  const playlist = {
    id: `local-${Date.now()}`,
    name: name.trim() || "\u65B0\u5EFA\u6B4C\u5355",
    createdAt: Date.now(),
    tracks: []
  };
  state2.playlists.unshift(playlist);
  await writeLibrary(state2);
  return playlist;
}
async function deletePlaylist(id) {
  const state2 = await readLibrary();
  state2.playlists = state2.playlists.filter((item) => item.id !== id);
  await writeLibrary(state2);
}
async function renamePlaylist(id, name) {
  const state2 = await readLibrary();
  const target = state2.playlists.find((item) => item.id === id);
  if (!target) throw new Error("\u6B4C\u5355\u4E0D\u5B58\u5728");
  target.name = name.trim() || target.name;
  await writeLibrary(state2);
}
async function addTrackToPlaylist(id, track) {
  const state2 = await readLibrary();
  const target = state2.playlists.find((item) => item.id === id);
  if (!target) throw new Error("\u6B4C\u5355\u4E0D\u5B58\u5728");
  if (!target.tracks.some((item) => item.id === track.id)) {
    target.tracks.push(track);
    await writeLibrary(state2);
  }
  return target.tracks.length;
}
async function removeTrackFromPlaylist(id, trackId) {
  const state2 = await readLibrary();
  const target = state2.playlists.find((item) => item.id === id);
  if (!target) throw new Error("\u6B4C\u5355\u4E0D\u5B58\u5728");
  target.tracks = target.tracks.filter((item) => item.id !== trackId);
  await writeLibrary(state2);
  return target.tracks.length;
}
async function savePlaylistRef(playlist) {
  const state2 = await readLibrary();
  if (!state2.savedPlaylists.some((item) => item.id === playlist.id)) {
    state2.savedPlaylists.unshift(playlist);
    await writeLibrary(state2);
  }
}
async function removePlaylistRef(id) {
  const state2 = await readLibrary();
  state2.savedPlaylists = state2.savedPlaylists.filter((item) => item.id !== id);
  await writeLibrary(state2);
}
async function saveAlbumRef(album) {
  const state2 = await readLibrary();
  if (!state2.savedAlbums.some((item) => item.id === album.id)) {
    state2.savedAlbums.unshift(album);
    await writeLibrary(state2);
  }
}
async function removeAlbumRef(id) {
  const state2 = await readLibrary();
  state2.savedAlbums = state2.savedAlbums.filter((item) => item.id !== id);
  await writeLibrary(state2);
}
async function saveArtistRef(artist) {
  const state2 = await readLibrary();
  if (!state2.savedArtists.some((item) => item.id === artist.id)) {
    state2.savedArtists.unshift(artist);
    await writeLibrary(state2);
  }
}
async function removeArtistRef(id) {
  const state2 = await readLibrary();
  state2.savedArtists = state2.savedArtists.filter((item) => item.id !== id);
  await writeLibrary(state2);
}
async function clearRecentSearches() {
  const state2 = await readLibrary();
  state2.recentSearches = [];
  await writeLibrary(state2);
}

// src/runtime/player.ts
var import_plugin_sdk5 = __toESM(require_dist());

// src/runtime/island.ts
var import_plugin_sdk4 = __toESM(require_dist());
var SETTINGS_PATH = "data://island.json";
var SURFACE_ID = "player";
function defaults() {
  return {
    enabled: true,
    preferred: "overlay",
    effective: "inApp",
    lastError: "",
    offsetTop: 8,
    scale: 1,
    opacity: 0.62
  };
}
function clamp(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
async function readSettings() {
  try {
    const file = await (0, import_plugin_sdk4.hostCall)("host.fs.read", { path: SETTINGS_PATH });
    const parsed = JSON.parse(file.content);
    return {
      enabled: parsed.enabled !== false,
      preferred: parsed.preferred === "inApp" ? "inApp" : "overlay",
      effective: parsed.effective === "overlay" ? "overlay" : "inApp",
      lastError: typeof parsed.lastError === "string" ? parsed.lastError : "",
      offsetTop: clamp(parsed.offsetTop, 0, 200, 8),
      scale: clamp(parsed.scale, 0.6, 1.6, 1),
      opacity: clamp(parsed.opacity, 0.2, 1, 0.62)
    };
  } catch {
    return defaults();
  }
}
async function writeSettings(next) {
  await (0, import_plugin_sdk4.hostCall)("host.fs.write", { path: SETTINGS_PATH, content: JSON.stringify(next) }).catch(
    () => void 0
  );
}
function explain(raw) {
  if (raw.includes("OVERLAY_NOT_AUTHORIZED")) {
    return "\u672A\u6388\u6743\u60AC\u6D6E\u7A97\uFF1A\u8BBE\u7F6E \u2192 \u63D2\u4EF6 \u2192 \u4E91\u97F3\u4E50 \u2192 \u6743\u9650 \u2192 \u6253\u5F00\u300C\u60AC\u6D6E\u7A97\u300D";
  }
  if (raw.includes("OVERLAY_SYSTEM_PERMISSION_MISSING")) {
    return "\u7F3A\u5C11\u7CFB\u7EDF\u6743\u9650\uFF1A\u8BBE\u7F6E \u2192 \u8F6F\u4EF6\u6743\u9650 \u2192 \u5141\u8BB8 AiCode\u300C\u663E\u793A\u5728\u5176\u4ED6\u5E94\u7528\u4E0A\u5C42\u300D";
  }
  if (raw.includes("OVERLAY_LIMIT")) return "\u60AC\u6D6E\u7A97\u6570\u91CF\u5DF2\u8FBE\u4E0A\u9650\uFF0C\u8BF7\u5148\u5173\u95ED\u5176\u5B83\u63D2\u4EF6\u7684\u6D6E\u5C42";
  if (raw.includes("OVERLAY_NOT_FOUND")) return "\u6D6E\u5C42\u7A97\u53E3\u4E0D\u5B58\u5728\uFF0C\u5DF2\u91CD\u5EFA";
  return raw || "\u60AC\u6D6E\u7A97\u4E0D\u53EF\u7528";
}
async function ensureOverlay(force = false) {
  const settings = await readSettings();
  if (!settings.enabled) return { mode: "inApp", error: "" };
  if (!force && settings.effective === "inApp" && settings.lastError) {
    return { mode: "inApp", error: settings.lastError };
  }
  try {
    await (0, import_plugin_sdk4.hostCall)("host.overlay.create", {
      surface: SURFACE_ID,
      visibilityPolicy: "always"
    });
    await writeSettings({ ...settings, preferred: "overlay", effective: "overlay", lastError: "" });
    return { mode: "overlay", error: "" };
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    const message = explain(raw);
    await writeSettings({ ...settings, effective: "inApp", lastError: message });
    return { mode: "inApp", error: message };
  }
}
async function closeOverlay() {
  await (0, import_plugin_sdk4.hostCall)("host.overlay.close", { surface: SURFACE_ID }).catch(() => void 0);
  const settings = await readSettings();
  await writeSettings({ ...settings, effective: "inApp" });
}
async function updateSettings(patch) {
  const settings = await readSettings();
  const next = { ...settings, ...patch };
  await writeSettings(next);
  if (!next.enabled) await closeOverlay();
  return next;
}
var ISLAND_SURFACE = SURFACE_ID;

// src/runtime/player.ts
async function readDownloadIndex() {
  try {
    const file = await (0, import_plugin_sdk5.hostCall)("host.fs.read", { path: "data://downloads.json" });
    const parsed = JSON.parse(file.content);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
var STATE_PATH = "data://player.json";
var OVERLAY_SURFACE = "player";
function defaultState() {
  return {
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
    showLyric: true,
    dataDir: ""
  };
}
var state = defaultState();
var restored = false;
var shuffleHistory = [];
var consecutiveErrors = 0;
var lastPersistAt = 0;
var PERSIST_INTERVAL_MS = 5e3;
var lastAudioCommand = null;
var audioCommandSeq = 0;
function getState() {
  return state;
}
function getLastAudioCommand() {
  return { command: lastAudioCommand, seq: audioCommandSeq };
}
function currentTrack() {
  if (state.index < 0 || state.index >= state.queue.length) return null;
  return state.queue[state.index];
}
async function persist() {
  const payload = {
    queue: state.queue.slice(0, 500),
    index: state.index,
    mode: state.mode,
    volume: state.volume,
    muted: state.muted,
    showLyric: state.showLyric,
    // 记住播放位置，下次进页面可以接着放。
    position: Math.round(state.position),
    updatedAt: Date.now()
  };
  await (0, import_plugin_sdk5.hostCall)("host.fs.write", { path: STATE_PATH, content: JSON.stringify(payload) }).catch(
    () => void 0
  );
}
async function restore() {
  var _a;
  if (restored) return;
  restored = true;
  try {
    const file = await (0, import_plugin_sdk5.hostCall)("host.fs.read", { path: STATE_PATH });
    const saved = JSON.parse(file.content);
    state.queue = Array.isArray(saved.queue) ? saved.queue : [];
    state.index = typeof saved.index === "number" ? saved.index : -1;
    state.mode = (_a = saved.mode) != null ? _a : "repeat-all";
    state.volume = typeof saved.volume === "number" ? saved.volume : 0.8;
    state.muted = saved.muted === true;
    state.showLyric = saved.showLyric !== false;
    state.position = typeof saved.position === "number" ? Math.max(0, saved.position) : 0;
  } catch {
  }
}
function emitState() {
  (0, import_plugin_sdk5.emit)("player.state", state);
}
async function sendToEngine(payload) {
  audioCommandSeq += 1;
  const toOverlay = state.engine === "overlay" && state.overlayVisible;
  const target = toOverlay ? "overlay" : "panel";
  lastAudioCommand = { ...payload, target, seq: audioCommandSeq };
  if (toOverlay) {
    await (0, import_plugin_sdk5.hostCall)("host.overlay.postMessage", {
      surface: OVERLAY_SURFACE,
      payload: lastAudioCommand
    }).catch(() => void 0);
    return;
  }
  (0, import_plugin_sdk5.emit)("audio.command", lastAudioCommand);
}
async function pushState() {
  emitState();
  await pushToOverlay();
}
async function pushToOverlay() {
  const settings = await readSettings().catch(() => null);
  if (!settings || !settings.enabled || settings.effective !== "overlay") return;
  await (0, import_plugin_sdk5.hostCall)("host.overlay.postMessage", {
    surface: OVERLAY_SURFACE,
    payload: { type: "player.state", state }
  }).catch(() => void 0);
}
async function loadCurrent(autoplay) {
  const track = currentTrack();
  if (!track) {
    state.playing = false;
    state.url = "";
    await pushState();
    return;
  }
  state.loading = true;
  state.error = "";
  state.position = 0;
  state.duration = track.duration;
  await pushState();
  try {
    const resolved = await resolveSource(track);
    state.url = resolved.url || resolved.path || "";
    state.loading = false;
    await pushState();
    await sendToEngine({
      type: "audio.load",
      url: resolved.url,
      localPath: resolved.path,
      track,
      autoplay,
      volume: state.volume,
      muted: state.muted
    });
    consecutiveErrors = 0;
  } catch (error) {
    state.loading = false;
    state.playing = false;
    state.error = error instanceof Error ? error.message : "\u64AD\u653E\u5931\u8D25";
    await pushState();
    consecutiveErrors += 1;
    if (consecutiveErrors < Math.min(state.queue.length, 5)) {
      await step(1, true);
    }
  }
}
async function resolveSource(track) {
  if (state.dataDir) {
    const items = await readDownloadIndex().catch(() => []);
    const hit = items.find((item) => item.id === track.id && item.path);
    if (hit == null ? void 0 : hit.path) {
      return { url: "", local: true, path: hit.path };
    }
  }
  const cookie = await loadCookie();
  const resolved = await resolvePlayUrl(track.id, cookie);
  return { url: resolved.url, local: false };
}
function nextIndex() {
  if (state.queue.length === 0) return -1;
  if (state.mode === "shuffle") {
    if (state.queue.length === 1) return 0;
    let candidate = state.index;
    while (candidate === state.index) {
      candidate = Math.floor(Math.random() * state.queue.length);
    }
    return candidate;
  }
  return (state.index + 1) % state.queue.length;
}
function prevIndex() {
  if (state.queue.length === 0) return -1;
  if (state.mode === "shuffle" && shuffleHistory.length > 0) {
    const last = shuffleHistory.pop();
    return last != null ? last : 0;
  }
  return (state.index - 1 + state.queue.length) % state.queue.length;
}
async function step(delta, auto = false) {
  if (state.queue.length === 0) return;
  if (state.mode === "repeat-one" && auto) {
    state.position = 0;
    await sendToEngine({ type: "audio.seek", position: 0 });
    await sendToEngine({ type: "audio.play" });
    state.playing = true;
    await pushState();
    return;
  }
  const target = delta > 0 ? nextIndex() : prevIndex();
  if (target < 0) return;
  if (state.mode === "shuffle" && delta > 0) shuffleHistory.push(state.index);
  state.index = target;
  await loadCurrent(true);
  await persist();
}
async function applyAudioStatus(payload, from) {
  if (from !== state.engine) return;
  if (typeof payload.position === "number" && Number.isFinite(payload.position)) {
    state.position = Math.max(0, payload.position);
    if (Date.now() - lastPersistAt > PERSIST_INTERVAL_MS) {
      lastPersistAt = Date.now();
      void persist();
    }
  }
  if (typeof payload.duration === "number" && payload.duration > 0) {
    state.duration = payload.duration;
  }
  if (typeof payload.playing === "boolean") state.playing = payload.playing;
  if (payload.error) {
    state.error = payload.error;
    state.playing = false;
  }
  emitState();
  if (from === "panel") {
    await pushToOverlay();
  }
  if (payload.ended) {
    await step(1, true);
  }
}
async function runCommand(args) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i;
  await restore();
  if (args.dataDir) state.dataDir = args.dataDir;
  switch (args.action) {
    case "playQueue": {
      const tracks = Array.isArray(args.tracks) ? args.tracks : [];
      if (tracks.length === 0) return { ok: false, message: "\u961F\u5217\u4E3A\u7A7A" };
      state.queue = tracks.slice(0, 500);
      state.index = Math.min(Math.max((_a = args.index) != null ? _a : 0, 0), state.queue.length - 1);
      shuffleHistory.length = 0;
      consecutiveErrors = 0;
      await loadCurrent(args.autoplay !== false);
      await persist();
      return { ok: true };
    }
    case "playTrack": {
      if (!args.track) return { ok: false, message: "\u7F3A\u5C11\u66F2\u76EE" };
      const existing = state.queue.findIndex((item) => {
        var _a2;
        return item.id === ((_a2 = args.track) == null ? void 0 : _a2.id);
      });
      if (existing >= 0) {
        state.index = existing;
      } else {
        state.queue.splice(state.index + 1, 0, args.track);
        state.index += 1;
      }
      consecutiveErrors = 0;
      await loadCurrent(true);
      await persist();
      return { ok: true };
    }
    case "toggle": {
      if (!state.url) {
        await loadCurrent(true);
        return { ok: true };
      }
      const nextPlaying = !state.playing;
      await sendToEngine({ type: nextPlaying ? "audio.play" : "audio.pause" });
      state.playing = nextPlaying;
      await pushState();
      return { ok: true };
    }
    case "play":
      await sendToEngine({ type: "audio.play" });
      state.playing = true;
      await pushState();
      return { ok: true };
    /**
     * 启动恢复：重新加载当前曲目并回到上次的位置。
     * 浏览器策略要求用户手势才能出声，所以这里只做到“就绪”，
     * 不把 playing 写成 true，避免界面显示在播但实际没声音。
     */
    case "resume": {
      const track = currentTrack();
      if (!track) return { ok: false, message: "\u6CA1\u6709\u53EF\u6062\u590D\u7684\u66F2\u76EE" };
      const resumeAt = Math.max(0, (_c = (_b = args.position) != null ? _b : state.position) != null ? _c : 0);
      try {
        const resolved = await resolveSource(track);
        state.url = resolved.url;
        state.position = resumeAt;
        state.duration = state.duration || track.duration;
        state.error = "";
        await pushState();
        await sendToEngine({
          type: "audio.load",
          url: resolved.url,
          track,
          autoplay: false,
          volume: state.volume,
          muted: state.muted
        });
        if (resumeAt > 0) {
          await sendToEngine({ type: "audio.seek", position: resumeAt });
        }
        return { ok: true };
      } catch (error) {
        state.error = error instanceof Error ? error.message : "\u6062\u590D\u64AD\u653E\u5931\u8D25";
        await pushState();
        return { ok: false, message: state.error };
      }
    }
    case "pause":
      await sendToEngine({ type: "audio.pause" });
      state.playing = false;
      await pushState();
      return { ok: true };
    case "next":
      await step(1);
      return { ok: true };
    case "prev":
      await step(-1);
      return { ok: true };
    case "seek": {
      const position = Math.max(0, (_d = args.position) != null ? _d : 0);
      state.position = position;
      await sendToEngine({ type: "audio.seek", position });
      await pushState();
      return { ok: true };
    }
    case "mode": {
      const order = ["order", "repeat-all", "repeat-one", "shuffle"];
      state.mode = args.mode && order.includes(args.mode) ? args.mode : order[(order.indexOf(state.mode) + 1) % order.length];
      await pushState();
      await persist();
      return { ok: true, message: state.mode };
    }
    case "volume": {
      state.volume = Math.min(Math.max((_e = args.volume) != null ? _e : 0.8, 0), 1);
      await sendToEngine({ type: "audio.volume", volume: state.volume, muted: state.muted });
      await pushState();
      await persist();
      return { ok: true };
    }
    case "mute": {
      state.muted = (_f = args.muted) != null ? _f : !state.muted;
      await sendToEngine({ type: "audio.volume", volume: state.volume, muted: state.muted });
      await pushState();
      await persist();
      return { ok: true };
    }
    case "removeFromQueue": {
      const index = (_g = args.index) != null ? _g : -1;
      if (index < 0 || index >= state.queue.length) return { ok: false, message: "\u7D22\u5F15\u65E0\u6548" };
      const wasCurrent = index === state.index;
      state.queue.splice(index, 1);
      if (state.queue.length === 0) {
        state.index = -1;
        state.url = "";
        state.playing = false;
        await sendToEngine({ type: "audio.stop" });
      } else if (wasCurrent) {
        state.index = Math.min(state.index, state.queue.length - 1);
        await loadCurrent(state.playing);
      } else if (index < state.index) {
        state.index -= 1;
      }
      await pushState();
      await persist();
      return { ok: true };
    }
    case "clearQueue": {
      state.queue = [];
      state.index = -1;
      state.url = "";
      state.playing = false;
      state.position = 0;
      await sendToEngine({ type: "audio.stop" });
      await pushState();
      await persist();
      return { ok: true };
    }
    case "reorder": {
      const from = (_h = args.index) != null ? _h : -1;
      const to = typeof args.position === "number" ? Math.trunc(args.position) : -1;
      if (from < 0 || to < 0 || from >= state.queue.length || to >= state.queue.length) {
        return { ok: false, message: "\u7D22\u5F15\u65E0\u6548" };
      }
      const [moved] = state.queue.splice(from, 1);
      state.queue.splice(to, 0, moved);
      if (state.index === from) state.index = to;
      else if (from < state.index && to >= state.index) state.index -= 1;
      else if (from > state.index && to <= state.index) state.index += 1;
      await pushState();
      await persist();
      return { ok: true };
    }
    case "showLyric": {
      state.showLyric = (_i = args.playing) != null ? _i : !state.showLyric;
      await pushState();
      await persist();
      return { ok: true };
    }
    case "overlay.open": {
      const result = await ensureOverlay(true);
      if (result.mode === "overlay") {
        state.overlayVisible = true;
        await pushState();
      }
      return { ok: result.mode === "overlay", message: result.error || void 0 };
    }
    case "overlay.close": {
      await closeOverlay();
      state.overlayVisible = false;
      await pushState();
      return { ok: true };
    }
    default:
      return { ok: false, message: `\u672A\u77E5\u64CD\u4F5C\uFF1A${args.action}` };
  }
}

// src/runtime/download.ts
var import_plugin_sdk6 = __toESM(require_dist());
var INDEX_PATH = "data://downloads.json";
function safeName(text) {
  return text.replace(/[\\/:*?"<>|\r\n\t]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}
async function readDownloads() {
  try {
    const file = await (0, import_plugin_sdk6.hostCall)("host.fs.read", { path: INDEX_PATH });
    const parsed = JSON.parse(file.content);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function writeDownloads(items) {
  await (0, import_plugin_sdk6.hostCall)("host.fs.write", { path: INDEX_PATH, content: JSON.stringify(items) });
}
function resolveDownloadDir(dataDir) {
  if (!dataDir) throw new Error("\u65E0\u6CD5\u786E\u5B9A\u4E0B\u8F7D\u76EE\u5F55");
  return `${dataDir.replace(/\/+$/, "")}/downloads`;
}
async function downloadTrack(track, cookie, dataDir) {
  var _a, _b;
  const resolved = await resolvePlayUrl(track.id, cookie);
  const dir = resolveDownloadDir(dataDir);
  const filename = `${safeName(track.name)} - ${safeName(track.artist)}.mp3`;
  const target = `${dir}/${filename}`;
  const command = `mkdir -p '${dir}' && curl -sS -L --max-time 120 -H 'Referer: https://music.163.com/' -o '${target}' '${resolved.url}' && stat -c %s '${target}'`;
  const result = await (0, import_plugin_sdk6.hostCall)("host.bash", { command, timeout: 150 });
  const size = Number.parseInt((_a = result.output.trim().split("\n").pop()) != null ? _a : "0", 10);
  const items = await readDownloads();
  if (result.exitCode !== 0 || !Number.isFinite(size) || size <= 0) {
    const failed = {
      id: track.id,
      name: track.name,
      artist: track.artist,
      album: track.album,
      path: "",
      size: 0,
      createdAt: Date.now(),
      status: "failed",
      error: (result.output || "\u4E0B\u8F7D\u5931\u8D25").slice(0, 200)
    };
    await writeDownloads([failed, ...items.filter((item) => item.id !== track.id)].slice(0, 500));
    throw new Error((_b = failed.error) != null ? _b : "\u4E0B\u8F7D\u5931\u8D25");
  }
  const done = {
    id: track.id,
    name: track.name,
    artist: track.artist,
    album: track.album,
    path: `data://downloads/${filename}`,
    size,
    createdAt: Date.now(),
    status: "done"
  };
  await writeDownloads([done, ...items.filter((item) => item.id !== track.id)].slice(0, 500));
  return done;
}
async function removeDownload(id) {
  const items = await readDownloads();
  const target = items.find((item) => item.id === id);
  if (target == null ? void 0 : target.path) {
    await (0, import_plugin_sdk6.hostCall)("host.fs.delete", { path: target.path }).catch(() => void 0);
  }
  await writeDownloads(items.filter((item) => item.id !== id));
}

// src/handlers/index.ts
function toInt(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}
function toText(value, max = 200) {
  return String(value != null ? value : "").slice(0, max);
}
function toTrack2(value) {
  const raw = value != null ? value : {};
  return {
    id: toInt(raw.id),
    name: toText(raw.name, 200),
    artist: toText(raw.artist, 200),
    album: toText(raw.album, 200),
    duration: toInt(raw.duration),
    cover: toText(raw.cover, 500),
    fee: toInt(raw.fee),
    artistIds: Array.isArray(raw.artistIds) ? raw.artistIds.map((id) => toInt(id)).slice(0, 8) : [],
    albumId: toInt(raw.albumId)
  };
}
var CHUNK_BYTES = 480 * 1024;
function shellQuote(text) {
  return text.replace(/'/g, `'\\''`);
}
async function currentCookie() {
  return loadCookie();
}
var lastDataDir = "";
async function currentDataDir() {
  return lastDataDir || getState().dataDir || "";
}
async function pushIslandState() {
  const settings = await readSettings().catch(() => null);
  if (!settings || !settings.enabled || settings.effective !== "overlay") return;
  await (0, import_plugin_sdk7.hostCall)("host.overlay.postMessage", {
    surface: ISLAND_SURFACE,
    payload: { type: "player.state", state: getState() }
  }).catch(() => void 0);
}
async function pushIslandSnapshot() {
  await pushIslandState();
  const track = currentTrack();
  if (!track) return;
  try {
    const lines = await lyric(track.id);
    await (0, import_plugin_sdk7.hostCall)("host.overlay.postMessage", {
      surface: ISLAND_SURFACE,
      payload: { type: "player.lyric", lyricLines: parseLyricLines(lines.lyric) }
    }).catch(() => void 0);
  } catch {
    await (0, import_plugin_sdk7.hostCall)("host.overlay.postMessage", {
      surface: ISLAND_SURFACE,
      payload: { type: "player.lyric", lyricLines: [] }
    }).catch(() => void 0);
  }
  const library = await readLibrary();
  await (0, import_plugin_sdk7.hostCall)("host.overlay.postMessage", {
    surface: ISLAND_SURFACE,
    payload: { type: "player.favorites", favorites: library.favorites.slice(0, 100) }
  }).catch(() => void 0);
}
function parseLyricLines(raw) {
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
var handlers = {
  // -------------------------------------------------------------------------
  // 搜索
  // -------------------------------------------------------------------------
  "search.songs": async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) return { tracks: [] };
    return { tracks: await searchSongs(keyword, Math.min(toInt(args.limit, 30) || 30, 100)) };
  },
  "search.playlists": async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) return { playlists: [] };
    return { playlists: await searchPlaylists(keyword) };
  },
  "search.artists": async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) return { artists: [] };
    return { artists: await searchArtists(keyword) };
  },
  "search.hot": async () => ({ words: await hotSearch().catch(() => []) }),
  "search.suggest": async (args) => ({
    words: await searchSuggest(toText(args.keyword, 60)).catch(() => [])
  }),
  "search.remember": async (args) => ({
    recent: await addRecentSearch(toText(args.keyword, 100))
  }),
  // -------------------------------------------------------------------------
  // 曲目与内容
  // -------------------------------------------------------------------------
  "song.detail": async (args) => ({
    tracks: await songDetail((Array.isArray(args.ids) ? args.ids : []).map((id) => toInt(id)).slice(0, 100))
  }),
  "song.url": async (args) => {
    var _a;
    const id = toInt(args.id);
    if (!id) throw new Error("\u7F3A\u5C11\u6B4C\u66F2 id");
    return resolvePlayUrl(id, await currentCookie(), (_a = args.level) != null ? _a : "exhigh");
  },
  "song.lyric": async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error("\u7F3A\u5C11\u6B4C\u66F2 id");
    return lyric(id);
  },
  "song.similar": async (args) => ({
    tracks: await similarSongs(toInt(args.id)).catch(() => [])
  }),
  "song.comments": async (args) => ({
    comments: await comments(toInt(args.id), toInt(args.offset, 0), Math.min(toInt(args.limit, 20) || 20, 50))
  }),
  "song.similarPlaylists": async (args) => ({
    playlists: await similarPlaylists(toInt(args.id)).catch(() => [])
  }),
  "playlist.detail": async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error("\u7F3A\u5C11\u6B4C\u5355 id");
    return playlistDetail(id);
  },
  "playlist.toplists": async () => ({ lists: await topLists() }),
  "playlist.recommend": async () => ({ playlists: await recommendPlaylists(12).catch(() => []) }),
  "album.detail": async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error("\u7F3A\u5C11\u4E13\u8F91 id");
    return albumDetail(id);
  },
  "artist.songs": async (args) => ({ tracks: await artistTopSongs(toInt(args.id)) }),
  "artist.albums": async (args) => ({ albums: await artistAlbums(toInt(args.id)) }),
  // -------------------------------------------------------------------------
  // 本地曲库
  // -------------------------------------------------------------------------
  "library.state": async () => readLibrary(),
  "library.favorite": async (args) => toggleFavorite(toTrack2(args.track)),
  "library.recordPlay": async (args) => {
    await recordPlay(toTrack2(args.track));
    return { ok: true };
  },
  "library.clearHistory": async () => {
    await clearHistory();
    return { ok: true };
  },
  "library.createPlaylist": async (args) => createPlaylist(toText(args.name, 60)),
  "library.deletePlaylist": async (args) => {
    await deletePlaylist(toText(args.id, 60));
    return { ok: true };
  },
  "library.renamePlaylist": async (args) => {
    await renamePlaylist(toText(args.id, 60), toText(args.name, 60));
    return { ok: true };
  },
  "library.addToPlaylist": async (args) => ({
    total: await addTrackToPlaylist(toText(args.playlistId, 60), toTrack2(args.track))
  }),
  "library.removeFromPlaylist": async (args) => ({
    total: await removeTrackFromPlaylist(toText(args.playlistId, 60), toInt(args.trackId))
  }),
  "library.savePlaylistRef": async (args) => {
    await savePlaylistRef(args.playlist);
    return { ok: true };
  },
  "library.removePlaylistRef": async (args) => {
    await removePlaylistRef(toInt(args.id));
    return { ok: true };
  },
  "library.saveAlbumRef": async (args) => {
    await saveAlbumRef(args.album);
    return { ok: true };
  },
  "library.removeAlbumRef": async (args) => {
    await removeAlbumRef(toInt(args.id));
    return { ok: true };
  },
  "library.saveArtistRef": async (args) => {
    await saveArtistRef(args.artist);
    return { ok: true };
  },
  "library.removeArtistRef": async (args) => {
    await removeArtistRef(toInt(args.id));
    return { ok: true };
  },
  "library.clearSearches": async () => {
    await clearRecentSearches();
    return { ok: true };
  },
  // -------------------------------------------------------------------------
  // 下载
  // -------------------------------------------------------------------------
  "download.track": async (args) => downloadTrack(toTrack2(args.track), await currentCookie(), toText(args.dataDir, 500)),
  "download.list": async () => ({ items: await readDownloads() }),
  /**
   * 把已下载文件映射成本地可播放地址。
   *
   * 插件页 CSP 的 media-src 只放行 self/data/blob/https，不放行 http，
   * 所以 127.0.0.1 的本地 HTTP 服务在 WebView 里会被拦。
   * 这里改成给页面一个 data:// 可读路径 + 分片接口，由页面拼成 Blob 播放。
   */
  "download.source": async (args) => {
    const id = toInt(args.id);
    const items = await readDownloads();
    const target = items.find((item) => item.id === id && item.path);
    if (!target) throw new Error("\u6CA1\u6709\u627E\u5230\u8FD9\u4E2A\u4E0B\u8F7D\u6587\u4EF6");
    const info = await (0, import_plugin_sdk7.hostCall)("host.fs.stat", { path: target.path });
    return {
      path: target.path,
      size: info.size,
      name: target.name,
      artist: target.artist
    };
  },
  /** 读一段字节，返回 base64；单次上限 480 KiB，避开宿主 512 KiB 上限。 */
  "download.chunk": async (args) => {
    const path = toText(args.path, 500);
    const offset = Math.max(0, toInt(args.offset));
    if (!path.startsWith("data://downloads/")) throw new Error("\u8DEF\u5F84\u4E0D\u5728\u4E0B\u8F7D\u76EE\u5F55\u5185");
    const info = await (0, import_plugin_sdk7.hostCall)("host.fs.stat", { path });
    const size = info.size;
    if (!size) throw new Error("\u6587\u4EF6\u4E0D\u5B58\u5728\u6216\u4E3A\u7A7A");
    const length = Math.min(CHUNK_BYTES, Math.max(0, size - offset));
    if (length <= 0) return { base64: "", offset, size, done: true };
    const command = `dd if='${shellQuote(path)}' bs=1 skip=${offset} count=${length} 2>/dev/null | base64 -w0`;
    const result = await (0, import_plugin_sdk7.hostCall)("host.bash", { command, timeout: 60 });
    if (result.exitCode !== 0) throw new Error("\u8BFB\u53D6\u5206\u7247\u5931\u8D25");
    return {
      base64: result.output.trim(),
      offset,
      size,
      done: offset + length >= size
    };
  },
  "download.remove": async (args) => {
    await removeDownload(toInt(args.id));
    return { ok: true };
  },
  // -------------------------------------------------------------------------
  // 账号
  // -------------------------------------------------------------------------
  "account.qrStart": async () => qrUnikey(),
  "account.qrCheck": async (args) => {
    const state2 = await qrCheck(toText(args.key, 80));
    if (state2.code === 803 && state2.cookie) {
      await saveCookie(state2.cookie);
      const info = await accountInfo(state2.cookie).catch(() => ({ ok: false, nickname: "", userId: 0 }));
      return { ...state2, cookie: void 0, loggedIn: info.ok, nickname: info.nickname || state2.nickname || "", userId: info.userId };
    }
    return state2;
  },
  "account.saveCookie": async (args) => {
    const cookie = toText(args.cookie, 4e3).trim();
    if (!cookie) {
      await saveCookie("");
      return { ok: true, nickname: "", userId: 0 };
    }
    const info = await accountInfo(cookie);
    if (!info.ok) throw new Error("cookie \u65E0\u6548\u6216\u5DF2\u8FC7\u671F");
    await saveCookie(cookie);
    return { ok: true, nickname: info.nickname, userId: info.userId };
  },
  "account.logout": async () => {
    await saveCookie("");
    return { ok: true };
  },
  "account.status": async () => {
    const cookie = await currentCookie();
    if (!cookie) return { loggedIn: false, nickname: "", userId: 0 };
    const info = await accountInfo(cookie).catch(() => ({ ok: false, nickname: "", userId: 0 }));
    return { loggedIn: info.ok, nickname: info.nickname, userId: info.userId };
  },
  "account.playlists": async () => {
    const cookie = await currentCookie();
    if (!cookie) return { playlists: [] };
    const info = await accountInfo(cookie);
    if (!info.ok) return { playlists: [] };
    return { playlists: await userPlaylists(cookie, info.userId) };
  },
  "account.daily": async () => {
    const cookie = await currentCookie();
    if (!cookie) throw new Error("\u6BCF\u65E5\u63A8\u8350\u9700\u8981\u767B\u5F55");
    return { tracks: await dailyRecommend(cookie) };
  },
  // -------------------------------------------------------------------------
  // 播放器
  // -------------------------------------------------------------------------
  "player.command": async (args) => {
    if (typeof args.dataDir === "string" && args.dataDir) lastDataDir = args.dataDir;
    const result = await runCommand(args);
    if (getState().engine === "overlay") await pushIslandSnapshot();
    return result;
  },
  "player.state": async () => {
    await restore();
    return getState();
  },
  /** 页面挂载后拉一次，补上启动阶段错过的 audio.command。 */
  "player.lastCommand": async () => getLastAudioCommand(),
  // -------------------------------------------------------------------------
  // 灵动岛
  // -------------------------------------------------------------------------
  "island.settings": async () => readSettings(),
  "island.ensure": async (args) => {
    const result = await ensureOverlay(args.force === true);
    return result;
  },
  "island.update": async (args) => {
    const patch = {};
    if (typeof args.enabled === "boolean") patch.enabled = args.enabled;
    if (args.preferred === "inApp" || args.preferred === "overlay") patch.preferred = args.preferred;
    if (typeof args.offsetTop === "number") patch.offsetTop = args.offsetTop;
    if (typeof args.scale === "number") patch.scale = args.scale;
    if (typeof args.opacity === "number") patch.opacity = args.opacity;
    return updateSettings(patch);
  },
  "island.close": async () => {
    await closeOverlay();
    return { ok: true };
  },
  /**
   * 自启动：插件启用或 App 启动时由页面调用。
   * 有上次的队列与位置就重新加载当前曲目并回到该位置，
   * 是否出声仍由页面在用户手势后决定。
   */
  "player.autoResume": async () => {
    await restore();
    const saved = getState();
    if (!saved.queue.length || saved.index < 0) return { resumed: false };
    const result = await runCommand({
      action: "resume",
      position: saved.position,
      dataDir: toText(saved.dataDir, 500)
    });
    return { resumed: result.ok, position: saved.position, message: result.message };
  },
  "player.status": async (args) => {
    await applyAudioStatus(
      {
        playing: typeof args.playing === "boolean" ? args.playing : void 0,
        position: typeof args.position === "number" ? args.position : void 0,
        duration: typeof args.duration === "number" ? args.duration : void 0,
        ended: args.ended === true,
        error: typeof args.error === "string" ? args.error : void 0
      },
      args.from === "overlay" ? "overlay" : "panel"
    );
    if (args.from !== "overlay") await pushIslandState();
    return { ok: true };
  },
  /** 悬浮窗把交互回传给进程，再由进程推给所有已打开页面。 */
  "overlay.message": async (args) => {
    var _a, _b, _c;
    const payload = (_a = args.payload) != null ? _a : {};
    if (payload.type === "overlay.ready") {
      await restore();
      await pushIslandSnapshot();
      return { ok: true };
    }
    if (payload.type === "overlay.closed") {
      await closeOverlay();
      return { ok: true };
    }
    if (payload.type === "player.command") {
      const command = (_b = payload.command) != null ? _b : {};
      const result = await runCommand({
        ...command,
        dataDir: await currentDataDir()
      });
      await pushIslandSnapshot();
      return result;
    }
    if (payload.type === "player.status") {
      await applyAudioStatus((_c = payload.status) != null ? _c : {}, "overlay");
      return { ok: true };
    }
    if (payload.type === "play.at") {
      (0, import_plugin_sdk7.emit)("overlay.action", payload);
      return { ok: true };
    }
    (0, import_plugin_sdk7.emit)("overlay.action", payload);
    return { ok: true };
  }
};
var tools = {
  "tools.searchSongs": async (args) => {
    const keyword = toText(args.keyword, 100);
    if (!keyword) throw new Error("\u7F3A\u5C11 keyword");
    const tracks = await searchSongs(keyword, Math.min(toInt(args.limit, 10) || 10, 30));
    return {
      tracks: tracks.map((track) => ({
        id: track.id,
        name: track.name,
        artist: track.artist,
        album: track.album,
        duration: track.duration
      }))
    };
  },
  "tools.playUrl": async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error("\u7F3A\u5C11\u6B4C\u66F2 id");
    return resolvePlayUrl(id, await currentCookie());
  },
  "tools.lyric": async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error("\u7F3A\u5C11\u6B4C\u66F2 id");
    const result = await lyric(id);
    return { lyric: result.lyric.slice(0, 2e4), translation: result.translation.slice(0, 2e4) };
  },
  "tools.library": async () => {
    const state2 = await readLibrary();
    return {
      favorites: state2.favorites.length,
      playlists: state2.playlists.map((item) => ({ name: item.name, count: item.tracks.length })),
      history: state2.history.length
    };
  },
  "tools.control": async (args) => {
    const action = toText(args.action, 20);
    const allowed = ["play", "pause", "toggle", "next", "prev", "mode", "volume"];
    if (!allowed.includes(action)) throw new Error(`\u4E0D\u652F\u6301\u7684\u64CD\u4F5C\uFF1A${action}`);
    return runCommand({
      action,
      mode: args.mode,
      volume: typeof args.volume === "number" ? args.volume : void 0
    });
  },
  "tools.nowPlaying": async () => {
    await restore();
    const state2 = getState();
    const track = currentTrack();
    return {
      playing: state2.playing,
      mode: state2.mode,
      position: state2.position,
      duration: state2.duration,
      track: track ? { id: track.id, name: track.name, artist: track.artist, album: track.album } : null
    };
  },
  "tools.queue": async () => {
    await restore();
    const state2 = getState();
    return {
      index: state2.index,
      queue: state2.queue.slice(0, 50).map((item, index) => ({
        index,
        id: item.id,
        name: item.name,
        artist: item.artist
      }))
    };
  },
  "tools.download": async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error("\u7F3A\u5C11\u6B4C\u66F2 id");
    const detail = await songDetail([id]);
    const track = detail[0];
    if (!track) throw new Error("\u6B4C\u66F2\u4E0D\u5B58\u5728");
    const item = await downloadTrack(track, await currentCookie(), toText(args.dataDir, 500));
    return { path: item.path, size: item.size };
  },
  "tools.comments": async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error("\u7F3A\u5C11\u6B4C\u66F2 id");
    const list = await comments(id, 0, Math.min(toInt(args.limit, 20) || 20, 50));
    return {
      comments: list.map((item) => ({ user: item.user, content: item.content.slice(0, 500), liked: item.liked }))
    };
  },
  "tools.toplists": async () => ({ lists: await topLists() }),
  "tools.playlistTracks": async (args) => {
    const id = toInt(args.id);
    if (!id) throw new Error("\u7F3A\u5C11\u6B4C\u5355 id");
    const detail = await playlistDetail(id);
    return {
      name: detail.playlist.name,
      tracks: detail.tracks.slice(0, 100).map((track) => ({
        id: track.id,
        name: track.name,
        artist: track.artist,
        duration: track.duration
      }))
    };
  }
};

// src/index.ts
delete process.env.AICODE_IPC_SOCKET;
delete process.env.AICODE_IPC_TOKEN;
(0, import_plugin_sdk8.definePlugin)({
  handlers: { ...handlers, ...tools }
});
