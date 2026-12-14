/* JL DESK — 販売ページの3点計測（visit / free_check / buy_click）
 *
 * 送るのは event・lang・utm_source・時刻だけ。入力文・IP・メールは送らない。
 * 受け口: https://jarvis-hq.tail55a5c5.ts.net/api/support-chat?mode=track
 *   送信は 1x1 画像（GET）。ページの動作には影響せず、失敗しても黙って諦める。
 *   ?track_test=1 を付けたページ表示は test=1 として別枠で数える（運用の数字に混ぜない）。
 */
(function () {
  "use strict";

  var BASE = "https://jarvis-hq.tail55a5c5.ts.net/api/support-chat";
  var fired = {};

  function pageLang() {
    var l = (document.documentElement.getAttribute("lang") || "").toLowerCase();
    return l.indexOf("zh") === 0 ? "zh" : "ja";
  }

  function utm() {
    var v = "";
    try {
      v = new URLSearchParams(window.location.search).get("utm_source") || "";
    } catch (e) {
      v = "";
    }
    v = String(v).toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 24);
    return v || "none";
  }

  function isTest() {
    try {
      return /(^|[?&])track_test=1(&|$)/.test(window.location.search);
    } catch (e) {
      return false;
    }
  }

  function send(ev) {
    try {
      if (fired[ev]) { return; }
      fired[ev] = 1;
      var u = BASE + "?mode=track&event=" + ev +
              "&lang=" + pageLang() +
              "&utm=" + encodeURIComponent(utm());
      if (isTest()) { u += "&test=1"; }
      u += "&_=" + (new Date()).getTime();
      var img = new Image(1, 1);
      img.referrerPolicy = "no-referrer";
      img.src = u;
    } catch (e) { /* 計測でページを壊さない */ }
  }

  /* 1) 訪問 */
  send("visit");

  /* 2) 無料診断の実行 / 3) 決済ボタン */
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) { return; }

    var a = t.closest("a[href]");
    if (a && /gumroad\.com\//i.test(a.href)) {
      send("buy_click");
      return;
    }

    var run = t.closest("#run,#sample-ja,#sample-zh");
    if (run) {
      var inp = document.getElementById("input");
      if (inp && inp.value && inp.value.replace(/\s/g, "").length >= 8) {
        send("free_check");
      }
    }
  }, false);

  window.JLGATE_TRACK = { send: send };
})();
