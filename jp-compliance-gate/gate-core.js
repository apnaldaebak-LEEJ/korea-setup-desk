/* gate-core.js — ブラウザ内で動く表現リスク判定エンジン
 * gate_checker.py (v0.1.0) の check_text / summarize / build_fix / pick_copy を忠実に移植。
 * 通信は一切しない。入力テキストはページの外に出ない。
 * 依存: gate-rules.js（gate_checker.py から自動生成）
 */
(function (root) {
  "use strict";

  var G = root.GATE_RULES;
  if (!G) throw new Error("GATE_RULES missing: gate-rules.js を先に読み込んでください");

  var SENT_CHARS = { "。": 1, "！": 1, "？": 1, "!": 1, "?": 1, "\n": 1 };
  var GRADE_ORDER = { A: 0, B: 1, C: 2 };
  var ADVICE_RE = /(する|ください|必要です|を置く|と書く|を削る|へ移す|を使う)[）)]?$/;

  function splitSentences(text) {
    var out = [], pos = 0, i;
    for (i = 0; i < text.length; i++) {
      if (SENT_CHARS[text.charAt(i)]) {
        if (i + 1 > pos) out.push([pos, i + 1]);
        pos = i + 1;
      }
    }
    if (pos < text.length) out.push([pos, text.length]);
    return out;
  }

  function overlaps(a, b) {
    return !(a[1] <= b[0] || b[1] <= a[0]);
  }

  function sentenceOf(sentences, span) {
    for (var i = 0; i < sentences.length; i++) {
      var s = sentences[i];
      if (s[0] <= span[0] && span[0] < s[1]) return s;
    }
    return span;
  }

  function allMatches(pat, text) {
    var re = new RegExp(pat, "g"), m, out = [];
    while ((m = re.exec(text)) !== null) {
      if (m[0] === "") { re.lastIndex++; continue; }
      out.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    }
    return out;
  }

  function has(pat, text) {
    try { return new RegExp(pat).test(text); } catch (e) { return false; }
  }

  function checkText(text, productType, maxFindings) {
    productType = productType || "化粧品";
    var sentences = splitSentences(text);
    var findings = [];
    var seen = {};
    var exceptions = (G.type_exceptions && G.type_exceptions[productType]) || [];

    G.rules.forEach(function (rule) {
      if (rule.only_types && rule.only_types.length &&
          rule.only_types.indexOf(productType) === -1) return;

      var allowSpans = [];
      rule.allows.forEach(function (ap) {
        allMatches(ap, text).forEach(function (m) { allowSpans.push([m.start, m.end]); });
      });

      rule.patterns.forEach(function (pat) {
        allMatches(pat, text).forEach(function (m) {
          var span = [m.start, m.end];
          for (var k = 0; k < allowSpans.length; k++) {
            if (overlaps(span, allowSpans[k])) return;
          }
          var sent = sentenceOf(sentences, span);
          var sentText = text.slice(sent[0], sent[1]);
          var grade = rule.grade;
          var lacking = [];

          (rule.require || []).forEach(function (req) {
            if (!has(req, sentText)) {
              lacking.push(req);
              if (rule.grade === "B") grade = "A";
            }
          });

          var softened = false;
          (rule.soften || []).forEach(function (so) {
            if (has(so, sentText)) softened = true;
          });

          var isException = exceptions.indexOf(rule.id) !== -1;
          if (isException) {
            grade = "C";
            if (!lacking.length) lacking = ["承認・認証の範囲との照合"];
          }
          if (softened && !lacking.length) {
            grade = { A: "B", B: "C", C: "C" }[grade];
          }

          var key = rule.id + "@" + sent[0] + "-" + sent[1];
          if (seen[key]) return;
          seen[key] = 1;

          var note = "", noteZh = "";
          if (isException) {
            note = "承認・認証の範囲内なら表示可能。承認内容または届出表示との照合が必要です";
            noteZh = "在批准・认证范围内可以标示。需要与批准内容或申报标示核对。";
          } else if (lacking.length) {
            note = "限定・条件の表記が見当たりません";
            noteZh = "未找到限定条件或适用范围的表述。";
          } else if (softened) {
            note = "メーキャップ効果等の明示があるため等級を下げました";
            noteZh = "因已明示彩妆效果等，等级已下调。";
          }

          findings.push({
            rule_id: rule.id,
            law: rule.law,
            grade: grade,
            title_ja: rule.title_ja,
            title_zh: rule.title_zh,
            matched: m.text,
            excerpt: sentText.replace(/^\s+|\s+$/g, "").slice(0, 160),
            span: span,
            sent_span: [sent[0], sent[1]],
            why_ja: rule.why_ja,
            why_zh: rule.why_zh,
            fix: (rule.fix || []).slice(),
            basis: (rule.basis || []).slice(),
            note: note,
            note_zh: noteZh
          });
        });
      });
    });

    // 特商法：表示事項の欠落（ページ全体で確認）
    var missing = [];
    (G.tokusho_items || []).forEach(function (item) {
      var found = item.pats.some(function (p) { return has(p, text); });
      if (!found) missing.push({ item_ja: item.ja, item_zh: item.zh });
    });
    if (missing.length) {
      findings.push({
        rule_id: "TOKUSHO-MISSING",
        law: "特商法",
        grade: missing.length < 5 ? "B" : "A",
        title_ja: "特定商取引法の表示事項が " + missing.length + " 件見つかりません",
        title_zh: "未找到特定商取引法要求的信息 " + missing.length + " 项",
        matched: missing.map(function (m) { return m.item_ja; }).join(", "),
        matched_zh: missing.map(function (m) { return m.item_zh; }).join("、"),
        excerpt: "（ページ全体を走査）",
        span: [0, 0],
        sent_span: [0, 0],
        why_ja: "通信販売の広告には、販売価格・送料・支払方法・引渡時期・返品特約・事業者名・住所・" +
                "電話番号の表示が義務です（法11条・施行規則23条）。省略できるのは、請求があれば" +
                "遅滞なく書面等で提供する旨を広告に表示している場合に限られます。",
        why_zh: "邮购广告必须标明销售价格、运费、支付方式、交货时间、退货条款、经营者名称、地址、电话" +
                "（法第11条・施行规则第23条）。只有在广告中注明“应要求及时以书面等提供”时才可以省略。",
        fix: ["特定商取引法に基づく表記ページを作り、商品ページからリンクする",
              "返品特約は「返品の可否・期間・送料負担」を具体的に書く"],
        basis: [
          { label: "消費者庁「特定商取引法ガイド — 通信販売の広告表示」（法第11条・施行規則第23条）",
            url: "https://www.no-trouble.caa.go.jp/what/mailorder/advertising.html" },
          { label: "消費者庁「通信販売」（通信販売広告の表示事項一覧）",
            url: "https://www.no-trouble.caa.go.jp/what/mailorder/" }
        ],
        missing: missing,
        note: ""
      });
    }

    findings.sort(function (a, b) {
      var d = (GRADE_ORDER[a.grade] === undefined ? 3 : GRADE_ORDER[a.grade]) -
              (GRADE_ORDER[b.grade] === undefined ? 3 : GRADE_ORDER[b.grade]);
      if (d !== 0) return d;
      return a.span[0] - b.span[0];
    });
    if (maxFindings && maxFindings > 0) findings = findings.slice(0, maxFindings);
    return findings;
  }

  function summarize(findings) {
    var s = { A: 0, B: 0, C: 0 };
    var laws = {};
    findings.forEach(function (f) {
      s[f.grade] = (s[f.grade] || 0) + 1;
      laws[f.law] = 1;
    });
    s.total = findings.length;
    s.laws = Object.keys(laws).sort();
    if (s.A) {
      s.verdict_ja = "A等級 " + s.A + " 件。公開前に修正が必要な箇所があります。";
      s.verdict_zh = "A级 " + s.A + " 处。上架前需要修改。";
    } else if (s.B) {
      s.verdict_ja = "A等級なし。B等級 " + s.B + " 件は根拠・条件の追記を推奨します。";
      s.verdict_zh = "无A级。B级 " + s.B + " 处建议补充依据与条件。";
    } else {
      s.verdict_ja = "重大な指摘はありません（適法性の保証ではありません）。";
      s.verdict_zh = "未发现重大问题（不构成合法性保证）。";
    }
    return s;
  }

  function pickCopy(f) {
    for (var i = 0; i < f.fix.length; i++) {
      var x = f.fix[i].replace(/^\s+|\s+$/g, "");
      if (!ADVICE_RE.test(x)) return f.fix[i];
    }
    // 言い換え文がなく「〜してください」型の助言しかない規則は、コピー用の文として出さない
    return "";
  }

  function rank(g) { return g === "A" ? 0 : g === "B" ? 1 : 2; }

  function buildFix(text, findings) {
    var picks = {}, order = [];
    findings.forEach(function (f) {
      if (f.rule_id === "TOKUSHO-MISSING") return;
      if (f.grade === "C") return;
      var ss = f.sent_span || f.span;
      if (!ss || (ss[0] === 0 && ss[1] === 0)) return;
      var key = ss[0] + "-" + ss[1];
      if (!picks[key]) { picks[key] = f; order.push(key); }
      else if (rank(f.grade) < rank(picks[key].grade)) picks[key] = f;
    });

    order.sort(function (a, b) { return parseInt(b.split("-")[0], 10) - parseInt(a.split("-")[0], 10); });

    var out = text, changes = [];
    order.forEach(function (key) {
      var f = picks[key];
      var ss = f.sent_span || f.span;
      if (!ss) return;
      var before = text.slice(ss[0], ss[1]).replace(/^\s+|\s+$/g, "");
      var head = "";
      var m = before.match(/^\s*(【[^】]{1,40}】)/);
      if (m) {
        var at = before.indexOf(m[1]);
        var h0 = ss[0] + at, h1 = ss[0] + at + m[1].length;
        var risky = findings.some(function (x) {
          return x.grade === "A" && x.span && overlaps([h0, h1], [x.span[0], x.span[1]]);
        });
        if (!risky) head = m[1];
      }
      var pc = pickCopy(f);
      if (!pc) return;
      var after = (head ? head + " " : "") + pc;
      out = out.slice(0, ss[0]) + after + out.slice(ss[1]);
      changes.push({ rule_id: f.rule_id, grade: f.grade, before: before, after: after });
    });

    var tok = null;
    findings.forEach(function (f) { if (f.rule_id === "TOKUSHO-MISSING" && !tok) tok = f; });
    var note = tok ? ["【特定商取引法に基づく表記に追加する項目】"].concat(
      (tok.missing || []).map(function (m) { return "- " + m.item_ja; })) : [];
    return { text: out, changes: changes, note: note };
  }

  // 無料お試し：A等級を3か所（規則ごとに1件）。無ければB、それも無ければ全件から。
  function freePick(findings) {
    var expr = findings.filter(function (f) { return f.rule_id !== "TOKUSHO-MISSING"; });
    var pools = [
      expr.filter(function (f) { return f.grade === "A"; }),
      expr.filter(function (f) { return f.grade === "B"; }),
      expr
    ];
    var pool = pools[0].length ? pools[0] : (pools[1].length ? pools[1] : pools[2]);
    var pick = [], ids = {};
    for (var i = 0; i < pool.length && pick.length < 3; i++) {
      if (ids[pool[i].rule_id]) continue;
      ids[pool[i].rule_id] = 1;
      pick.push(pool[i]);
    }
    return pick;
  }

  function firstSentence(s) {
    var i = s.indexOf("。");
    return i === -1 ? s : s.slice(0, i + 1);
  }

  root.GateCore = {
    version: G.version,
    data: G,
    checkText: checkText,
    summarize: summarize,
    pickCopy: pickCopy,
    buildFix: buildFix,
    freePick: freePick,
    firstSentence: firstSentence,
    splitSentences: splitSentences
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.GateCore;

})(typeof window !== "undefined" ? window : globalThis);
