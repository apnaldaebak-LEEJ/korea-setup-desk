/*!
 * 表現リスク・ゲート — AIサポート窓口 / 開示請求フォーム
 * 依存なし。ページ内のボタン（.js-open-support / .js-open-disclosure）から開く。
 * 送信先: /api/support-chat（site="jp-gate"）
 *   相談  : {site, mode:"chat", message, lang, history}
 *   開示請求: {site, mode:"disclosure", name, org, email, purpose, note, agree, website}
 * このスクリプトはメールアドレス・電話番号を一切表示しない（特商法の請求時開示はフォームで受ける）。
 */
(function () {
  "use strict";

  var ENDPOINT = (window.JPGATE_SUPPORT_ENDPOINT ||
    "https://jarvis-hq.tail55a5c5.ts.net/api/support-chat");

  var T = {
    ja: {
      launcher: "AIサポート",
      launcherSub: "開示請求",
      title: "AIサポート窓口",
      close: "閉じる",
      tabChat: "ご相談",
      tabDisc: "開示請求",
      greet: "表現リスク・ゲートのAIサポートです。診断の範囲・料金・データの扱い・開示請求についてご案内します。",
      placeholder: "ご質問を入力（例：無料診断はどこまで見てくれますか？）",
      send: "送信",
      typing: "回答を作成しています…",
      chips: [
        "無料診断はどこまで見てくれますか？",
        "月5件はどう数えますか？",
        "入力した文章は保存されますか？"
      ],
      chatNote: "AIによる自動回答です。個別の法律判断・行政への申請代行は行いません。回答作成のため、入力内容は韓国にある当方のサーバーで処理し、品質確認のため30日以内保存します。氏名・住所・電話などの個人情報は入力しないでください。",
      discLead: "販売事業者の氏名・住所・電話番号の開示をご請求いただけます。ご記入のメールアドレス宛に、電子データ（PDF）でお送りします。購入のご判断の前でもご請求いただけます。",
      name: "お名前（必須）",
      org: "会社・屋号（任意）",
      email: "返信先メールアドレス（必須）",
      purpose: "ご請求の目的",
      purposes: ["購入の検討", "取引先の確認", "その他"],
      note: "ご請求内容・連絡事項（任意）",
      agree: "記入した情報を、開示請求への対応と記録のためにのみ使用することに同意します（必須）",
      submit: "請求を送信する",
      sending: "送信しています…",
      discNote: "このフォームでお預かりした情報は、開示請求への対応とその記録のためにのみ使用します。電話でのお問い合わせは受け付けておりません。",
      errForm: "入力内容をご確認ください。",
      errNet: "送信できませんでした。通信環境をご確認のうえ、時間をおいて再度お試しください。",
      errRate: "送信が続いたため、しばらく時間をおいてからお試しください。",
      errChat: "いま回答を作成できませんでした。時間をおいて再度お試しください。",
      receiptLabel: "受付番号",
      again: "続けて請求する",
      empty: "ご質問を入力してください。"
    },
    zh: {
      launcher: "AI 客服",
      launcherSub: "披露请求",
      title: "AI 客服窗口",
      close: "关闭",
      tabChat: "咨询",
      tabDisc: "披露请求",
      greet: "这里是“表述风险检查”的 AI 客服。可回答检查范围、价格、数据处理与披露请求。",
      placeholder: "请输入问题（例：免费检查能看到哪一步？）",
      send: "发送",
      typing: "正在生成回答…",
      chips: [
        "免费检查能看到哪一步？",
        "每月 5 件怎么算？",
        "输入的文案会被保存吗？"
      ],
      chatNote: "本回答由 AI 自动生成。不做个别法律判断，也不代办政府申请。为生成回答，输入内容会在位于韩国的本方服务器处理，并为质量确认保存不超过 30 天。请勿输入姓名、地址、电话等个人信息。",
      discLead: "您可以请求披露销售商的姓名、地址与电话。我们会以电子数据（PDF）形式发送至您填写的邮箱。购买前也可以提出请求。",
      name: "姓名（必填）",
      org: "公司・店铺名（选填）",
      email: "回复用邮箱（必填）",
      purpose: "请求目的",
      purposes: ["考虑购买", "交易方确认", "其他"],
      note: "请求内容・备注（选填）",
      agree: "同意将所填信息仅用于处理本披露请求及其记录（必填）",
      submit: "发送请求",
      sending: "正在发送…",
      discNote: "本表单收到的信息仅用于处理披露请求及其记录。不受理电话咨询。",
      errForm: "请确认输入内容。",
      errNet: "未能发送。请检查网络后稍后重试。",
      errRate: "发送过于频繁，请稍后再试。",
      errChat: "目前无法生成回答，请稍后重试。",
      receiptLabel: "受理编号",
      again: "再次填写",
      empty: "请输入问题。"
    }
  };

  var CSS = [
    ".jps{position:fixed;z-index:70;right:18px;bottom:18px;display:flex;flex-direction:column;align-items:flex-end;gap:10px}",
    ".jps *{box-sizing:border-box}",
    ".jps-launch{border:0;border-radius:3px;background:#12283a;color:#fff;font:inherit;font-size:13px;font-weight:700;letter-spacing:.02em;padding:12px 16px;cursor:pointer;display:inline-flex;align-items:center;gap:9px;box-shadow:0 8px 22px rgba(18,40,58,.28)}",
    ".jps-launch:hover{background:#1b3b53}",
    ".jps-launch .d{width:7px;height:7px;border-radius:50%;background:#57b8a6;display:inline-block}",
    ".jps-launch small{font-weight:600;font-size:11px;color:#a9c0d0;letter-spacing:.04em}",
    ".jps-panel{width:390px;max-width:calc(100vw - 24px);max-height:min(78vh,640px);background:#fff;border:1px solid #d3dae1;border-radius:4px;display:none;flex-direction:column;overflow:hidden;box-shadow:0 18px 48px rgba(18,40,58,.22);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Hiragino Kaku Gothic ProN','Yu Gothic','Noto Sans JP',sans-serif;color:#111a23}",
    ".jps-panel.on{display:flex}",
    ".jps-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;background:#12283a;color:#fff}",
    ".jps-head .t{font-size:13px;font-weight:700;letter-spacing:.03em;display:flex;align-items:center;gap:8px}",
    ".jps-head .t .d{width:7px;height:7px;border-radius:50%;background:#57b8a6}",
    ".jps-x{border:1px solid rgba(255,255,255,.35);background:transparent;color:#dbe5ec;font:inherit;font-size:11px;padding:4px 8px;border-radius:2px;cursor:pointer}",
    ".jps-x:hover{border-color:#fff;color:#fff}",
    ".jps-tabs{display:flex;border-bottom:1px solid #e4e9ee;background:#fbfcfd}",
    ".jps-tab{flex:1;border:0;background:transparent;font:inherit;font-size:12.5px;font-weight:700;color:#5d6b78;padding:10px 6px;cursor:pointer;border-bottom:2px solid transparent}",
    ".jps-tab[aria-selected='true']{color:#12283a;border-bottom-color:#0d6e6a;background:#fff}",
    ".jps-body{display:flex;flex-direction:column;min-height:0}",
    ".jps-body[hidden]{display:none}",
    ".jps-log{flex:1;min-height:150px;overflow-y:auto;padding:14px;background:linear-gradient(180deg,#fbfdff,#fff);font-size:13px;line-height:1.8}",
    ".jps-msg{display:flex;margin-bottom:10px}",
    ".jps-msg.u{justify-content:flex-end}",
    ".jps-b{max-width:84%;padding:9px 12px;border-radius:3px;border:1px solid #e4e9ee;background:#fff;white-space:pre-wrap;word-break:break-word}",
    ".jps-msg.u .jps-b{background:#12283a;color:#fff;border-color:#12283a}",
    ".jps-b.ty{color:#7c8894;font-size:12px}",
    ".jps-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 8px}",
    ".jps-chip{border:1px solid #cfd9e2;background:#fff;color:#0d6e6a;font:inherit;font-size:11.5px;font-weight:600;padding:6px 10px;border-radius:999px;cursor:pointer}",
    ".jps-chip:hover{background:#eff7f6}",
    ".jps-row{display:flex;gap:7px;padding:0 14px 8px}",
    ".jps-in{flex:1;min-height:42px;max-height:110px;resize:none;padding:10px 11px;border:1px solid #cfd9e2;border-radius:3px;font:inherit;font-size:13px;line-height:1.55;color:#111a23}",
    ".jps-in:focus{outline:2px solid #b9dcd8;outline-offset:1px;border-color:#8cc6c0}",
    ".jps-send{border:0;background:#0d6e6a;color:#fff;font:inherit;font-weight:700;font-size:12.5px;padding:0 15px;border-radius:3px;cursor:pointer}",
    ".jps-send[disabled]{background:#b8c6c4;cursor:default}",
    ".jps-note{padding:0 14px 12px;font-size:10.5px;line-height:1.6;color:#7c8894}",
    ".jps-form{overflow-y:auto;padding:14px;font-size:12.5px}",
    ".jps-form p.lead{margin:0 0 10px;font-size:12px;color:#3d4b57;line-height:1.75}",
    ".jps-f{margin-bottom:10px}",
    ".jps-f label{display:block;font-size:11.5px;font-weight:700;color:#33424e;margin-bottom:4px;letter-spacing:.02em}",
    ".jps-f input[type=text],.jps-f input[type=email],.jps-f select,.jps-f textarea{width:100%;padding:8px 10px;border:1px solid #cfd9e2;border-radius:3px;font:inherit;font-size:12.5px;color:#111a23;background:#fff}",
    ".jps-f textarea{min-height:62px;resize:vertical}",
    ".jps-f input:focus,.jps-f select:focus,.jps-f textarea:focus{outline:2px solid #b9dcd8;outline-offset:1px;border-color:#8cc6c0}",
    ".jps-chk{display:flex;gap:8px;align-items:flex-start;font-size:11.5px;line-height:1.65;color:#33424e;margin:10px 0 12px}",
    ".jps-chk input{margin-top:2px}",
    ".jps-submit{width:100%;border:0;border-radius:3px;background:#12283a;color:#fff;font:inherit;font-size:13px;font-weight:700;padding:11px;cursor:pointer}",
    ".jps-submit:hover{background:#1b3b53}",
    ".jps-submit[disabled]{background:#b8c6c4;cursor:default}",
    ".jps-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}",
    ".jps-out{margin-top:10px;padding:10px 12px;border:1px solid #cfe6e3;background:#f7fbfa;border-radius:3px;font-size:12px;line-height:1.75;color:#173f3c;display:none;white-space:pre-wrap}",
    ".jps-out.on{display:block}",
    ".jps-out .rid{display:inline-block;font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:11.5px;letter-spacing:.04em;background:#fff;border:1px solid #bcd9d5;border-radius:2px;padding:1px 6px;margin-top:4px}",
    ".jps-err{margin-top:8px;font-size:11.5px;color:#a4262c;display:none}",
    ".jps-form.sent p.lead,.jps-form.sent .jps-f,.jps-form.sent .jps-chk,.jps-form.sent .jps-submit{display:none}",
    ".jps-again{margin-top:8px;border:1px solid #bcd9d5;background:#fff;color:#0d6e6a;font:inherit;font-size:11.5px;font-weight:700;padding:6px 10px;border-radius:2px;cursor:pointer}",
    ".jps-err.on{display:block}",
    ".lnkjp{font:inherit;font-size:inherit;color:#0d6e6a;background:none;border:0;padding:0;cursor:pointer;text-decoration:underline;text-underline-offset:2px}",
    "@media(max-width:520px){.jps{right:12px;bottom:12px}.jps-panel{width:calc(100vw - 20px);max-height:82vh}.jps-log{padding:12px}}"
  ].join("");

  var state = { lang: "ja", tab: "chat", busy: false, history: [], greeted: false };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }
  function t() { return T[state.lang] || T.ja; }

  function pageLang() {
    var a = document.documentElement.getAttribute("data-lang");
    return a === "zh" ? "zh" : "ja";
  }

  function boot() {
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    var root = el("div", "jps");
    var panel = el("div", "jps-panel");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");
    panel.setAttribute("aria-label", "AI support");

    /* head */
    var head = el("div", "jps-head");
    var htitle = el("div", "t");
    htitle.appendChild(el("span", "d"));
    var htext = el("span", null, t().title);
    htitle.appendChild(htext);
    var close = el("button", "jps-x", t().close);
    close.type = "button";
    head.appendChild(htitle);
    head.appendChild(close);

    /* tabs */
    var tabs = el("div", "jps-tabs");
    var tabChat = el("button", "jps-tab", t().tabChat);
    var tabDisc = el("button", "jps-tab", t().tabDisc);
    tabChat.type = "button"; tabDisc.type = "button";
    tabChat.setAttribute("role", "tab");
    tabDisc.setAttribute("role", "tab");
    tabs.appendChild(tabChat);
    tabs.appendChild(tabDisc);

    /* chat body */
    var chatBody = el("div", "jps-body");
    var log = el("div", "jps-log");
    log.setAttribute("role", "log");
    log.setAttribute("aria-live", "polite");
    var chips = el("div", "jps-chips");
    var row = el("div", "jps-row");
    var input = el("textarea", "jps-in");
    input.rows = 1;
    input.maxLength = 600;
    var send = el("button", "jps-send", t().send);
    send.type = "button";
    row.appendChild(input);
    row.appendChild(send);
    var chatNote = el("p", "jps-note", t().chatNote);
    chatBody.appendChild(log);
    chatBody.appendChild(chips);
    chatBody.appendChild(row);
    chatBody.appendChild(chatNote);

    /* disclosure body */
    var discBody = el("div", "jps-body");
    discBody.hidden = true;
    var form = el("form", "jps-form");
    var lead = el("p", "lead", t().discLead);

    function field(labelText, id, kind, attrs) {
      var wrap = el("div", "jps-f");
      var lab = el("label", null, labelText);
      lab.setAttribute("for", id);
      var inp = document.createElement(kind === "textarea" ? "textarea" : kind === "select" ? "select" : "input");
      inp.id = id;
      inp.name = id;
      if (kind === "input") { inp.type = attrs && attrs.type ? attrs.type : "text"; }
      if (attrs && attrs.maxlength) { inp.maxLength = attrs.maxlength; }
      if (attrs && attrs.autocomplete) { inp.setAttribute("autocomplete", attrs.autocomplete); }
      wrap.appendChild(lab);
      wrap.appendChild(inp);
      return { wrap: wrap, input: inp };
    }

    var fName = field(t().name, "jps-name", "input", { maxlength: 80, autocomplete: "name" });
    var fOrg = field(t().org, "jps-org", "input", { maxlength: 80, autocomplete: "organization" });
    var fMail = field(t().email, "jps-email", "input", { type: "email", maxlength: 120, autocomplete: "email" });
    var fPurpose = field(t().purpose, "jps-purpose", "select");
    var fNote = field(t().note, "jps-notearea", "textarea", { maxlength: 600 });

    // honeypot
    var hpWrap = el("div", "jps-hp");
    hpWrap.setAttribute("aria-hidden", "true");
    hpWrap.setAttribute("aria-hidden", "true");
    var hp = el("input");
    hp.type = "text"; hp.id = "jps-web"; hp.name = "website"; hp.tabIndex = -1; hp.autocomplete = "off";
    hp.setAttribute("aria-hidden", "true");
    hpWrap.appendChild(hp);

    var chkWrap = el("label", "jps-chk");
    var chk = el("input");
    chk.type = "checkbox"; chk.id = "jps-agree"; chk.name = "agree";
    var chkText = el("span", null, t().agree);
    chkWrap.appendChild(chk);
    chkWrap.appendChild(chkText);

    var submit = el("button", "jps-submit", t().submit);
    submit.type = "submit";

    var out = el("div", "jps-out");
    var err = el("div", "jps-err");

    form.appendChild(lead);
    form.appendChild(fName.wrap);
    form.appendChild(fOrg.wrap);
    form.appendChild(fMail.wrap);
    form.appendChild(fPurpose.wrap);
    form.appendChild(fNote.wrap);
    form.appendChild(hpWrap);
    form.appendChild(chkWrap);
    form.appendChild(submit);
    form.appendChild(out);
    form.appendChild(err);
    discBody.appendChild(form);
    discBody.appendChild(el("p", "jps-note", t().discNote));

    panel.appendChild(head);
    panel.appendChild(tabs);
    panel.appendChild(chatBody);
    panel.appendChild(discBody);

    var launch = el("button", "jps-launch");
    launch.type = "button";
    var launchLabel = el("span", null, t().launcher);
    var launchSub = el("small", null, t().launcherSub);
    launch.appendChild(el("span", "d"));
    launch.appendChild(launchLabel);
    launch.appendChild(launchSub);

    root.appendChild(panel);
    root.appendChild(launch);
    document.body.appendChild(root);

    /* ---------- behaviour ---------- */
    function addMsg(role, text, cls) {
      var m = el("div", "jps-msg" + (role === "u" ? " u" : ""));
      m.appendChild(el("div", "jps-b" + (cls ? " " + cls : ""), text));
      log.appendChild(m);
      log.scrollTop = log.scrollHeight;
      return m;
    }

    function buildChips() {
      chips.textContent = "";
      t().chips.forEach(function (q) {
        var b = el("button", "jps-chip", q);
        b.type = "button";
        b.addEventListener("click", function () { sendMsg(q); });
        chips.appendChild(b);
      });
    }

    function fillPurpose() {
      var cur = fPurpose.input.value;
      fPurpose.input.textContent = "";
      t().purposes.forEach(function (p) {
        var o = el("option", null, p);
        o.value = p;
        fPurpose.input.appendChild(o);
      });
      if (cur) { fPurpose.input.value = cur; }
    }

    function open(tab) {
      panel.classList.add("on");
      if (tab) { setTab(tab); }
      if (state.tab === "chat" && !state.greeted) {
        addMsg("ai", t().greet);
        state.greeted = true;
      }
      if (state.tab === "chat") {
        try { if (!window.matchMedia || !window.matchMedia("(hover: none)").matches) { input.focus(); } } catch (e) {}
      } else {
        try { fName.input.focus(); } catch (e) {}
      }
    }

    function closePanel() {
      panel.classList.remove("on");
      launch.focus();
    }

    function setTab(name) {
      state.tab = name === "disclosure" ? "disclosure" : "chat";
      tabChat.setAttribute("aria-selected", state.tab === "chat" ? "true" : "false");
      tabDisc.setAttribute("aria-selected", state.tab === "disclosure" ? "true" : "false");
      chatBody.hidden = state.tab !== "chat";
      discBody.hidden = state.tab !== "disclosure";
      if (state.tab === "chat" && !state.greeted) {
        addMsg("ai", t().greet);
        state.greeted = true;
      }
    }

    function sendMsg(raw) {
      if (state.busy) { return; }
      var text = (raw != null ? raw : input.value || "").trim();
      if (!text) { return; }
      state.busy = true;
      send.disabled = true;
      input.value = "";
      addMsg("u", text);
      var typing = addMsg("ai", t().typing, "ty");

      var finish = function (reply) {
        if (typing.parentNode) { typing.parentNode.removeChild(typing); }
        if (reply) { addMsg("ai", reply); }
        state.busy = false;
        send.disabled = false;
      };

      try {
        fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            site: "jp-gate",
            mode: "chat",
            message: text,
            lang: state.lang,
            history: state.history.slice(-4)
          })
        }).then(function (res) {
          return res.json().then(function (b) { return { s: res.status, b: b }; });
        }).then(function (r) {
          if (r.s === 429) { return finish(t().errRate); }
          if (!r.b || !r.b.ok || !r.b.reply) { return finish(t().errChat); }
          finish(String(r.b.reply));
          state.history.push({ role: "user", content: text });
          state.history.push({ role: "assistant", content: String(r.b.reply).slice(0, 300) });
        }).catch(function () { finish(t().errChat); });
      } catch (e) {
        finish(t().errChat);
      }
    }

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (state.busy) { return; }
      err.className = "jps-err";
      out.className = "jps-out";
      var name = fName.input.value.trim();
      var email = fMail.input.value.trim();
      var agree = !!chk.checked;
      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !agree) {
        err.textContent = t().errForm;
        err.className = "jps-err on";
        return;
      }
      state.busy = true;
      submit.disabled = true;
      submit.textContent = t().sending;

      var done = function () {
        state.busy = false;
        submit.disabled = false;
        submit.textContent = t().submit;
      };

      try {
        fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            site: "jp-gate",
            mode: "disclosure",
            name: name,
            org: fOrg.input.value.trim(),
            email: email,
            purpose: fPurpose.input.value,
            note: fNote.input.value.trim(),
            agree: true,
            website: hp.value,
            lang: state.lang
          })
        }).then(function (res) {
          return res.json().then(function (b) { return { s: res.status, b: b }; });
        }).then(function (r) {
          done();
          if (r.s === 429) {
            err.textContent = t().errRate;
            err.className = "jps-err on";
            return;
          }
          if (!r.b || !r.b.ok) {
            err.textContent = (r.b && r.b.reply) || t().errForm;
            err.className = "jps-err on";
            return;
          }
          out.textContent = String(r.b.reply || "");
          if (r.b.receipt) {
            var tag = el("div");
            tag.appendChild(document.createTextNode(t().receiptLabel + " "));
            var rid = el("span", "rid", String(r.b.receipt));
            tag.appendChild(rid);
            out.appendChild(document.createElement("br"));
            out.appendChild(tag);
          }
          var again = el("button", "jps-again", t().again);
          again.type = "button";
          again.addEventListener("click", function () {
            form.classList.remove("sent");
            out.className = "jps-out";
            out.textContent = "";
            err.className = "jps-err";
            chk.checked = false;
            try { fName.input.focus(); } catch (e) {}
          });
          out.appendChild(again);
          out.className = "jps-out on";
          form.classList.add("sent");
          form.reset();
          chk.checked = false;
          try { out.scrollIntoView({ block: "nearest" }); } catch (e) {}
        }).catch(function () {
          done();
          err.textContent = t().errNet;
          err.className = "jps-err on";
        });
      } catch (e) {
        done();
        err.textContent = t().errNet;
        err.className = "jps-err on";
      }
    });

    function setLang(code) {
      state.lang = code === "zh" ? "zh" : "ja";
      htext.textContent = t().title;
      close.textContent = t().close;
      tabChat.textContent = t().tabChat;
      tabDisc.textContent = t().tabDisc;
      input.placeholder = t().placeholder;
      send.textContent = t().send;
      chatNote.textContent = t().chatNote;
      lead.textContent = t().discLead;
      fName.wrap.firstChild.textContent = t().name;
      fOrg.wrap.firstChild.textContent = t().org;
      fMail.wrap.firstChild.textContent = t().email;
      fPurpose.wrap.firstChild.textContent = t().purpose;
      fNote.wrap.firstChild.textContent = t().note;
      chkText.textContent = t().agree;
      submit.textContent = t().submit;
      discBody.lastChild.textContent = t().discNote;
      launchLabel.textContent = t().launcher;
      launchSub.textContent = t().launcherSub;
      buildChips();
      fillPurpose();
      if (state.greeted) {
        // keep log; greeting stays in the previous language by design
      }
    }

    /* wire */
    launch.addEventListener("click", function () {
      if (panel.classList.contains("on")) { closePanel(); } else { open(); }
    });
    close.addEventListener("click", closePanel);
    tabChat.addEventListener("click", function () { setTab("chat"); });
    tabDisc.addEventListener("click", function () { setTab("disclosure"); });
    send.addEventListener("click", function () { sendMsg(); });
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault();
        sendMsg();
      }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && panel.classList.contains("on")) { closePanel(); }
    });

    var openers = document.querySelectorAll(".js-open-support");
    for (var i = 0; i < openers.length; i++) {
      openers[i].addEventListener("click", function (ev) {
        ev.preventDefault();
        open("chat");
      });
    }
    var discOpeners = document.querySelectorAll(".js-open-disclosure");
    for (var j = 0; j < discOpeners.length; j++) {
      discOpeners[j].addEventListener("click", function (ev) {
        ev.preventDefault();
        open("disclosure");
      });
    }

    state.lang = pageLang();
    setLang(state.lang);
    setTab("chat");

    window.JPGATE = {
      open: open,
      setLang: function (code) { setLang(code); },
      tab: setTab
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
