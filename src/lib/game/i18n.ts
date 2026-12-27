import type { DynamicKind, FailReason, Grade, Lang, RouteId } from "@/lib/game/types";

export type { RouteId };

export const BRAND_CN = "天星小輪・泊岸王 3D";
export const BRAND_EN = "STAR FERRY CAPTAIN 3D";

export interface Strings {
  reset: string;
  mute: string;
  unmute: string;
  langButton: string;
  horn: string;
  hornKey: string;
  score: string;
  best: string;
  clockLabel: string;
  windPrefix: string;
  knotsUnit: string;
  routeButton: string;
  titleDesc: string;
  chooseRoute: string;
  start: string;
  startHint: string;
  controlsKb: string;
  controlsTouch: string;
  difficulty: string;
  pausedTitle: string;
  pauseNote: string;
  resume: string;
  restart: string;
  home: string;
  retry: string;
  nextRoute: string;
  backToRoutes: string;
  resultScore: string;
  newBest: string;
  labelSpeed: string;
  labelAngle: string;
  labelOffset: string;
  labelBase: string;
  labelTime: string;
  labelPrecision: string;
  labelBonus: string;
  labelCourtesy: string;
  labelGates: string;
  labelCombo: string;
  unitKts: string;
  unitDeg: string;
  unitM: string;
  gradeTitle: Record<Grade, string>;
  gradeSub: Record<Grade, string>;
  failTitle: Record<FailReason, string>;
  failSub: Record<FailReason, string>;
  approach: Record<"far" | "ok" | "fast" | "angle" | "offset", string>;
  toastHorn: string;
  toastBoundary: string;
  toastThrottle: string;
  routeToast: Record<RouteId, string>;
  radarLabel: string;
  wheelLabel: string;
  throttleLabel: string;
  throttleZh: readonly string[];
  speedLabel: string;
  /* ----- v2 ----- */
  berthLabel: string;
  berth1: string;
  berth2: string;
  berthOccupied: string;
  berthOpen: string;
  berthTarget: string;
  comboLabel: string;
  gatesLabel: string;
  bonusLabel: string;
  alert: Record<DynamicKind, string>;
  toastCourtesy: string;
  toastGate: string;
  toastGust: string;
  rankLabel: string;
  rankUp: string;
  nextRank: string;
  maxRank: string;
  starsUnit: string;
  legComplete: string;
  legCompleteSub: string;
  continueLeg: string;
  legTag: string;
  combinedScore: string;
  resultSubtitle: string;
}

export const THROTTLE_ZH_TC = ["倒車", "停車", "慢速", "半速", "全速"] as const;
export const THROTTLE_ZH_EN = ["REVERSE", "STOP", "SLOW", "HALF", "FULL"] as const;

export const STRINGS: Record<Lang, Strings> = {
  tc: {
    reset: "重置",
    mute: "靜音",
    unmute: "開聲",
    langButton: "EN",
    horn: "鳴笛",
    hornKey: "Space",
    score: "SCORE",
    best: "最佳",
    clockLabel: "剩餘時間",
    windPrefix: "WIND:",
    knotsUnit: "kts",
    routeButton: "航線",
    titleDesc: "揸住綠色天星小輪橫渡維港：鳴笛禮讓貨躉、揀啱空置泊位、穿過光道光環，仲要頂住突發陣風同水警輪，喺尖沙咀碼頭用最溫柔嘅一吻泊岸！",
    chooseRoute: "揀航線",
    start: "啟航！",
    startHint: "撳「啟航！」或者按 Enter / 空白鍵",
    controlsKb: "A / D 或 ← → 轉舵 · W / S 或 ↑ ↓ 加減速 · 空白鍵鳴笛（近船可禮讓）",
    controlsTouch: "拖動舵輪轉舵 · 拉油門桿加減速 · 撳「鳴笛」禮讓",
    difficulty: "難度",
    pausedTitle: "已暫停",
    pauseNote: "乘客等你埋岸，準備好就繼續。",
    resume: "繼續",
    restart: "重新開始",
    home: "返回航線選擇",
    retry: "再嚟一次",
    nextRoute: "下一航線",
    backToRoutes: "航線選擇",
    resultScore: "泊岸得分",
    newBest: "新紀錄！",
    labelSpeed: "泊岸速度",
    labelAngle: "船頭角度",
    labelOffset: "橫向偏差",
    labelBase: "泊岸分",
    labelTime: "時間獎金",
    labelPrecision: "精準獎金",
    labelBonus: "禮讓＋光環獎金",
    labelCourtesy: "鳴笛禮讓",
    labelGates: "光道光環",
    labelCombo: "最高連擊",
    unitKts: "kts",
    unitDeg: "°",
    unitM: "m",
    gradeTitle: {
      perfect: "PERFECT KISS · 完美靠岸",
      gentle: "GENTLE BUMP · 輕柔靠岸",
      hard: "HARD BUMP · 硬着陸",
      crash: "CRASH · 撞欄",
    },
    gradeSub: {
      perfect: "天星船長級示範！乘客拍爛手掌。",
      gentle: "穩陣泊岸，船身只係輕微一震。",
      hard: "有啲重手，乘客成排向前仆。",
      crash: "太快或者角度太斜，泊岸失敗！",
    },
    failTitle: {
      crash: "泊岸失敗！",
      pier: "撞埋碼頭！",
      barge: "撞到貨躉！",
      buoy: "撞到浮標！",
      occupied: "撞到停泊中嘅小輪！",
      police: "撞到水警輪！",
      timeout: "唔夠時間！",
    },
    failSub: {
      crash: "埋岸前要收慢速度、對正碼頭中線。",
      pier: "要對正泊位缺口，慢慢駛入。",
      barge: "睇實雷達，避開過路嘅貨躉，或者鳴笛叫佢讓路。",
      buoy: "紅色同綠色浮標都唔可以掂到。",
      occupied: "嗰個泊位有船停緊 — 揀另一個空置泊位入。",
      police: "水警輪橫過航道：睇雷達預警、避開佢或者鳴笛叫佢收油。",
      timeout: "天星小輪要準時開下一班，快啲再試！",
    },
    approach: {
      far: "駛向尖沙咀碼頭",
      ok: "對正泊位 · 慢速靠岸",
      fast: "太快！收慢油門",
      angle: "船頭未對正泊位",
      offset: "偏離泊位中線",
    },
    toastHorn: "鳴笛！",
    toastBoundary: "已到航道邊界，轉舵返入嚟！",
    toastThrottle: "車鐘：",
    routeToast: {
      central: "航線：中環 → 尖沙咀",
      wanchai: "航線：灣仔 → 尖沙咀（1號泊位被佔）",
      night: "航線：夜航強風挑戰（2號泊位被佔）",
      shuttle: "航線：連泊挑戰（雙程）",
    },
    radarLabel: "泊岸雷達",
    wheelLabel: "舵輪",
    throttleLabel: "油門桿",
    throttleZh: THROTTLE_ZH_TC,
    speedLabel: "船速",
    berthLabel: "泊位",
    berth1: "1號泊位",
    berth2: "2號泊位",
    berthOccupied: "被佔",
    berthOpen: "空置",
    berthTarget: "目標",
    comboLabel: "連擊",
    gatesLabel: "光環",
    bonusLabel: "獎金",
    alert: {
      gust: "⚠ 突發陣風！抓實舵輪",
      police: "⚠ 水警輪橫過！避開或鳴笛禮讓",
    },
    toastCourtesy: "鳴笛禮讓",
    toastGate: "光道光環",
    toastGust: "突發陣風！",
    rankLabel: "船長稱號",
    rankUp: "晉升稱號",
    nextRank: "下一稱號",
    maxRank: "已達最高稱號",
    starsUnit: "星",
    legComplete: "第 1 程完成！",
    legCompleteSub: "泊完 2號泊位，下一程回航泊 1號泊位 — 兩程分數合計！",
    continueLeg: "繼續第 2 程",
    legTag: "第 2 程",
    combinedScore: "兩程合計",
    resultSubtitle: "連泊挑戰 · 兩程合計得分",
  },
  en: {
    reset: "RESET",
    mute: "MUTE",
    unmute: "SOUND",
    langButton: "中文",
    horn: "HORN",
    hornKey: "Space",
    score: "SCORE",
    best: "BEST",
    clockLabel: "Time left",
    windPrefix: "WIND:",
    knotsUnit: "kts",
    routeButton: "ROUTE",
    titleDesc: "Take the green Star Ferry across Victoria Harbour: sound the horn to make barges yield, pick the open berth, thread the glowing channel gates, and hold her against sudden gusts and the marine police launch.",
    chooseRoute: "CHOOSE A ROUTE",
    start: "SET SAIL!",
    startHint: "Press SET SAIL! or hit Enter / Space",
    controlsKb: "A / D or ← → helm · W / S or ↑ ↓ telegraph · Space horn (yield nearby boats)",
    controlsTouch: "Drag the wheel to steer · Pull the telegraph lever · Tap HORN to make way",
    difficulty: "DIFFICULTY",
    pausedTitle: "PAUSED",
    pauseNote: "The passengers are waiting at the pier. Resume when ready.",
    resume: "RESUME",
    restart: "RESTART",
    home: "ROUTE SELECT",
    retry: "TRY AGAIN",
    nextRoute: "NEXT ROUTE",
    backToRoutes: "ROUTES",
    resultScore: "DOCKING SCORE",
    newBest: "NEW BEST!",
    labelSpeed: "Touch speed",
    labelAngle: "Bow angle",
    labelOffset: "Offset",
    labelBase: "Berth bonus",
    labelTime: "Time bonus",
    labelPrecision: "Precision bonus",
    labelBonus: "Courtesy + gate bonus",
    labelCourtesy: "Horn courtesy",
    labelGates: "Channel gates",
    labelCombo: "Best combo",
    unitKts: "kts",
    unitDeg: "°",
    unitM: "m",
    gradeTitle: {
      perfect: "PERFECT KISS",
      gentle: "GENTLE BUMP",
      hard: "HARD BUMP",
      crash: "CRASH",
    },
    gradeSub: {
      perfect: "Textbook berthing — the passengers burst into applause.",
      gentle: "A steady touch: just a soft shiver through the deck.",
      hard: "A bit heavy-handed — everyone lurched forward.",
      crash: "Too fast or too crooked — berthing failed!",
    },
    failTitle: {
      crash: "BERTHING FAILED!",
      pier: "HIT THE PIER!",
      barge: "HIT A BARGE!",
      buoy: "HIT A BUOY!",
      occupied: "HIT THE DOCKED FERRY!",
      police: "HIT THE POLICE LAUNCH!",
      timeout: "OUT OF TIME!",
    },
    failSub: {
      crash: "Slow down and line up with the berth centre before touching the fender line.",
      pier: "Aim for the gap in the berth and ease her in.",
      barge: "Watch the radar and steer clear — or sound the horn to make it yield.",
      buoy: "Neither the red nor the green buoys may be touched.",
      occupied: "That berth already has a ferry in it — steer for the open one.",
      police: "The marine police launch is crossing: read the radar warning, dodge it or horn it down.",
      timeout: "The next sailing cannot wait. Try again!",
    },
    approach: {
      far: "Head for the TST pier",
      ok: "Lined up — ease her in",
      fast: "Too fast! Ease the throttle",
      angle: "Bow not lined up with the berth",
      offset: "Off the berth centre line",
    },
    toastHorn: "TOOT TOOT!",
    toastBoundary: "Edge of the fairway — steer back in!",
    toastThrottle: "Telegraph: ",
    routeToast: {
      central: "Route: CENTRAL → TST",
      wanchai: "Route: WAN CHAI → TST (Berth 1 occupied)",
      night: "Route: NIGHT GALE CHALLENGE (Berth 2 occupied)",
      shuttle: "Route: SHUTTLE CHALLENGE (2 legs)",
    },
    radarLabel: "Docking radar",
    wheelLabel: "Helm wheel",
    throttleLabel: "Engine telegraph",
    throttleZh: THROTTLE_ZH_EN,
    speedLabel: "Speed",
    berthLabel: "Berth",
    berth1: "Berth 1",
    berth2: "Berth 2",
    berthOccupied: "TAKEN",
    berthOpen: "OPEN",
    berthTarget: "TARGET",
    comboLabel: "COMBO",
    gatesLabel: "GATES",
    bonusLabel: "BONUS",
    alert: {
      gust: "⚠ SUDDEN WIND GUST! Hold the helm",
      police: "⚠ POLICE LAUNCH CROSSING! Dodge or sound the horn",
    },
    toastCourtesy: "HORN YIELD",
    toastGate: "CHANNEL GATE",
    toastGust: "WIND GUST!",
    rankLabel: "CAPTAIN RANK",
    rankUp: "RANK UP",
    nextRank: "NEXT RANK",
    maxRank: "Top rank reached",
    starsUnit: "★",
    legComplete: "LEG 1 COMPLETE!",
    legCompleteSub: "Berth 2 done — now turn round and dock at Berth 1. Both legs count!",
    continueLeg: "START LEG 2",
    legTag: "LEG 2",
    combinedScore: "Combined score",
    resultSubtitle: "Shuttle challenge · both legs combined",
  },
};

export function strings(lang: Lang): Strings {
  return STRINGS[lang];
}

export function routeName(lang: Lang, route: { name: string; nameEn: string }): string {
  return lang === "tc" ? route.name : route.nameEn;
}
