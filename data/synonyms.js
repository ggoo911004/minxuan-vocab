/* 同義字群組（只放語意可互換的字，並限定詞性）。
   判定時：題目自帶 synonyms 欄位 + 此處同詞性群組 + 字庫中「完整中文詞項相同」的同詞性單字。 */
(function () {
  "use strict";

  var GROUPS = [
    // ---- adj. ----
    { pos: "adj.", words: ["big", "large", "huge", "giant"] },
    { pos: "adj.", words: ["small", "little", "tiny"] },
    { pos: "adj.", words: ["happy", "glad", "joyful", "cheerful", "pleased"] },
    { pos: "adj.", words: ["sad", "unhappy", "upset"] },
    { pos: "adj.", words: ["fast", "quick", "rapid"] },
    { pos: "adj.", words: ["smart", "clever", "bright", "wise"] },
    { pos: "adj.", words: ["hard", "difficult", "tough"] },
    { pos: "adj.", words: ["easy", "simple"] },
    { pos: "adj.", words: ["angry", "mad"] },
    { pos: "adj.", words: ["afraid", "scared", "frightened"] },
    { pos: "adj.", words: ["pretty", "beautiful", "lovely"] },
    { pos: "adj.", words: ["rich", "wealthy"] },
    { pos: "adj.", words: ["ill", "sick"] },
    { pos: "adj.", words: ["quiet", "silent"] },
    { pos: "adj.", words: ["right", "correct"] },
    { pos: "adj.", words: ["wrong", "incorrect"] },
    { pos: "adj.", words: ["neat", "tidy"] },
    { pos: "adj.", words: ["old", "ancient"] },
    { pos: "adj.", words: ["new", "fresh", "modern"] },
    { pos: "adj.", words: ["wonderful", "great", "awesome", "amazing", "fantastic"] },
    { pos: "adj.", words: ["terrible", "awful", "horrible"] },
    { pos: "adj.", words: ["funny", "amusing"] },
    { pos: "adj.", words: ["strange", "weird", "unusual"] },
    { pos: "adj.", words: ["famous", "popular"] },
    { pos: "adj.", words: ["sure", "certain"] },
    { pos: "adj.", words: ["safe", "secure"] },
    { pos: "adj.", words: ["kind", "nice", "friendly", "gentle"] },
    { pos: "adj.", words: ["real", "true"] },
    { pos: "adj.", words: ["noisy", "loud"] },
    { pos: "adj.", words: ["tired", "sleepy", "exhausted"] },
    { pos: "adj.", words: ["clean", "pure"] },
    { pos: "adj.", words: ["dirty", "messy"] },
    { pos: "adj.", words: ["thin", "slim"] },
    { pos: "adj.", words: ["wide", "broad"] },
    { pos: "adj.", words: ["near", "close"] },
    { pos: "adj.", words: ["strong", "powerful"] },
    { pos: "adj.", words: ["brave", "courageous"] },
    { pos: "adj.", words: ["important", "significant"] },
    { pos: "adj.", words: ["necessary", "essential"] },
    { pos: "adj.", words: ["whole", "entire"] },
    { pos: "adj.", words: ["boring", "dull"] },
    { pos: "adj.", words: ["excited", "thrilled"] },
    { pos: "adj.", words: ["serious", "grave"] },
    { pos: "adj.", words: ["polite", "courteous"] },
    { pos: "adj.", words: ["silly", "foolish", "stupid"] },
    { pos: "adj.", words: ["lazy", "idle"] },
    { pos: "adj.", words: ["huge", "enormous", "gigantic"] },
    { pos: "adj.", words: ["bad", "poor"] },
    { pos: "adj.", words: ["tasty", "delicious", "yummy"] },
    { pos: "adj.", words: ["calm", "peaceful"] },
    { pos: "adj.", words: ["rude", "impolite"] },
    { pos: "adj.", words: ["usual", "normal", "common", "ordinary"] },

    // ---- v. ----
    { pos: "v.", words: ["start", "begin"] },
    { pos: "v.", words: ["finish", "end", "complete"] },
    { pos: "v.", words: ["buy", "purchase"] },
    { pos: "v.", words: ["fix", "repair", "mend"] },
    { pos: "v.", words: ["choose", "pick", "select"] },
    { pos: "v.", words: ["answer", "reply", "respond"] },
    { pos: "v.", words: ["speak", "talk"] },
    { pos: "v.", words: ["find", "discover"] },
    { pos: "v.", words: ["make", "create"] },
    { pos: "v.", words: ["build", "construct"] },
    { pos: "v.", words: ["help", "assist", "aid"] },
    { pos: "v.", words: ["shut", "close"] },
    { pos: "v.", words: ["want", "wish", "desire"] },
    { pos: "v.", words: ["like", "enjoy"] },
    { pos: "v.", words: ["hate", "dislike"] },
    { pos: "v.", words: ["leave", "depart"] },
    { pos: "v.", words: ["arrive", "reach"] },
    { pos: "v.", words: ["jump", "leap", "hop"] },
    { pos: "v.", words: ["shout", "yell", "scream"] },
    { pos: "v.", words: ["cry", "weep"] },
    { pos: "v.", words: ["get", "receive"] },
    { pos: "v.", words: ["give", "offer", "provide"] },
    { pos: "v.", words: ["show", "display"] },
    { pos: "v.", words: ["think", "believe", "consider"] },
    { pos: "v.", words: ["learn", "study"] },
    { pos: "v.", words: ["teach", "train"] },
    { pos: "v.", words: ["try", "attempt"] },
    { pos: "v.", words: ["stop", "quit", "halt"] },
    { pos: "v.", words: ["look", "watch"] },
    { pos: "v.", words: ["hit", "strike", "beat"] },
    { pos: "v.", words: ["throw", "toss"] },
    { pos: "v.", words: ["pull", "drag"] },
    { pos: "v.", words: ["fall", "drop"] },
    { pos: "v.", words: ["increase", "grow", "rise"] },
    { pos: "v.", words: ["decrease", "reduce", "drop"] },
    { pos: "v.", words: ["need", "require"] },
    { pos: "v.", words: ["keep", "save"] },
    { pos: "v.", words: ["join", "connect"] },
    { pos: "v.", words: ["fight", "battle"] },
    { pos: "v.", words: ["notice", "observe"] },
    { pos: "v.", words: ["ask", "inquire"] },
    { pos: "v.", words: ["destroy", "ruin"] },
    { pos: "v.", words: ["travel", "tour"] },
    { pos: "v.", words: ["smile", "grin"] },

    // ---- n. ----
    { pos: "n.", words: ["shop", "store"] },
    { pos: "n.", words: ["gift", "present"] },
    { pos: "n.", words: ["movie", "film"] },
    { pos: "n.", words: ["vacation", "holiday"] },
    { pos: "n.", words: ["autumn", "fall"] },
    { pos: "n.", words: ["photo", "picture", "photograph"] },
    { pos: "n.", words: ["road", "street"] },
    { pos: "n.", words: ["kid", "child"] },
    { pos: "n.", words: ["friend", "pal", "mate"] },
    { pos: "n.", words: ["trip", "journey", "tour"] },
    { pos: "n.", words: ["test", "exam", "examination"] },
    { pos: "n.", words: ["mistake", "error"] },
    { pos: "n.", words: ["problem", "trouble"] },
    { pos: "n.", words: ["chance", "opportunity"] },
    { pos: "n.", words: ["goal", "aim"] },
    { pos: "n.", words: ["center", "middle"] },
    { pos: "n.", words: ["answer", "reply"] },
    { pos: "n.", words: ["forest", "woods"] },
    { pos: "n.", words: ["ocean", "sea"] },
    { pos: "n.", words: ["rock", "stone"] },
    { pos: "n.", words: ["garbage", "trash", "rubbish"] },
    { pos: "n.", words: ["candy", "sweet"] },
    { pos: "n.", words: ["pants", "trousers"] },
    { pos: "n.", words: ["sofa", "couch"] },
    { pos: "n.", words: ["taxi", "cab"] },
    { pos: "n.", words: ["bike", "bicycle"] },
    { pos: "n.", words: ["plane", "airplane", "aircraft"] },
    { pos: "n.", words: ["truck", "lorry"] },
    { pos: "n.", words: ["phone", "telephone"] },
    { pos: "n.", words: ["class", "lesson"] },
    { pos: "n.", words: ["boss", "manager"] },
    { pos: "n.", words: ["mom", "mother", "mum"] },
    { pos: "n.", words: ["dad", "father"] },
    { pos: "n.", words: ["grandma", "grandmother"] },
    { pos: "n.", words: ["grandpa", "grandfather"] },
    { pos: "n.", words: ["television", "tv"] },
    { pos: "n.", words: ["cellphone", "mobile"] },
    { pos: "n.", words: ["boy", "lad"] },
    { pos: "n.", words: ["party", "celebration"] },
    { pos: "n.", words: ["job", "occupation", "profession"] },
    { pos: "n.", words: ["fear", "fright"] },
    { pos: "n.", words: ["noise", "sound"] },
    { pos: "n.", words: ["rule", "law"] },
    { pos: "n.", words: ["reason", "cause"] },
    { pos: "n.", words: ["boat", "ship"] },
    { pos: "n.", words: ["supper", "dinner"] },
    { pos: "n.", words: ["cookie", "biscuit"] },
    { pos: "n.", words: ["pal", "buddy"] },
    { pos: "n.", words: ["costume", "outfit"] },
    { pos: "n.", words: ["pupil", "student"] },
    { pos: "n.", words: ["author", "writer"] },
    { pos: "n.", words: ["area", "region"] },
    { pos: "n.", words: ["custom", "tradition"] },
    { pos: "n.", words: ["danger", "risk"] },
    { pos: "n.", words: ["method", "way"] },
    { pos: "n.", words: ["difficulty", "trouble"] },
    { pos: "n.", words: ["pain", "ache"] },

    // ---- adv. ----
    { pos: "adv.", words: ["almost", "nearly"] },
    { pos: "adv.", words: ["maybe", "perhaps"] },
    { pos: "adv.", words: ["often", "frequently"] },
    { pos: "adv.", words: ["seldom", "rarely"] },
    { pos: "adv.", words: ["fast", "quickly"] },
    { pos: "adv.", words: ["also", "too"] },
    { pos: "adv.", words: ["finally", "eventually"] },
    { pos: "adv.", words: ["really", "truly", "actually"] },
    { pos: "adv.", words: ["quite", "rather", "pretty"] },
    { pos: "adv.", words: ["soon", "shortly"] },
    { pos: "adv.", words: ["hardly", "barely", "scarcely"] },
    { pos: "adv.", words: ["usually", "normally", "generally"] },
    { pos: "adv.", words: ["slowly", "gradually"] },
    { pos: "adv.", words: ["immediately", "instantly"] },
    { pos: "adv.", words: ["clearly", "obviously"] }
  ];

  function norm(s) { return String(s || "").toLowerCase(); }

  // 中文釋義拆成詞項（用於「完整詞項相同」判斷）；過短或過泛的詞項不採信
  var GENERIC_ZH = { "的": 1, "是": 1, "有": 1, "做": 1, "很": 1, "好": 1, "大": 1, "小": 1, "人": 1, "東西": 1, "事情": 1, "事": 1 };
  function zhTerms(meaning) {
    return String(meaning || "")
      .replace(/[（(][^）)]*[）)]/g, "")
      .split(/[、／/；;，,\s]+/)
      .map(function (t) { return t.trim(); })
      .filter(function (t) { return t.length >= 2 && !GENERIC_ZH[t]; });
  }

  var byWordPos = null;
  function buildIndex() {
    byWordPos = {};
    GROUPS.forEach(function (g) {
      g.words.forEach(function (w) {
        var key = g.pos + "|" + norm(w);
        (byWordPos[key] = byWordPos[key] || []).push(g);
      });
    });
  }

  var zhIndexCache = null, zhIndexSource = null;
  function getZhIndex(allWords) {
    if (zhIndexCache && zhIndexSource === allWords) return zhIndexCache;
    var idx = {};
    (allWords || []).forEach(function (it) {
      zhTerms(it.meaning).forEach(function (t) {
        var key = it.pos + "|" + t;
        (idx[key] = idx[key] || []).push(norm(it.word));
      });
    });
    zhIndexCache = idx; zhIndexSource = allWords;
    return idx;
  }

  function getSynonymsForItem(item, allWords) {
    if (!byWordPos) buildIndex();
    var target = norm(item.word);
    var out = new Set();
    (item.synonyms || []).forEach(function (s) { out.add(norm(s)); });
    (byWordPos[item.pos + "|" + target] || []).forEach(function (g) {
      g.words.forEach(function (w) { out.add(norm(w)); });
    });
    var zhIdx = getZhIndex(allWords);
    zhTerms(item.meaning).forEach(function (t) {
      (zhIdx[item.pos + "|" + t] || []).forEach(function (w) { out.add(w); });
    });
    out.delete(target);
    return out;
  }

  window.VocabSynonyms = {
    GROUPS: GROUPS,
    zhTerms: zhTerms,
    getSynonymsForItem: getSynonymsForItem
  };
})();
