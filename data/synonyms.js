/* 同義字群組（只放語意可互換的字，並限定詞性）。
   涵蓋國中 1,200 字與高中 1,800 字高頻同義詞群組。
   判定時：題目自帶 synonyms 欄位 + 此處同詞性群組 + 字庫中「完整中文詞項相同」的同詞性單字。 */
(function () {
  "use strict";

  var GROUPS = [
    // ---- adj. ----
    { pos: "adj.", words: ["big", "large", "huge", "giant", "enormous", "massive", "immense", "vast", "tremendous"] },
    { pos: "adj.", words: ["small", "little", "tiny", "miniature", "slight", "trivial", "minor"] },
    { pos: "adj.", words: ["happy", "glad", "joyful", "cheerful", "pleased", "delightful", "merry", "jolly"] },
    { pos: "adj.", words: ["sad", "unhappy", "upset", "miserable", "gloomy", "sorrowful", "depressed"] },
    { pos: "adj.", words: ["fast", "quick", "rapid", "swift", "prompt", "instant"] },
    { pos: "adj.", words: ["smart", "clever", "bright", "wise", "intelligent", "brilliant", "keen", "shrewd"] },
    { pos: "adj.", words: ["hard", "difficult", "tough", "complex", "complicated", "strenuous", "formidable"] },
    { pos: "adj.", words: ["easy", "simple", "effortless"] },
    { pos: "adj.", words: ["angry", "mad", "furious", "indignant"] },
    { pos: "adj.", words: ["afraid", "scared", "frightened", "terrified", "anxious", "uneasy"] },
    { pos: "adj.", words: ["pretty", "beautiful", "lovely", "gorgeous", "stunning", "attractive", "charming", "exquisite"] },
    { pos: "adj.", words: ["rich", "wealthy", "prosperous", "opulent"] },
    { pos: "adj.", words: ["ill", "sick"] },
    { pos: "adj.", words: ["quiet", "silent", "calm", "peaceful", "tranquil", "serene", "placid"] },
    { pos: "adj.", words: ["right", "correct", "accurate", "precise", "exact", "proper"] },
    { pos: "adj.", words: ["wrong", "incorrect", "faulty", "invalid"] },
    { pos: "adj.", words: ["neat", "tidy", "orderly"] },
    { pos: "adj.", words: ["old", "ancient", "outdated", "obsolete"] },
    { pos: "adj.", words: ["new", "fresh", "modern", "contemporary", "novel"] },
    { pos: "adj.", words: ["wonderful", "great", "awesome", "amazing", "fantastic", "fabulous", "marvelous", "splendid", "superb", "terrific", "magnificent"] },
    { pos: "adj.", words: ["terrible", "awful", "horrible", "dreadful", "lousy", "nasty", "awful"] },
    { pos: "adj.", words: ["funny", "amusing", "humorous", "hilarious", "witty", "comic"] },
    { pos: "adj.", words: ["strange", "weird", "unusual", "peculiar", "odd", "queer", "uncommon", "uncanny"] },
    { pos: "adj.", words: ["famous", "popular", "renowned", "prominent", "notable", "legendary", "prestigious"] },
    { pos: "adj.", words: ["sure", "certain", "definite", "confident"] },
    { pos: "adj.", words: ["safe", "secure"] },
    { pos: "adj.", words: ["kind", "nice", "friendly", "gentle", "gracious", "cordial", "considerate", "thoughtful", "humane"] },
    { pos: "adj.", words: ["real", "true", "genuine", "authentic"] },
    { pos: "adj.", words: ["noisy", "loud", "rowdy", "raucous"] },
    { pos: "adj.", words: ["tired", "sleepy", "exhausted", "weary", "drowsy"] },
    { pos: "adj.", words: ["clean", "pure", "pristine", "sterile"] },
    { pos: "adj.", words: ["dirty", "messy", "filthy", "untidy"] },
    { pos: "adj.", words: ["thin", "slim", "slender"] },
    { pos: "adj.", words: ["wide", "broad", "extensive", "spacious"] },
    { pos: "adj.", words: ["near", "close"] },
    { pos: "adj.", words: ["strong", "powerful", "mighty", "robust", "sturdy", "potent", "vigorous"] },
    { pos: "adj.", words: ["brave", "courageous", "bold", "daring", "heroic", "valiant", "gallant"] },
    { pos: "adj.", words: ["important", "significant", "crucial", "vital", "essential", "critical", "pivotal", "paramount", "momentous", "indispensable"] },
    { pos: "adj.", words: ["necessary", "essential", "mandatory", "compulsory", "requisite"] },
    { pos: "adj.", words: ["whole", "entire", "overall"] },
    { pos: "adj.", words: ["boring", "dull", "tedious", "monotonous", "dreary", "vapid"] },
    { pos: "adj.", words: ["excited", "thrilled", "enthusiastic", "eager"] },
    { pos: "adj.", words: ["serious", "grave", "severe", "solemn", "stern"] },
    { pos: "adj.", words: ["polite", "courteous", "respectful"] },
    { pos: "adj.", words: ["silly", "foolish", "stupid", "ridiculous", "ludicrous"] },
    { pos: "adj.", words: ["lazy", "idle", "sluggish"] },
    { pos: "adj.", words: ["bad", "poor", "inferior", "wicked", "evil", "vicious"] },
    { pos: "adj.", words: ["tasty", "delicious", "yummy", "luscious"] },
    { pos: "adj.", words: ["rude", "impolite", "vulgar", "offensive"] },
    { pos: "adj.", words: ["usual", "normal", "common", "ordinary", "typical", "regular", "conventional", "commonplace", "mundane"] },
    { pos: "adj.", words: ["clear", "obvious", "evident", "apparent", "distinct", "explicit", "lucid", "transparent"] },
    { pos: "adj.", words: ["enough", "sufficient", "adequate", "plentiful", "abundant"] },
    { pos: "adj.", words: ["rare", "scarce", "sparse", "sporadic"] },
    { pos: "adj.", words: ["urgent", "pressing", "immediate", "imminent", "imperative"] },
    { pos: "adj.", words: ["flexible", "adaptable", "versatile", "pliable"] },
    { pos: "adj.", words: ["reliable", "dependable", "trustworthy", "credible", "faithful", "loyal"] },
    { pos: "adj.", words: ["stubborn", "obstinate", "rigid", "tenacious", "resolute"] },
    { pos: "adj.", words: ["fragile", "delicate", "frail", "vulnerable", "feeble"] },
    { pos: "adj.", words: ["permanent", "eternal", "perpetual", "everlasting", "lifelong"] },
    { pos: "adj.", words: ["temporary", "brief", "momentary", "transient", "provisional", "interim"] },
    { pos: "adj.", words: ["fake", "phony", "artificial", "synthetic"] },
    { pos: "adj.", words: ["fatal", "deadly", "lethal", "mortal"] },
    { pos: "adj.", words: ["generous", "charitable", "lavish"] },
    { pos: "adj.", words: ["frugal", "thrifty", "economical"] },
    { pos: "adj.", words: ["cautious", "wary", "prudent", "discreet", "vigilant", "alert"] },
    { pos: "adj.", words: ["reckless", "hasty", "rash", "careless"] },
    { pos: "adj.", words: ["vague", "obscure", "ambiguous", "hazy", "murky", "dim"] },
    { pos: "adj.", words: ["diverse", "various", "varied", "miscellaneous"] },
    { pos: "adj.", words: ["identical", "equivalent", "equal"] },
    { pos: "adj.", words: ["costly", "expensive", "precious", "valuable", "invaluable", "priceless"] },
    { pos: "adj.", words: ["cozy", "cosy", "snug", "comfortable", "restful"] },
    { pos: "adj.", words: ["damp", "moist", "humid"] },
    { pos: "adj.", words: ["strict", "stringent", "rigorous", "harsh"] },
    { pos: "adj.", words: ["timid", "shy", "meek", "modest", "humble"] },
    { pos: "adj.", words: ["vivid", "vibrant", "lively", "energetic", "dynamic"] },
    { pos: "adj.", words: ["widespread", "prevalent", "pervasive", "ubiquitous", "universal", "rampant"] },
    { pos: "adj.", words: ["feasible", "viable", "practical", "pragmatic"] },
    { pos: "adj.", words: ["suitable", "appropriate", "proper", "fitting"] },
    { pos: "adj.", words: ["relevant", "pertinent", "applicable"] },
    { pos: "adj.", words: ["curious", "inquisitive", "keen"] },

    // ---- v. ----
    { pos: "v.", words: ["start", "begin", "initiate", "launch", "embark"] },
    { pos: "v.", words: ["finish", "end", "complete", "accomplish", "achieve", "fulfill", "conclude", "terminate", "cease"] },
    { pos: "v.", words: ["buy", "purchase", "acquire", "procure"] },
    { pos: "v.", words: ["fix", "repair", "mend", "restore", "renovate", "refurbish", "rectify"] },
    { pos: "v.", words: ["choose", "pick", "select", "opt", "elect"] },
    { pos: "v.", words: ["answer", "reply", "respond"] },
    { pos: "v.", words: ["speak", "talk", "converse", "utter"] },
    { pos: "v.", words: ["find", "discover", "detect", "uncover", "locate", "pinpoint"] },
    { pos: "v.", words: ["make", "create", "produce", "generate", "manufacture", "formulate", "devise"] },
    { pos: "v.", words: ["build", "construct", "erect", "establish", "found"] },
    { pos: "v.", words: ["help", "assist", "aid", "support", "facilitate"] },
    { pos: "v.", words: ["shut", "close", "seal"] },
    { pos: "v.", words: ["want", "wish", "desire", "crave", "yearn"] },
    { pos: "v.", words: ["like", "enjoy", "relish", "cherish", "appreciate"] },
    { pos: "v.", words: ["hate", "dislike", "detest", "loathe", "despise"] },
    { pos: "v.", words: ["leave", "depart", "abandon", "desert", "forsake", "vacate", "withdraw"] },
    { pos: "v.", words: ["arrive", "reach"] },
    { pos: "v.", words: ["jump", "leap", "hop", "bounce", "plunge"] },
    { pos: "v.", words: ["shout", "yell", "scream", "shriek", "exclaim", "roar"] },
    { pos: "v.", words: ["cry", "weep", "sob", "wail", "mourn", "grieve"] },
    { pos: "v.", words: ["get", "receive", "obtain", "acquire", "gain", "retrieve"] },
    { pos: "v.", words: ["give", "offer", "provide", "supply", "grant", "deliver", "donate"] },
    { pos: "v.", words: ["show", "display", "exhibit", "demonstrate", "illustrate", "reveal", "manifest", "showcase"] },
    { pos: "v.", words: ["think", "believe", "consider", "ponder", "contemplate", "deem", "reckon", "assume", "suppose", "presume"] },
    { pos: "v.", words: ["learn", "study", "master", "memorize"] },
    { pos: "v.", words: ["teach", "train", "educate", "instruct", "enlighten"] },
    { pos: "v.", words: ["try", "attempt", "strive"] },
    { pos: "v.", words: ["stop", "quit", "halt", "cease", "suspend", "pause"] },
    { pos: "v.", words: ["look", "watch", "observe", "gaze", "glance", "peek", "inspect", "examine"] },
    { pos: "v.", words: ["hit", "strike", "beat", "punch", "slap", "smash", "whack"] },
    { pos: "v.", words: ["throw", "toss", "hurl", "fling"] },
    { pos: "v.", words: ["pull", "drag", "tug", "haul", "yank", "tow"] },
    { pos: "v.", words: ["fall", "drop", "tumble", "plummet", "collapse"] },
    { pos: "v.", words: ["increase", "grow", "rise", "expand", "boost", "enhance", "escalate", "soar", "surge", "multiply", "enlarge", "elevate"] },
    { pos: "v.", words: ["decrease", "reduce", "drop", "diminish", "decline", "shrink", "lessen", "dwindle", "minimize", "lower"] },
    { pos: "v.", words: ["need", "require", "demand", "entail"] },
    { pos: "v.", words: ["keep", "save", "retain", "preserve", "maintain", "conserve", "sustain"] },
    { pos: "v.", words: ["join", "connect", "link", "combine", "merge", "unite", "unify", "integrate", "attach"] },
    { pos: "v.", words: ["fight", "battle", "struggle", "combat", "wrestle", "contend"] },
    { pos: "v.", words: ["notice", "observe", "perceive", "discern", "recognize", "identify"] },
    { pos: "v.", words: ["ask", "inquire", "enquire", "request"] },
    { pos: "v.", words: ["destroy", "ruin", "demolish", "devastate", "shatter", "wreck", "ravage", "obliterate"] },
    { pos: "v.", words: ["travel", "tour", "roam", "wander", "trek"] },
    { pos: "v.", words: ["smile", "grin", "giggle"] },
    { pos: "v.", words: ["allow", "permit", "approve", "authorize", "enable"] },
    { pos: "v.", words: ["forbid", "prohibit", "ban", "prevent", "hinder", "hamper", "obstruct", "restrict", "restrain", "curb"] },
    { pos: "v.", words: ["persuade", "convince", "urge"] },
    { pos: "v.", words: ["hide", "conceal", "disguise"] },
    { pos: "v.", words: ["expose", "reveal", "disclose", "uncover", "unveil"] },
    { pos: "v.", words: ["predict", "forecast", "anticipate", "foresee"] },
    { pos: "v.", words: ["evaluate", "assess", "estimate", "gauge"] },
    { pos: "v.", words: ["confirm", "verify", "validate", "substantiate", "assure"] },
    { pos: "v.", words: ["refuse", "reject", "decline", "deny", "rebuff"] },
    { pos: "v.", words: ["change", "alter", "modify", "transform", "convert", "adjust", "adapt", "shift", "revise"] },
    { pos: "v.", words: ["emphasize", "highlight", "underline", "reiterate"] },
    { pos: "v.", words: ["indicate", "suggest", "imply", "signify"] },
    { pos: "v.", words: ["solve", "resolve", "settle", "tackle"] },
    { pos: "v.", words: ["calm", "soothe", "pacify", "placate", "console", "comfort", "reassure"] },
    { pos: "v.", words: ["annoy", "bother", "irritate", "disturb", "pester", "harass", "vex"] },
    { pos: "v.", words: ["cheat", "deceive", "swindle", "mislead"] },
    { pos: "v.", words: ["copy", "duplicate", "replicate", "imitate", "mimic"] },
    { pos: "v.", words: ["delay", "postpone", "procrastinate"] },
    { pos: "v.", words: ["endure", "tolerate", "withstand", "bear", "suffer"] },
    { pos: "v.", words: ["flee", "escape", "evade", "dodge"] },
    { pos: "v.", words: ["gather", "collect", "compile", "muster"] },
    { pos: "v.", words: ["ignore", "neglect", "overlook", "disregard", "omit"] },
    { pos: "v.", words: ["explain", "clarify", "interpret", "define", "illustrate"] },
    { pos: "v.", words: ["blame", "accuse", "criticize", "condemn", "rebuke", "reproach"] },
    { pos: "v.", words: ["praise", "compliment", "applaud", "admire", "exalt"] },
    { pos: "v.", words: ["trigger", "cause", "provoke", "induce", "evoke", "spark", "ignite"] },
    { pos: "v.", words: ["emit", "release", "discharge"] },
    { pos: "v.", words: ["cooperate", "collaborate", "coordinate"] },
    { pos: "v.", words: ["defeat", "overcome", "conquer", "vanquish", "surpass", "outdo"] },
    { pos: "v.", words: ["protect", "defend", "guard", "safeguard"] },
    { pos: "v.", words: ["thrive", "flourish", "prosper"] },
    { pos: "v.", words: ["wither", "fade", "decay", "rot", "wilt"] },
    { pos: "v.", words: ["remove", "eliminate", "erase", "eradicate", "discard", "delete"] },
    { pos: "v.", words: ["replace", "substitute", "displace"] },
    { pos: "v.", words: ["forgive", "pardon"] },
    { pos: "v.", words: ["infer", "deduce", "conclude", "surmise", "speculate"] },
    { pos: "v.", words: ["enforce", "implement", "execute"] },

    // ---- n. ----
    { pos: "n.", words: ["shop", "store"] },
    { pos: "n.", words: ["gift", "present"] },
    { pos: "n.", words: ["movie", "film"] },
    { pos: "n.", words: ["vacation", "holiday"] },
    { pos: "n.", words: ["autumn", "fall"] },
    { pos: "n.", words: ["photo", "picture", "photograph", "snapshot"] },
    { pos: "n.", words: ["road", "street", "avenue", "roadway", "pathway"] },
    { pos: "n.", words: ["kid", "child", "youngster", "toddler"] },
    { pos: "n.", words: ["friend", "pal", "mate", "buddy", "companion"] },
    { pos: "n.", words: ["trip", "journey", "tour", "voyage", "expedition", "excursion", "outing"] },
    { pos: "n.", words: ["test", "exam", "examination", "quiz"] },
    { pos: "n.", words: ["mistake", "error", "fault", "flaw", "defect", "oversight"] },
    { pos: "n.", words: ["problem", "trouble", "difficulty", "dilemma", "predicament", "plight", "quandary"] },
    { pos: "n.", words: ["chance", "opportunity", "prospect"] },
    { pos: "n.", words: ["goal", "aim", "objective", "target", "purpose"] },
    { pos: "n.", words: ["center", "middle", "core", "hub"] },
    { pos: "n.", words: ["answer", "reply", "response"] },
    { pos: "n.", words: ["forest", "woods", "jungle", "grove"] },
    { pos: "n.", words: ["ocean", "sea"] },
    { pos: "n.", words: ["rock", "stone", "pebble"] },
    { pos: "n.", words: ["garbage", "trash", "rubbish", "junk", "litter", "debris"] },
    { pos: "n.", words: ["candy", "sweet"] },
    { pos: "n.", words: ["pants", "trousers"] },
    { pos: "n.", words: ["sofa", "couch"] },
    { pos: "n.", words: ["taxi", "cab"] },
    { pos: "n.", words: ["bike", "bicycle"] },
    { pos: "n.", words: ["plane", "airplane", "aircraft"] },
    { pos: "n.", words: ["truck", "lorry"] },
    { pos: "n.", words: ["phone", "telephone"] },
    { pos: "n.", words: ["class", "lesson", "session", "lecture"] },
    { pos: "n.", words: ["boss", "manager", "supervisor", "director", "executive"] },
    { pos: "n.", words: ["mom", "mother", "mum"] },
    { pos: "n.", words: ["dad", "father"] },
    { pos: "n.", words: ["grandma", "grandmother"] },
    { pos: "n.", words: ["grandpa", "grandfather"] },
    { pos: "n.", words: ["television", "tv"] },
    { pos: "n.", words: ["cellphone", "mobile"] },
    { pos: "n.", words: ["boy", "lad"] },
    { pos: "n.", words: ["party", "celebration", "banquet", "feast"] },
    { pos: "n.", words: ["job", "occupation", "profession", "career", "vocation"] },
    { pos: "n.", words: ["fear", "fright", "terror", "horror", "panic", "dread"] },
    { pos: "n.", words: ["noise", "sound"] },
    { pos: "n.", words: ["rule", "law", "regulation", "statute", "ordinance", "guideline", "principle"] },
    { pos: "n.", words: ["reason", "cause", "motive", "rationale"] },
    { pos: "n.", words: ["boat", "ship", "vessel"] },
    { pos: "n.", words: ["supper", "dinner"] },
    { pos: "n.", words: ["cookie", "biscuit"] },
    { pos: "n.", words: ["costume", "outfit", "garment", "clothing"] },
    { pos: "n.", words: ["pupil", "student"] },
    { pos: "n.", words: ["author", "writer"] },
    { pos: "n.", words: ["area", "region", "district", "zone", "territory", "vicinity", "locale"] },
    { pos: "n.", words: ["custom", "tradition", "heritage", "convention"] },
    { pos: "n.", words: ["danger", "risk", "hazard", "peril", "threat", "menace"] },
    { pos: "n.", words: ["method", "way", "approach", "technique", "strategy", "tactic", "procedure", "means"] },
    { pos: "n.", words: ["pain", "ache", "agony", "distress", "pang"] },
    { pos: "n.", words: ["result", "outcome", "consequence", "effect", "repercussion"] },
    { pos: "n.", words: ["benefit", "advantage", "profit", "merit", "bonus", "perk"] },
    { pos: "n.", words: ["disadvantage", "drawback", "shortcoming", "handicap"] },
    { pos: "n.", words: ["obstacle", "barrier", "hurdle", "setback"] },
    { pos: "n.", words: ["evidence", "proof", "testimony"] },
    { pos: "n.", words: ["idea", "concept", "notion", "thought"] },
    { pos: "n.", words: ["impact", "influence", "effect"] },
    { pos: "n.", words: ["conflict", "dispute", "clash", "strife", "feud"] },
    { pos: "n.", words: ["enemy", "foe", "opponent", "rival", "competitor"] },
    { pos: "n.", words: ["income", "earnings", "salary", "wage", "revenue"] },
    { pos: "n.", words: ["citizen", "resident", "inhabitant", "dweller"] },
    { pos: "n.", words: ["variety", "diversity"] },
    { pos: "n.", words: ["device", "appliance", "gadget", "instrument", "equipment"] },
    { pos: "n.", words: ["fame", "reputation", "prestige", "renown", "stature"] },
    { pos: "n.", words: ["disaster", "tragedy", "crisis", "havoc"] },
    { pos: "n.", words: ["summary", "outline", "overview", "synopsis"] },
    { pos: "n.", words: ["luggage", "baggage"] },
    { pos: "n.", words: ["sidewalk", "pavement", "walkway"] },
    { pos: "n.", words: ["highway", "freeway", "motorway", "turnpike"] },
    { pos: "n.", words: ["harbor", "port", "pier", "dock", "wharf", "quay"] },
    { pos: "n.", words: ["fridge", "refrigerator"] },
    { pos: "n.", words: ["pamphlet", "brochure", "booklet", "leaflet"] },
    { pos: "n.", words: ["courage", "bravery", "valor"] },
    { pos: "n.", words: ["joy", "delight", "pleasure", "happiness", "rapture", "mirth"] },
    { pos: "n.", words: ["sadness", "sorrow", "grief", "misery", "despair", "melancholy"] },
    { pos: "n.", words: ["anger", "rage", "fury", "wrath"] },
    { pos: "n.", words: ["wealth", "fortune", "prosperity"] },
    { pos: "n.", words: ["shortage", "deficit", "deficiency"] },
    { pos: "n.", words: ["peak", "summit", "pinnacle", "climax", "zenith"] },
    { pos: "n.", words: ["edge", "margin", "rim", "verge", "fringe", "border", "boundary"] },
    { pos: "n.", words: ["disease", "illness", "malady", "disorder"] },
    { pos: "n.", words: ["remedy", "cure", "therapy", "treatment", "medication"] },
    { pos: "n.", words: ["colleague", "coworker", "partner"] },
    { pos: "n.", words: ["descendant", "offspring", "heir", "posterity"] },
    { pos: "n.", words: ["era", "epoch", "period", "phase"] },
    { pos: "n.", words: ["permission", "consent", "approval"] },

    // ---- adv. ----
    { pos: "adv.", words: ["almost", "nearly"] },
    { pos: "adv.", words: ["maybe", "perhaps"] },
    { pos: "adv.", words: ["often", "frequently"] },
    { pos: "adv.", words: ["seldom", "rarely"] },
    { pos: "adv.", words: ["fast", "quickly"] },
    { pos: "adv.", words: ["also", "too", "likewise"] },
    { pos: "adv.", words: ["finally", "eventually"] },
    { pos: "adv.", words: ["really", "truly", "actually", "indeed"] },
    { pos: "adv.", words: ["quite", "rather", "pretty", "fairly", "somewhat"] },
    { pos: "adv.", words: ["soon", "shortly"] },
    { pos: "adv.", words: ["hardly", "barely", "scarcely"] },
    { pos: "adv.", words: ["usually", "normally", "generally"] },
    { pos: "adv.", words: ["slowly", "gradually"] },
    { pos: "adv.", words: ["immediately", "instantly"] },
    { pos: "adv.", words: ["clearly", "obviously"] },
    { pos: "adv.", words: ["therefore", "thus", "hence", "consequently"] },
    { pos: "adv.", words: ["however", "nevertheless", "nonetheless"] },
    { pos: "adv.", words: ["moreover", "furthermore", "besides"] },
    { pos: "adv.", words: ["completely", "entirely", "altogether", "outright"] },
    { pos: "adv.", words: ["definitely", "undoubtedly", "necessarily"] }
  ];

  function norm(s) { return String(s || "").toLowerCase(); }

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
