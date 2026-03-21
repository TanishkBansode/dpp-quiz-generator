var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/bundle-C0XjOg/checked-fetch.js
var urls = /* @__PURE__ */ new Set();
function checkURL(request, init) {
  const url = request instanceof URL ? request : new URL(
    (typeof request === "string" ? new Request(request, init) : request).url
  );
  if (url.port && url.port !== "443" && url.protocol === "https:") {
    if (!urls.has(url.toString())) {
      urls.add(url.toString());
      console.warn(
        `WARNING: known issue with \`fetch()\` requests to custom HTTPS ports in published Workers:
 - ${url.toString()} - the custom port will be ignored when the Worker is published using the \`wrangler deploy\` command.
`
      );
    }
  }
}
__name(checkURL, "checkURL");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    const [request, init] = argArray;
    checkURL(request, init);
    return Reflect.apply(target, thisArg, argArray);
  }
});

// .wrangler/tmp/pages-9jxTg4/bundledWorker-0.3140778359059001.mjs
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
import("node:buffer").then(({ Buffer: Buffer2 }) => {
  globalThis.Buffer = Buffer2;
}).catch(() => null);
var __ALSes_PROMISE__ = import("node:async_hooks").then(({ AsyncLocalStorage }) => {
  globalThis.AsyncLocalStorage = AsyncLocalStorage;
  const envAsyncLocalStorage = new AsyncLocalStorage();
  const requestContextAsyncLocalStorage = new AsyncLocalStorage();
  globalThis.process = {
    env: new Proxy(
      {},
      {
        ownKeys: /* @__PURE__ */ __name2(() => Reflect.ownKeys(envAsyncLocalStorage.getStore()), "ownKeys"),
        getOwnPropertyDescriptor: /* @__PURE__ */ __name2((_2, ...args) => Reflect.getOwnPropertyDescriptor(envAsyncLocalStorage.getStore(), ...args), "getOwnPropertyDescriptor"),
        get: /* @__PURE__ */ __name2((_2, property) => Reflect.get(envAsyncLocalStorage.getStore(), property), "get"),
        set: /* @__PURE__ */ __name2((_2, property, value) => Reflect.set(envAsyncLocalStorage.getStore(), property, value), "set")
      }
    )
  };
  globalThis[/* @__PURE__ */ Symbol.for("__cloudflare-request-context__")] = new Proxy(
    {},
    {
      ownKeys: /* @__PURE__ */ __name2(() => Reflect.ownKeys(requestContextAsyncLocalStorage.getStore()), "ownKeys"),
      getOwnPropertyDescriptor: /* @__PURE__ */ __name2((_2, ...args) => Reflect.getOwnPropertyDescriptor(requestContextAsyncLocalStorage.getStore(), ...args), "getOwnPropertyDescriptor"),
      get: /* @__PURE__ */ __name2((_2, property) => Reflect.get(requestContextAsyncLocalStorage.getStore(), property), "get"),
      set: /* @__PURE__ */ __name2((_2, property, value) => Reflect.set(requestContextAsyncLocalStorage.getStore(), property, value), "set")
    }
  );
  return { envAsyncLocalStorage, requestContextAsyncLocalStorage };
}).catch(() => null);
var se = Object.create;
var O = Object.defineProperty;
var ie = Object.getOwnPropertyDescriptor;
var ne = Object.getOwnPropertyNames;
var re = Object.getPrototypeOf;
var oe = Object.prototype.hasOwnProperty;
var M = /* @__PURE__ */ __name2((e, t) => () => (e && (t = e(e = 0)), t), "M");
var U = /* @__PURE__ */ __name2((e, t) => () => (t || e((t = { exports: {} }).exports, t), t.exports), "U");
var ce = /* @__PURE__ */ __name2((e, t, s, a) => {
  if (t && typeof t == "object" || typeof t == "function") for (let n of ne(t)) !oe.call(e, n) && n !== s && O(e, n, { get: /* @__PURE__ */ __name2(() => t[n], "get"), enumerable: !(a = ie(t, n)) || a.enumerable });
  return e;
}, "ce");
var H = /* @__PURE__ */ __name2((e, t, s) => (s = e != null ? se(re(e)) : {}, ce(t || !e || !e.__esModule ? O(s, "default", { value: e, enumerable: true }) : s, e)), "H");
var _;
var u = M(() => {
  _ = { collectedLocales: [] };
});
var f;
var p = M(() => {
  f = { version: 3, routes: { none: [{ src: "^(?:/((?:[^/]+?)(?:/(?:[^/]+?))*))/$", headers: { Location: "/$1" }, status: 308, continue: true }, { src: "^/_next/__private/trace$", dest: "/404", status: 404, continue: true }, { src: "^/404/?$", status: 404, continue: true, missing: [{ type: "header", key: "x-prerender-revalidate" }] }, { src: "^/500$", status: 500, continue: true }, { src: "^/?$", has: [{ type: "header", key: "rsc", value: "1" }], dest: "/index.rsc", headers: { vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch" }, continue: true, override: true }, { src: "^/((?!.+\\.rsc).+?)(?:/)?$", has: [{ type: "header", key: "rsc", value: "1" }], dest: "/$1.rsc", headers: { vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch" }, continue: true, override: true }], filesystem: [{ src: "^/index(\\.action|\\.rsc)$", dest: "/", continue: true }, { src: "^/_next/data/(.*)$", dest: "/_next/data/$1", check: true }, { src: "^/\\.prefetch\\.rsc$", dest: "/__index.prefetch.rsc", check: true }, { src: "^/(.+)/\\.prefetch\\.rsc$", dest: "/$1.prefetch.rsc", check: true }, { src: "^/\\.rsc$", dest: "/index.rsc", check: true }, { src: "^/(.+)/\\.rsc$", dest: "/$1.rsc", check: true }], miss: [{ src: "^/_next/static/.+$", status: 404, check: true, dest: "/_next/static/not-found.txt", headers: { "content-type": "text/plain; charset=utf-8" } }], rewrite: [{ src: "^/_next/data/(.*)$", dest: "/404", status: 404 }, { src: "^/api/quiz/(?<nxtPid>[^/]+?)(?:\\.rsc)(?:/)?$", dest: "/api/quiz/[id].rsc?nxtPid=$nxtPid" }, { src: "^/api/quiz/(?<nxtPid>[^/]+?)(?:/)?$", dest: "/api/quiz/[id]?nxtPid=$nxtPid" }, { src: "^/quiz/(?<nxtPid>[^/]+?)(?:\\.rsc)(?:/)?$", dest: "/quiz/[id].rsc?nxtPid=$nxtPid" }, { src: "^/quiz/(?<nxtPid>[^/]+?)(?:/)?$", dest: "/quiz/[id]?nxtPid=$nxtPid" }], resource: [{ src: "^/.*$", status: 404 }], hit: [{ src: "^/_next/static/(?:[^/]+/pages|pages|chunks|runtime|css|image|media|0V6BrUofwivxg2KEiEdWF)/.+$", headers: { "cache-control": "public,max-age=31536000,immutable" }, continue: true, important: true }, { src: "^/index(?:/)?$", headers: { "x-matched-path": "/" }, continue: true, important: true }, { src: "^/((?!index$).*?)(?:/)?$", headers: { "x-matched-path": "/$1" }, continue: true, important: true }], error: [{ src: "^/.*$", dest: "/404", status: 404 }, { src: "^/.*$", dest: "/500", status: 500 }] }, images: { domains: [], sizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840, 16, 32, 48, 64, 96, 128, 256, 384], remotePatterns: [{ protocol: "https", hostname: "^(?:^(?:picsum\\.photos)$)$", port: "", pathname: "^(?:\\/(?!\\.{1,2}(?:\\/|$))(?:(?:(?!(?:^|\\/)\\.{1,2}(?:\\/|$)).)*?))$" }], minimumCacheTTL: 60, formats: ["image/webp"], dangerouslyAllowSVG: false, contentSecurityPolicy: "script-src 'none'; frame-src 'none'; sandbox;", contentDispositionType: "attachment" }, overrides: { "404.html": { path: "404", contentType: "text/html; charset=utf-8" }, "500.html": { path: "500", contentType: "text/html; charset=utf-8" }, "_app.rsc.json": { path: "_app.rsc", contentType: "application/json" }, "_error.rsc.json": { path: "_error.rsc", contentType: "application/json" }, "_document.rsc.json": { path: "_document.rsc", contentType: "application/json" }, "404.rsc.json": { path: "404.rsc", contentType: "application/json" }, "_next/static/not-found.txt": { contentType: "text/plain" } }, framework: { version: "15.4.11" }, crons: [] };
});
var m;
var l = M(() => {
  m = { "/404.html": { type: "override", path: "/404.html", headers: { "content-type": "text/html; charset=utf-8" } }, "/404.rsc.json": { type: "override", path: "/404.rsc.json", headers: { "content-type": "application/json" } }, "/500.html": { type: "override", path: "/500.html", headers: { "content-type": "text/html; charset=utf-8" } }, "/_app.rsc.json": { type: "override", path: "/_app.rsc.json", headers: { "content-type": "application/json" } }, "/_document.rsc.json": { type: "override", path: "/_document.rsc.json", headers: { "content-type": "application/json" } }, "/_error.rsc.json": { type: "override", path: "/_error.rsc.json", headers: { "content-type": "application/json" } }, "/_next/static/0V6BrUofwivxg2KEiEdWF/_buildManifest.js": { type: "static" }, "/_next/static/0V6BrUofwivxg2KEiEdWF/_ssgManifest.js": { type: "static" }, "/_next/static/chunks/187-928d45fc78cc4190.js": { type: "static" }, "/_next/static/chunks/4bd1b696-2385f465b218746f.js": { type: "static" }, "/_next/static/chunks/574-6057466c246cdc00.js": { type: "static" }, "/_next/static/chunks/617-2267ae3c3df5dbc3.js": { type: "static" }, "/_next/static/chunks/642-80192c58017bd949.js": { type: "static" }, "/_next/static/chunks/964-bd8627b943c5e734.js": { type: "static" }, "/_next/static/chunks/app/_not-found/page-a6bef154d7796beb.js": { type: "static" }, "/_next/static/chunks/app/admin/page-54a5fe0adac7a887.js": { type: "static" }, "/_next/static/chunks/app/admin/reports/page-8bdd5af610b39b3a.js": { type: "static" }, "/_next/static/chunks/app/api/admin/reports/route-5254630e3684e323.js": { type: "static" }, "/_next/static/chunks/app/api/env-test/route-5254630e3684e323.js": { type: "static" }, "/_next/static/chunks/app/api/process-pdf/extract/route-5254630e3684e323.js": { type: "static" }, "/_next/static/chunks/app/api/process-pdf/route-5254630e3684e323.js": { type: "static" }, "/_next/static/chunks/app/api/process-pdf/solve/route-5254630e3684e323.js": { type: "static" }, "/_next/static/chunks/app/api/quiz/[id]/route-5254630e3684e323.js": { type: "static" }, "/_next/static/chunks/app/api/quiz/flag/route-5254630e3684e323.js": { type: "static" }, "/_next/static/chunks/app/api/quizzes/route-5254630e3684e323.js": { type: "static" }, "/_next/static/chunks/app/api/save-quiz/route-5254630e3684e323.js": { type: "static" }, "/_next/static/chunks/app/api/test/route-5254630e3684e323.js": { type: "static" }, "/_next/static/chunks/app/layout-2f15b0551b39fb22.js": { type: "static" }, "/_next/static/chunks/app/page-ebb11c6da57ca77f.js": { type: "static" }, "/_next/static/chunks/app/quiz/[id]/page-714871b762eebbc5.js": { type: "static" }, "/_next/static/chunks/d3ac728e-46e57edd36e00169.js": { type: "static" }, "/_next/static/chunks/framework-6f4ce576bee83f5c.js": { type: "static" }, "/_next/static/chunks/main-app-a0ea034a633e9c27.js": { type: "static" }, "/_next/static/chunks/main-e4f21bce2919f296.js": { type: "static" }, "/_next/static/chunks/pages/_app-0a0020ddd67f79cf.js": { type: "static" }, "/_next/static/chunks/pages/_error-03529f2c21436739.js": { type: "static" }, "/_next/static/chunks/polyfills-42372ed130431b0a.js": { type: "static" }, "/_next/static/chunks/webpack-ca4dae14ef3d1feb.js": { type: "static" }, "/_next/static/css/02348a397f004de2.css": { type: "static" }, "/_next/static/media/19cfc7226ec3afaa-s.woff2": { type: "static" }, "/_next/static/media/21350d82a1f187e9-s.woff2": { type: "static" }, "/_next/static/media/8e9860b6e62d6359-s.woff2": { type: "static" }, "/_next/static/media/KaTeX_AMS-Regular.1608a09b.woff": { type: "static" }, "/_next/static/media/KaTeX_AMS-Regular.4aafdb68.ttf": { type: "static" }, "/_next/static/media/KaTeX_AMS-Regular.a79f1c31.woff2": { type: "static" }, "/_next/static/media/KaTeX_Caligraphic-Bold.b6770918.woff": { type: "static" }, "/_next/static/media/KaTeX_Caligraphic-Bold.cce5b8ec.ttf": { type: "static" }, "/_next/static/media/KaTeX_Caligraphic-Bold.ec17d132.woff2": { type: "static" }, "/_next/static/media/KaTeX_Caligraphic-Regular.07ef19e7.ttf": { type: "static" }, "/_next/static/media/KaTeX_Caligraphic-Regular.55fac258.woff2": { type: "static" }, "/_next/static/media/KaTeX_Caligraphic-Regular.dad44a7f.woff": { type: "static" }, "/_next/static/media/KaTeX_Fraktur-Bold.9f256b85.woff": { type: "static" }, "/_next/static/media/KaTeX_Fraktur-Bold.b18f59e1.ttf": { type: "static" }, "/_next/static/media/KaTeX_Fraktur-Bold.d42a5579.woff2": { type: "static" }, "/_next/static/media/KaTeX_Fraktur-Regular.7c187121.woff": { type: "static" }, "/_next/static/media/KaTeX_Fraktur-Regular.d3c882a6.woff2": { type: "static" }, "/_next/static/media/KaTeX_Fraktur-Regular.ed38e79f.ttf": { type: "static" }, "/_next/static/media/KaTeX_Main-Bold.b74a1a8b.ttf": { type: "static" }, "/_next/static/media/KaTeX_Main-Bold.c3fb5ac2.woff2": { type: "static" }, "/_next/static/media/KaTeX_Main-Bold.d181c465.woff": { type: "static" }, "/_next/static/media/KaTeX_Main-BoldItalic.6f2bb1df.woff2": { type: "static" }, "/_next/static/media/KaTeX_Main-BoldItalic.70d8b0a5.ttf": { type: "static" }, "/_next/static/media/KaTeX_Main-BoldItalic.e3f82f9d.woff": { type: "static" }, "/_next/static/media/KaTeX_Main-Italic.47373d1e.ttf": { type: "static" }, "/_next/static/media/KaTeX_Main-Italic.8916142b.woff2": { type: "static" }, "/_next/static/media/KaTeX_Main-Italic.9024d815.woff": { type: "static" }, "/_next/static/media/KaTeX_Main-Regular.0462f03b.woff2": { type: "static" }, "/_next/static/media/KaTeX_Main-Regular.7f51fe03.woff": { type: "static" }, "/_next/static/media/KaTeX_Main-Regular.b7f8fe9b.ttf": { type: "static" }, "/_next/static/media/KaTeX_Math-BoldItalic.572d331f.woff2": { type: "static" }, "/_next/static/media/KaTeX_Math-BoldItalic.a879cf83.ttf": { type: "static" }, "/_next/static/media/KaTeX_Math-BoldItalic.f1035d8d.woff": { type: "static" }, "/_next/static/media/KaTeX_Math-Italic.5295ba48.woff": { type: "static" }, "/_next/static/media/KaTeX_Math-Italic.939bc644.ttf": { type: "static" }, "/_next/static/media/KaTeX_Math-Italic.f28c23ac.woff2": { type: "static" }, "/_next/static/media/KaTeX_SansSerif-Bold.8c5b5494.woff2": { type: "static" }, "/_next/static/media/KaTeX_SansSerif-Bold.94e1e8dc.ttf": { type: "static" }, "/_next/static/media/KaTeX_SansSerif-Bold.bf59d231.woff": { type: "static" }, "/_next/static/media/KaTeX_SansSerif-Italic.3b1e59b3.woff2": { type: "static" }, "/_next/static/media/KaTeX_SansSerif-Italic.7c9bc82b.woff": { type: "static" }, "/_next/static/media/KaTeX_SansSerif-Italic.b4c20c84.ttf": { type: "static" }, "/_next/static/media/KaTeX_SansSerif-Regular.74048478.woff": { type: "static" }, "/_next/static/media/KaTeX_SansSerif-Regular.ba21ed5f.woff2": { type: "static" }, "/_next/static/media/KaTeX_SansSerif-Regular.d4d7ba48.ttf": { type: "static" }, "/_next/static/media/KaTeX_Script-Regular.03e9641d.woff2": { type: "static" }, "/_next/static/media/KaTeX_Script-Regular.07505710.woff": { type: "static" }, "/_next/static/media/KaTeX_Script-Regular.fe9cbbe1.ttf": { type: "static" }, "/_next/static/media/KaTeX_Size1-Regular.e1e279cb.woff": { type: "static" }, "/_next/static/media/KaTeX_Size1-Regular.eae34984.woff2": { type: "static" }, "/_next/static/media/KaTeX_Size1-Regular.fabc004a.ttf": { type: "static" }, "/_next/static/media/KaTeX_Size2-Regular.57727022.woff": { type: "static" }, "/_next/static/media/KaTeX_Size2-Regular.5916a24f.woff2": { type: "static" }, "/_next/static/media/KaTeX_Size2-Regular.d6b476ec.ttf": { type: "static" }, "/_next/static/media/KaTeX_Size3-Regular.9acaf01c.woff": { type: "static" }, "/_next/static/media/KaTeX_Size3-Regular.a144ef58.ttf": { type: "static" }, "/_next/static/media/KaTeX_Size3-Regular.b4230e7e.woff2": { type: "static" }, "/_next/static/media/KaTeX_Size4-Regular.10d95fd3.woff2": { type: "static" }, "/_next/static/media/KaTeX_Size4-Regular.7a996c9d.woff": { type: "static" }, "/_next/static/media/KaTeX_Size4-Regular.fbccdabe.ttf": { type: "static" }, "/_next/static/media/KaTeX_Typewriter-Regular.6258592b.woff": { type: "static" }, "/_next/static/media/KaTeX_Typewriter-Regular.a8709e36.woff2": { type: "static" }, "/_next/static/media/KaTeX_Typewriter-Regular.d97aaf4a.ttf": { type: "static" }, "/_next/static/media/ba9851c3c22cd980-s.woff2": { type: "static" }, "/_next/static/media/c5fe6dc8356a8c31-s.woff2": { type: "static" }, "/_next/static/media/df0a9ae256c0569c-s.woff2": { type: "static" }, "/_next/static/media/e4af272ccee01ff0-s.p.woff2": { type: "static" }, "/_next/static/not-found.txt": { type: "static" }, "/api/admin/reports": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/admin/reports.func.js" }, "/api/admin/reports.rsc": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/admin/reports.func.js" }, "/api/env-test": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/env-test.func.js" }, "/api/env-test.rsc": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/env-test.func.js" }, "/api/process-pdf/extract": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/process-pdf/extract.func.js" }, "/api/process-pdf/extract.rsc": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/process-pdf/extract.func.js" }, "/api/process-pdf/solve": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/process-pdf/solve.func.js" }, "/api/process-pdf/solve.rsc": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/process-pdf/solve.func.js" }, "/api/process-pdf": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/process-pdf.func.js" }, "/api/process-pdf.rsc": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/process-pdf.func.js" }, "/api/quiz/[id]": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/quiz/[id].func.js" }, "/api/quiz/[id].rsc": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/quiz/[id].func.js" }, "/api/quiz/flag": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/quiz/flag.func.js" }, "/api/quiz/flag.rsc": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/quiz/flag.func.js" }, "/api/quizzes": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/quizzes.func.js" }, "/api/quizzes.rsc": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/quizzes.func.js" }, "/api/save-quiz": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/save-quiz.func.js" }, "/api/save-quiz.rsc": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/save-quiz.func.js" }, "/api/test": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/test.func.js" }, "/api/test.rsc": { type: "function", entrypoint: "__next-on-pages-dist__/functions/api/test.func.js" }, "/quiz/[id]": { type: "function", entrypoint: "__next-on-pages-dist__/functions/quiz/[id].func.js" }, "/quiz/[id].rsc": { type: "function", entrypoint: "__next-on-pages-dist__/functions/quiz/[id].func.js" }, "/404": { type: "override", path: "/404.html", headers: { "content-type": "text/html; charset=utf-8" } }, "/500": { type: "override", path: "/500.html", headers: { "content-type": "text/html; charset=utf-8" } }, "/_app.rsc": { type: "override", path: "/_app.rsc.json", headers: { "content-type": "application/json" } }, "/_error.rsc": { type: "override", path: "/_error.rsc.json", headers: { "content-type": "application/json" } }, "/_document.rsc": { type: "override", path: "/_document.rsc.json", headers: { "content-type": "application/json" } }, "/404.rsc": { type: "override", path: "/404.rsc.json", headers: { "content-type": "application/json" } }, "/admin/reports.html": { type: "override", path: "/admin/reports.html", headers: { "x-nextjs-stale-time": "300", "x-nextjs-prerender": "1", "x-next-cache-tags": "_N_T_/layout,_N_T_/admin/layout,_N_T_/admin/reports/layout,_N_T_/admin/reports/page,_N_T_/admin/reports", vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch" } }, "/admin/reports": { type: "override", path: "/admin/reports.html", headers: { "x-nextjs-stale-time": "300", "x-nextjs-prerender": "1", "x-next-cache-tags": "_N_T_/layout,_N_T_/admin/layout,_N_T_/admin/reports/layout,_N_T_/admin/reports/page,_N_T_/admin/reports", vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch" } }, "/admin/reports.rsc": { type: "override", path: "/admin/reports.rsc", headers: { "x-nextjs-stale-time": "300", "x-nextjs-prerender": "1", "x-next-cache-tags": "_N_T_/layout,_N_T_/admin/layout,_N_T_/admin/reports/layout,_N_T_/admin/reports/page,_N_T_/admin/reports", vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch", "content-type": "text/x-component" } }, "/admin.html": { type: "override", path: "/admin.html", headers: { "x-nextjs-stale-time": "300", "x-nextjs-prerender": "1", "x-next-cache-tags": "_N_T_/layout,_N_T_/admin/layout,_N_T_/admin/page,_N_T_/admin", vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch" } }, "/admin": { type: "override", path: "/admin.html", headers: { "x-nextjs-stale-time": "300", "x-nextjs-prerender": "1", "x-next-cache-tags": "_N_T_/layout,_N_T_/admin/layout,_N_T_/admin/page,_N_T_/admin", vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch" } }, "/admin.rsc": { type: "override", path: "/admin.rsc", headers: { "x-nextjs-stale-time": "300", "x-nextjs-prerender": "1", "x-next-cache-tags": "_N_T_/layout,_N_T_/admin/layout,_N_T_/admin/page,_N_T_/admin", vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch", "content-type": "text/x-component" } }, "/index.html": { type: "override", path: "/index.html", headers: { "x-nextjs-stale-time": "300", "x-nextjs-prerender": "1", "x-next-cache-tags": "_N_T_/layout,_N_T_/page,_N_T_/", vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch" } }, "/index": { type: "override", path: "/index.html", headers: { "x-nextjs-stale-time": "300", "x-nextjs-prerender": "1", "x-next-cache-tags": "_N_T_/layout,_N_T_/page,_N_T_/", vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch" } }, "/": { type: "override", path: "/index.html", headers: { "x-nextjs-stale-time": "300", "x-nextjs-prerender": "1", "x-next-cache-tags": "_N_T_/layout,_N_T_/page,_N_T_/", vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch" } }, "/index.rsc": { type: "override", path: "/index.rsc", headers: { "x-nextjs-stale-time": "300", "x-nextjs-prerender": "1", "x-next-cache-tags": "_N_T_/layout,_N_T_/page,_N_T_/", vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch", "content-type": "text/x-component" } } };
});
var V = U((Ge, X) => {
  "use strict";
  u();
  p();
  l();
  function R(e, t) {
    e = String(e || "").trim();
    let s = e, a, n = "";
    if (/^[^a-zA-Z\\\s]/.test(e)) {
      a = e[0];
      let o = e.lastIndexOf(a);
      n += e.substring(o + 1), e = e.substring(1, o);
    }
    let i = 0;
    return e = le(e, (o) => {
      if (/^\(\?[P<']/.test(o)) {
        let c = /^\(\?P?[<']([^>']+)[>']/.exec(o);
        if (!c) throw new Error(`Failed to extract named captures from ${JSON.stringify(o)}`);
        let d = o.substring(c[0].length, o.length - 1);
        return t && (t[i] = c[1]), i++, `(${d})`;
      }
      return o.substring(0, 3) === "(?:" || i++, o;
    }), e = e.replace(/\[:([^:]+):\]/g, (o, c) => R.characterClasses[c] || o), new R.PCRE(e, n, s, n, a);
  }
  __name(R, "R");
  __name2(R, "R");
  function le(e, t) {
    let s = 0, a = 0, n = false;
    for (let r = 0; r < e.length; r++) {
      let i = e[r];
      if (n) {
        n = false;
        continue;
      }
      switch (i) {
        case "(":
          a === 0 && (s = r), a++;
          break;
        case ")":
          if (a > 0 && (a--, a === 0)) {
            let o = r + 1, c = s === 0 ? "" : e.substring(0, s), d = e.substring(o), h = String(t(e.substring(s, o)));
            e = c + h + d, r = s;
          }
          break;
        case "\\":
          n = true;
          break;
        default:
          break;
      }
    }
    return e;
  }
  __name(le, "le");
  __name2(le, "le");
  (function(e) {
    class t extends RegExp {
      static {
        __name(this, "t");
      }
      static {
        __name2(this, "t");
      }
      constructor(a, n, r, i, o) {
        super(a, n), this.pcrePattern = r, this.pcreFlags = i, this.delimiter = o;
      }
    }
    e.PCRE = t, e.characterClasses = { alnum: "[A-Za-z0-9]", word: "[A-Za-z0-9_]", alpha: "[A-Za-z]", blank: "[ \\t]", cntrl: "[\\x00-\\x1F\\x7F]", digit: "\\d", graph: "[\\x21-\\x7E]", lower: "[a-z]", print: "[\\x20-\\x7E]", punct: "[\\]\\[!\"#$%&'()*+,./:;<=>?@\\\\^_`{|}~-]", space: "\\s", upper: "[A-Z]", xdigit: "[A-Fa-f0-9]" };
  })(R || (R = {}));
  R.prototype = R.PCRE.prototype;
  X.exports = R;
});
var Q = U((L) => {
  "use strict";
  u();
  p();
  l();
  L.parse = Se;
  L.serialize = Te;
  var be = Object.prototype.toString, N = /^[\u0009\u0020-\u007e\u0080-\u00ff]+$/;
  function Se(e, t) {
    if (typeof e != "string") throw new TypeError("argument str must be a string");
    for (var s = {}, a = t || {}, n = a.decode || Pe, r = 0; r < e.length; ) {
      var i = e.indexOf("=", r);
      if (i === -1) break;
      var o = e.indexOf(";", r);
      if (o === -1) o = e.length;
      else if (o < i) {
        r = e.lastIndexOf(";", i - 1) + 1;
        continue;
      }
      var c = e.slice(r, i).trim();
      if (s[c] === void 0) {
        var d = e.slice(i + 1, o).trim();
        d.charCodeAt(0) === 34 && (d = d.slice(1, -1)), s[c] = ke(d, n);
      }
      r = o + 1;
    }
    return s;
  }
  __name(Se, "Se");
  __name2(Se, "Se");
  function Te(e, t, s) {
    var a = s || {}, n = a.encode || ve;
    if (typeof n != "function") throw new TypeError("option encode is invalid");
    if (!N.test(e)) throw new TypeError("argument name is invalid");
    var r = n(t);
    if (r && !N.test(r)) throw new TypeError("argument val is invalid");
    var i = e + "=" + r;
    if (a.maxAge != null) {
      var o = a.maxAge - 0;
      if (isNaN(o) || !isFinite(o)) throw new TypeError("option maxAge is invalid");
      i += "; Max-Age=" + Math.floor(o);
    }
    if (a.domain) {
      if (!N.test(a.domain)) throw new TypeError("option domain is invalid");
      i += "; Domain=" + a.domain;
    }
    if (a.path) {
      if (!N.test(a.path)) throw new TypeError("option path is invalid");
      i += "; Path=" + a.path;
    }
    if (a.expires) {
      var c = a.expires;
      if (!Ce(c) || isNaN(c.valueOf())) throw new TypeError("option expires is invalid");
      i += "; Expires=" + c.toUTCString();
    }
    if (a.httpOnly && (i += "; HttpOnly"), a.secure && (i += "; Secure"), a.priority) {
      var d = typeof a.priority == "string" ? a.priority.toLowerCase() : a.priority;
      switch (d) {
        case "low":
          i += "; Priority=Low";
          break;
        case "medium":
          i += "; Priority=Medium";
          break;
        case "high":
          i += "; Priority=High";
          break;
        default:
          throw new TypeError("option priority is invalid");
      }
    }
    if (a.sameSite) {
      var h = typeof a.sameSite == "string" ? a.sameSite.toLowerCase() : a.sameSite;
      switch (h) {
        case true:
          i += "; SameSite=Strict";
          break;
        case "lax":
          i += "; SameSite=Lax";
          break;
        case "strict":
          i += "; SameSite=Strict";
          break;
        case "none":
          i += "; SameSite=None";
          break;
        default:
          throw new TypeError("option sameSite is invalid");
      }
    }
    return i;
  }
  __name(Te, "Te");
  __name2(Te, "Te");
  function Pe(e) {
    return e.indexOf("%") !== -1 ? decodeURIComponent(e) : e;
  }
  __name(Pe, "Pe");
  __name2(Pe, "Pe");
  function ve(e) {
    return encodeURIComponent(e);
  }
  __name(ve, "ve");
  __name2(ve, "ve");
  function Ce(e) {
    return be.call(e) === "[object Date]" || e instanceof Date;
  }
  __name(Ce, "Ce");
  __name2(Ce, "Ce");
  function ke(e, t) {
    try {
      return t(e);
    } catch {
      return e;
    }
  }
  __name(ke, "ke");
  __name2(ke, "ke");
});
u();
p();
l();
u();
p();
l();
u();
p();
l();
var b = "INTERNAL_SUSPENSE_CACHE_HOSTNAME.local";
u();
p();
l();
u();
p();
l();
u();
p();
l();
u();
p();
l();
var z = H(V());
function v(e, t, s) {
  if (t == null) return { match: null, captureGroupKeys: [] };
  let a = s ? "" : "i", n = [];
  return { match: (0, z.default)(`%${e}%${a}`, n).exec(t), captureGroupKeys: n };
}
__name(v, "v");
__name2(v, "v");
function S(e, t, s, { namedOnly: a } = {}) {
  return e.replace(/\$([a-zA-Z0-9_]+)/g, (n, r) => {
    let i = s.indexOf(r);
    return a && i === -1 ? n : (i === -1 ? t[parseInt(r, 10)] : t[i + 1]) || "";
  });
}
__name(S, "S");
__name2(S, "S");
function I(e, { url: t, cookies: s, headers: a, routeDest: n }) {
  switch (e.type) {
    case "host":
      return { valid: t.hostname === e.value };
    case "header":
      return e.value !== void 0 ? j(e.value, a.get(e.key), n) : { valid: a.has(e.key) };
    case "cookie": {
      let r = s[e.key];
      return r && e.value !== void 0 ? j(e.value, r, n) : { valid: r !== void 0 };
    }
    case "query":
      return e.value !== void 0 ? j(e.value, t.searchParams.get(e.key), n) : { valid: t.searchParams.has(e.key) };
  }
}
__name(I, "I");
__name2(I, "I");
function j(e, t, s) {
  let { match: a, captureGroupKeys: n } = v(e, t);
  return s && a && n.length ? { valid: !!a, newRouteDest: S(s, a, n, { namedOnly: true }) } : { valid: !!a };
}
__name(j, "j");
__name2(j, "j");
u();
p();
l();
function F(e) {
  let t = new Headers(e.headers);
  return e.cf && (t.set("x-vercel-ip-city", encodeURIComponent(e.cf.city)), t.set("x-vercel-ip-country", e.cf.country), t.set("x-vercel-ip-country-region", e.cf.regionCode), t.set("x-vercel-ip-latitude", e.cf.latitude), t.set("x-vercel-ip-longitude", e.cf.longitude)), t.set("x-vercel-sc-host", b), new Request(e, { headers: t });
}
__name(F, "F");
__name2(F, "F");
u();
p();
l();
function g(e, t, s) {
  let a = t instanceof Headers ? t.entries() : Object.entries(t);
  for (let [n, r] of a) {
    let i = n.toLowerCase(), o = s?.match ? S(r, s.match, s.captureGroupKeys) : r;
    i === "set-cookie" ? e.append(i, o) : e.set(i, o);
  }
}
__name(g, "g");
__name2(g, "g");
function T(e) {
  return /^https?:\/\//.test(e);
}
__name(T, "T");
__name2(T, "T");
function x(e, t) {
  for (let [s, a] of t.entries()) {
    let n = /^nxtP(.+)$/.exec(s), r = /^nxtI(.+)$/.exec(s);
    n?.[1] ? (e.set(s, a), e.set(n[1], a)) : r?.[1] ? e.set(r[1], a.replace(/(\(\.+\))+/, "")) : (!e.has(s) || !!a && !e.getAll(s).includes(a)) && e.append(s, a);
  }
}
__name(x, "x");
__name2(x, "x");
function K(e, t) {
  let s = new URL(t, e.url);
  return x(s.searchParams, new URL(e.url).searchParams), s.pathname = s.pathname.replace(/\/index.html$/, "/").replace(/\.html$/, ""), new Request(s, e);
}
__name(K, "K");
__name2(K, "K");
function P(e) {
  return new Response(e.body, e);
}
__name(P, "P");
__name2(P, "P");
function A(e) {
  return e.split(",").map((t) => {
    let [s, a] = t.split(";"), n = parseFloat((a ?? "q=1").replace(/q *= */gi, ""));
    return [s.trim(), isNaN(n) ? 1 : n];
  }).sort((t, s) => s[1] - t[1]).map(([t]) => t === "*" || t === "" ? [] : t).flat();
}
__name(A, "A");
__name2(A, "A");
u();
p();
l();
function q(e) {
  switch (e) {
    case "none":
      return "filesystem";
    case "filesystem":
      return "rewrite";
    case "rewrite":
      return "resource";
    case "resource":
      return "miss";
    default:
      return "miss";
  }
}
__name(q, "q");
__name2(q, "q");
async function C(e, { request: t, assetsFetcher: s, ctx: a }, { path: n, searchParams: r }) {
  let i, o = new URL(t.url);
  x(o.searchParams, r);
  let c = new Request(o, t);
  try {
    switch (e?.type) {
      case "function":
      case "middleware": {
        let d = await import(e.entrypoint);
        try {
          i = await d.default(c, a);
        } catch (h) {
          let y = h;
          throw y.name === "TypeError" && y.message.endsWith("default is not a function") ? new Error(`An error occurred while evaluating the target edge function (${e.entrypoint})`) : h;
        }
        break;
      }
      case "override": {
        i = P(await s.fetch(K(c, e.path ?? n))), e.headers && g(i.headers, e.headers);
        break;
      }
      case "static": {
        i = await s.fetch(K(c, n));
        break;
      }
      default:
        i = new Response("Not Found", { status: 404 });
    }
  } catch (d) {
    return console.error(d), new Response("Internal Server Error", { status: 500 });
  }
  return P(i);
}
__name(C, "C");
__name2(C, "C");
function $(e, t) {
  let s = "^//?(?:", a = ")/(.*)$";
  return !e.startsWith(s) || !e.endsWith(a) ? false : e.slice(s.length, -a.length).split("|").every((r) => t.has(r));
}
__name($, "$");
__name2($, "$");
u();
p();
l();
function de(e, { protocol: t, hostname: s, port: a, pathname: n }) {
  return !(t && e.protocol.replace(/:$/, "") !== t || !new RegExp(s).test(e.hostname) || a && !new RegExp(a).test(e.port) || n && !new RegExp(n).test(e.pathname));
}
__name(de, "de");
__name2(de, "de");
function he(e, t) {
  if (e.method !== "GET") return;
  let { origin: s, searchParams: a } = new URL(e.url), n = a.get("url"), r = Number.parseInt(a.get("w") ?? "", 10), i = Number.parseInt(a.get("q") ?? "75", 10);
  if (!n || Number.isNaN(r) || Number.isNaN(i) || !t?.sizes?.includes(r) || i < 0 || i > 100) return;
  let o = new URL(n, s);
  if (o.pathname.endsWith(".svg") && !t?.dangerouslyAllowSVG) return;
  let c = n.startsWith("//"), d = n.startsWith("/") && !c;
  if (!d && !t?.domains?.includes(o.hostname) && !t?.remotePatterns?.find((w) => de(o, w))) return;
  let h = e.headers.get("Accept") ?? "", y = t?.formats?.find((w) => h.includes(w))?.replace("image/", "");
  return { isRelative: d, imageUrl: o, options: { width: r, quality: i, format: y } };
}
__name(he, "he");
__name2(he, "he");
function fe(e, t, s) {
  let a = new Headers();
  if (s?.contentSecurityPolicy && a.set("Content-Security-Policy", s.contentSecurityPolicy), s?.contentDispositionType) {
    let r = t.pathname.split("/").pop(), i = r ? `${s.contentDispositionType}; filename="${r}"` : s.contentDispositionType;
    a.set("Content-Disposition", i);
  }
  e.headers.has("Cache-Control") || a.set("Cache-Control", `public, max-age=${s?.minimumCacheTTL ?? 60}`);
  let n = P(e);
  return g(n.headers, a), n;
}
__name(fe, "fe");
__name2(fe, "fe");
async function B(e, { buildOutput: t, assetsFetcher: s, imagesConfig: a }) {
  let n = he(e, a);
  if (!n) return new Response("Invalid image resizing request", { status: 400 });
  let { isRelative: r, imageUrl: i } = n, c = await (r && i.pathname in t ? s.fetch.bind(s) : fetch)(i);
  return fe(c, i, a);
}
__name(B, "B");
__name2(B, "B");
u();
p();
l();
u();
p();
l();
u();
p();
l();
async function k(e) {
  return import(e);
}
__name(k, "k");
__name2(k, "k");
var me = "x-vercel-cache-tags";
var _e = "x-next-cache-soft-tags";
var ye = /* @__PURE__ */ Symbol.for("__cloudflare-request-context__");
async function W(e) {
  let t = `https://${b}/v1/suspense-cache/`;
  if (!e.url.startsWith(t)) return null;
  try {
    let s = new URL(e.url), a = await ge();
    if (s.pathname === "/v1/suspense-cache/revalidate") {
      let r = s.searchParams.get("tags")?.split(",") ?? [];
      for (let i of r) await a.revalidateTag(i);
      return new Response(null, { status: 200 });
    }
    let n = s.pathname.replace("/v1/suspense-cache/", "");
    if (!n.length) return new Response("Invalid cache key", { status: 400 });
    switch (e.method) {
      case "GET": {
        let r = G(e, _e), i = await a.get(n, { softTags: r });
        return i ? new Response(JSON.stringify(i.value), { status: 200, headers: { "Content-Type": "application/json", "x-vercel-cache-state": "fresh", age: `${(Date.now() - (i.lastModified ?? Date.now())) / 1e3}` } }) : new Response(null, { status: 404 });
      }
      case "POST": {
        let r = globalThis[ye], i = /* @__PURE__ */ __name2(async () => {
          let o = await e.json();
          o.data.tags === void 0 && (o.tags ??= G(e, me) ?? []), await a.set(n, o);
        }, "i");
        return r ? r.ctx.waitUntil(i()) : await i(), new Response(null, { status: 200 });
      }
      default:
        return new Response(null, { status: 405 });
    }
  } catch (s) {
    return console.error(s), new Response("Error handling cache request", { status: 500 });
  }
}
__name(W, "W");
__name2(W, "W");
async function ge() {
  return process.env.__NEXT_ON_PAGES__KV_SUSPENSE_CACHE ? D("kv") : D("cache-api");
}
__name(ge, "ge");
__name2(ge, "ge");
async function D(e) {
  let t = `./__next-on-pages-dist__/cache/${e}.js`, s = await k(t);
  return new s.default();
}
__name(D, "D");
__name2(D, "D");
function G(e, t) {
  return e.headers.get(t)?.split(",")?.filter(Boolean);
}
__name(G, "G");
__name2(G, "G");
function Z() {
  globalThis[J] || (xe(), globalThis[J] = true);
}
__name(Z, "Z");
__name2(Z, "Z");
function xe() {
  let e = globalThis.fetch;
  globalThis.fetch = async (...t) => {
    let s = new Request(...t), a = await Re(s);
    return a || (a = await W(s), a) ? a : (we(s), e(s));
  };
}
__name(xe, "xe");
__name2(xe, "xe");
async function Re(e) {
  if (e.url.startsWith("blob:")) try {
    let s = `./__next-on-pages-dist__/assets/${new URL(e.url).pathname}.bin`, a = (await k(s)).default, n = { async arrayBuffer() {
      return a;
    }, get body() {
      return new ReadableStream({ start(r) {
        let i = Buffer.from(a);
        r.enqueue(i), r.close();
      } });
    }, async text() {
      return Buffer.from(a).toString();
    }, async json() {
      let r = Buffer.from(a);
      return JSON.stringify(r.toString());
    }, async blob() {
      return new Blob(a);
    } };
    return n.clone = () => ({ ...n }), n;
  } catch {
  }
  return null;
}
__name(Re, "Re");
__name2(Re, "Re");
function we(e) {
  e.headers.has("user-agent") || e.headers.set("user-agent", "Next.js Middleware");
}
__name(we, "we");
__name2(we, "we");
var J = /* @__PURE__ */ Symbol.for("next-on-pages fetch patch");
u();
p();
l();
var Y = H(Q());
var E = class {
  static {
    __name(this, "E");
  }
  static {
    __name2(this, "E");
  }
  constructor(t, s, a, n, r) {
    this.routes = t;
    this.output = s;
    this.reqCtx = a;
    this.url = new URL(a.request.url), this.cookies = (0, Y.parse)(a.request.headers.get("cookie") || ""), this.path = this.url.pathname || "/", this.headers = { normal: new Headers(), important: new Headers() }, this.searchParams = new URLSearchParams(), x(this.searchParams, this.url.searchParams), this.checkPhaseCounter = 0, this.middlewareInvoked = [], this.wildcardMatch = r?.find((i) => i.domain === this.url.hostname), this.locales = new Set(n.collectedLocales);
  }
  url;
  cookies;
  wildcardMatch;
  path;
  status;
  headers;
  searchParams;
  body;
  checkPhaseCounter;
  middlewareInvoked;
  locales;
  checkRouteMatch(t, { checkStatus: s, checkIntercept: a }) {
    let n = v(t.src, this.path, t.caseSensitive);
    if (!n.match || t.methods && !t.methods.map((i) => i.toUpperCase()).includes(this.reqCtx.request.method.toUpperCase())) return;
    let r = { url: this.url, cookies: this.cookies, headers: this.reqCtx.request.headers, routeDest: t.dest };
    if (!t.has?.find((i) => {
      let o = I(i, r);
      return o.newRouteDest && (r.routeDest = o.newRouteDest), !o.valid;
    }) && !t.missing?.find((i) => I(i, r).valid) && !(s && t.status !== this.status)) {
      if (a && t.dest) {
        let i = /\/(\(\.+\))+/, o = i.test(t.dest), c = i.test(this.path);
        if (o && !c) return;
      }
      return { routeMatch: n, routeDest: r.routeDest };
    }
  }
  processMiddlewareResp(t) {
    let s = "x-middleware-override-headers", a = t.headers.get(s);
    if (a) {
      let c = new Set(a.split(",").map((d) => d.trim()));
      for (let d of c.keys()) {
        let h = `x-middleware-request-${d}`, y = t.headers.get(h);
        this.reqCtx.request.headers.get(d) !== y && (y ? this.reqCtx.request.headers.set(d, y) : this.reqCtx.request.headers.delete(d)), t.headers.delete(h);
      }
      t.headers.delete(s);
    }
    let n = "x-middleware-rewrite", r = t.headers.get(n);
    if (r) {
      let c = new URL(r, this.url), d = this.url.hostname !== c.hostname;
      this.path = d ? `${c}` : c.pathname, x(this.searchParams, c.searchParams), t.headers.delete(n);
    }
    let i = "x-middleware-next";
    t.headers.get(i) ? t.headers.delete(i) : !r && !t.headers.has("location") ? (this.body = t.body, this.status = t.status) : t.headers.has("location") && t.status >= 300 && t.status < 400 && (this.status = t.status), g(this.reqCtx.request.headers, t.headers), g(this.headers.normal, t.headers), this.headers.middlewareLocation = t.headers.get("location");
  }
  async runRouteMiddleware(t) {
    if (!t) return true;
    let s = t && this.output[t];
    if (!s || s.type !== "middleware") return this.status = 500, false;
    let a = await C(s, this.reqCtx, { path: this.path, searchParams: this.searchParams, headers: this.headers, status: this.status });
    return this.middlewareInvoked.push(t), a.status === 500 ? (this.status = a.status, false) : (this.processMiddlewareResp(a), true);
  }
  applyRouteOverrides(t) {
    !t.override || (this.status = void 0, this.headers.normal = new Headers(), this.headers.important = new Headers());
  }
  applyRouteHeaders(t, s, a) {
    !t.headers || (g(this.headers.normal, t.headers, { match: s, captureGroupKeys: a }), t.important && g(this.headers.important, t.headers, { match: s, captureGroupKeys: a }));
  }
  applyRouteStatus(t) {
    !t.status || (this.status = t.status);
  }
  applyRouteDest(t, s, a) {
    if (!t.dest) return this.path;
    let n = this.path, r = t.dest;
    this.wildcardMatch && /\$wildcard/.test(r) && (r = r.replace(/\$wildcard/g, this.wildcardMatch.value)), this.path = S(r, s, a);
    let i = /\/index\.rsc$/i.test(this.path), o = /^\/(?:index)?$/i.test(n), c = /^\/__index\.prefetch\.rsc$/i.test(n);
    i && !o && !c && (this.path = n);
    let d = /\.rsc$/i.test(this.path), h = /\.prefetch\.rsc$/i.test(this.path), y = this.path in this.output;
    d && !h && !y && (this.path = this.path.replace(/\.rsc/i, ""));
    let w = new URL(this.path, this.url);
    return x(this.searchParams, w.searchParams), T(this.path) || (this.path = w.pathname), n;
  }
  applyLocaleRedirects(t) {
    if (!t.locale?.redirect || !/^\^(.)*$/.test(t.src) && t.src !== this.path || this.headers.normal.has("location")) return;
    let { locale: { redirect: a, cookie: n } } = t, r = n && this.cookies[n], i = A(r ?? ""), o = A(this.reqCtx.request.headers.get("accept-language") ?? ""), h = [...i, ...o].map((y) => a[y]).filter(Boolean)[0];
    if (h) {
      !this.path.startsWith(h) && (this.headers.normal.set("location", h), this.status = 307);
      return;
    }
  }
  getLocaleFriendlyRoute(t, s) {
    return !this.locales || s !== "miss" ? t : $(t.src, this.locales) ? { ...t, src: t.src.replace(/\/\(\.\*\)\$$/, "(?:/(.*))?$") } : t;
  }
  async checkRoute(t, s) {
    let a = this.getLocaleFriendlyRoute(s, t), { routeMatch: n, routeDest: r } = this.checkRouteMatch(a, { checkStatus: t === "error", checkIntercept: t === "rewrite" }) ?? {}, i = { ...a, dest: r };
    if (!n?.match || i.middlewarePath && this.middlewareInvoked.includes(i.middlewarePath)) return "skip";
    let { match: o, captureGroupKeys: c } = n;
    if (this.applyRouteOverrides(i), this.applyLocaleRedirects(i), !await this.runRouteMiddleware(i.middlewarePath)) return "error";
    if (this.body !== void 0 || this.headers.middlewareLocation) return "done";
    this.applyRouteHeaders(i, o, c), this.applyRouteStatus(i);
    let h = this.applyRouteDest(i, o, c);
    if (i.check && !T(this.path)) if (h === this.path) {
      if (t !== "miss") return this.checkPhase(q(t));
      this.status = 404;
    } else if (t === "miss") {
      if (!(this.path in this.output) && !(this.path.replace(/\/$/, "") in this.output)) return this.checkPhase("filesystem");
      this.status === 404 && (this.status = void 0);
    } else return this.checkPhase("none");
    return !i.continue || i.status && i.status >= 300 && i.status <= 399 ? "done" : "next";
  }
  async checkPhase(t) {
    if (this.checkPhaseCounter++ >= 50) return console.error(`Routing encountered an infinite loop while checking ${this.url.pathname}`), this.status = 500, "error";
    this.middlewareInvoked = [];
    let s = true;
    for (let r of this.routes[t]) {
      let i = await this.checkRoute(t, r);
      if (i === "error") return "error";
      if (i === "done") {
        s = false;
        break;
      }
    }
    if (t === "hit" || T(this.path) || this.headers.normal.has("location") || !!this.body) return "done";
    if (t === "none") for (let r of this.locales) {
      let i = new RegExp(`/${r}(/.*)`), c = this.path.match(i)?.[1];
      if (c && c in this.output) {
        this.path = c;
        break;
      }
    }
    let a = this.path in this.output;
    if (!a && this.path.endsWith("/")) {
      let r = this.path.replace(/\/$/, "");
      a = r in this.output, a && (this.path = r);
    }
    if (t === "miss" && !a) {
      let r = !this.status || this.status < 400;
      this.status = r ? 404 : this.status;
    }
    let n = "miss";
    return a || t === "miss" || t === "error" ? n = "hit" : s && (n = q(t)), this.checkPhase(n);
  }
  async run(t = "none") {
    this.checkPhaseCounter = 0;
    let s = await this.checkPhase(t);
    return this.headers.normal.has("location") && (!this.status || this.status < 300 || this.status >= 400) && (this.status = 307), s;
  }
};
async function ee(e, t, s, a) {
  let n = new E(t.routes, s, e, a, t.wildcard), r = await te(n);
  return Ne(e, r, s);
}
__name(ee, "ee");
__name2(ee, "ee");
async function te(e, t = "none", s = false) {
  return await e.run(t) === "error" || !s && e.status && e.status >= 400 ? te(e, "error", true) : { path: e.path, status: e.status, headers: e.headers, searchParams: e.searchParams, body: e.body };
}
__name(te, "te");
__name2(te, "te");
async function Ne(e, { path: t = "/404", status: s, headers: a, searchParams: n, body: r }, i) {
  let o = a.normal.get("location");
  if (o) {
    if (o !== a.middlewareLocation) {
      let h = [...n.keys()].length ? `?${n.toString()}` : "";
      a.normal.set("location", `${o ?? "/"}${h}`);
    }
    return new Response(null, { status: s, headers: a.normal });
  }
  let c;
  if (r !== void 0) c = new Response(r, { status: s });
  else if (T(t)) {
    let h = new URL(t);
    x(h.searchParams, n), c = await fetch(h, e.request);
  } else c = await C(i[t], e, { path: t, status: s, headers: a, searchParams: n });
  let d = a.normal;
  return g(d, c.headers), g(d, a.important), c = new Response(c.body, { ...c, status: s || c.status, headers: d }), c;
}
__name(Ne, "Ne");
__name2(Ne, "Ne");
u();
p();
l();
function ae() {
  globalThis.__nextOnPagesRoutesIsolation ??= { _map: /* @__PURE__ */ new Map(), getProxyFor: Ee };
}
__name(ae, "ae");
__name2(ae, "ae");
function Ee(e) {
  let t = globalThis.__nextOnPagesRoutesIsolation._map.get(e);
  if (t) return t;
  let s = Me();
  return globalThis.__nextOnPagesRoutesIsolation._map.set(e, s), s;
}
__name(Ee, "Ee");
__name2(Ee, "Ee");
function Me() {
  let e = /* @__PURE__ */ new Map();
  return new Proxy(globalThis, { get: /* @__PURE__ */ __name2((t, s) => e.has(s) ? e.get(s) : Reflect.get(globalThis, s), "get"), set: /* @__PURE__ */ __name2((t, s, a) => je.has(s) ? Reflect.set(globalThis, s, a) : (e.set(s, a), true), "set") });
}
__name(Me, "Me");
__name2(Me, "Me");
var je = /* @__PURE__ */ new Set(["_nextOriginalFetch", "fetch", "__incrementalCache"]);
var Ie = Object.defineProperty;
var Ke = /* @__PURE__ */ __name2((...e) => {
  let t = e[0], s = e[1], a = "__import_unsupported";
  if (!(s === a && typeof t == "object" && t !== null && a in t)) return Ie(...e);
}, "Ke");
globalThis.Object.defineProperty = Ke;
globalThis.AbortController = class extends AbortController {
  constructor() {
    try {
      super();
    } catch (t) {
      if (t instanceof Error && t.message.includes("Disallowed operation called within global scope")) return { signal: { aborted: false, reason: null, onabort: /* @__PURE__ */ __name2(() => {
      }, "onabort"), throwIfAborted: /* @__PURE__ */ __name2(() => {
      }, "throwIfAborted") }, abort() {
      } };
      throw t;
    }
  }
};
var Pa = { async fetch(e, t, s) {
  ae(), Z();
  let a = await __ALSes_PROMISE__;
  if (!a) {
    let i = new URL(e.url), o = await t.ASSETS.fetch(`${i.protocol}//${i.host}/cdn-cgi/errors/no-nodejs_compat.html`), c = o.ok ? o.body : "Error: Could not access built-in Node.js modules. Please make sure that your Cloudflare Pages project has the 'nodejs_compat' compatibility flag set.";
    return new Response(c, { status: 503 });
  }
  let { envAsyncLocalStorage: n, requestContextAsyncLocalStorage: r } = a;
  return n.run({ ...t, NODE_ENV: "production", SUSPENSE_CACHE_URL: b }, async () => r.run({ env: t, ctx: s, cf: e.cf }, async () => {
    if (new URL(e.url).pathname.startsWith("/_next/image")) return B(e, { buildOutput: m, assetsFetcher: t.ASSETS, imagesConfig: f.images });
    let o = F(e);
    return ee({ request: o, ctx: s, assetsFetcher: t.ASSETS }, f, m, _);
  }));
} };

// node_modules/wrangler/templates/pages-dev-util.ts
function isRoutingRuleMatch(pathname, routingRule) {
  if (!pathname) {
    throw new Error("Pathname is undefined.");
  }
  if (!routingRule) {
    throw new Error("Routing rule is undefined.");
  }
  const ruleRegExp = transformRoutingRuleToRegExp(routingRule);
  return pathname.match(ruleRegExp) !== null;
}
__name(isRoutingRuleMatch, "isRoutingRuleMatch");
function transformRoutingRuleToRegExp(rule) {
  let transformedRule;
  if (rule === "/" || rule === "/*") {
    transformedRule = rule;
  } else if (rule.endsWith("/*")) {
    transformedRule = `${rule.substring(0, rule.length - 2)}(/*)?`;
  } else if (rule.endsWith("/")) {
    transformedRule = `${rule.substring(0, rule.length - 1)}(/)?`;
  } else if (rule.endsWith("*")) {
    transformedRule = rule;
  } else {
    transformedRule = `${rule}(/)?`;
  }
  transformedRule = `^${transformedRule.replaceAll(/\./g, "\\.").replaceAll(/\*/g, ".*")}$`;
  return new RegExp(transformedRule);
}
__name(transformRoutingRuleToRegExp, "transformRoutingRuleToRegExp");

// .wrangler/tmp/pages-9jxTg4/vcuq6v9fk3a.js
var define_ROUTES_default = { version: 1, description: "Built with @cloudflare/next-on-pages@1.13.16.", include: ["/*"], exclude: ["/_next/static/*"] };
var routes = define_ROUTES_default;
var pages_dev_pipeline_default = {
  fetch(request, env, context) {
    const { pathname } = new URL(request.url);
    for (const exclude of routes.exclude) {
      if (isRoutingRuleMatch(pathname, exclude)) {
        return env.ASSETS.fetch(request);
      }
    }
    for (const include of routes.include) {
      if (isRoutingRuleMatch(pathname, include)) {
        const workerAsHandler = Pa;
        if (workerAsHandler.fetch === void 0) {
          throw new TypeError("Entry point missing `fetch` handler");
        }
        return workerAsHandler.fetch(request, env, context);
      }
    }
    return env.ASSETS.fetch(request);
  }
};

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-C0XjOg/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = pages_dev_pipeline_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-C0XjOg/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
/*!
 * cookie
 * Copyright(c) 2012-2014 Roman Shtylman
 * Copyright(c) 2015 Douglas Christopher Wilson
 * MIT Licensed
 */
//# sourceMappingURL=vcuq6v9fk3a.js.map
