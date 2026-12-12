import type { KanaCategory, KanaEntry } from "./kanaTypes";

export const KANA_DATA: KanaEntry[] = [
  // Main Kana
  { id: "a", romaji: "a", hiragana: "あ", katakana: "ア", category: "main" },
  { id: "ka", romaji: "ka", hiragana: "か", katakana: "カ", category: "main" },
  { id: "sa", romaji: "sa", hiragana: "さ", katakana: "サ", category: "main" },
  { id: "ta", romaji: "ta", hiragana: "た", katakana: "タ", category: "main" },
  { id: "na", romaji: "na", hiragana: "な", katakana: "ナ", category: "main" },
  { id: "ha", romaji: "ha", hiragana: "は", katakana: "ハ", category: "main" },
  { id: "ma", romaji: "ma", hiragana: "ま", katakana: "マ", category: "main" },
  { id: "ya", romaji: "ya", hiragana: "や", katakana: "ヤ", category: "main" },
  { id: "ra", romaji: "ra", hiragana: "ら", katakana: "ラ", category: "main" },
  { id: "wa", romaji: "wa", hiragana: "わ", katakana: "ワ", category: "main" },
  { id: "n", romaji: "n", hiragana: "ん", katakana: "ン", category: "main" },

  // Dakuten Kana
  { id: "ga", romaji: "ga", hiragana: "が", katakana: "ガ", category: "dakuten" },
  { id: "za", romaji: "za", hiragana: "ざ", katakana: "ザ", category: "dakuten" },
  { id: "da", romaji: "da", hiragana: "だ", katakana: "ダ", category: "dakuten" },
  { id: "ba", romaji: "ba", hiragana: "ば", katakana: "バ", category: "dakuten" },
  { id: "pa", romaji: "pa", hiragana: "ぱ", katakana: "パ", category: "dakuten" },

  // Combination Kana
  { id: "kya", romaji: "kya", hiragana: "きゃ", katakana: "キャ", category: "combination" },
  { id: "sha", romaji: "sha", hiragana: "しゃ", katakana: "シャ", category: "combination" },
  { id: "cha", romaji: "cha", hiragana: "ちゃ", katakana: "チャ", category: "combination" },
  { id: "nya", romaji: "nya", hiragana: "にゃ", katakana: "ニャ", category: "combination" },
  { id: "hya", romaji: "hya", hiragana: "ひゃ", katakana: "ヒャ", category: "combination" },
  { id: "mya", romaji: "mya", hiragana: "みゃ", katakana: "ミャ", category: "combination" },
  { id: "rya", romaji: "rya", hiragana: "りゃ", katakana: "リャ", category: "combination" },
  { id: "gya", romaji: "gya", hiragana: "ぎゃ", katakana: "ギャ", category: "combination" },
  { id: "ja", romaji: "ja", hiragana: "じゃ", katakana: "ジャ", category: "combination" },
  { id: "bya", romaji: "bya", hiragana: "びゃ", katakana: "ビャ", category: "combination" },
  { id: "pya", romaji: "pya", hiragana: "ぴゃ", katakana: "ピャ", category: "combination" },
];

export const CATEGORIES: { key: KanaCategory; label: string }[] = [
  { key: "main", label: "Main Kana" },
  { key: "dakuten", label: "Dakuten Kana" },
  { key: "combination", label: "Combination Kana" },
];

// Full romaji/hiragana/katakana table for every base kana. This is just
// data, no imports — write it once, long before you have artwork for
// every entry.
export const KANA_CHAR_MAP: Record<string, { romaji: string; hiragana: string; katakana: string }> =
  {
    a: { romaji: "a", hiragana: "あ", katakana: "ア" },
    i: { romaji: "i", hiragana: "い", katakana: "イ" },
    u: { romaji: "u", hiragana: "う", katakana: "ウ" },
    e: { romaji: "e", hiragana: "え", katakana: "エ" },
    o: { romaji: "o", hiragana: "お", katakana: "オ" },
    ka: { romaji: "ka", hiragana: "か", katakana: "カ" },
    ki: { romaji: "ki", hiragana: "き", katakana: "キ" },
    ku: { romaji: "ku", hiragana: "く", katakana: "ク" },
    ke: { romaji: "ke", hiragana: "け", katakana: "ケ" },
    ko: { romaji: "ko", hiragana: "こ", katakana: "コ" },
    sa: { romaji: "sa", hiragana: "さ", katakana: "サ" },
    shi: { romaji: "shi", hiragana: "し", katakana: "シ" },
    su: { romaji: "su", hiragana: "す", katakana: "ス" },
    se: { romaji: "se", hiragana: "せ", katakana: "セ" },
    so: { romaji: "so", hiragana: "そ", katakana: "ソ" },
    ta: { romaji: "ta", hiragana: "た", katakana: "タ" },
    chi: { romaji: "chi", hiragana: "ち", katakana: "チ" },
    tsu: { romaji: "tsu", hiragana: "つ", katakana: "ツ" },
    te: { romaji: "te", hiragana: "て", katakana: "テ" },
    to: { romaji: "to", hiragana: "と", katakana: "ト" },
    na: { romaji: "na", hiragana: "な", katakana: "ナ" },
    ni: { romaji: "ni", hiragana: "に", katakana: "ニ" },
    nu: { romaji: "nu", hiragana: "ぬ", katakana: "ヌ" },
    ne: { romaji: "ne", hiragana: "ね", katakana: "ネ" },
    no: { romaji: "no", hiragana: "の", katakana: "ノ" },
    ha: { romaji: "ha", hiragana: "は", katakana: "ハ" },
    hi: { romaji: "hi", hiragana: "ひ", katakana: "ヒ" },
    fu: { romaji: "fu", hiragana: "ふ", katakana: "フ" },
    he: { romaji: "he", hiragana: "へ", katakana: "ヘ" },
    ho: { romaji: "ho", hiragana: "ほ", katakana: "ホ" },
    ma: { romaji: "ma", hiragana: "ま", katakana: "マ" },
    mi: { romaji: "mi", hiragana: "み", katakana: "ミ" },
    mu: { romaji: "mu", hiragana: "む", katakana: "ム" },
    me: { romaji: "me", hiragana: "め", katakana: "メ" },
    mo: { romaji: "mo", hiragana: "も", katakana: "モ" },
    ya: { romaji: "ya", hiragana: "や", katakana: "ヤ" },
    yu: { romaji: "yu", hiragana: "ゆ", katakana: "ユ" },
    yo: { romaji: "yo", hiragana: "よ", katakana: "ヨ" },
    ra: { romaji: "ra", hiragana: "ら", katakana: "ラ" },
    ri: { romaji: "ri", hiragana: "り", katakana: "リ" },
    ru: { romaji: "ru", hiragana: "る", katakana: "ル" },
    re: { romaji: "re", hiragana: "れ", katakana: "レ" },
    ro: { romaji: "ro", hiragana: "ろ", katakana: "ロ" },
    wa: { romaji: "wa", hiragana: "わ", katakana: "ワ" },
    wo: { romaji: "wo", hiragana: "を", katakana: "ヲ" },
    n: { romaji: "n", hiragana: "ん", katakana: "ン" },

    // Dakuten
    ga: { romaji: "ga", hiragana: "が", katakana: "ガ" },
    gi: { romaji: "gi", hiragana: "ぎ", katakana: "ギ" },
    gu: { romaji: "gu", hiragana: "ぐ", katakana: "グ" },
    ge: { romaji: "ge", hiragana: "げ", katakana: "ゲ" },
    go: { romaji: "go", hiragana: "ご", katakana: "ゴ" },
    za: { romaji: "za", hiragana: "ざ", katakana: "ザ" },
    ji: { romaji: "ji", hiragana: "じ", katakana: "ジ" },
    zu: { romaji: "zu", hiragana: "ず", katakana: "ズ" },
    ze: { romaji: "ze", hiragana: "ぜ", katakana: "ゼ" },
    zo: { romaji: "zo", hiragana: "ぞ", katakana: "ゾ" },
    da: { romaji: "da", hiragana: "だ", katakana: "ダ" },
    di: { romaji: "di", hiragana: "ぢ", katakana: "ヂ" },
    du: { romaji: "du", hiragana: "づ", katakana: "ヅ" },
    de: { romaji: "de", hiragana: "で", katakana: "デ" },
    do: { romaji: "do", hiragana: "ど", katakana: "ド" },
    ba: { romaji: "ba", hiragana: "ば", katakana: "バ" },
    bi: { romaji: "bi", hiragana: "び", katakana: "ビ" },
    bu: { romaji: "bu", hiragana: "ぶ", katakana: "ブ" },
    be: { romaji: "be", hiragana: "べ", katakana: "ベ" },
    bo: { romaji: "bo", hiragana: "ぼ", katakana: "ボ" },
    pa: { romaji: "pa", hiragana: "ぱ", katakana: "パ" },
    pi: { romaji: "pi", hiragana: "ぴ", katakana: "ピ" },
    pu: { romaji: "pu", hiragana: "ぷ", katakana: "プ" },
    pe: { romaji: "pe", hiragana: "ぺ", katakana: "ペ" },
    po: { romaji: "po", hiragana: "ぽ", katakana: "ポ" },

    // Combinations
    kya: { romaji: "kya", hiragana: "きゃ", katakana: "キャ" },
    kyu: { romaji: "kyu", hiragana: "きゅ", katakana: "キュ" },
    kyo: { romaji: "kyo", hiragana: "きょ", katakana: "キョ" },
    sha: { romaji: "sha", hiragana: "しゃ", katakana: "シャ" },
    shu: { romaji: "shu", hiragana: "しゅ", katakana: "シュ" },
    sho: { romaji: "sho", hiragana: "しょ", katakana: "ショ" },
    cha: { romaji: "cha", hiragana: "ちゃ", katakana: "チャ" },
    chu: { romaji: "chu", hiragana: "ちゅ", katakana: "チュ" },
    cho: { romaji: "cho", hiragana: "ちょ", katakana: "チョ" },
    nya: { romaji: "nya", hiragana: "にゃ", katakana: "ニャ" },
    nyu: { romaji: "nyu", hiragana: "にゅ", katakana: "ニュ" },
    nyo: { romaji: "nyo", hiragana: "にょ", katakana: "ニョ" },
    hya: { romaji: "hya", hiragana: "ひゃ", katakana: "ヒャ" },
    hyu: { romaji: "hyu", hiragana: "ひゅ", katakana: "ヒュ" },
    hyo: { romaji: "hyo", hiragana: "ひょ", katakana: "ヒョ" },
    mya: { romaji: "mya", hiragana: "みゃ", katakana: "ミャ" },
    myu: { romaji: "myu", hiragana: "みゅ", katakana: "ミュ" },
    myo: { romaji: "myo", hiragana: "みょ", katakana: "ミョ" },
    rya: { romaji: "rya", hiragana: "りゃ", katakana: "リャ" },
    ryu: { romaji: "ryu", hiragana: "りゅ", katakana: "リュ" },
    ryo: { romaji: "ryo", hiragana: "りょ", katakana: "リョ" },
    gya: { romaji: "gya", hiragana: "ぎゃ", katakana: "ギャ" },
    gyu: { romaji: "gyu", hiragana: "ぎゅ", katakana: "ギュ" },
    gyo: { romaji: "gyo", hiragana: "ぎょ", katakana: "ギョ" },
    ja: { romaji: "ja", hiragana: "じゃ", katakana: "ジャ" },
    ju: { romaji: "ju", hiragana: "じゅ", katakana: "ジュ" },
    jo: { romaji: "jo", hiragana: "じょ", katakana: "ジョ" },
    bya: { romaji: "bya", hiragana: "びゃ", katakana: "ビャ" },
    byu: { romaji: "byu", hiragana: "びゅ", katakana: "ビュ" },
    byo: { romaji: "byo", hiragana: "びょ", katakana: "ビョ" },
    pya: { romaji: "pya", hiragana: "ぴゃ", katakana: "ピャ" },
    pyu: { romaji: "pyu", hiragana: "ぴゅ", katakana: "ピュ" },
    pyo: { romaji: "pyo", hiragana: "ぴょ", katakana: "ピョ" },
  };

// Extra romaji spellings accepted when typing a kana answer, keyed by the
// canonical romaji (e.g. Nihon-shiki "hu" for ふ).
export const KANA_ALT_SPELLINGS: Record<string, string[]> = {
  fu: ["hu"],
  di: ["ji"],
  du: ["zu"],
};

// Which kana ids belong to each row, in reading order. Add a row here once;
// it becomes selectable the moment its image folder exists.
export const ROW_ORDER: Record<string, string[]> = {
  a: ["a", "i", "u", "e", "o"],
  ka: ["ka", "ki", "ku", "ke", "ko"],
  sa: ["sa", "shi", "su", "se", "so"],
  ta: ["ta", "chi", "tsu", "te", "to"],
  na: ["na", "ni", "nu", "ne", "no"],
  ha: ["ha", "hi", "fu", "he", "ho"],
  ma: ["ma", "mi", "mu", "me", "mo"],
  ya: ["ya", "yu", "yo"],
  ra: ["ra", "ri", "ru", "re", "ro"],
  wa: ["wa", "wo"],
  n: ["n"],

  // Dakuten
  ga: ["ga", "gi", "gu", "ge", "go"],
  za: ["za", "ji", "zu", "ze", "zo"],
  da: ["da", "di", "du", "de", "do"],
  ba: ["ba", "bi", "bu", "be", "bo"],
  pa: ["pa", "pi", "pu", "pe", "po"],

  // Combinations
  kya: ["kya", "kyu", "kyo"],
  sha: ["sha", "shu", "sho"],
  cha: ["cha", "chu", "cho"],
  nya: ["nya", "nyu", "nyo"],
  hya: ["hya", "hyu", "hyo"],
  mya: ["mya", "myu", "myo"],
  rya: ["rya", "ryu", "ryo"],
  gya: ["gya", "gyu", "gyo"],
  ja: ["ja", "ju", "jo"],
  bya: ["bya", "byu", "byo"],
  pya: ["pya", "pyu", "pyo"],
};

export const TILE_SOUNDS: Record<string, string[]> = {
  ...ROW_ORDER,

  // Dakuten
  ga: ["ga", "gi", "gu", "ge", "go"],
  za: ["za", "ji", "zu", "ze", "zo"],
  da: ["da", "ji", "zu", "de", "do"],
  ba: ["ba", "bi", "bu", "be", "bo"],
  pa: ["pa", "pi", "pu", "pe", "po"],
};
