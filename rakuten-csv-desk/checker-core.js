/*! checker-core.js — 楽天RMS 商品CSV（normal-item.csv）ブラウザ内点検エンジン
 *  rakuten_csv_checker.py v0.9.0 の検査ロジックを JavaScript に移植したもの。
 *  データは一切外部へ送信しません（fetch/XHR/ビーコン無し・保存無し）。
 *  依存ライブラリ無し。ブラウザでも Node でも動くようにしてあります。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) { module.exports = factory(); }
  else { root.RakutenCsvCheck = factory(); }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var VERSION = "0.9.0-web1";

  /* ------------------------------------------------------------------ *
   * 定数
   * ------------------------------------------------------------------ */
  var REQUIRED_COLUMNS = [
    "商品管理番号（商品URL）", "商品名", "ジャンルID", "SKU管理番号", "通常購入販売価格", "在庫数"
  ];
  var TEXT_COLUMNS = ["商品名", "キャッチコピー", "PC用商品説明文", "スマートフォン用商品説明文",
    "PC用販売説明文", "商品番号"];
  var FLAG_COLUMNS = ["倉庫指定", "サーチ表示", "消費税", "SKU倉庫指定", "送料",
    "在庫戻しフラグ", "在庫切れ時の注文受付", "のし対応", "再入荷お知らせボタン",
    "メーカー提供情報表示", "商品オプション選択必須"];
  var DATETIME_COLUMNS = ["販売期間指定（開始日時）", "販売期間指定（終了日時）",
    "ポイント変倍率適用期間（開始日時）", "ポイント変倍率適用期間（終了日時）",
    "予約商品発売日"];

  var HALFWIDTH_KANA_RE = /[\uFF61-\uFF9F]/;
  var GAIDEPENDENT_RE = new RegExp(
    "[\u2460-\u2473\u3220-\u3229\u3231-\u3232\u3280-\u3289\u32A0-\u32B0" +
    "\u337B-\u337F\u33CD-\u33D9\uFE45-\uFE46\uFF5E\u301C\u2016\u2225" +
    "\u2103\u2109\u2116\u2121\u2122\u2160-\u217F\u3232]");
  var DANGEROUS_HTML_RE = /<\s*(script|iframe|object|embed|form|style|meta|link)\b[^>]*>|<\/\s*(script|iframe|object|embed|form|style)\s*>|\bon[a-z]+\s*=|javascript\s*:/gi;
  var IMAGE_EXT_RE = /\.(gif|jpe?g|png)$/i;
  var JAN_LIKE_BAD_RE = /^[0-9]([.,][0-9]+)?[eE]\+?[0-9]+$/;
  var ID_RE = /^[0-9a-z\-_]+$/;
  var GENRE_RE = /^[0-9]{1,6}$/;
  var PRICE_RE = /^[0-9]{1,9}$/;
  var STOCK_RE = /^[+-]?[0-9]{1,10}$/;

  var DATE_PATTERNS = [
    [/^([0-9]{4})[\/-]([0-9]{1,2})[\/-]([0-9]{1,2})[ T]([0-9]{1,2}):([0-9]{2})(?::([0-9]{2}))?$/, "sec"],
    [/^([0-9]{4})[\/-]([0-9]{1,2})[\/-]([0-9]{1,2})[ T]([0-9]{1,2})時([0-9]{1,2})分?$/, "jp"],
    [/^([0-9]{4})[\/-]([0-9]{1,2})[\/-]([0-9]{1,2})$/, "date"],
    [/^([0-9]{4})年([0-9]{1,2})月([0-9]{1,2})日\s*([0-9]{1,2}):([0-9]{2})$/, "kanji"]
  ];

  var SEVERITY_ORDER = { ERROR: 0, WARN: 1, INFO: 2 };

  /* CP932 で表現できる文字のビットマップ（BMP 65536ビット = 8192バイト）。
     rakuten_csv_checker.py と同じ条件（Python の cp932 エンコーダで1文字ずつ検証）で生成。 */
  var CP932_BITS_B64 = "/////////////////////wEAAACMEVMAAACAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/v/7A/7/+wMAAAAAAAACAP//////////AgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYTNjAA0IAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACABAAAIIAAAAAAAA/wP/AwAADwAAAAAAAAAUAAAAAACNCQbkoV8wIAAABADDDAAAzAAAACAAAIAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8PAAAAAAAAAAAAAAAAAAAAAAAPkJk5OZmZmQQIAAAAAAAAAAAAAAMADDDAyAAAAIAAAGAAAAAAAAAABQAAAACkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA7/8/sAAAAAD+////////////D3j+////////////f3gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYCAAAAAAAAAAAAAAAA8AEAAAAAAAAAAAAACCAQAcwIQAgAJoIAAAAAeADAAHACAAAAECAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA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AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAwP///z8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/v////////////9//v////////8AAAAAAAAAAD8AAAA=";
  var CP932_BITS = null;
  function cp932Bits() {
    if (CP932_BITS) return CP932_BITS;
    var bin = "";
    if (typeof atob === "function") { bin = atob(CP932_BITS_B64); }
    else if (typeof Buffer !== "undefined") { bin = Buffer.from(CP932_BITS_B64, "base64").toString("binary"); }
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    CP932_BITS = arr;
    return arr;
  }

  /* ------------------------------------------------------------------ *
   * 正規化ユーティリティ
   * ------------------------------------------------------------------ */
  function normKey(name) {
    var s = (name == null ? "" : String(name)).normalize("NFKC");
    s = s.replace(/\s+/g, "");
    s = s.replace(/（/g, "(").replace(/）/g, ")");
    return s.toLowerCase();
  }

  function halfwidth(s) {
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c === 0x3000) out += " ";
      else if (c >= 0xFF01 && c <= 0xFF5E) out += String.fromCharCode(c - 0xFEE0);
      else out += s[i];
    }
    return out;
  }

  function cp932OkChar(ch) {
    var cp = ch.codePointAt(0);
    if (cp > 0xFFFF) return false;
    var bits = cp932Bits();
    return (bits[cp >> 3] >> (cp & 7)) & 1;
  }

  function utf8Len(ch) {
    var cp = ch.codePointAt(0);
    if (cp < 0x80) return 1;
    if (cp < 0x800) return 2;
    if (cp < 0x10000) return 3;
    return 4;
  }

  function sjisBytes(s) {
    var total = 0;
    var chars = Array.from(s);
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      if (HALFWIDTH_KANA_RE.test(ch)) { total += 2; continue; }
      if (cp932OkChar(ch)) { total += ch.codePointAt(0) < 0x80 ? 1 : 2; }
      else { total += utf8Len(ch); }
    }
    return total;
  }

  function isEmoji(cp) {
    return (cp >= 0x1F000 && cp <= 0x1FAFF) ||
      (cp >= 0x2600 && cp <= 0x27BF) ||
      (cp >= 0x2B00 && cp <= 0x2BFF) ||
      (cp >= 0xFE00 && cp <= 0xFE0F) ||
      cp === 0x200D || cp === 0x20E3;
  }

  function badChars(s) {
    var out = [];
    var chars = Array.from(s);
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      if (ch === "\t") continue;
      var cp = ch.codePointAt(0);
      if (isEmoji(cp) || !cp932OkChar(ch)) out.push(ch);
      else if (cp < 0x20 || cp === 0x7F) out.push(ch);
    }
    return out;
  }

  function normalizeNumber(s) {
    var t = halfwidth(s).trim();
    t = t.replace(/,/g, "").replace(/，/g, "");
    t = t.replace(/¥/g, "").replace(/￥/g, "").replace(/円/g, "").replace(/ /g, "");
    return t;
  }

  function parseDateTime(s) {
    var t = halfwidth(s).trim();
    for (var i = 0; i < DATE_PATTERNS.length; i++) {
      var rx = DATE_PATTERNS[i][0], kind = DATE_PATTERNS[i][1];
      var m = rx.exec(t);
      if (!m) continue;
      var y = +m[1], mo = +m[2], d = +m[3];
      if (kind === "date") return { kind: "date", y: y, mo: mo, d: d, hh: 0, mi: 0, sec: false };
      var hh = +m[4], mi = +m[5];
      var sec = kind === "sec" && !!m[6];
      return { kind: "datetime", y: y, mo: mo, d: d, hh: hh, mi: mi, sec: sec };
    }
    return null;
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function fmtDateTime(p) {
    return p.y + "/" + pad2(p.mo) + "/" + pad2(p.d) + " " + pad2(p.hh) + ":" + pad2(p.mi);
  }

  /* ------------------------------------------------------------------ *
   * 文字コード・区切り・CSV解析
   * ------------------------------------------------------------------ */
  function makeDecoder(label, fatal) {
    if (typeof TextDecoder === "undefined") return null;
    try { return new TextDecoder(label, { fatal: !!fatal }); } catch (e) { return null; }
  }

  function tryDecode(bytes, label, fatal) {
    var dec = makeDecoder(label, fatal);
    if (!dec) return null;
    try { return dec.decode(bytes); } catch (e) { return null; }
  }

  function detectEncoding(bytes) {
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      return { enc: "utf-8-sig", label: "UTF-8 (BOM付き)",
        note: "UTF-8のBOMが付いています。楽天の商品CSVはShift_JIS指定です。" };
    }
    var sjis = tryDecode(bytes, "shift_jis", true);
    var utf8 = tryDecode(bytes, "utf-8", true);
    /* 両方で読めてしまうファイルは、非ASCIIを含むならUTF-8とみなす
       （Shift_JISの日本語は通常UTF-8として不正になるため、この分岐はまれ）。 */
    if (utf8 !== null && /[^\x00-\x7F]/.test(utf8)) {
      return { enc: "utf-8", label: "UTF-8",
        note: "UTF-8として読み込みました。楽天の商品CSVはShift_JIS指定です。" };
    }
    if (sjis !== null) {
      var nonAscii = /[^\x00-\x7F]/.test(sjis);
      return { enc: "cp932", label: nonAscii ? "Shift_JIS (cp932)" : "ASCII互換 (Shift_JISとして読込)", note: "" };
    }
    if (utf8 !== null) {
      return { enc: "utf-8", label: "UTF-8",
        note: "UTF-8として読み込みました。楽天の商品CSVはShift_JIS指定です。" };
    }
    return { enc: "cp932", label: "Shift_JIS (一部文字化け)",
      note: "Shift_JISとして読めないバイト列があります。" };
  }

  function decodeForRead(bytes, enc) {
    if (enc === "utf-8-sig" || enc === "utf-8") {
      var t = tryDecode(bytes, "utf-8", false);
      return t === null ? "" : t;
    }
    var s = tryDecode(bytes, "shift_jis", false);
    return s === null ? "" : s;
  }

  function sniffDelimiter(text) {
    var line = text.split(/\r\n|\r|\n/)[0] || "";
    var tabs = (line.match(/\t/g) || []).length;
    var commas = (line.match(/,/g) || []).length;
    return tabs > commas ? "\t" : ",";
  }

  /* RFC4180 準拠の簡易パーサ。Python の csv.reader（既定 dialect）に合わせています。 */
  function parseCsv(text, delim) {
    var rows = [], row = [], field = "", inQ = false, i = 0, n = text.length;
    var errors = [];
    while (i < n) {
      var ch = text[i];
      if (inQ) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += ch; i++; continue;
      }
      if (ch === '"' && field === "") { inQ = true; i++; continue; }
      if (ch === delim) { row.push(field); field = ""; i++; continue; }
      if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        i++;
        if (field === "" && row.length === 0) { rows.push([]); }
        else { row.push(field); rows.push(row); row = []; field = ""; }
        continue;
      }
      field += ch; i++;
    }
    if (inQ) {
      /* Python の csv.reader（strict=False）はここで例外を出さず、残りを1フィールドとして返す */
      row.push(field);
      rows.push(row);
    } else if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return { rows: rows, errors: errors };
  }

  function buildColmap(header) {
    var m = {};
    for (var i = 0; i < header.length; i++) {
      var k = normKey(header[i]);
      if (k && !(k in m)) m[k] = i;
    }
    return m;
  }
  function col(m, name) {
    var k = normKey(name);
    return (k in m) ? m[k] : -1;
  }
  function get(row, idx) {
    if (idx < 0 || idx >= row.length) return "";
    var v = row[idx];
    return v == null ? "" : v;
  }
  function isEmpty(s) { return s == null || String(s).trim() === ""; }

  function charNames(s) {
    var out = [];
    var chars = Array.from(s).slice(0, 8);
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      var cp = ch.codePointAt(0);
      var hex = "U+" + ("0000" + cp.toString(16).toUpperCase()).slice(-4);
      if (cp > 0xFFFF) hex = "U+" + cp.toString(16).toUpperCase();
      var tag = isEmoji(cp) ? "（絵文字）" : "";
      out.push(hex + tag);
    }
    return out.join(", ");
  }

  var _cache = { flagSet: null, datetimeSet: null, idSet: null, byteLimit: null };
  function flagSet() { if (!_cache.flagSet) _cache.flagSet = new Set(FLAG_COLUMNS.map(normKey)); return _cache.flagSet; }
  function datetimeSet() { if (!_cache.datetimeSet) _cache.datetimeSet = new Set(DATETIME_COLUMNS.map(normKey)); return _cache.datetimeSet; }
  function idSet() { if (!_cache.idSet) _cache.idSet = new Set(["商品管理番号（商品URL）", "SKU管理番号"].map(normKey)); return _cache.idSet; }

  function byteLimitFor(nkey) {
    if (!_cache.byteLimit) {
      var t = {
        "商品管理番号(商品url)": 32, "商品番号": 32, "商品名": 255, "キャッチコピー": 174,
        "pc用商品説明文": 10240, "スマートフォン用商品説明文": 10240, "pc用販売説明文": 10240,
        "ジャンルid": 6, "sku管理番号": 32, "システム連携用sku番号": 96, "メーカー提供情報表示": 255,
        "カタログid": 30, "カタログidなしの理由": 2, "sku画像タイプ": 255, "sku画像パス": 255,
        "sku画像名(alt)": 255, "選択肢タイプ": 1, "商品オプション項目名": 255, "商品オプション選択必須": 1,
        "二重価格文言管理番号": 2, "注文受付数": 3, "在庫あり時納期管理番号": 10,
        "在庫切れ時納期管理番号": 10, "送料区分1": 2, "送料区分2": 2,
        "地域別個別送料管理番号": 2, "単品配送設定使用": 1, "海外配送管理番号": 1,
        "商品情報レイアウト": 2, "消費税率": 64, "サーチ表示": 1,
        "ヘッダー・フッター・レフトナビ": 60, "表示項目の並び順": 60,
        "共通説明文(小)": 60, "目玉商品": 60, "共通説明文(大)": 60,
        "動画": 2048, "白背景画像タイプ": 255, "白背景画像パス": 255,
        "在庫あり時出荷リードタイム": 60, "在庫切れ時出荷リードタイム": 60,
        "配送リードタイム": 60, "闇市パスワード": 32, "非製品属性タグid": 256
      };
      var prefixes = [
        ["商品画像タイプ", 255], ["商品画像パス", 255], ["商品画像名(alt)", 255],
        ["商品オプション選択肢", 32], ["バリエーション項目キー", 64],
        ["バリエーション項目選択肢", 32], ["バリエーション項目キー定義", 64],
        ["バリエーション項目名定義", 32], ["バリエーション2選択肢定義", 32],
        ["バリエーション3選択肢定義", 32], ["バリエーション4選択肢定義", 32],
        ["バリエーション5選択肢定義", 32], ["バリエーション6選択肢定義", 32],
        ["バリエーション1選択肢定義", 32], ["自由入力行(項目)", 40],
        ["自由入力行(値)", 140], ["セット商品用カタログid", 30]
      ];
      _cache.byteLimit = { exact: t, prefixes: prefixes };
    }
    var tbl = _cache.byteLimit;
    if (Object.prototype.hasOwnProperty.call(tbl.exact, nkey)) return tbl.exact[nkey];
    for (var i = 0; i < tbl.prefixes.length; i++) {
      if (nkey.indexOf(tbl.prefixes[i][0]) === 0) return tbl.prefixes[i][1];
    }
    return null;
  }

  /* ------------------------------------------------------------------ *
   * 検査本体
   * ------------------------------------------------------------------ */
  function finding(level, code, row, colName, item, msgJa, fixJa) {
    return { level: level, code: code, row: row, column: colName, item: item, message: msgJa, fix: fixJa || "" };
  }

  function validate(rows, header, filename, encLabel, encNote) {
    var out = [];
    var m = buildColmap(header);
    var base = String(filename || "");

    if (base.toLowerCase().indexOf("normal-item") !== 0) {
      out.push(finding("ERROR", "F001", 0, "", "ファイル名",
        "ファイル名が normal-item で始まっていません（" + base + "）。楽天は normal-item で始まるファイルのみ取り込みます。",
        "ファイル名を normal-item.csv（または normal-item_日付.csv）に変更してください。"));
    }

    for (var ri = 0; ri < REQUIRED_COLUMNS.length; ri++) {
      var nm = REQUIRED_COLUMNS[ri];
      if (col(m, nm) < 0) {
        out.push(finding("ERROR", "H001", 1, nm, "必須列の欠落",
          "必須列「" + nm + "」がヘッダーにありません。",
          "RMSからダウンロードしたCSVのヘッダーを使用してください（列の削除・改名は不可）。"));
      }
    }

    if (col(m, "コントロールカラム") >= 0) {
      out.push(finding("ERROR", "H002", 1, "コントロールカラム", "旧仕様",
        "コントロールカラム（n/u/d）は normal-item.csv では使用できません（旧item.csv/select.csvの仕様）。",
        "SKU対応版の normal-item.csv に置き換えてください。削除は item-delete.csv を使います。"));
    }

    var hdrLen = header.length;
    var hasEmptyHeader = false;
    for (var hi = 0; hi < header.length; hi++) { if (normKey(header[hi]) === "") { hasEmptyHeader = true; break; } }
    if (hasEmptyHeader) {
      out.push(finding("ERROR", "H003", 1, "", "空の列名",
        "ヘッダーに空の列名があります（余分な列の可能性）。",
        "データ右側の余分な列・空白列を削除してください。"));
    }

    /* ---- 行の解析 ---- */
    var body = [], unknownPids = {}, allPids = [], dataRows = 0;
    for (var r = 1; r < rows.length; r++) {
      var row = rows[r];
      var ridx = r + 1;
      var allEmpty = true;
      for (var k = 0; k < row.length; k++) { if (!isEmpty(row[k])) { allEmpty = false; break; } }
      if (allEmpty) {
        out.push(finding("ERROR", "R001", ridx, "", "空行",
          "空の行があります。データ下の空白行はエラーの原因になります。",
          "空行を削除してください。"));
        continue;
      }
      dataRows++;
      if (row.length && !isEmpty(row[0])) allPids.push(String(row[0]).trim());
      if (row.length !== hdrLen) {
        out.push(finding("ERROR", "R002", ridx, "", "列数不一致",
          "列数が " + row.length + " で、ヘッダーの " + hdrLen +
          " 列と一致しません（説明文のカンマ・改行・引用符の崩れが原因のことが多い）。",
          "該当行の商品説明文のカンマ・改行を確認し、フィールド全体を二重引用符で囲んでください。"));
        if (row.length && !isEmpty(row[0])) unknownPids[String(row[0]).trim()] = true;
        continue;
      }
      body.push({ ridx: ridx, row: row });
    }

    var iPid = col(m, "商品管理番号（商品URL）"), iSel = col(m, "選択肢タイプ"),
      iSku = col(m, "SKU管理番号"), iName = col(m, "商品名"), iGenre = col(m, "ジャンルID"),
      iPrice = col(m, "通常購入販売価格"), iStock = col(m, "在庫数"),
      iCat = col(m, "カタログID"), iCatReason = col(m, "カタログIDなしの理由"),
      iOptName = col(m, "商品オプション項目名");

    var productRows = {}, skuSeen = {}, lastPid = null, closed = {};

    for (var b = 0; b < body.length; b++) {
      var ridx2 = body[b].ridx, row2 = body[b].row;
      var pid = get(row2, iPid).trim();
      var sel = get(row2, iSel).trim();
      var sku = get(row2, iSku).trim();

      if (isEmpty(pid)) {
        out.push(finding("ERROR", "R010", ridx2, "商品管理番号（商品URL）", "行種別",
          "商品管理番号が空です。全レベルの行で必須です。",
          "商品管理番号（商品URL）を入力してください。"));
        continue;
      }

      var ids = [["商品管理番号（商品URL）", pid], ["SKU管理番号", sku]];
      for (var ii = 0; ii < ids.length; ii++) {
        var iname = ids[ii][0], val = ids[ii][1];
        if (!val) continue;
        var bytes = sjisBytes(val);
        if (!ID_RE.test(val) || bytes < 2 || bytes > 32) {
          out.push(finding("ERROR", "R011", ridx2, iname, "ID形式",
            iname + "「" + val + "」が形式外です（半角小文字英数字・ハイフン・アンダースコア、2〜32バイト）。",
            "全角・大文字・空白を半角小文字に直してください。"));
        }
      }

      var kind;
      if (sel && sku) {
        out.push(finding("ERROR", "R012", ridx2, "選択肢タイプ/SKU管理番号", "行種別",
          "選択肢タイプとSKU管理番号が同じ行に入っています（エラーになる組合せ）。",
          "商品オプションレベル行とSKUレベル行を分けてください。"));
        kind = "invalid";
      } else if (sel) kind = "option";
      else if (sku) kind = "sku";
      else kind = "product";

      if (pid !== lastPid) {
        if (lastPid !== null) closed[lastPid] = true;
        if (closed[pid]) {
          out.push(finding("ERROR", "R013", ridx2, "商品管理番号（商品URL）", "行の並び",
            "同じ商品管理番号の行が離れた位置に分かれています（SKUは商品ごとに連続させる必要があります）。",
            "同一商品の行をまとめて並べてください。"));
        }
        lastPid = pid;
      }
      if (kind === "invalid") continue;
      if (kind !== "product") {
        if (!(pid in productRows) && !(pid in unknownPids)) {
          out.push(finding("ERROR", "R014", ridx2, "商品管理番号（商品URL）", "行構造",
            "商品レベル行（商品管理番号のみの行）が先にありません。SKU単独では登録できません。",
            "同じ商品管理番号の商品レベル行を先に置いてください。"));
        }
      }

      if (kind === "product") {
        if (pid in productRows) {
          out.push(finding("WARN", "R015", ridx2, "商品管理番号（商品URL）", "行構造",
            "同じ商品の商品レベル行が複数あります。", "商品レベル行は1商品1行にしてください。"));
        }
        productRows[pid] = ridx2;

        var pname = get(row2, iName);
        if (isEmpty(pname)) {
          out.push(finding("ERROR", "R020", ridx2, "商品名", "必須",
            "商品名が空です（新規登録では必須）。", "商品名を入力してください。"));
        }
        var gj = get(row2, iGenre);
        if (isEmpty(gj)) {
          out.push(finding("ERROR", "R021", ridx2, "ジャンルID", "必須",
            "ジャンルIDが空です（新規登録では必須）。", "RMSで該当ジャンルのIDを確認して入力してください。"));
        } else if (!GENRE_RE.test(gj.trim())) {
          out.push(finding("ERROR", "R022", ridx2, "ジャンルID", "形式",
            "ジャンルID「" + gj + "」が半角数字6桁以内になっていません。",
            "RMSのジャンルIDを半角数字で入力してください。"));
        }
      }

      if (kind === "sku") {
        var price = get(row2, iPrice), stock = get(row2, iStock);
        if (isEmpty(price)) {
          out.push(finding("ERROR", "R030", ridx2, "通常購入販売価格", "必須",
            "販売価格が空です（通常商品・予約商品は必須）。", "半角数字で販売価格を入力してください。"));
        } else if (!PRICE_RE.test(price.trim())) {
          out.push(finding("ERROR", "R031", ridx2, "通常購入販売価格", "形式",
            "販売価格「" + price + "」が半角数字（0〜999,999,999）になっていません。",
            "桁区切り・通貨記号・全角数字を外し、半角数字のみにしてください。"));
        }
        if (isEmpty(stock)) {
          out.push(finding("ERROR", "R032", ridx2, "在庫数", "必須",
            "在庫数が空です（必須）。", "0〜99999の半角数字で入力してください（0も意味のある値です）。"));
        } else if (!STOCK_RE.test(stock.trim())) {
          out.push(finding("ERROR", "R033", ridx2, "在庫数", "形式",
            "在庫数「" + stock + "」が数値になっていません。",
            "半角数字で入力してください（増減指定は +12 / -3 のように先頭記号）。"));
        } else {
          var v = parseInt(stock.trim().replace(/^\+/, ""), 10);
          if (!(v >= -99999 && v <= 99999)) {
            out.push(finding("WARN", "R034", ridx2, "在庫数", "範囲",
              "在庫数 " + stock + " が有効範囲（0〜99999）外です。",
              "実在庫に合わせて0〜99999の範囲で指定してください。"));
          }
        }

        var cat = get(row2, iCat).trim(), reason = get(row2, iCatReason).trim();
        if (isEmpty(cat) && isEmpty(reason)) {
          out.push(finding("ERROR", "R035", ridx2, "カタログID", "必須（いずれか）",
            "カタログIDとカタログIDなしの理由がどちらも空です（新規登録ではどちらか一方が必要）。",
            "JANコード等をカタログIDに入れるか、理由コード（1〜5）を入力してください。"));
        }
        if (cat && JAN_LIKE_BAD_RE.test(cat)) {
          out.push(finding("WARN", "R036", ridx2, "カタログID", "指数表記",
            "カタログID「" + cat + "」が指数表記になっています（Excelで数値変換された可能性）。",
            "元のJANコードを文字列として入力し直してください。"));
        }
        if (reason && ["1", "2", "3", "4", "5"].indexOf(reason) < 0) {
          out.push(finding("ERROR", "R037", ridx2, "カタログIDなしの理由", "値",
            "カタログIDなしの理由「" + reason + "」は1〜5のいずれかです。",
            "1:セット商品 2:サービス商品 3:当店オリジナル商品 4:項目選択肢別在庫商品 5:該当商品コードなし"));
        }

        var key = pid + "\u0000" + sku;
        if (key in skuSeen) {
          out.push(finding("ERROR", "R038", ridx2, "SKU管理番号", "重複",
            "同じ商品内でSKU管理番号「" + sku + "」が重複しています（" + skuSeen[key] + "行目）。",
            "SKU管理番号を一意にしてください。"));
        } else {
          skuSeen[key] = ridx2;
        }
      }

      if (sel) {
        var optname = get(row2, iOptName);
        if (isEmpty(optname)) {
          out.push(finding("ERROR", "R040", ridx2, "商品オプション項目名", "必須",
            "選択肢タイプを設定した行は商品オプション項目名が必須です。",
            "項目名（例：名入れ）を入力してください。"));
        }
        if (["s", "c", "f"].indexOf(sel) < 0) {
          out.push(finding("ERROR", "R041", ridx2, "選択肢タイプ", "値",
            "選択肢タイプ「" + sel + "」は s / c / f のいずれかです。",
            "s:セレクトボックス c:チェックボックス f:フリーテキスト"));
        }
      }
    }

    /* ---- 全列の値検査 ---- */
    var flags = flagSet(), dts = datetimeSet();
    for (var b2 = 0; b2 < body.length; b2++) {
      var ridx3 = body[b2].ridx, row3 = body[b2].row;
      for (var ci = 0; ci < header.length; ci++) {
        if (ci >= row3.length) continue;
        var value = row3[ci];
        if (value == null || value === "") continue;
        var name = String(header[ci] == null ? "" : header[ci]).trim();
        var nkey = normKey(name);

        var limit = byteLimitFor(nkey);
        if (limit) {
          var actual = sjisBytes(value);
          if (actual > limit) {
            out.push(finding("ERROR", "V010", ridx3, name, "文字数超過",
              "「" + name + "」が" + actual + "バイトです（上限" + limit + "バイト・Shift_JIS換算）。",
              "文言を短くするか、説明文を分割してください。"));
          }
        }

        var bad = badChars(value);
        if (bad.length) {
          var uniq = Array.from(new Set(bad)).sort().join("");
          out.push(finding("ERROR", "V020", ridx3, name, "使用不可文字",
            "Shift_JISで扱えない文字/絵文字が含まれています（" + charNames(uniq) + "）。",
            "該当文字を削除するか、別の表記に置き換えてください。"));
        }

        var gm = GAIDEPENDENT_RE.exec(value);
        if (gm) {
          out.push(finding("WARN", "V021", ridx3, name, "機種依存文字",
            "機種依存文字（" + gm[0] + "）が含まれています。環境により文字化け・登録エラーの原因になります。",
            "「(1)」「No.」など代替表記に置き換えてください。"));
        }

        DANGEROUS_HTML_RE.lastIndex = 0;
        var dm = DANGEROUS_HTML_RE.exec(value);
        if (dm) {
          out.push(finding("ERROR", "V030", ridx3, name, "HTMLタグ",
            "商品ページに影響するタグ・属性（" + dm[0].slice(0, 40) + "）が含まれています。",
            "script/iframe/form/style と on〜 属性、javascript: は使用できません。削除してください。"));
        }

        if (flags.has(nkey) && ["0", "1"].indexOf(value.trim()) < 0) {
          out.push(finding("ERROR", "V040", ridx3, name, "フラグ値",
            "「" + name + "」の値「" + value + "」は 0 または 1 です。",
            "0/1の半角数字で指定してください。"));
        }
        if (nkey === normKey("消費税率") && ["0", "0.08", "0.1"].indexOf(value.trim()) < 0) {
          out.push(finding("ERROR", "V041", ridx3, name, "税率",
            "消費税率「" + value + "」は 0 / 0.08 / 0.1（空欄可）のいずれかです。",
            "店舗の税率設定を使う場合は空欄にしてください。"));
        }
        if (nkey === normKey("ポイント変倍率")) {
          var pv = parseInt(value.trim(), 10);
          if (!(String(pv) === value.trim() && pv >= 2 && pv <= 20)) {
            out.push(finding("ERROR", "V042", ridx3, name, "ポイント",
              "ポイント変倍率「" + value + "」は2〜20の整数です。", "使わない場合は空欄にしてください。"));
          }
        }
        if (nkey === normKey("在庫表示")) {
          var iv = value.trim();
          if (["-1", "0"].indexOf(iv) < 0 && !/^[0-9]{1,2}$/.test(iv)) {
            out.push(finding("ERROR", "V043", ridx3, name, "在庫表示",
              "在庫表示「" + value + "」は -1 / 0 / 1〜20 のいずれかです。",
              "在庫数の表示方法を確認してください。"));
          }
        }
        if (dts.has(nkey)) {
          var parsed = parseDateTime(value);
          if (!parsed) {
            out.push(finding("ERROR", "V050", ridx3, name, "日時形式",
              "「" + name + "」の日時「" + value + "」が形式外です（YYYY/MM/DD HH:MM）。",
              "例：2026/01/15 09:00（秒まで入れるとエラーになります）。"));
          } else if (parsed.kind === "datetime" && parsed.sec) {
            out.push(finding("ERROR", "V051", ridx3, name, "日時形式",
              "「" + name + "」に秒が入っています（秒指定はエラー）。",
              "分まで（YYYY/MM/DD HH:MM）にしてください。"));
          }
        }
        if (nkey.indexOf(normKey("商品画像パス")) === 0 ||
          nkey === normKey("SKU画像パス") || nkey === normKey("白背景画像パス")) {
          if (value.trim() && !IMAGE_EXT_RE.test(value.trim())) {
            out.push(finding("ERROR", "V060", ridx3, name, "画像形式",
              "画像パス「" + value.trim() + "」の拡張子が gif/jpg/png ではありません。",
              "対応形式（gif/jpg/png）で保存し直すか、画像を再登録してください。"));
          }
        }
      }
    }

    /* ---- 販売期間の前後関係 ---- */
    var sIdx = col(m, "販売期間指定（開始日時）"), eIdx = col(m, "販売期間指定（終了日時）");
    if (sIdx >= 0 && eIdx >= 0) {
      for (var b3 = 0; b3 < body.length; b3++) {
        var ps = parseDateTime(get(body[b3].row, sIdx));
        var pe = parseDateTime(get(body[b3].row, eIdx));
        if (ps && pe) {
          var a = [ps.y, ps.mo, ps.d, ps.hh, ps.mi], z = [pe.y, pe.mo, pe.d, pe.hh, pe.mi];
          var gt = false;
          for (var q = 0; q < 5; q++) { if (a[q] > z[q]) { gt = true; break; } if (a[q] < z[q]) break; }
          if (gt) {
            out.push(finding("WARN", "V070", body[b3].ridx, "販売期間指定", "前後関係",
              "販売期間の開始日時が終了日時より後になっています。", "開始＜終了になるよう修正してください。"));
          }
        }
      }
    }

    var products = 0, seenP = {};
    for (var ap = 0; ap < allPids.length; ap++) { if (!seenP[allPids[ap]]) { seenP[allPids[ap]] = 1; products++; } }
    var skus = 0;
    for (var sk = 0; sk < body.length; sk++) { if (get(body[sk].row, iSku).trim()) skus++; }

    var summary = {
      file: base, encoding: encLabel, encodingNote: encNote,
      rows: dataRows, products: products, skus: skus,
      errors: 0, warnings: 0, infos: 0
    };
    countLevels(out, summary);
    return { findings: out, summary: summary };
  }

  function countLevels(findings, summary) {
    var e = 0, w = 0, i = 0;
    for (var k = 0; k < findings.length; k++) {
      if (findings[k].level === "ERROR") e++;
      else if (findings[k].level === "WARN") w++;
      else i++;
    }
    summary.errors = e; summary.warnings = w; summary.infos = i;
  }

  function sortFindings(list) {
    return list.slice().sort(function (a, b) {
      var s = SEVERITY_ORDER[a.level] - SEVERITY_ORDER[b.level];
      if (s) return s;
      if (a.row !== b.row) return a.row - b.row;
      return a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
    });
  }

  function runCheck(bytes, filename) {
    var findings = [];
    var det = detectEncoding(bytes);
    var label = det.label, note = det.note;

    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      findings.push(finding("ERROR", "E001", 0, "", "文字コード",
        "UTF-8のBOMが付いています。楽天の商品CSVはShift_JISで保存する必要があります。",
        "このツールの有料版ではShift_JISへの変換も行えます（現在は準備中）。"));
    } else if (det.enc !== "cp932") {
      findings.push(finding("ERROR", "E002", 0, "", "文字コード",
        "文字コードが " + label + " です（楽天の商品CSVはShift_JIS）。文字化けや取込エラーの原因になります。",
        "Excelなら「CSV（カンマ区切り）」で保存し直してください（「CSV UTF-8」は不可）。"));
    }

    var text = decodeForRead(bytes, det.enc);
    if (det.label.indexOf("文字化け") >= 0) {
      findings.push(finding("ERROR", "E003", 0, "", "文字コード",
        "Shift_JISとして読めないバイト列があり、一部が「?」に置き換わっています。",
        "元のファイルを文字コード指定で開き直し、必要なら変換してください。"));
    }
    if (text.indexOf("\u0000") >= 0) {
      findings.push(finding("ERROR", "E004", 0, "", "文字コード",
        "NUL（0x00）バイトが含まれています（UTF-16等で保存された可能性）。",
        "CSV（カンマ区切り）で保存し直してください。"));
    }

    var delim = sniffDelimiter(text);
    if (delim !== ",") {
      findings.push(finding("ERROR", "E005", 0, "", "区切り文字",
        "区切り文字がカンマではありません（タブ区切りの可能性）。",
        "CSV（カンマ区切り）で保存し直してください。"));
    }

    var parsed = parseCsv(text, delim);
    var rows = parsed.rows;
    if (!rows.length) {
      findings.push(finding("ERROR", "E006", 0, "", "空ファイル", "データを読み取れませんでした。", ""));
      var empty = { file: filename, encoding: label, encodingNote: note, rows: 0, products: 0, skus: 0, errors: 0, warnings: 0, infos: 0 };
      countLevels(findings, empty);
      return { findings: sortFindings(findings), summary: empty };
    }

    var res = validate(rows, rows[0], filename, label, note);
    var seen = {};
    for (var i = 0; i < res.findings.length; i++) {
      var f = res.findings[i];
      var key = [f.level, f.code, f.row, f.column, f.message].join("\u0001");
      if (seen[key]) continue;
      seen[key] = 1;
      findings.push(f);
    }
    var summary = res.summary;
    countLevels(findings, summary);
    return { findings: sortFindings(findings), summary: summary };
  }

  /* デモ用データ（Shift_JIS / UTF-8 のバイト列を base64 で保持） */
  var SAMPLE_A_B64 = "5ZWG5ZOB566h55CG55Wq5Y+377yI5ZWG5ZOBVVJM77yJLOWVhuWTgeeVquWPtyzllYblk4HlkI0s5YCJ5bqr5oyH5a6aLOOCteODvOODgeihqOekuizmtojosrvnqI4s5raI6LK756iO546HLOiyqeWjsuacn+mWk+aMh+Wumu+8iOmWi+Wni+aXpeaZgu+8iSzosqnlo7LmnJ/plpPmjIflrprvvIjntYLkuobml6XmmYLvvIks44Od44Kk44Oz44OI5aSJ5YCN546HLOODneOCpOODs+ODiOWkieWAjeeOh+mBqeeUqOacn+mWk++8iOmWi+Wni+aXpeaZgu+8iSzjg53jgqTjg7Pjg4jlpInlgI3njofpgannlKjmnJ/plpPvvIjntYLkuobml6XmmYLvvIks5rOo5paH44Oc44K/44OzLOWVhuWTgeWVj+OBhOWQiOOCj+OBm+ODnOOCv+ODsyzkuojntITllYblk4Hnmbrlo7Lml6Us6ZeH5biC44OR44K544Ov44O844OJLOWcqOW6q+ihqOekuizku6PlvJXmlpks44K444Oj44Oz44OrSUQs6Z2e6KO95ZOB5bGe5oCn44K/44KwSUQs44Kt44Oj44OD44OB44Kz44OU44O8LFBD55So5ZWG5ZOB6Kqs5piO5paHLOOCueODnuODvOODiOODleOCqeODs+eUqOWVhuWTgeiqrOaYjuaWhyxQQ+eUqOiyqeWjsuiqrOaYjuaWhyzllYblk4HnlLvlg4/jgr/jgqTjg5cxLOWVhuWTgeeUu+WDj+OCv+OCpOODlzIs5ZWG5ZOB55S75YOP44K/44Kk44OXMyzllYblk4HnlLvlg4/jgr/jgqTjg5c0LOWVhuWTgeeUu+WDj+OCv+OCpOODlzUs5ZWG5ZOB55S75YOP44K/44Kk44OXNizllYblk4HnlLvlg4/jgr/jgqTjg5c3LOWVhuWTgeeUu+WDj+OCv+OCpOODlzgs5ZWG5ZOB55S75YOP44K/44Kk44OXOSzllYblk4HnlLvlg4/jgr/jgqTjg5cxMCzllYblk4HnlLvlg4/jgr/jgqTjg5cxMSzllYblk4HnlLvlg4/jgr/jgqTjg5cxMizllYblk4HnlLvlg4/jgr/jgqTjg5cxMyzllYblk4HnlLvlg4/jgr/jgqTjg5cxNCzllYblk4HnlLvlg4/jgr/jgqTjg5cxNSzllYblk4HnlLvlg4/jgr/jgqTjg5cxNizllYblk4HnlLvlg4/jgr/jgqTjg5cxNyzllYblk4HnlLvlg4/jgr/jgqTjg5cxOCzllYblk4HnlLvlg4/jgr/jgqTjg5cxOSzllYblk4HnlLvlg4/jgr/jgqTjg5cyMCzllYblk4HnlLvlg4/jg5HjgrkxLOWVhuWTgeeUu+WDj+ODkeOCuTIs5ZWG5ZOB55S75YOP44OR44K5MyzllYblk4HnlLvlg4/jg5Hjgrk0LOWVhuWTgeeUu+WDj+ODkeOCuTUs5ZWG5ZOB55S75YOP44OR44K5NizllYblk4HnlLvlg4/jg5Hjgrk3LOWVhuWTgeeUu+WDj+ODkeOCuTgs5ZWG5ZOB55S75YOP44OR44K5OSzllYblk4HnlLvlg4/jg5HjgrkxMCzllYblk4HnlLvlg4/jg5HjgrkxMSzllYblk4HnlLvlg4/jg5HjgrkxMizllYblk4HnlLvlg4/jg5HjgrkxMyzllYblk4HnlLvlg4/jg5HjgrkxNCzllYblk4HnlLvlg4/jg5HjgrkxNSzllYblk4HnlLvlg4/jg5HjgrkxNizllYblk4HnlLvlg4/jg5HjgrkxNyzllYblk4HnlLvlg4/jg5HjgrkxOCzllYblk4HnlLvlg4/jg5HjgrkxOSzllYblk4HnlLvlg4/jg5HjgrkyMCzllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkxLOWVhuWTgeeUu+WDj+WQje+8iEFMVO+8iTIs5ZWG5ZOB55S75YOP5ZCN77yIQUxU77yJMyzllYblk4HnlLvlg4/lkI3vvIhBTFTvvIk0LOWVhuWTgeeUu+WDj+WQje+8iEFMVO+8iTUs5ZWG5ZOB55S75YOP5ZCN77yIQUxU77yJNizllYblk4HnlLvlg4/lkI3vvIhBTFTvvIk3LOWVhuWTgeeUu+WDj+WQje+8iEFMVO+8iTgs5ZWG5ZOB55S75YOP5ZCN77yIQUxU77yJOSzllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkxMCzllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkxMSzllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkxMizllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkxMyzllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkxNCzllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkxNSzllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkxNizllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkxNyzllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkxOCzllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkxOSzllYblk4HnlLvlg4/lkI3vvIhBTFTvvIkyMCzli5XnlLss55m96IOM5pmv55S75YOP44K/44Kk44OXLOeZveiDjOaZr+eUu+WDj+ODkeOCuSzllYblk4Hmg4XloLHjg6zjgqTjgqLjgqbjg4gs44OY44OD44OA44O844O744OV44OD44K/44O844O744Os44OV44OI44OK44OTLOihqOekuumgheebruOBruS4puOBs+mghizlhbHpgJroqqzmmI7mlofvvIjlsI/vvIks55uu546J5ZWG5ZOBLOWFsemAmuiqrOaYjuaWh++8iOWkp++8iSzjg6zjg5Pjg6Xjg7zmnKzmlofooajnpLos44Oh44O844Kr44O85o+Q5L6b5oOF5aCx6KGo56S6LOWumuacn+izvOWFpeODnOOCv+ODsyzmjIflrprlj6/og73jgarjgYrlsYrjgZHml6Xjg7vmnIjjgZTjgajjgavml6Xku5jjgpLmjIflrpos5oyH5a6a5Y+v6IO944Gq44GK5bGK44GR5pel44O76YCx44GU44Go44Gr5puc5pel44KS5oyH5a6aLOODkOODquOCqOODvOOCt+ODp+ODs+mgheebruOCreODvOWumue+qSzjg5Djg6rjgqjjg7zjgrfjg6fjg7PpoIXnm67lkI3lrprnvqks44OQ44Oq44Ko44O844K344On44OzMemBuOaKnuiCouWumue+qSzjg5Djg6rjgqjjg7zjgrfjg6fjg7My6YG45oqe6IKi5a6a576pLOODkOODquOCqOODvOOCt+ODp+ODszPpgbjmip7ogqLlrprnvqks44OQ44Oq44Ko44O844K344On44OzNOmBuOaKnuiCouWumue+qSzjg5Djg6rjgqjjg7zjgrfjg6fjg7M16YG45oqe6IKi5a6a576pLOODkOODquOCqOODvOOCt+ODp+ODszbpgbjmip7ogqLlrprnvqks6YG45oqe6IKi44K/44Kk44OXLOWVhuWTgeOCquODl+OCt+ODp+ODs+mgheebruWQjSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxLOWVhuWTgeOCquODl+OCt+ODp+ODs+mBuOaKnuiCojIs5ZWG5ZOB44Kq44OX44K344On44Oz6YG45oqe6IKiMyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI0LOWVhuWTgeOCquODl+OCt+ODp+ODs+mBuOaKnuiCojUs5ZWG5ZOB44Kq44OX44K344On44Oz6YG45oqe6IKiNizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI3LOWVhuWTgeOCquODl+OCt+ODp+ODs+mBuOaKnuiCojgs5ZWG5ZOB44Kq44OX44K344On44Oz6YG45oqe6IKiOSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxMCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxMSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxMizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxMyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxNCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxNSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxNizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxNyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxOCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxOSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIyMCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIyMSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIyMizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIyMyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIyNCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIyNSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIyNizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIyNyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIyOCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIyOSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIzMCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIzMSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIzMizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIzMyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIzNCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIzNSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIzNizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIzNyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIzOCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIzOSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI0MCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI0MSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI0MizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI0MyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI0NCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI0NSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI0NizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI0NyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI0OCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI0OSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI1MCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI1MSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI1MizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI1MyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI1NCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI1NSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI1NizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI1NyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI1OCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI1OSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI2MCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI2MSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI2MizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI2MyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI2NCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI2NSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI2NizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI2NyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI2OCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI2OSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI3MCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI3MSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI3MizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI3MyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI3NCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI3NSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI3NizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI3NyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI3OCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI3OSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI4MCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI4MSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI4MizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI4MyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI4NCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI4NSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI4NizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI4NyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI4OCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI4OSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI5MCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI5MSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI5MizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI5MyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI5NCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI5NSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI5NizllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI5NyzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI5OCzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqI5OSzllYblk4Hjgqrjg5fjgrfjg6fjg7Ppgbjmip7ogqIxMDAs5ZWG5ZOB44Kq44OX44K344On44Oz6YG45oqe5b+F6aCILFNLVeeuoeeQhueVquWPtyzjgrfjgrnjg4bjg6DpgKPmkLrnlKhTS1Xnlarlj7cs44OQ44Oq44Ko44O844K344On44Oz6aCF55uu44Kt44O8MSzjg5Djg6rjgqjjg7zjgrfjg6fjg7PpoIXnm67jgq3jg7wyLOODkOODquOCqOODvOOCt+ODp+ODs+mgheebruOCreODvDMs44OQ44Oq44Ko44O844K344On44Oz6aCF55uu44Kt44O8NCzjg5Djg6rjgqjjg7zjgrfjg6fjg7PpoIXnm67jgq3jg7w1LOODkOODquOCqOODvOOCt+ODp+ODs+mgheebruOCreODvDYs44OQ44Oq44Ko44O844K344On44Oz6aCF55uu6YG45oqe6IKiMSzjg5Djg6rjgqjjg7zjgrfjg6fjg7PpoIXnm67pgbjmip7ogqIyLOODkOODquOCqOODvOOCt+ODp+ODs+mgheebrumBuOaKnuiCojMs44OQ44Oq44Ko44O844K344On44Oz6aCF55uu6YG45oqe6IKiNCzjg5Djg6rjgqjjg7zjgrfjg6fjg7PpoIXnm67pgbjmip7ogqI1LOODkOODquOCqOODvOOCt+ODp+ODs+mgheebrumBuOaKnuiCojYs6YCa5bi46LO85YWl6LKp5aOy5L6h5qC8LOihqOekuuS+oeagvCzkuozph43kvqHmoLzmlofoqIDnrqHnkIbnlarlj7cs5rOo5paH5Y+X5LuY5pWwLOWGjeWFpeiNt+OBiuefpeOCieOBm+ODnOOCv+ODsyzjga7jgZflr77lv5ws5Zyo5bqr5pWwLOWcqOW6q+aIu+OBl+ODleODqeOCsCzlnKjluqvliIfjgozmmYLjga7ms6jmloflj5fku5gs5Zyo5bqr44GC44KK5pmC57SN5pyf566h55CG55Wq5Y+3LOWcqOW6q+WIh+OCjOaZgue0jeacn+euoeeQhueVquWPtyzlnKjluqvjgYLjgormmYLlh7rojbfjg6rjg7zjg4njgr/jgqTjg6As5Zyo5bqr5YiH44KM5pmC5Ye66I2344Oq44O844OJ44K/44Kk44OgLOmFjemAgeODquODvOODieOCv+OCpOODoCxTS1XlgInluqvmjIflrpos44GC44GZ5qW96YWN6YCB566h55CG55Wq5Y+3LOmFjemAgeaWueazleOCu+ODg+ODiOeuoeeQhueVquWPtyzpgIHmlpks6YCB5paZ5Yy65YiGMSzpgIHmlpnljLrliIYyLOWAi+WIpemAgeaWmSzlnLDln5/liKXlgIvliKXpgIHmlpnnrqHnkIbnlarlj7cs5Y2Y5ZOB6YWN6YCB6Kit5a6a5L2/55SoLOa1t+WklumFjemAgeeuoeeQhueVquWPtyzjgqvjgr/jg63jgrBJRCzjgqvjgr/jg63jgrBJROOBquOBl+OBrueQhueUsSzjgrvjg4Pjg4jllYblk4HnlKjjgqvjgr/jg63jgrBJRCxTS1XnlLvlg4/jgr/jgqTjg5csU0tV55S75YOP44OR44K5LFNLVeeUu+WDj+WQje+8iEFMVO+8iSzlrprmnJ/llYblk4Hosqnlo7LkvqHmoLws5Yid5Zue5L6h5qC8LOiHqueUseWFpeWKm+ihjO+8iOmgheebru+8iTEs6Ieq55Sx5YWl5Yqb6KGM77yI6aCF55uu77yJMizoh6rnlLHlhaXlipvooYzvvIjpoIXnm67vvIkzLOiHqueUseWFpeWKm+ihjO+8iOmgheebru+8iTQs6Ieq55Sx5YWl5Yqb6KGM77yI6aCF55uu77yJNSzoh6rnlLHlhaXlipvooYzvvIjlgKTvvIkxLOiHqueUseWFpeWKm+ihjO+8iOWApO+8iTIs6Ieq55Sx5YWl5Yqb6KGM77yI5YCk77yJMyzoh6rnlLHlhaXlipvooYzvvIjlgKTvvIk0LOiHqueUseWFpeWKm+ihjO+8iOWApO+8iTUs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMSzllYblk4HlsZ7mgKfvvIjpoIXnm67vvIkyLOWVhuWTgeWxnuaAp++8iOmgheebru+8iTMs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNCzllYblk4HlsZ7mgKfvvIjpoIXnm67vvIk1LOWVhuWTgeWxnuaAp++8iOmgheebru+8iTYs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNyzllYblk4HlsZ7mgKfvvIjpoIXnm67vvIk4LOWVhuWTgeWxnuaAp++8iOmgheebru+8iTks5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMTAs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMTEs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMTIs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMTMs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMTQs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMTUs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMTYs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMTcs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMTgs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMTks5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMjAs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMjEs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMjIs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMjMs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMjQs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMjUs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMjYs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMjcs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMjgs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMjks5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMzAs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMzEs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMzIs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMzMs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMzQs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMzUs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMzYs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMzcs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMzgs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMzks5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNDAs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNDEs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNDIs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNDMs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNDQs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNDUs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNDYs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNDcs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNDgs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNDks5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNTAs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNTEs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNTIs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNTMs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNTQs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNTUs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNTYs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNTcs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNTgs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNTks5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNjAs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNjEs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNjIs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNjMs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNjQs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNjUs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNjYs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNjcs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNjgs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNjks5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNzAs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNzEs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNzIs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNzMs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNzQs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNzUs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNzYs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNzcs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNzgs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJNzks5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJODAs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJODEs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJODIs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJODMs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJODQs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJODUs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJODYs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJODcs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJODgs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJODks5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJOTAs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJOTEs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJOTIs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJOTMs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJOTQs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJOTUs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJOTYs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJOTcs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJOTgs5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJOTks5ZWG5ZOB5bGe5oCn77yI6aCF55uu77yJMTAwLOWVhuWTgeWxnuaAp++8iOWApO+8iTEs5ZWG5ZOB5bGe5oCn77yI5YCk77yJMizllYblk4HlsZ7mgKfvvIjlgKTvvIkzLOWVhuWTgeWxnuaAp++8iOWApO+8iTQs5ZWG5ZOB5bGe5oCn77yI5YCk77yJNSzllYblk4HlsZ7mgKfvvIjlgKTvvIk2LOWVhuWTgeWxnuaAp++8iOWApO+8iTcs5ZWG5ZOB5bGe5oCn77yI5YCk77yJOCzllYblk4HlsZ7mgKfvvIjlgKTvvIk5LOWVhuWTgeWxnuaAp++8iOWApO+8iTEwLOWVhuWTgeWxnuaAp++8iOWApO+8iTExLOWVhuWTgeWxnuaAp++8iOWApO+8iTEyLOWVhuWTgeWxnuaAp++8iOWApO+8iTEzLOWVhuWTgeWxnuaAp++8iOWApO+8iTE0LOWVhuWTgeWxnuaAp++8iOWApO+8iTE1LOWVhuWTgeWxnuaAp++8iOWApO+8iTE2LOWVhuWTgeWxnuaAp++8iOWApO+8iTE3LOWVhuWTgeWxnuaAp++8iOWApO+8iTE4LOWVhuWTgeWxnuaAp++8iOWApO+8iTE5LOWVhuWTgeWxnuaAp++8iOWApO+8iTIwLOWVhuWTgeWxnuaAp++8iOWApO+8iTIxLOWVhuWTgeWxnuaAp++8iOWApO+8iTIyLOWVhuWTgeWxnuaAp++8iOWApO+8iTIzLOWVhuWTgeWxnuaAp++8iOWApO+8iTI0LOWVhuWTgeWxnuaAp++8iOWApO+8iTI1LOWVhuWTgeWxnuaAp++8iOWApO+8iTI2LOWVhuWTgeWxnuaAp++8iOWApO+8iTI3LOWVhuWTgeWxnuaAp++8iOWApO+8iTI4LOWVhuWTgeWxnuaAp++8iOWApO+8iTI5LOWVhuWTgeWxnuaAp++8iOWApO+8iTMwLOWVhuWTgeWxnuaAp++8iOWApO+8iTMxLOWVhuWTgeWxnuaAp++8iOWApO+8iTMyLOWVhuWTgeWxnuaAp++8iOWApO+8iTMzLOWVhuWTgeWxnuaAp++8iOWApO+8iTM0LOWVhuWTgeWxnuaAp++8iOWApO+8iTM1LOWVhuWTgeWxnuaAp++8iOWApO+8iTM2LOWVhuWTgeWxnuaAp++8iOWApO+8iTM3LOWVhuWTgeWxnuaAp++8iOWApO+8iTM4LOWVhuWTgeWxnuaAp++8iOWApO+8iTM5LOWVhuWTgeWxnuaAp++8iOWApO+8iTQwLOWVhuWTgeWxnuaAp++8iOWApO+8iTQxLOWVhuWTgeWxnuaAp++8iOWApO+8iTQyLOWVhuWTgeWxnuaAp++8iOWApO+8iTQzLOWVhuWTgeWxnuaAp++8iOWApO+8iTQ0LOWVhuWTgeWxnuaAp++8iOWApO+8iTQ1LOWVhuWTgeWxnuaAp++8iOWApO+8iTQ2LOWVhuWTgeWxnuaAp++8iOWApO+8iTQ3LOWVhuWTgeWxnuaAp++8iOWApO+8iTQ4LOWVhuWTgeWxnuaAp++8iOWApO+8iTQ5LOWVhuWTgeWxnuaAp++8iOWApO+8iTUwLOWVhuWTgeWxnuaAp++8iOWApO+8iTUxLOWVhuWTgeWxnuaAp++8iOWApO+8iTUyLOWVhuWTgeWxnuaAp++8iOWApO+8iTUzLOWVhuWTgeWxnuaAp++8iOWApO+8iTU0LOWVhuWTgeWxnuaAp++8iOWApO+8iTU1LOWVhuWTgeWxnuaAp++8iOWApO+8iTU2LOWVhuWTgeWxnuaAp++8iOWApO+8iTU3LOWVhuWTgeWxnuaAp++8iOWApO+8iTU4LOWVhuWTgeWxnuaAp++8iOWApO+8iTU5LOWVhuWTgeWxnuaAp++8iOWApO+8iTYwLOWVhuWTgeWxnuaAp++8iOWApO+8iTYxLOWVhuWTgeWxnuaAp++8iOWApO+8iTYyLOWVhuWTgeWxnuaAp++8iOWApO+8iTYzLOWVhuWTgeWxnuaAp++8iOWApO+8iTY0LOWVhuWTgeWxnuaAp++8iOWApO+8iTY1LOWVhuWTgeWxnuaAp++8iOWApO+8iTY2LOWVhuWTgeWxnuaAp++8iOWApO+8iTY3LOWVhuWTgeWxnuaAp++8iOWApO+8iTY4LOWVhuWTgeWxnuaAp++8iOWApO+8iTY5LOWVhuWTgeWxnuaAp++8iOWApO+8iTcwLOWVhuWTgeWxnuaAp++8iOWApO+8iTcxLOWVhuWTgeWxnuaAp++8iOWApO+8iTcyLOWVhuWTgeWxnuaAp++8iOWApO+8iTczLOWVhuWTgeWxnuaAp++8iOWApO+8iTc0LOWVhuWTgeWxnuaAp++8iOWApO+8iTc1LOWVhuWTgeWxnuaAp++8iOWApO+8iTc2LOWVhuWTgeWxnuaAp++8iOWApO+8iTc3LOWVhuWTgeWxnuaAp++8iOWApO+8iTc4LOWVhuWTgeWxnuaAp++8iOWApO+8iTc5LOWVhuWTgeWxnuaAp++8iOWApO+8iTgwLOWVhuWTgeWxnuaAp++8iOWApO+8iTgxLOWVhuWTgeWxnuaAp++8iOWApO+8iTgyLOWVhuWTgeWxnuaAp++8iOWApO+8iTgzLOWVhuWTgeWxnuaAp++8iOWApO+8iTg0LOWVhuWTgeWxnuaAp++8iOWApO+8iTg1LOWVhuWTgeWxnuaAp++8iOWApO+8iTg2LOWVhuWTgeWxnuaAp++8iOWApO+8iTg3LOWVhuWTgeWxnuaAp++8iOWApO+8iTg4LOWVhuWTgeWxnuaAp++8iOWApO+8iTg5LOWVhuWTgeWxnuaAp++8iOWApO+8iTkwLOWVhuWTgeWxnuaAp++8iOWApO+8iTkxLOWVhuWTgeWxnuaAp++8iOWApO+8iTkyLOWVhuWTgeWxnuaAp++8iOWApO+8iTkzLOWVhuWTgeWxnuaAp++8iOWApO+8iTk0LOWVhuWTgeWxnuaAp++8iOWApO+8iTk1LOWVhuWTgeWxnuaAp++8iOWApO+8iTk2LOWVhuWTgeWxnuaAp++8iOWApO+8iTk3LOWVhuWTgeWxnuaAp++8iOWApO+8iTk4LOWVhuWTgeWxnuaAp++8iOWApO+8iTk5LOWVhuWTgeWxnuaAp++8iOWApO+8iTEwMCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxLOWVhuWTgeWxnuaAp++8iOWNmOS9je+8iTIs5ZWG5ZOB5bGe5oCn77yI5Y2Y5L2N77yJMyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk0LOWVhuWTgeWxnuaAp++8iOWNmOS9je+8iTUs5ZWG5ZOB5bGe5oCn77yI5Y2Y5L2N77yJNizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk3LOWVhuWTgeWxnuaAp++8iOWNmOS9je+8iTgs5ZWG5ZOB5bGe5oCn77yI5Y2Y5L2N77yJOSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxMCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxMSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxMizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxMyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxNCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxNSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxNizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxNyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxOCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxOSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkyMCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkyMSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkyMizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkyMyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkyNCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkyNSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkyNizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkyNyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkyOCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkyOSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkzMCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkzMSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkzMizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkzMyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkzNCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkzNSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkzNizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkzNyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkzOCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkzOSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk0MCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk0MSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk0MizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk0MyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk0NCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk0NSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk0NizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk0NyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk0OCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk0OSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk1MCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk1MSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk1MizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk1MyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk1NCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk1NSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk1NizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk1NyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk1OCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk1OSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk2MCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk2MSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk2MizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk2MyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk2NCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk2NSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk2NizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk2NyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk2OCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk2OSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk3MCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk3MSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk3MizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk3MyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk3NCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk3NSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk3NizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk3NyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk3OCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk3OSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk4MCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk4MSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk4MizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk4MyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk4NCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk4NSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk4NizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk4NyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk4OCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk4OSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk5MCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk5MSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk5MizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk5MyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk5NCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk5NSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk5NizllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk5NyzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk5OCzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIk5OSzllYblk4HlsZ7mgKfvvIjljZjkvY3vvIkxMDANCnNhbXBsZS0yMDAxLFNLVS0yMDAxLOOCueODhuODs+ODrOOCueS/neWGt+ODnOODiOODqyA1MDBtbCDnm7Tpo7Ljgb8sMSwxLDEsLCwsLCwsLCwsLCwsNTUxMTY3LCzpgIHmlpnnhKHmlpks5ZWG5ZOB6Kqs5piO44Gn44GZ44CC57Sg5p2Q44Go44K144Kk44K644KS44GU56K66KqN44GP44Gg44GV44GE44CCLOWVhuWTgeiqrOaYjuOBp+OBmeOAgue0oOadkOOBqOOCteOCpOOCuuOCkuOBlOeiuuiqjeOBj+OBoOOBleOBhOOAgiwsY2FiaW5ldCwsLCwsLCwsLCwsLCwsLCwsLCwsc2FtcGxlL3NhbXBsZS0yMDAxXzEuanBnLCwsLCwsLCwsLCwsLCwsLCwsLCzjgrnjg4bjg7Pjg6zjgrnkv53lhrfjg5zjg4jjg6sgNTAwbWwg55u06aOy44G/LCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwNCnNhbXBsZS0yMDAxLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCxza3UtMjAwMSwsLCwsLCwsLCwsLCwsMTk4MCwsLCwsLDEyMCwsLCwsLCwsMCwsLDAsLCwsLCwsNDkwMTIzNDUwMDAxMSwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsDQpzYW1wbGUtMjAwMixTS1UtMjAwMizku4rmsrvnlKPjgr/jgqrjg6sg44OV44Kn44Kk44K544K/44Kq44OrIDPmnprntYQsMSwxLDEsLCwsLCwsLCwsLCwsNTUxMTY4LCzjgbXjgpPjgo/jgorogozjgZbjgo/jgoos5ZWG5ZOB6Kqs5piO44Gn44GZ44CC57Sg5p2Q44Go44K144Kk44K644KS44GU56K66KqN44GP44Gg44GV44GE44CCLOWVhuWTgeiqrOaYjuOBp+OBmeOAgue0oOadkOOBqOOCteOCpOOCuuOCkuOBlOeiuuiqjeOBj+OBoOOBleOBhOOAgiwsY2FiaW5ldCwsLCwsLCwsLCwsLCwsLCwsLCwsc2FtcGxlL3NhbXBsZS0yMDAyXzEuanBnLCwsLCwsLCwsLCwsLCwsLCwsLCzku4rmsrvnlKPjgr/jgqrjg6sg44OV44Kn44Kk44K544K/44Kq44OrIDPmnprntYQsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLA0Kc2FtcGxlLTIwMDIsLCwsLCwsLCwsLCwsLCwsLCwsLCw8c2NyaXB0PmFsZXJ0KDEpPC9zY3JpcHQ+5ZC45rC05oCn44Gu6auY44GE44K/44Kq44Or44Gn44GZ44CCLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCxza3UtMjAwMiwsLCwsLCwsLCwsLCws77yR77yM77yZ77yY77yQ5YaGLCwsLCws77yY77yQLCwsLCwsLCwwLCwsMCwsLCwsLCw0OTAxMjM0NTAwMDExLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwNCnNhbXBsZS0yMDAzLFNLVS0yMDAzLOWbveeUo+OBr+OBoeOBv+OBpCA1MDBnIOmdnuWKoOeGsSDwn46BIOOCruODleODiCwxLDEsMSwsLCwsLCwsLCwsLCwsLOmAgeaWmeeEoeaWmSzllYblk4HoqqzmmI7jgafjgZnjgILntKDmnZDjgajjgrXjgqTjgrrjgpLjgZTnorroqo3jgY/jgaDjgZXjgYTjgIIs5ZWG5ZOB6Kqs5piO44Gn44GZ44CC57Sg5p2Q44Go44K144Kk44K644KS44GU56K66KqN44GP44Gg44GV44GE44CCLCxjYWJpbmV0LCwsLCwsLCwsLCwsLCwsLCwsLCxzYW1wbGUvc2FtcGxlLTIwMDNfMS5qcGcsLCwsLCwsLCwsLCwsLCwsLCwsLOWbveeUo+OBr+OBoeOBv+OBpCA1MDBnIOmdnuWKoOeGsSDwn46BIOOCruODleODiCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsDQpzYW1wbGUtMjAwMywsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsc2t1LTIwMDMsLCwsLCwsLCwsLCwsLDI0MDAsLCwsLCwxNSwsLCwsLCwsMCwsLDAsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwNCnNhbXBsZS0yMDA0LFNLVS0yMDA0LOerueijveOCq+ODg+ODhuOCo+ODs+OCsOODnOODvOODiSBN44K144Kk44K6LDEsMSwxLCwsLCwsLCwsLCwsLDU1MTE3YSws6YCB5paZ54Sh5paZLOWVhuWTgeiqrOaYjuOBp+OBmeOAgue0oOadkOOBqOOCteOCpOOCuuOCkuOBlOeiuuiqjeOBj+OBoOOBleOBhOOAgizllYblk4HoqqzmmI7jgafjgZnjgILntKDmnZDjgajjgrXjgqTjgrrjgpLjgZTnorroqo3jgY/jgaDjgZXjgYTjgIIsLGNhYmluZXQsLCwsLCwsLCwsLCwsLCwsLCwsLHNhbXBsZS9zYW1wbGUtMjAwNF8xLmpwZywsLCwsLCwsLCwsLCwsLCwsLCws56u56KO944Kr44OD44OG44Kj44Oz44Kw44Oc44O844OJIE3jgrXjgqTjgrosLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLA0Kc2FtcGxlLTIwMDQsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLHNrdS0yMDA0LCwsLCwsLCwsLCwsLCwsLCwsLCw1LCwsLCwsLCwwLCwsMCwsLCwsLCw0OTAxMjM0NTAwMDExLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwNCnNhbXBsZS0yMDA0LCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCxza3UtMjAwNSwsLCwsLCwsLCwsLCwsMzIwMCwsLCwsLDk5OTk5OTk5OSwsLCwsLCwsMCwsLDAsLCwsLCwsNDkwMTIzNDUwMDAxMSwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsDQpzYW1wbGUtMjAwNSxTS1UtMjAwNSznj6rol7vlnJ/jg5Djgrnjg57jg4Pjg4ggNjDDlzM5Y20sMSwxLDEsLCwsLCwsLCwsLCwsNTUxMTczLCzpgIHmlpnnhKHmlpks5ZWG5ZOB6Kqs5piO44Gn44GZ44CC57Sg5p2Q44Go44K144Kk44K644KS44GU56K66KqN44GP44Gg44GV44GE44CCLOWVhuWTgeiqrOaYjuOBp+OBmeOAgue0oOadkOOBqOOCteOCpOOCuuOCkuOBlOeiuuiqjeOBj+OBoOOBleOBhOOAgiwsY2FiaW5ldCwsLCwsLCwsLCwsLCwsLCwsLCwsc2FtcGxlL3NhbXBsZS0yMDA1XzEuanBnLCwsLCwsLCwsLCwsLCwsLCwsLCznj6rol7vlnJ/jg5Djgrnjg57jg4Pjg4ggNjDDlzM5Y20sLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLA0Kc2FtcGxlLTIwMDUsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLHNrdS0yMDA2LCwsLCwsLCwsLCwsLCwyMjAwLCwsLCwsOCwsLCwsLCwsMCwsLDAsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwNCnNhbXBsZS0yMDA1LCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCxza3UtMjAwNiwsLCwsLCwsLCwsLCwsMjIwMCwsLCwsLDgsLCwsLCwsLDAsLCwwLCwsLCwsLDQ5MDEyMzQ1MDAwMTEsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLA0K";
  var SAMPLE_B_B64 = "j6SVaYrHl52U1I2GgWmPpJVpVVJMgWosj6SVaZTUjYYsj6SVaZa8LJFxjMmOd5LoLINUgVuDYJVcjqYsj8GU75DFLI/BlO+QxZemLJTMlISK+orUjneS6IFpikqObpP6jp6BaiyUzJSEivqK1I53kuiBaY9Jl7mT+o6egWosg3yDQ4OTg2eVz5R7l6Ysg3yDQ4OTg2eVz5R7l6aTS5dwivqK1IFpikqObpP6jp6BaiyDfINDg5ODZ5XPlHuXppNLl3CK+orUgWmPSZe5k/qOnoFqLJKNlbaDe4Neg5Msj6SVaZbigqKNh4LtgrmDe4Neg5Msl1yW8Y+klWmUrZSEk/osiMWOc4Nwg1iDj4Fbg2gsjd2MyZVcjqYskeOI+Je/LINXg4ODk4OLSUQslPGQu5Vpka6Qq4Neg09JRCyDTIODg2KDYINSg3OBWyxQQ5dwj6SVaZDglr6VtiyDWIN9gVuDZ4N0g0iDk5dwj6SVaZDglr6VtixQQ5dwlMyUhJDglr6VtiyPpJVpieaRnINeg0ODdjEsj6SVaYnmkZyDXoNDg3YyLI+klWmJ5pGcg16DQ4N2MyyPpJVpieaRnINeg0ODdjQsj6SVaYnmkZyDXoNDg3Y1LI+klWmJ5pGcg16DQ4N2NiyPpJVpieaRnINeg0ODdjcsj6SVaYnmkZyDXoNDg3Y4LI+klWmJ5pGcg16DQ4N2OSyPpJVpieaRnINeg0ODdjEwLI+klWmJ5pGcg16DQ4N2MTEsj6SVaYnmkZyDXoNDg3YxMiyPpJVpieaRnINeg0ODdjEzLI+klWmJ5pGcg16DQ4N2MTQsj6SVaYnmkZyDXoNDg3YxNSyPpJVpieaRnINeg0ODdjE2LI+klWmJ5pGcg16DQ4N2MTcsj6SVaYnmkZyDXoNDg3YxOCyPpJVpieaRnINeg0ODdjE5LI+klWmJ5pGcg16DQ4N2MjAsj6SVaYnmkZyDcINYMSyPpJVpieaRnINwg1gyLI+klWmJ5pGcg3CDWDMsj6SVaYnmkZyDcINYNCyPpJVpieaRnINwg1g1LI+klWmJ5pGcg3CDWDYsj6SVaYnmkZyDcINYNyyPpJVpieaRnINwg1g4LI+klWmJ5pGcg3CDWDksj6SVaYnmkZyDcINYMTAsj6SVaYnmkZyDcINYMTEsj6SVaYnmkZyDcINYMTIsj6SVaYnmkZyDcINYMTMsj6SVaYnmkZyDcINYMTQsj6SVaYnmkZyDcINYMTUsj6SVaYnmkZyDcINYMTYsj6SVaYnmkZyDcINYMTcsj6SVaYnmkZyDcINYMTgsj6SVaYnmkZyDcINYMTksj6SVaYnmkZyDcINYMjAsj6SVaYnmkZyWvIFpQUxUgWoxLI+klWmJ5pGclryBaUFMVIFqMiyPpJVpieaRnJa8gWlBTFSBajMsj6SVaYnmkZyWvIFpQUxUgWo0LI+klWmJ5pGclryBaUFMVIFqNSyPpJVpieaRnJa8gWlBTFSBajYsj6SVaYnmkZyWvIFpQUxUgWo3LI+klWmJ5pGclryBaUFMVIFqOCyPpJVpieaRnJa8gWlBTFSBajksj6SVaYnmkZyWvIFpQUxUgWoxMCyPpJVpieaRnJa8gWlBTFSBajExLI+klWmJ5pGclryBaUFMVIFqMTIsj6SVaYnmkZyWvIFpQUxUgWoxMyyPpJVpieaRnJa8gWlBTFSBajE0LI+klWmJ5pGclryBaUFMVIFqMTUsj6SVaYnmkZyWvIFpQUxUgWoxNiyPpJVpieaRnJa8gWlBTFSBajE3LI+klWmJ5pGclryBaUFMVIFqMTgsj6SVaYnmkZyWvIFpQUxUgWoxOSyPpJVpieaRnJa8gWlBTFSBajIwLJOuieYslJKUd4xpieaRnINeg0ODdiyUkpR3jGmJ5pGcg3CDWCyPpJVpj+6V8YOMg0ODQYNFg2csg3eDYoNfgVuBRYN0g2KDXoFbgUWDjIN0g2eDaYNyLJVcjqaNgJbagsyVwILRj4csi6SSypDglr6VtoFpj6yBaiyW2ovKj6SVaSyLpJLKkOCWvpW2gWmR5YFqLIOMg3KDhYFblnuVtpVcjqYsg4GBW4NKgVuS8Yufj+6V8ZVcjqYskuiK+o13k/yDe4Neg5MsjneS6InClFyCyIKok82Cr5P6gUWMjoKygsaCyZP6lXSC8I53kugsjneS6InClFyCyIKok82Cr5P6gUWPVIKygsaCyZdqk/qC8I53kugsg2+DioNHgVuDVoOHg5ONgJbag0yBW5Loi2Asg2+DioNHgVuDVoOHg5ONgJbalryS6ItgLINvg4qDR4Fbg1aDh4OTMZFJkfCOiJLoi2Asg2+DioNHgVuDVoOHg5MykUmR8I6IkuiLYCyDb4OKg0eBW4NWg4eDkzORSZHwjoiS6ItgLINvg4qDR4Fbg1aDh4OTNJFJkfCOiJLoi2Asg2+DioNHgVuDVoOHg5M1kUmR8I6IkuiLYCyDb4OKg0eBW4NWg4eDkzaRSZHwjoiS6ItgLJFJkfCOiINeg0ODdiyPpJVpg0mDdoNWg4eDk42AltqWvCyPpJVpg0mDdoNWg4eDk5FJkfCOiDEsj6SVaYNJg3aDVoOHg5ORSZHwjogyLI+klWmDSYN2g1aDh4OTkUmR8I6IMyyPpJVpg0mDdoNWg4eDk5FJkfCOiDQsj6SVaYNJg3aDVoOHg5ORSZHwjog1LI+klWmDSYN2g1aDh4OTkUmR8I6INiyPpJVpg0mDdoNWg4eDk5FJkfCOiDcsj6SVaYNJg3aDVoOHg5ORSZHwjog4LI+klWmDSYN2g1aDh4OTkUmR8I6IOSyPpJVpg0mDdoNWg4eDk5FJkfCOiDEwLI+klWmDSYN2g1aDh4OTkUmR8I6IMTEsj6SVaYNJg3aDVoOHg5ORSZHwjogxMiyPpJVpg0mDdoNWg4eDk5FJkfCOiDEzLI+klWmDSYN2g1aDh4OTkUmR8I6IMTQsj6SVaYNJg3aDVoOHg5ORSZHwjogxNSyPpJVpg0mDdoNWg4eDk5FJkfCOiDE2LI+klWmDSYN2g1aDh4OTkUmR8I6IMTcsj6SVaYNJg3aDVoOHg5ORSZHwjogxOCyPpJVpg0mDdoNWg4eDk5FJkfCOiDE5LI+klWmDSYN2g1aDh4OTkUmR8I6IMjAsj6SVaYNJg3aDVoOHg5ORSZHwjogyMSyPpJVpg0mDdoNWg4eDk5FJkfCOiDIyLI+klWmDSYN2g1aDh4OTkUmR8I6IMjMsj6SVaYNJg3aDVoOHg5ORSZHwjogyNCyPpJVpg0mDdoNWg4eDk5FJkfCOiDI1LI+klWmDSYN2g1aDh4OTkUmR8I6IMjYsj6SVaYNJg3aDVoOHg5ORSZHwjogyNyyPpJVpg0mDdoNWg4eDk5FJkfCOiDI4LI+klWmDSYN2g1aDh4OTkUmR8I6IMjksj6SVaYNJg3aDVoOHg5ORSZHwjogzMCyPpJVpg0mDdoNWg4eDk5FJkfCOiDMxLI+klWmDSYN2g1aDh4OTkUmR8I6IMzIsj6SVaYNJg3aDVoOHg5ORSZHwjogzMyyPpJVpg0mDdoNWg4eDk5FJkfCOiDM0LI+klWmDSYN2g1aDh4OTkUmR8I6IMzUsj6SVaYNJg3aDVoOHg5ORSZHwjogzNiyPpJVpg0mDdoNWg4eDk5FJkfCOiDM3LI+klWmDSYN2g1aDh4OTkUmR8I6IMzgsj6SVaYNJg3aDVoOHg5ORSZHwjogzOSyPpJVpg0mDdoNWg4eDk5FJkfCOiDQwLI+klWmDSYN2g1aDh4OTkUmR8I6INDEsj6SVaYNJg3aDVoOHg5ORSZHwjog0MiyPpJVpg0mDdoNWg4eDk5FJkfCOiDQzLI+klWmDSYN2g1aDh4OTkUmR8I6INDQsj6SVaYNJg3aDVoOHg5ORSZHwjog0NSyPpJVpg0mDdoNWg4eDk5FJkfCOiDQ2LI+klWmDSYN2g1aDh4OTkUmR8I6INDcsj6SVaYNJg3aDVoOHg5ORSZHwjog0OCyPpJVpg0mDdoNWg4eDk5FJkfCOiDQ5LI+klWmDSYN2g1aDh4OTkUmR8I6INTAsj6SVaYNJg3aDVoOHg5ORSZHwjog1MSyPpJVpg0mDdoNWg4eDk5FJkfCOiDUyLI+klWmDSYN2g1aDh4OTkUmR8I6INTMsj6SVaYNJg3aDVoOHg5ORSZHwjog1NCyPpJVpg0mDdoNWg4eDk5FJkfCOiDU1LI+klWmDSYN2g1aDh4OTkUmR8I6INTYsj6SVaYNJg3aDVoOHg5ORSZHwjog1NyyPpJVpg0mDdoNWg4eDk5FJkfCOiDU4LI+klWmDSYN2g1aDh4OTkUmR8I6INTksj6SVaYNJg3aDVoOHg5ORSZHwjog2MCyPpJVpg0mDdoNWg4eDk5FJkfCOiDYxLI+klWmDSYN2g1aDh4OTkUmR8I6INjIsj6SVaYNJg3aDVoOHg5ORSZHwjog2MyyPpJVpg0mDdoNWg4eDk5FJkfCOiDY0LI+klWmDSYN2g1aDh4OTkUmR8I6INjUsj6SVaYNJg3aDVoOHg5ORSZHwjog2NiyPpJVpg0mDdoNWg4eDk5FJkfCOiDY3LI+klWmDSYN2g1aDh4OTkUmR8I6INjgsj6SVaYNJg3aDVoOHg5ORSZHwjog2OSyPpJVpg0mDdoNWg4eDk5FJkfCOiDcwLI+klWmDSYN2g1aDh4OTkUmR8I6INzEsj6SVaYNJg3aDVoOHg5ORSZHwjog3MiyPpJVpg0mDdoNWg4eDk5FJkfCOiDczLI+klWmDSYN2g1aDh4OTkUmR8I6INzQsj6SVaYNJg3aDVoOHg5ORSZHwjog3NSyPpJVpg0mDdoNWg4eDk5FJkfCOiDc2LI+klWmDSYN2g1aDh4OTkUmR8I6INzcsj6SVaYNJg3aDVoOHg5ORSZHwjog3OCyPpJVpg0mDdoNWg4eDk5FJkfCOiDc5LI+klWmDSYN2g1aDh4OTkUmR8I6IODAsj6SVaYNJg3aDVoOHg5ORSZHwjog4MSyPpJVpg0mDdoNWg4eDk5FJkfCOiDgyLI+klWmDSYN2g1aDh4OTkUmR8I6IODMsj6SVaYNJg3aDVoOHg5ORSZHwjog4NCyPpJVpg0mDdoNWg4eDk5FJkfCOiDg1LI+klWmDSYN2g1aDh4OTkUmR8I6IODYsj6SVaYNJg3aDVoOHg5ORSZHwjog4NyyPpJVpg0mDdoNWg4eDk5FJkfCOiDg4LI+klWmDSYN2g1aDh4OTkUmR8I6IODksj6SVaYNJg3aDVoOHg5ORSZHwjog5MCyPpJVpg0mDdoNWg4eDk5FJkfCOiDkxLI+klWmDSYN2g1aDh4OTkUmR8I6IOTIsj6SVaYNJg3aDVoOHg5ORSZHwjog5MyyPpJVpg0mDdoNWg4eDk5FJkfCOiDk0LI+klWmDSYN2g1aDh4OTkUmR8I6IOTUsj6SVaYNJg3aDVoOHg5ORSZHwjog5NiyPpJVpg0mDdoNWg4eDk5FJkfCOiDk3LI+klWmDSYN2g1aDh4OTkUmR8I6IOTgsj6SVaYNJg3aDVoOHg5ORSZHwjog5OSyPpJVpg0mDdoNWg4eDk5FJkfCOiDEwMCyPpJVpg0mDdoNWg4eDk5FJkfCVS5B7LFNLVYrHl52U1I2GLINWg1iDZYOAmEGMZ5dwU0tVlNSNhiyDb4OKg0eBW4NWg4eDk42AltqDTIFbMSyDb4OKg0eBW4NWg4eDk42AltqDTIFbMiyDb4OKg0eBW4NWg4eDk42AltqDTIFbMyyDb4OKg0eBW4NWg4eDk42AltqDTIFbNCyDb4OKg0eBW4NWg4eDk42AltqDTIFbNSyDb4OKg0eBW4NWg4eDk42AltqDTIFbNiyDb4OKg0eBW4NWg4eDk42AltqRSZHwjogxLINvg4qDR4Fbg1aDh4OTjYCW2pFJkfCOiDIsg2+DioNHgVuDVoOHg5ONgJbakUmR8I6IMyyDb4OKg0eBW4NWg4eDk42AltqRSZHwjog0LINvg4qDR4Fbg1aDh4OTjYCW2pFJkfCOiDUsg2+DioNHgVuDVoOHg5ONgJbakUmR8I6INiySyo/tjXeT/JTMlISJv4ppLJVcjqaJv4ppLJPxj2SJv4pplbaMvorHl52U1I2GLJKNlbaO85V0kJQsjcST/InXgqiSbYLngrmDe4Neg5MsgsyCtZHOiZ4sjd2MyZCULI3djMmW34K1g3SDiYNPLI3djMmQ2ILqjp6CzJKNlbaO85V0LI3djMmCoILojp6UW4r6iseXnZTUjYYsjd2MyZDYguqOnpRbivqKx5edlNSNhiyN3YzJgqCC6I6ej2+J14OKgVuDaINeg0ODgCyN3YzJkNiC6o6ej2+J14OKgVuDaINeg0ODgCyUepGXg4qBW4Nog16DQ4OALFNLVZFxjMmOd5LoLIKggreKeZR6kZeKx5edlNSNhiyUepGXlfuWQINag2KDZ4rHl52U1I2GLJGXl78skZeXv4vmlaoxLJGXl7+L5pWqMiyMwpXKkZeXvyySbojmlcqMwpXKkZeXv4rHl52U1I2GLJJQlWmUepGXkN2S6I5nl3AsikOKT5R6kZeKx5edlNSNhiyDSoNeg42DT0lELINKg16DjYNPSUSCyIK1gsyXnZdSLINag2KDZ4+klWmXcINKg16DjYNPSUQsU0tVieaRnINeg0ODdixTS1WJ5pGcg3CDWCxTS1WJ5pGclryBaUFMVIFqLJLoivqPpJVplMyUhIm/imksj4mJ8Ym/imksjqmXUpP8l82Nc4FpjYCW2oFqMSyOqZdSk/yXzY1zgWmNgJbagWoyLI6pl1KT/JfNjXOBaY2AltqBajMsjqmXUpP8l82Nc4FpjYCW2oFqNCyOqZdSk/yXzY1zgWmNgJbagWo1LI6pl1KT/JfNjXOBaZJsgWoxLI6pl1KT/JfNjXOBaZJsgWoyLI6pl1KT/JfNjXOBaZJsgWozLI6pl1KT/JfNjXOBaZJsgWo0LI6pl1KT/JfNjXOBaZJsgWo1LI+klWmRrpCrgWmNgJbagWoxLI+klWmRrpCrgWmNgJbagWoyLI+klWmRrpCrgWmNgJbagWozLI+klWmRrpCrgWmNgJbagWo0LI+klWmRrpCrgWmNgJbagWo1LI+klWmRrpCrgWmNgJbagWo2LI+klWmRrpCrgWmNgJbagWo3LI+klWmRrpCrgWmNgJbagWo4LI+klWmRrpCrgWmNgJbagWo5LI+klWmRrpCrgWmNgJbagWoxMCyPpJVpka6Qq4FpjYCW2oFqMTEsj6SVaZGukKuBaY2AltqBajEyLI+klWmRrpCrgWmNgJbagWoxMyyPpJVpka6Qq4FpjYCW2oFqMTQsj6SVaZGukKuBaY2AltqBajE1LI+klWmRrpCrgWmNgJbagWoxNiyPpJVpka6Qq4FpjYCW2oFqMTcsj6SVaZGukKuBaY2AltqBajE4LI+klWmRrpCrgWmNgJbagWoxOSyPpJVpka6Qq4FpjYCW2oFqMjAsj6SVaZGukKuBaY2AltqBajIxLI+klWmRrpCrgWmNgJbagWoyMiyPpJVpka6Qq4FpjYCW2oFqMjMsj6SVaZGukKuBaY2AltqBajI0LI+klWmRrpCrgWmNgJbagWoyNSyPpJVpka6Qq4FpjYCW2oFqMjYsj6SVaZGukKuBaY2AltqBajI3LI+klWmRrpCrgWmNgJbagWoyOCyPpJVpka6Qq4FpjYCW2oFqMjksj6SVaZGukKuBaY2AltqBajMwLI+klWmRrpCrgWmNgJbagWozMSyPpJVpka6Qq4FpjYCW2oFqMzIsj6SVaZGukKuBaY2AltqBajMzLI+klWmRrpCrgWmNgJbagWozNCyPpJVpka6Qq4FpjYCW2oFqMzUsj6SVaZGukKuBaY2AltqBajM2LI+klWmRrpCrgWmNgJbagWozNyyPpJVpka6Qq4FpjYCW2oFqMzgsj6SVaZGukKuBaY2AltqBajM5LI+klWmRrpCrgWmNgJbagWo0MCyPpJVpka6Qq4FpjYCW2oFqNDEsj6SVaZGukKuBaY2AltqBajQyLI+klWmRrpCrgWmNgJbagWo0MyyPpJVpka6Qq4FpjYCW2oFqNDQsj6SVaZGukKuBaY2AltqBajQ1LI+klWmRrpCrgWmNgJbagWo0NiyPpJVpka6Qq4FpjYCW2oFqNDcsj6SVaZGukKuBaY2AltqBajQ4LI+klWmRrpCrgWmNgJbagWo0OSyPpJVpka6Qq4FpjYCW2oFqNTAsj6SVaZGukKuBaY2AltqBajUxLI+klWmRrpCrgWmNgJbagWo1MiyPpJVpka6Qq4FpjYCW2oFqNTMsj6SVaZGukKuBaY2AltqBajU0LI+klWmRrpCrgWmNgJbagWo1NSyPpJVpka6Qq4FpjYCW2oFqNTYsj6SVaZGukKuBaY2AltqBajU3LI+klWmRrpCrgWmNgJbagWo1OCyPpJVpka6Qq4FpjYCW2oFqNTksj6SVaZGukKuBaY2AltqBajYwLI+klWmRrpCrgWmNgJbagWo2MSyPpJVpka6Qq4FpjYCW2oFqNjIsj6SVaZGukKuBaY2AltqBajYzLI+klWmRrpCrgWmNgJbagWo2NCyPpJVpka6Qq4FpjYCW2oFqNjUsj6SVaZGukKuBaY2AltqBajY2LI+klWmRrpCrgWmNgJbagWo2NyyPpJVpka6Qq4FpjYCW2oFqNjgsj6SVaZGukKuBaY2AltqBajY5LI+klWmRrpCrgWmNgJbagWo3MCyPpJVpka6Qq4FpjYCW2oFqNzEsj6SVaZGukKuBaY2AltqBajcyLI+klWmRrpCrgWmNgJbagWo3MyyPpJVpka6Qq4FpjYCW2oFqNzQsj6SVaZGukKuBaY2AltqBajc1LI+klWmRrpCrgWmNgJbagWo3NiyPpJVpka6Qq4FpjYCW2oFqNzcsj6SVaZGukKuBaY2AltqBajc4LI+klWmRrpCrgWmNgJbagWo3OSyPpJVpka6Qq4FpjYCW2oFqODAsj6SVaZGukKuBaY2AltqBajgxLI+klWmRrpCrgWmNgJbagWo4MiyPpJVpka6Qq4FpjYCW2oFqODMsj6SVaZGukKuBaY2AltqBajg0LI+klWmRrpCrgWmNgJbagWo4NSyPpJVpka6Qq4FpjYCW2oFqODYsj6SVaZGukKuBaY2AltqBajg3LI+klWmRrpCrgWmNgJbagWo4OCyPpJVpka6Qq4FpjYCW2oFqODksj6SVaZGukKuBaY2AltqBajkwLI+klWmRrpCrgWmNgJbagWo5MSyPpJVpka6Qq4FpjYCW2oFqOTIsj6SVaZGukKuBaY2AltqBajkzLI+klWmRrpCrgWmNgJbagWo5NCyPpJVpka6Qq4FpjYCW2oFqOTUsj6SVaZGukKuBaY2AltqBajk2LI+klWmRrpCrgWmNgJbagWo5NyyPpJVpka6Qq4FpjYCW2oFqOTgsj6SVaZGukKuBaY2AltqBajk5LI+klWmRrpCrgWmNgJbagWoxMDAsj6SVaZGukKuBaZJsgWoxLI+klWmRrpCrgWmSbIFqMiyPpJVpka6Qq4FpkmyBajMsj6SVaZGukKuBaZJsgWo0LI+klWmRrpCrgWmSbIFqNSyPpJVpka6Qq4FpkmyBajYsj6SVaZGukKuBaZJsgWo3LI+klWmRrpCrgWmSbIFqOCyPpJVpka6Qq4FpkmyBajksj6SVaZGukKuBaZJsgWoxMCyPpJVpka6Qq4FpkmyBajExLI+klWmRrpCrgWmSbIFqMTIsj6SVaZGukKuBaZJsgWoxMyyPpJVpka6Qq4FpkmyBajE0LI+klWmRrpCrgWmSbIFqMTUsj6SVaZGukKuBaZJsgWoxNiyPpJVpka6Qq4FpkmyBajE3LI+klWmRrpCrgWmSbIFqMTgsj6SVaZGukKuBaZJsgWoxOSyPpJVpka6Qq4FpkmyBajIwLI+klWmRrpCrgWmSbIFqMjEsj6SVaZGukKuBaZJsgWoyMiyPpJVpka6Qq4FpkmyBajIzLI+klWmRrpCrgWmSbIFqMjQsj6SVaZGukKuBaZJsgWoyNSyPpJVpka6Qq4FpkmyBajI2LI+klWmRrpCrgWmSbIFqMjcsj6SVaZGukKuBaZJsgWoyOCyPpJVpka6Qq4FpkmyBajI5LI+klWmRrpCrgWmSbIFqMzAsj6SVaZGukKuBaZJsgWozMSyPpJVpka6Qq4FpkmyBajMyLI+klWmRrpCrgWmSbIFqMzMsj6SVaZGukKuBaZJsgWozNCyPpJVpka6Qq4FpkmyBajM1LI+klWmRrpCrgWmSbIFqMzYsj6SVaZGukKuBaZJsgWozNyyPpJVpka6Qq4FpkmyBajM4LI+klWmRrpCrgWmSbIFqMzksj6SVaZGukKuBaZJsgWo0MCyPpJVpka6Qq4FpkmyBajQxLI+klWmRrpCrgWmSbIFqNDIsj6SVaZGukKuBaZJsgWo0MyyPpJVpka6Qq4FpkmyBajQ0LI+klWmRrpCrgWmSbIFqNDUsj6SVaZGukKuBaZJsgWo0NiyPpJVpka6Qq4FpkmyBajQ3LI+klWmRrpCrgWmSbIFqNDgsj6SVaZGukKuBaZJsgWo0OSyPpJVpka6Qq4FpkmyBajUwLI+klWmRrpCrgWmSbIFqNTEsj6SVaZGukKuBaZJsgWo1MiyPpJVpka6Qq4FpkmyBajUzLI+klWmRrpCrgWmSbIFqNTQsj6SVaZGukKuBaZJsgWo1NSyPpJVpka6Qq4FpkmyBajU2LI+klWmRrpCrgWmSbIFqNTcsj6SVaZGukKuBaZJsgWo1OCyPpJVpka6Qq4FpkmyBajU5LI+klWmRrpCrgWmSbIFqNjAsj6SVaZGukKuBaZJsgWo2MSyPpJVpka6Qq4FpkmyBajYyLI+klWmRrpCrgWmSbIFqNjMsj6SVaZGukKuBaZJsgWo2NCyPpJVpka6Qq4FpkmyBajY1LI+klWmRrpCrgWmSbIFqNjYsj6SVaZGukKuBaZJsgWo2NyyPpJVpka6Qq4FpkmyBajY4LI+klWmRrpCrgWmSbIFqNjksj6SVaZGukKuBaZJsgWo3MCyPpJVpka6Qq4FpkmyBajcxLI+klWmRrpCrgWmSbIFqNzIsj6SVaZGukKuBaZJsgWo3MyyPpJVpka6Qq4FpkmyBajc0LI+klWmRrpCrgWmSbIFqNzUsj6SVaZGukKuBaZJsgWo3NiyPpJVpka6Qq4FpkmyBajc3LI+klWmRrpCrgWmSbIFqNzgsj6SVaZGukKuBaZJsgWo3OSyPpJVpka6Qq4FpkmyBajgwLI+klWmRrpCrgWmSbIFqODEsj6SVaZGukKuBaZJsgWo4MiyPpJVpka6Qq4FpkmyBajgzLI+klWmRrpCrgWmSbIFqODQsj6SVaZGukKuBaZJsgWo4NSyPpJVpka6Qq4FpkmyBajg2LI+klWmRrpCrgWmSbIFqODcsj6SVaZGukKuBaZJsgWo4OCyPpJVpka6Qq4FpkmyBajg5LI+klWmRrpCrgWmSbIFqOTAsj6SVaZGukKuBaZJsgWo5MSyPpJVpka6Qq4FpkmyBajkyLI+klWmRrpCrgWmSbIFqOTMsj6SVaZGukKuBaZJsgWo5NCyPpJVpka6Qq4FpkmyBajk1LI+klWmRrpCrgWmSbIFqOTYsj6SVaZGukKuBaZJsgWo5NyyPpJVpka6Qq4FpkmyBajk4LI+klWmRrpCrgWmSbIFqOTksj6SVaZGukKuBaZJsgWoxMDAsj6SVaZGukKuBaZJQiMqBajEsj6SVaZGukKuBaZJQiMqBajIsj6SVaZGukKuBaZJQiMqBajMsj6SVaZGukKuBaZJQiMqBajQsj6SVaZGukKuBaZJQiMqBajUsj6SVaZGukKuBaZJQiMqBajYsj6SVaZGukKuBaZJQiMqBajcsj6SVaZGukKuBaZJQiMqBajgsj6SVaZGukKuBaZJQiMqBajksj6SVaZGukKuBaZJQiMqBajEwLI+klWmRrpCrgWmSUIjKgWoxMSyPpJVpka6Qq4FpklCIyoFqMTIsj6SVaZGukKuBaZJQiMqBajEzLI+klWmRrpCrgWmSUIjKgWoxNCyPpJVpka6Qq4FpklCIyoFqMTUsj6SVaZGukKuBaZJQiMqBajE2LI+klWmRrpCrgWmSUIjKgWoxNyyPpJVpka6Qq4FpklCIyoFqMTgsj6SVaZGukKuBaZJQiMqBajE5LI+klWmRrpCrgWmSUIjKgWoyMCyPpJVpka6Qq4FpklCIyoFqMjEsj6SVaZGukKuBaZJQiMqBajIyLI+klWmRrpCrgWmSUIjKgWoyMyyPpJVpka6Qq4FpklCIyoFqMjQsj6SVaZGukKuBaZJQiMqBajI1LI+klWmRrpCrgWmSUIjKgWoyNiyPpJVpka6Qq4FpklCIyoFqMjcsj6SVaZGukKuBaZJQiMqBajI4LI+klWmRrpCrgWmSUIjKgWoyOSyPpJVpka6Qq4FpklCIyoFqMzAsj6SVaZGukKuBaZJQiMqBajMxLI+klWmRrpCrgWmSUIjKgWozMiyPpJVpka6Qq4FpklCIyoFqMzMsj6SVaZGukKuBaZJQiMqBajM0LI+klWmRrpCrgWmSUIjKgWozNSyPpJVpka6Qq4FpklCIyoFqMzYsj6SVaZGukKuBaZJQiMqBajM3LI+klWmRrpCrgWmSUIjKgWozOCyPpJVpka6Qq4FpklCIyoFqMzksj6SVaZGukKuBaZJQiMqBajQwLI+klWmRrpCrgWmSUIjKgWo0MSyPpJVpka6Qq4FpklCIyoFqNDIsj6SVaZGukKuBaZJQiMqBajQzLI+klWmRrpCrgWmSUIjKgWo0NCyPpJVpka6Qq4FpklCIyoFqNDUsj6SVaZGukKuBaZJQiMqBajQ2LI+klWmRrpCrgWmSUIjKgWo0NyyPpJVpka6Qq4FpklCIyoFqNDgsj6SVaZGukKuBaZJQiMqBajQ5LI+klWmRrpCrgWmSUIjKgWo1MCyPpJVpka6Qq4FpklCIyoFqNTEsj6SVaZGukKuBaZJQiMqBajUyLI+klWmRrpCrgWmSUIjKgWo1MyyPpJVpka6Qq4FpklCIyoFqNTQsj6SVaZGukKuBaZJQiMqBajU1LI+klWmRrpCrgWmSUIjKgWo1NiyPpJVpka6Qq4FpklCIyoFqNTcsj6SVaZGukKuBaZJQiMqBajU4LI+klWmRrpCrgWmSUIjKgWo1OSyPpJVpka6Qq4FpklCIyoFqNjAsj6SVaZGukKuBaZJQiMqBajYxLI+klWmRrpCrgWmSUIjKgWo2MiyPpJVpka6Qq4FpklCIyoFqNjMsj6SVaZGukKuBaZJQiMqBajY0LI+klWmRrpCrgWmSUIjKgWo2NSyPpJVpka6Qq4FpklCIyoFqNjYsj6SVaZGukKuBaZJQiMqBajY3LI+klWmRrpCrgWmSUIjKgWo2OCyPpJVpka6Qq4FpklCIyoFqNjksj6SVaZGukKuBaZJQiMqBajcwLI+klWmRrpCrgWmSUIjKgWo3MSyPpJVpka6Qq4FpklCIyoFqNzIsj6SVaZGukKuBaZJQiMqBajczLI+klWmRrpCrgWmSUIjKgWo3NCyPpJVpka6Qq4FpklCIyoFqNzUsj6SVaZGukKuBaZJQiMqBajc2LI+klWmRrpCrgWmSUIjKgWo3NyyPpJVpka6Qq4FpklCIyoFqNzgsj6SVaZGukKuBaZJQiMqBajc5LI+klWmRrpCrgWmSUIjKgWo4MCyPpJVpka6Qq4FpklCIyoFqODEsj6SVaZGukKuBaZJQiMqBajgyLI+klWmRrpCrgWmSUIjKgWo4MyyPpJVpka6Qq4FpklCIyoFqODQsj6SVaZGukKuBaZJQiMqBajg1LI+klWmRrpCrgWmSUIjKgWo4NiyPpJVpka6Qq4FpklCIyoFqODcsj6SVaZGukKuBaZJQiMqBajg4LI+klWmRrpCrgWmSUIjKgWo4OSyPpJVpka6Qq4FpklCIyoFqOTAsj6SVaZGukKuBaZJQiMqBajkxLI+klWmRrpCrgWmSUIjKgWo5MiyPpJVpka6Qq4FpklCIyoFqOTMsj6SVaZGukKuBaZJQiMqBajk0LI+klWmRrpCrgWmSUIjKgWo5NSyPpJVpka6Qq4FpklCIyoFqOTYsj6SVaZGukKuBaZJQiMqBajk3LI+klWmRrpCrgWmSUIjKgWo5OCyPpJVpka6Qq4FpklCIyoFqOTksj6SVaZGukKuBaZJQiMqBajEwMA0Kc2FtcGxlLTMwMDEsU0tVLTMwMDEsk1aRUpbYgsyCqJZ+IIpwjF4gMzBjbSwxLDEsMSwsLCwsLCwsLCwsLCw1NTExNzEsLJGXl7+Ws5e/LI+klWmQ4Ja+gsWCt4FCkWaN3oLGg1SDQ4NZgvCCsoptlEaCrYK+grOCooFCLI+klWmQ4Ja+gsWCt4FCkWaN3oLGg1SDQ4NZgvCCsoptlEaCrYK+grOCooFCLCxjYWJpbmV0LCwsLCwsLCwsLCwsLCwsLCwsLCxzYW1wbGUvc2FtcGxlLTMwMDFfMS5qcGcsLCwsLCwsLCwsLCwsLCwsLCwsLJNWkVKW2ILMgqiWfiCKcIxeIDMwY20sLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLA0Kc2FtcGxlLTMwMDEsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLHNrdS0zMDAxLCwsLCwsLCwsLCwsLCwyODAwLCwsLCwsNDAsLCwsLCwsLDAsLCwwLCwsLCwsLDQ5MDEyMzQ1MDAwMTEsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLA0Kc2FtcGxlLTMwMDIsU0tVLTMwMDIsg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFLDEsMSwxLCwsLCwsLCwsLCwsLDU1MTE3MiwskZeXv5azl78sj6SVaZDglr6CxYK3gUKRZo3egsaDVINDg1mC8IKyim2URoKtgr6Cs4KigUIsj6SVaZDglr6CxYK3gUKRZo3egsaDVINDg1mC8IKyim2URoKtgr6Cs4KigUIsLGNhYmluZXQsLCwsLCwsLCwsLCwsLCwsLCwsLHNhbXBsZS9zYW1wbGUtMzAwMl8xLmpwZywsLCwsLCwsLCwsLCwsLCwsLCwsg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFg0mBW4NLg2qDYoNOg1KDYoNng5OUp5KFLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwNCnNhbXBsZS0zMDAyLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCxza3UtMzAwMiwsLCwsLCwsLCwsLCwsMTUwMCwsLCwsLIJQglEsLCwsLCwsLDAsLCwwLCwsLCwsLDQ5MDEyMzQ1MDAwMTEsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLA0Kc2FtcGxlLTMwMDMsU0tVLTMwMDMsjF2RlJN5g2+DWIN9g2KDZyA2MHgzOWNtLDEsMSwxLCwsLCwsLCwsLCwsLDU1MTE3MywskZeXv5azl78sj6SVaZDglr6CxYK3gUKRZo3egsaDVINDg1mC8IKyim2URoKtgr6Cs4KigUIsj6SVaZDglr6CxYK3gUKRZo3egsaDVINDg1mC8IKyim2URoKtgr6Cs4KigUIsLGNhYmluZXQsLCwsLCwsLCwsLCwsLCwsLCwsLHNhbXBsZS9zYW1wbGUtMzAwM18xLmpwZywsLCwsLCwsLCwsLCwsLCwsLCwsjF2RlJN5g2+DWIN9g2KDZyA2MHgzOWNtLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwNCnNhbXBsZS0zMDAzLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCxza3UtMzAwMywsLCwsLCwsLCwsLCwsMjIwMCwsLCwsLDgsLCwsLCwsLDAsLCwwLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsDQo=";

  function b64ToBytes(b64) {
    var bin;
    if (typeof atob === "function") bin = atob(b64);
    else bin = Buffer.from(b64, "base64").toString("binary");
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  /* ------------------------------------------------------------------ *
   * 自動修正（convert）— Python 版 convert の移植
   * ------------------------------------------------------------------ */
  function bump(log, k) { log[k] = (log[k] || 0) + 1; }

  function fixValue(nkey, val, ridx, name, log, details) {
    if (val == null || val === "") return val == null ? "" : val;
    var orig = val, v = val;

    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v)) {
      v = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
      bump(log, "control_chars");
    }

    var bad = badChars(v);
    if (bad.length) {
      var set = new Set(bad);
      v = Array.from(v).filter(function (ch) { return !set.has(ch); }).join("");
      bump(log, "unsupported_chars_removed");
      details.push({ row: ridx, name: name, kind: "removed", extra: Array.from(set).join("") });
    }

    DANGEROUS_HTML_RE.lastIndex = 0;
    if (DANGEROUS_HTML_RE.test(v)) {
      DANGEROUS_HTML_RE.lastIndex = 0;
      v = v.replace(DANGEROUS_HTML_RE, "");
      bump(log, "dangerous_tags_removed");
      details.push({ row: ridx, name: name, kind: "tag_removed", extra: "" });
    }

    if (idSet().has(nkey)) {
      var hv = halfwidth(v).trim().replace(/ /g, "").replace(/\u3000/g, "");
      if (nkey === normKey("商品管理番号（商品URL）")) hv = hv.toLowerCase();
      if (hv !== v) { bump(log, "id_normalized"); details.push({ row: ridx, name: name, kind: "normalized", extra: v + " → " + hv }); }
      v = hv;
    } else if (numericSet().has(nkey)) {
      var nv = normalizeNumber(v);
      if (nv !== v) { bump(log, "number_normalized"); details.push({ row: ridx, name: name, kind: "normalized", extra: v + " → " + nv }); }
      v = nv;
    } else if (datetimeSet().has(nkey)) {
      var p = parseDateTime(v);
      if (p) {
        var dv = p.kind === "date" ? fmtDateTime({ y: p.y, mo: p.mo, d: p.d, hh: 0, mi: 0 }) : fmtDateTime(p);
        if (dv !== v) { bump(log, "datetime_normalized"); details.push({ row: ridx, name: name, kind: "normalized", extra: v + " → " + dv }); }
        v = dv;
      }
    } else if (textSet().has(nkey) || nkey.indexOf(normKey("商品画像名")) === 0) {
      if (v !== v.trim()) { v = v.trim(); bump(log, "trimmed"); }
    }

    var limit = byteLimitFor(nkey);
    if (limit && sjisBytes(v) > limit) {
      details.push({ row: ridx, name: name, kind: "over_limit", extra: String(sjisBytes(v)) });
    }

    if (v !== orig) bump(log, "fields_changed");
    return v;
  }

  var _textSet = null, _numSet = null;
  function textSet() { if (!_textSet) _textSet = new Set(TEXT_COLUMNS.map(normKey)); return _textSet; }
  function numericSet() {
    if (!_numSet) _numSet = new Set(["通常購入販売価格", "在庫数", "表示価格", "個別送料", "注文受付数",
      "定期商品販売価格", "初回価格"].map(normKey));
    return _numSet;
  }

  /* 先頭 maxRows 行（ヘッダー除く）だけを自動修正した結果を返す */
  function convertTable(rows, header, maxRows) {
    var log = {}, details = [], outRows = [];
    var total = Math.max(0, Math.min(rows.length - 1, maxRows == null ? rows.length - 1 : maxRows));
    for (var i = 0; i < total; i++) {
      var ridx = i + 2;
      var row = rows[i + 1];
      if (row.length !== header.length) {
        bump(log, "rows_not_repaired");
        details.push({ row: ridx, name: "行全体", kind: "not_repaired",
          extra: "列数 " + row.length + " / ヘッダー " + header.length });
        outRows.push(row.slice());
        continue;
      }
      var out = [];
      for (var c = 0; c < header.length; c++) {
        var name = String(header[c] == null ? "" : header[c]);
        out.push(fixValue(normKey(name), row[c] == null ? "" : row[c], ridx, name, log, details));
      }
      outRows.push(out);
    }
    return { rows: outRows, log: log, details: details, total: total,
      truncated: (rows.length - 1) > total };
  }

  /* ---- Shift_JIS(cp932) エンコーダ ----
     ブラウザの TextDecoder('shift_jis') から逆引き表を作る（表を埋め込まない）。 */
  var _encMap = null;
  function cp932Encoder() {
    if (_encMap) return _encMap;
    var map = new Map();
    var dec;
    try { dec = new TextDecoder("shift_jis", { fatal: true }); } catch (e) { dec = null; }
    if (!dec) return map;
    function once(bytes) {
      try {
        var s = dec.decode(bytes);
        if (s.length === 1 && !map.has(s)) map.set(s, bytes);
      } catch (e) { /* 未割当のバイト列 */ }
    }
    var b;
    for (b = 0x00; b < 0x80; b++) once(new Uint8Array([b]));
    for (b = 0xA1; b <= 0xDF; b++) once(new Uint8Array([b]));
    var leads = [];
    for (b = 0x81; b <= 0x9F; b++) leads.push(b);
    for (b = 0xE0; b <= 0xFC; b++) leads.push(b);
    for (var i = 0; i < leads.length; i++) {
      for (var t = 0x40; t <= 0xFC; t++) once(new Uint8Array([leads[i], t]));
    }
    _encMap = map;
    return map;
  }

  function csvField(s) {
    s = s == null ? "" : String(s);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  /* ヘッダー＋行を Shift_JIS(CRLF) のバイト列にする */
  function encodeCsvCp932(header, rows) {
    var enc = cp932Encoder();
    var bytes = [];
    var unknown = 0;
    function pushLine(fields) {
      for (var i = 0; i < fields.length; i++) {
        var f = csvField(fields[i]);
        var chars = Array.from(f);
        for (var c = 0; c < chars.length; c++) {
          var ch = chars[c];
          var m = enc.get(ch);
          if (!m) {
            if (ch === "\u00A5") { bytes.push(0x5C); continue; }
            if (ch === "\u203E") { bytes.push(0x7E); continue; }
            unknown++;
            bytes.push(0x3F); /* '?' */
            continue;
          }
          for (var k = 0; k < m.length; k++) bytes.push(m[k]);
        }
        if (i < fields.length - 1) bytes.push(0x2C);
      }
      bytes.push(0x0D, 0x0A);
    }
    pushLine(header);
    for (var r = 0; r < rows.length; r++) pushLine(rows[r]);
    return { bytes: new Uint8Array(bytes), unknown: unknown };
  }

  /* 検査＋（必要なら）先頭N行の自動修正までを一度に行う */
  function checkAndFix(bytes, filename, maxRows) {
    var res = runCheck(bytes, filename);
    var det = detectEncoding(bytes);
    var text = decodeForRead(bytes, det.enc);
    var parsed = parseCsv(text, sniffDelimiter(text));
    var converted = null;
    if (parsed.rows.length) {
      converted = convertTable(parsed.rows, parsed.rows[0], maxRows);
      converted.header = parsed.rows[0];
      converted.encodingLabel = det.label;
    }
    res.fix = converted;
    return res;
  }

  return {
    VERSION: VERSION,
    runCheck: runCheck,
    checkAndFix: checkAndFix,
    convertTable: convertTable,
    encodeCsvCp932: encodeCsvCp932,
    sortFindings: sortFindings,
    detectEncoding: detectEncoding,
    parseCsv: parseCsv,
    sjisBytes: sjisBytes,
    normKey: normKey,
    samples: {
      a: { name: "normal-item_sample-utf8.csv", bytes: function () { return b64ToBytes(SAMPLE_A_B64); } },
      b: { name: "normal-item_sample-sjis.csv", bytes: function () { return b64ToBytes(SAMPLE_B_B64); } }
    },
    setAssets: function (assets) {
      if (assets.cp932) CP932_BITS_B64 = assets.cp932;
      if (assets.sampleA) SAMPLE_A_B64 = assets.sampleA;
      if (assets.sampleB) SAMPLE_B_B64 = assets.sampleB;
      CP932_BITS = null;
    }
  };
});
