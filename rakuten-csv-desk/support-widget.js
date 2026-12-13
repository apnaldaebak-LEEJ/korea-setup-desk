/*!
 * CSV点検デスク — AI support widget (in-scope answers only)
 * Loads a chat panel into <section id="support"><div id="support-desk"></div></section>.
 * Talks to the head server endpoint; falls back to email when unreachable.
 */
(function () {
  "use strict";

  var ENDPOINT = (window.CSV_DESK_SUPPORT_ENDPOINT || "https://jarvis-hq.tail55a5c5.ts.net/api/support-chat");
  var EMAIL = "apnal.daebak@gmail.com";
  var TIMEOUT_MS = 45000;

  var I18N = {
    ja: {
      label: "AIサポート",
      greet: "こんにちは。CSV点検デスクのAIサポートです。無料チェックの範囲・料金・データの扱いなど、本サービスに関するご質問にお答えします。",
      placeholder: "ご質問を入力（例：無料は何行まで？）",
      send: "送信",
      typing: "回答を作成しています…",
      note: "AIによる自動回答です。確実な回答が必要な場合はメールでご連絡ください。個人情報（氏名・住所・電話・カード情報）は入力しないでください。入力内容は回答作成のため韓国所在の当方サーバーで処理され、品質確認のため30日以内保存されます（削除のご希望はメールでご連絡ください）。",
      chips: ["無料チェックは何行まで？", "CSVはサーバーに送られますか？", "50行の修正完了本の料金は？"],
      error: "いまAIサポートに接続できませんでした。お手数ですがメール（" + EMAIL + "）でご連絡ください。",
      offline: "接続がタイムアウトしました。しばらくして再度お試しいただくか、メール（" + EMAIL + "）でご連絡ください。",
      rate: "ご質問が続いたため、少し時間をおいてからお試しください。急ぎの場合はメール（" + EMAIL + "）へ。",
      emailTitle: "メールでのご相談",
      emailBody: "見積もり・カスタム依頼・添付ファイルの相談はメールで承ります。件名「修正完了本の相談」に、店舗名（任意）・データ行数・症状（例：文字化けする）をお書きください。",
      emailBtn: "メールを作成",
      copy: "アドレスをコピー",
      copied: "コピーしました",
      footer: "本サービス（楽天RMS 商品CSVのアップロード前点検）に関するご質問のみお答えします。"
    },
    ko: {
      label: "AI 상담",
      greet: "안녕하세요. CSV 점검 데스크 AI 상담입니다. 무료 점검 범위·요금·데이터 처리 등 이 서비스에 관한 질문에 답해 드립니다.",
      placeholder: "질문을 입력하세요 (예: 무료는 몇 행까지?)",
      send: "보내기",
      typing: "답변을 만들고 있습니다…",
      note: "AI 자동 답변입니다. 확실한 답이 필요하면 메일로 문의해 주세요. 이름·주소·전화·카드 정보 같은 개인정보는 입력하지 마세요. 입력 내용은 답변 작성에 사용하기 위해 한국에 있는 당사 서버에서 처리되고, 품질 확인을 위해 30일 이내 저장됩니다(삭제를 원하시면 메일로 알려 주세요).",
      chips: ["무료 점검은 몇 행까지인가요?", "CSV가 서버로 전송되나요?", "50행 수정 완본 요금은?"],
      error: "지금 AI 상담에 연결하지 못했습니다. 번거롭지만 메일(" + EMAIL + ")로 문의해 주세요.",
      offline: "연결이 시간 초과되었습니다. 잠시 후 다시 시도하시거나 메일(" + EMAIL + ")로 문의해 주세요.",
      rate: "질문이 많아 잠시 제한되었습니다. 잠시 후 다시 시도하시고, 급하면 메일(" + EMAIL + ")로 보내 주세요.",
      emailTitle: "메일 상담",
      emailBody: "견적·맞춤 의뢰·첨부 파일 상담은 메일로 받습니다. 제목 '수정 완본 상담'에 상점명(선택)·데이터 행 수·증상을 적어 주세요.",
      emailBtn: "메일 작성",
      copy: "주소 복사",
      copied: "복사했습니다",
      footer: "이 서비스(라쿠텐 RMS 상품 CSV 업로드 전 점검) 관련 질문만 안내합니다."
    },
    zh: {
      label: "AI客服",
      greet: "您好，这里是CSV检查台的AI客服。可回答免费检查范围、费用、数据处理等与本服务相关的问题。",
      placeholder: "请输入问题（例：免费能检查多少行？）",
      send: "发送",
      typing: "正在生成回答…",
      note: "本回答由AI自动生成。如需确定答复请用邮件联系。请勿输入个人信息（姓名、地址、电话、卡号）。输入内容会为生成回答在韩国的本方服务器处理，并为质量确认保存不超过30天（如需删除，请用邮件联系）。",
      chips: ["免费检查能检查多少行？", "CSV会上传到服务器吗？", "50行修正版的价格？"],
      error: "目前无法连接AI客服，请通过邮件（" + EMAIL + "）联系。",
      offline: "连接超时。请稍后重试，或用邮件（" + EMAIL + "）联系。",
      rate: "提问过于频繁，请稍后再试。紧急情况请发邮件（" + EMAIL + "）。",
      emailTitle: "邮件咨询",
      emailBody: "报价、定制委托、附件咨询请用邮件。标题写“修正版咨询”，并注明店铺名（可选）、数据行数、问题症状（如乱码）。",
      emailBtn: "写邮件",
      copy: "复制邮箱",
      copied: "已复制",
      footer: "仅回答与本服务（乐天RMS商品CSV上传前检查）相关的问题。"
    },
    vi: {
      label: "Hỗ trợ AI",
      greet: "Xin chào, đây là trợ lý AI của CSV点検デスク. Tôi trả lời các câu hỏi về dịch vụ: phạm vi kiểm tra miễn phí, giá, cách xử lý dữ liệu.",
      placeholder: "Nhập câu hỏi (ví dụ: miễn phí bao nhiêu dòng?)",
      send: "Gửi",
      typing: "Đang soạn câu trả lời…",
      note: "Đây là câu trả lời tự động của AI. Nếu cần xác nhận chắc chắn, vui lòng liên hệ email. Không nhập thông tin cá nhân (tên, địa chỉ, điện thoại, thẻ). Nội dung được xử lý trên máy chủ của chúng tôi (đặt tại Hàn Quốc) để tạo câu trả lời và lưu tối đa 30 ngày để kiểm tra chất lượng (muốn xóa, vui lòng gửi email).",
      chips: ["Miễn phí bao nhiêu dòng?", "Tệp CSV có bị gửi lên máy chủ?", "Giá bản sửa 50 dòng?"],
      error: "Hiện không kết nối được trợ lý AI. Vui lòng liên hệ email (" + EMAIL + ").",
      offline: "Kết nối quá thời gian. Vui lòng thử lại sau hoặc email (" + EMAIL + ").",
      rate: "Bạn đã hỏi quá nhiều. Vui lòng thử lại sau; nếu gấp, gửi email (" + EMAIL + ").",
      emailTitle: "Tư vấn qua email",
      emailBody: "Báo giá, yêu cầu riêng, tệp đính kèm: gửi email. Tiêu đề “修正完了本の相談”, ghi tên shop (không bắt buộc), số dòng dữ liệu, hiện tượng lỗi.",
      emailBtn: "Soạn email",
      copy: "Sao chép địa chỉ",
      copied: "Đã sao chép",
      footer: "Chỉ trả lời câu hỏi về dịch vụ này (kiểm tra CSV sản phẩm Rakuten RMS trước khi tải lên)."
    },
    en: {
      label: "AI support",
      greet: "Hello, this is the CSV Check Desk AI support. Ask about the free check range, pricing, or how your data is handled.",
      placeholder: "Type your question (e.g. how many rows are free?)",
      send: "Send",
      typing: "Drafting an answer…",
      note: "Automated AI answer. For a confirmed answer, please email us. Do not enter personal information (name, address, phone, card). Your message is processed on our server in Korea to draft the answer and kept for up to 30 days for quality checks (email us to have it deleted).",
      chips: ["How many rows are free?", "Is my CSV uploaded to a server?", "Price of the 50-row corrected file?"],
      error: "The AI support could not be reached. Please email us at " + EMAIL + ".",
      offline: "The connection timed out. Please try again shortly, or email " + EMAIL + ".",
      rate: "Too many questions for now. Please try again in a minute, or email " + EMAIL + ".",
      emailTitle: "Ask by email",
      emailBody: "Estimates, custom requests and attached files go by email. Put “修正完了本の相談” in the subject and tell us your shop name (optional), number of data rows and the symptom (e.g. mojibake).",
      emailBtn: "Write an email",
      copy: "Copy address",
      copied: "Copied",
      footer: "Answers only questions about this service (pre-upload checking of Rakuten RMS product CSV files)."
    }
  };

  var CSS = [
    ".sdw{--sdw-navy:#12283a;--sdw-navy2:#1b3b53;--sdw-teal:#0d6e6a;--sdw-line:#e2e8ee;--sdw-soft:#f6f9fa;--sdw-ink:#111a23;--sdw-sub:#5d6b78;",
    "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Hiragino Kaku Gothic ProN','Yu Gothic','Meiryo',sans-serif;color:var(--sdw-ink);}",
    ".sdw *{box-sizing:border-box}",
    ".sdw-grid{display:grid;grid-template-columns:1.45fr 1fr;gap:18px;align-items:start}",
    "@media(max-width:820px){.sdw-grid{grid-template-columns:1fr}}",
    ".sdw-chat{border:1px solid var(--sdw-line);border-radius:16px;overflow:hidden;background:#fff;box-shadow:0 14px 38px rgba(18,40,58,.10)}",
    ".sdw-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;background:linear-gradient(180deg,var(--sdw-navy),var(--sdw-navy2));color:#fff}",
    ".sdw-head .sdw-hname{display:flex;align-items:center;gap:9px;font-weight:700;font-size:13.5px;letter-spacing:.01em}",
    ".sdw-dot{width:8px;height:8px;border-radius:50%;background:#4fd1a5;box-shadow:0 0 0 3px rgba(79,209,165,.22)}",
    ".sdw-langs{display:flex;gap:4px;background:rgba(255,255,255,.12);padding:3px;border-radius:999px}",
    ".sdw-lang{border:0;background:transparent;color:#dbe6ef;font-size:11.5px;font-weight:700;padding:5px 9px;border-radius:999px;cursor:pointer;line-height:1}",
    ".sdw-lang[aria-pressed='true']{background:#fff;color:var(--sdw-navy)}",
    ".sdw-log{padding:16px;height:352px;overflow-y:auto;background:linear-gradient(180deg,#fbfdff,#fff)}",
    ".sdw-msg{display:flex;gap:9px;margin-bottom:14px;align-items:flex-start}",
    ".sdw-msg.sdw-user{flex-direction:row-reverse}",
    ".sdw-av{flex:0 0 28px;width:28px;height:28px;border-radius:9px;display:grid;place-items:center;font-size:11px;font-weight:800;color:#fff;background:var(--sdw-navy)}",
    ".sdw-msg.sdw-user .sdw-av{background:var(--sdw-teal)}",
    ".sdw-bubble{max-width:82%;padding:11px 14px;border-radius:13px;font-size:13.5px;line-height:1.75;white-space:pre-wrap;word-break:break-word;border:1px solid var(--sdw-line);background:#fff}",
    ".sdw-msg.sdw-user .sdw-bubble{background:var(--sdw-navy);color:#fff;border-color:var(--sdw-navy)}",
    ".sdw-meta{font-size:11px;color:#93a1ae;margin-top:5px}",
    ".sdw-typing{display:inline-flex;gap:4px;align-items:center;padding:2px 0}",
    ".sdw-typing i{width:5px;height:5px;border-radius:50%;background:#9fb0bf;display:block;animation:sdwB 1.1s infinite ease-in-out}",
    ".sdw-typing i:nth-child(2){animation-delay:.15s}.sdw-typing i:nth-child(3){animation-delay:.3s}",
    "@keyframes sdwB{0%,80%,100%{transform:translateY(0);opacity:.5}40%{transform:translateY(-3px);opacity:1}}",
    ".sdw-chips{display:flex;flex-wrap:wrap;gap:7px;padding:0 16px 10px;background:#fff}",
    ".sdw-chip{border:1px solid #cfd9e2;background:#fff;color:var(--sdw-teal);font-size:12px;font-weight:600;padding:7px 11px;border-radius:999px;cursor:pointer;line-height:1.2}",
    ".sdw-chip:hover{background:#eff7f6;border-color:#a9d3cf}",
    ".sdw-form{display:flex;gap:8px;padding:0 16px 8px;background:#fff}",
    ".sdw-input{flex:1;resize:none;min-height:44px;max-height:120px;padding:11px 12px;border:1px solid #cfd9e2;border-radius:11px;font:inherit;font-size:13.5px;line-height:1.5;color:var(--sdw-ink)}",
    ".sdw-input:focus{outline:2px solid #b9dcd8;outline-offset:1px;border-color:#8cc6c0}",
    ".sdw-send{border:0;background:var(--sdw-teal);color:#fff;font-weight:700;font-size:13px;padding:0 18px;border-radius:11px;cursor:pointer}",
    ".sdw-send[disabled]{background:#b8c6c4;cursor:default}",
    ".sdw-note{padding:0 16px 14px;font-size:11px;color:#7c8a97;line-height:1.65;background:#fff}",
    ".sdw-side{border:1px solid var(--sdw-line);border-radius:16px;background:var(--sdw-soft);padding:18px}",
    ".sdw-side h3{margin:0 0 6px;font-size:14px}",
    ".sdw-side p{margin:0 0 12px;font-size:12.5px;color:var(--sdw-sub);line-height:1.7}",
    ".sdw-mail{display:flex;gap:8px;flex-wrap:wrap;align-items:center}",
    ".sdw-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--sdw-navy);background:var(--sdw-navy);color:#fff;font-size:12.5px;font-weight:700;padding:9px 13px;border-radius:9px;cursor:pointer;text-decoration:none}",
    ".sdw-btn:hover{background:var(--sdw-navy2)}",
    ".sdw-btn.ghost{background:#fff;color:var(--sdw-navy)}",
    ".sdw-btn.ghost:hover{background:#eef3f7}",
    ".sdw-addr{font-size:12.5px;color:var(--sdw-teal);word-break:break-all;margin:10px 0 0}",
    ".sdw-float{position:fixed;right:18px;bottom:18px;z-index:60;display:inline-flex;align-items:center;gap:8px;border:0;border-radius:999px;background:var(--sdw-navy,#12283a);color:#fff;padding:12px 16px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 10px 26px rgba(18,40,58,.32)}",
    ".sdw-float:hover{background:#1b3b53}",
    ".sdw-float b{display:grid;place-items:center;width:22px;height:22px;border-radius:7px;background:#4fd1a5;color:#0b2233;font-size:11px}",
    "@media(max-width:520px){.sdw-float{right:12px;bottom:12px;padding:10px 13px}.sdw-log{height:320px}.sdw-lang{padding:4px 6px;font-size:10.5px}}"
  ].join("");

  var LABELS = ["ja", "ko", "zh", "en", "vi"];
  var state = { lang: "ja", busy: false, history: [] };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }

  function t() { return I18N[state.lang] || I18N.ja; }

  function guessLang() {
    var nav = (navigator.language || "ja").toLowerCase();
    if (nav.indexOf("ko") === 0) { return "ko"; }
    if (nav.indexOf("zh") === 0) { return "zh"; }
    if (nav.indexOf("vi") === 0) { return "vi"; }    if (nav.indexOf("ja") === 0) { return "ja"; }
    if (nav.indexOf("en") === 0) { return "en"; }
    return "ja";
  }

  function build(root) {
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    var wrap = el("div", "sdw");
    var grid = el("div", "sdw-grid");

    /* chat card */
    var chat = el("div", "sdw-chat");
    var head = el("div", "sdw-head");
    var name = el("div", "sdw-hname");
    name.appendChild(el("span", "sdw-dot"));
    var nameText = el("span", null, t().label);
    name.appendChild(nameText);
    var langs = el("div", "sdw-langs");
    var langBtns = {};
    LABELS.forEach(function (code) {
      var b = el("button", "sdw-lang", code === "ja" ? "日本語" : code === "ko" ? "한국어" : code === "zh" ? "中文" : code === "en" ? "EN" : "VI");
      b.type = "button";
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", function () { setLang(code); });
      langBtns[code] = b;
      langs.appendChild(b);
    });
    head.appendChild(name);
    head.appendChild(langs);

    var log = el("div", "sdw-log");
    log.setAttribute("role", "log");
    log.setAttribute("aria-live", "polite");

    var chips = el("div", "sdw-chips");
    var form = el("form", "sdw-form");
    var input = el("textarea", "sdw-input");
    input.rows = 1;
    input.maxLength = 600;
    var send = el("button", "sdw-send", t().send);
    send.type = "submit";
    form.appendChild(input);
    form.appendChild(send);

    var note = el("p", "sdw-note", t().note);

    chat.appendChild(head);
    chat.appendChild(log);
    chat.appendChild(chips);
    chat.appendChild(form);
    chat.appendChild(note);

    /* email card */
    var side = el("aside", "sdw-side");
    var h3 = el("h3", null, t().emailTitle);
    var p = el("p", null, t().emailBody);
    var mail = el("div", "sdw-mail");
    var mailto = el("a", "sdw-btn", t().emailBtn);
    mailto.href = "mailto:" + EMAIL + "?subject=" + encodeURIComponent("修正完了本の相談") +
      "&body=" + encodeURIComponent("店舗名（任意）:\nデータ行数:\n困っている症状（例：文字化けする）:\n");
    var copyBtn = el("button", "sdw-btn ghost", t().copy);
    copyBtn.type = "button";
    var addr = el("p", "sdw-addr", EMAIL);
    mail.appendChild(mailto);
    mail.appendChild(copyBtn);
    side.appendChild(h3);
    side.appendChild(p);
    side.appendChild(mail);
    side.appendChild(addr);

    grid.appendChild(chat);
    grid.appendChild(side);
    wrap.appendChild(grid);
    root.appendChild(wrap);

    copyBtn.addEventListener("click", function () {
      var done = function () {
        copyBtn.textContent = t().copied;
        setTimeout(function () { copyBtn.textContent = t().copy; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(EMAIL).then(done, function () { window.prompt(t().copy, EMAIL); });
      } else {
        var ta = document.createElement("textarea");
        ta.value = EMAIL;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); done(); } catch (e) { window.prompt(t().copy, EMAIL); }
        document.body.removeChild(ta);
      }
    });

    function addMsg(role, text) {
      var row = el("div", "sdw-msg" + (role === "user" ? " sdw-user" : ""));
      var av = el("div", "sdw-av", role === "user" ? "You" : "AI");
      var box = el("div", "sdw-bubble", text);
      row.appendChild(av);
      row.appendChild(box);
      log.appendChild(row);
      log.scrollTop = log.scrollHeight;
      return row;
    }

    function addTyping() {
      var row = el("div", "sdw-msg");
      var av = el("div", "sdw-av", "AI");
      var box = el("div", "sdw-bubble");
      var dots = el("span", "sdw-typing");
      dots.appendChild(el("i"));
      dots.appendChild(el("i"));
      dots.appendChild(el("i"));
      var label = el("span", null, " " + t().typing);
      label.style.fontSize = "12px";
      label.style.color = "#7c8a97";
      box.appendChild(dots);
      box.appendChild(label);
      row.appendChild(av);
      row.appendChild(box);
      log.appendChild(row);
      log.scrollTop = log.scrollHeight;
      return row;
    }

    function buildChips() {
      chips.textContent = "";
      t().chips.forEach(function (q) {
        var b = el("button", "sdw-chip", q);
        b.type = "button";
        b.addEventListener("click", function () { sendMessage(q); });
        chips.appendChild(b);
      });
    }

    function setLang(code) {
      state.lang = code;
      Object.keys(langBtns).forEach(function (k) {
        langBtns[k].setAttribute("aria-pressed", k === code ? "true" : "false");
      });
      nameText.textContent = t().label;
      input.placeholder = t().placeholder;
      send.textContent = t().send;
      note.textContent = t().note;
      h3.textContent = t().emailTitle;
      p.textContent = t().emailBody;
      mailto.textContent = t().emailBtn;
      copyBtn.textContent = t().copy;
      buildChips();
      if (!log.dataset.greeted) { addMsg("ai", t().greet); log.dataset.greeted = "1"; }
    }

    function sendMessage(raw) {
      var text = (raw || input.value || "").trim();
      if (!text || state.busy) { return; }
      state.busy = true;
      send.disabled = true;
      input.value = "";
      addMsg("user", text);
      var typing = addTyping();

      var payload = { message: text, lang: state.lang, history: state.history.slice(-6) };

      var done = function (reply, scope) {
        if (typing.parentNode) { typing.parentNode.removeChild(typing); }
        addMsg("ai", reply);
        state.history.push({ role: "user", content: text });
        state.history.push({ role: "assistant", content: reply });
        state.busy = false;
        send.disabled = false;
        if (!window.matchMedia || !window.matchMedia("(hover: none)").matches) { input.focus(); }
      };

      var fail = function (msg) {
        if (typing.parentNode) { typing.parentNode.removeChild(typing); }
        addMsg("ai", msg);
        state.busy = false;
        send.disabled = false;
      };

      var ctrl = null;
      var timer = null;
      var finished = false;
      try {
        ctrl = new AbortController();
        timer = setTimeout(function () {
          if (!finished) { finished = true; ctrl.abort(); fail(t().offline); }
        }, TIMEOUT_MS);
      } catch (e) { ctrl = null; }

      fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (res) {
        return res.json().then(function (body) { return { status: res.status, body: body }; });
      }).then(function (r) {
        if (finished) { return; }
        finished = true;
        if (timer) { clearTimeout(timer); }
        if (r.status === 429) { return fail(t().rate); }
        var body = r.body || {};
        if (!r.status || r.status >= 400 || !body.ok) {
          return fail(t().error);
        }
        done(String(body.reply || t().error), body.scope);
      }).catch(function () {
        if (finished) { return; }
        finished = true;
        if (timer) { clearTimeout(timer); }
        fail(t().offline);
      });
    }

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      sendMessage();
    });
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault();
        sendMessage();
      }
    });

    state.lang = guessLang();
    setLang(state.lang);

    /* floating launcher */
    var float = el("button", "sdw-float");
    float.type = "button";
    float.appendChild(el("b", null, "AI"));
    float.appendChild(el("span", null, t().label));
    float.addEventListener("click", function () {
      var section = document.getElementById("support");
      if (section && section.scrollIntoView) { section.scrollIntoView({ behavior: "smooth", block: "start" }); }
      setTimeout(function () { input.focus(); }, 420);
    });
    document.body.appendChild(float);
    var origSetLang = setLang;
    setLang = function (code) { origSetLang(code); float.lastChild.textContent = t().label; };
  }

  function boot() {
    var root = document.getElementById("support-desk");
    if (!root) { return; }
    try { build(root); } catch (e) { root.textContent = "AIサポートを読み込めませんでした。お問い合わせ: " + EMAIL; }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
