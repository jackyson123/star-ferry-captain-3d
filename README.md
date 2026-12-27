# 香港天星小輪・泊岸王 3D · Star Ferry Captain 3D

> 揸住綠色天星小輪橫渡維港，頂住側風同水流，喺尖沙咀碼頭用最溫柔嘅一吻泊岸！
> Helm the green Star Ferry across Victoria Harbour, hold her against wind, current, barges and buoys, and kiss the Tsim Sha Tsui berth.

[![Next.js 15](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-149eca?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-000?logo=threedotjs)](https://threejs.org/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

- **Live**：https://star-ferry-captain-3d.vercel.app
- **GitHub**：https://github.com/jackyson123/star-ferry-captain-3d
- **介面**：繁體中文（廣東話）＋ English 切換（左上角 🌐 掣）
- **版本**：v2.0.0 — 4 大新玩法（鳴笛禮讓・雙泊位避讓・航道光環門＋突發事件・連泊挑戰＋船長稱號）＋ 6 大畫面升級（細節幾何・PBR 貼圖・即時平面水反射・Bloom 光暈・體積霧／光束・電影調色＋3D 雨同雨點漣漪）

![桌面遊玩畫面](docs/screenshots/desktop-play.png)

---

## 🇭🇰 中文介紹

### 玩法（一開即玩得明）
你係天星小輪嘅船長：由中環或灣仔開船，橫渡維多利亞港，**對正尖沙咀碼頭嘅空泊位**，慢慢將船頭駛到黃色欄杆（水面上嗰個發光泊位框）入面。

- **綠色泊位框**＝已經對正中線、船頭角度啱、速度夠慢 → 而家靠岸就係 **PERFECT KISS（3★）**！
- **橙／紅色泊位框**＝太快、船頭太斜或者偏離中線，水面提示會即刻話你知要點修正。
- 船頭一掂到碼頭欄杆（fender line）就會即時評分：速度、船頭角度、橫向偏差三項決定 3★～0★。
- 撞到碼頭／海濱、隔離泊位嘅船、貨躉、水警輪、紅綠浮標，或者唔夠時間 → 泊岸失敗，可以即刻「再嚟一次」。

### 🆕 v2 四大新玩法

#### 1. 鳴笛禮讓互動（Interactive Horn Yield）
- 埋近**迎面或橫過嘅貨躉**（7.5 單位內）或者**水警輪**時撳「鳴笛」（`空白鍵` / 右下鳴笛掣）：
  - 對方嘅航行燈會**閃爍**、甲板亮起金色光環、速度**減到 25%** 讓路；
  - 對方會「嘟嘟」兩聲回應；
  - 即時赚取**禮讓獎金：貨躉 +300、水警輪 +500**，HUD 彈出浮動提示同金色彩點。
- 每隻船每程只會讓一次，亂咁鳴笛唔會重複加分。

#### 2. 雙泊位＋佔位避讓（Dual Berths & Occupied Berth Avoidance）
- 尖沙咀碼頭改成**左右兩個並排泊位（1 號泊位／2 號泊位）**，3D 有浮動大字泊位牌、泊位框、中央分隔浮台；2D 雷達都畫齊兩個泊位。
- 部分航線／程數會有**另一艘天星小輪已經泊咗喺其中一個泊位**（3D 模型＋雷達紅色顯示＋HUD「被佔」），你要泊去**空嘅嗰個**：
  - 灣仔 → 尖沙咀：1 號泊位被佔 → 泊 2 號；
  - 夜航強風挑戰：2 號泊位被佔 → 泊 1 號；
  - 連泊挑戰：第 1 程泊 2 號、第 2 程泊 1 號。
- 撞到停泊中嘅天星小輪 → **「泊位停泊中」** 失敗卡。

#### 3. 航道光環門＋突發陣風／水警輪橫過（Harbour Boost Gates + Dynamic Events）
- 每條航線都有 **2 個發光航道光環門**（青藍外圈＋金色內圈＋8 顆燈泡）：船中心穿過就得分，並累積 **連擊 Combo**：
  | 連擊 | 倍率 | 每個光環分 |
  | --- | --- | --- |
  | ×1 | 1.0 | 250 |
  | ×2 | 1.5 | 375 |
  | ×3 | 2.0 | 500 |
  | ×4+ | 3.0 | 750 |
  連擊 9 秒內要接下一個光環，過時會熄。
- **突發陣風**：雷達黃色閃警告＋HUD 警示條（3 秒前預警），之後 4.5–5.5 秒側風突然加強（HUD 風速變金色、顯示 `+knots` 同晃動），要頂住風修正。
- **水警輪橫過**：雷達黃閃＋HUD 藍色警示條，一艘閃住紅藍燈嘅**水警輪**高速橫過航道，可鳴笛令佢減速讓路（+500）或者停低等佢過。

#### 4. 連泊挑戰＋船長稱號徽章（Multi-Pier Shuttle + Captain Rank Badges）
- **第 4 條模式：連泊挑戰（中環 → 尖沙咀雙程連泊）** — 兩程連續泊岸：
  - 第 1 程泊 2 號泊位 → 彈出「第 1 程完成」卡（評級＋分數）→ 撳「繼續第 2 程」；
  - 船會重置到對面起點，第 2 程泊 1 號泊位；兩程分數**合計**，星級取兩程**最低**。
- **船長稱號**（按累積總星數解鎖，存喺 `localStorage`，標題畫面同結果卡都會顯示）：
  | 稱號 | 需要總星數 |
  | --- | --- |
  | ⚓ 見習水手 | 0 ★ |
  | 🧭 維港二副 | 3 ★ |
  | 🎖 維港老船長 | 6 ★ |
  | 👑 神級舵手 | 10 ★ |
  升稱號時結果卡會彈「稱號升級！⭐」。

### 四條航線／模式
| 航線 | 特色 | 風速 | 貨躉・浮標 | 泊位 | 光環門 | 突發事件 | 限時 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 🌤 **中環 → 尖沙咀**（難度 1/3） | 風平浪靜，最啱第一次揸天星小輪 | 12 kts | 1 貨躉・2 浮標 | 兩個都空 | 2 | 陣風 | 02:00 |
| 🌬 **灣仔 → 尖沙咀**（難度 2/3） | 側風吹埋嚟，1 號泊位被佔，貨躉、水警輪夾擊 | 30 kts | 2 貨躉・3 浮標 | 泊 2 號 | 2 | 陣風＋水警輪 | 02:20 |
| 🌃 **夜航強風挑戰**（難度 3/3） | 霓虹夜維港、強烈側風同水流、3 隻貨躉、2 號泊位被佔 | 41 kts | 3 貨躉・4 浮標 | 泊 1 號 | 2 | 陣風×2＋水警輪＋大雨 | 02:40 |
| ⛴ **連泊挑戰（雙程）**（難度 3/3） | 一程接一程：先泊 2 號再回航泊 1 號，兩程分數合計 | 18 kts | 2 貨躉・3 浮標 | 第 1 程 2 號、第 2 程 1 號 | 2 | 陣風＋水警輪 | 02:05 |

### 泊岸評級與分數
| 評級 | 條件 | 星 | 泊岸分 |
| --- | --- | --- | --- |
| **PERFECT KISS · 完美靠岸** | 速度 ≤ 0.5 u/s、船頭偏差 ≤ 6°、橫向偏差 ≤ 1.6 m | ★★★ | 10,000 + 時間獎金 + 精準獎金（最多 6,500） |
| **GENTLE BUMP · 輕柔靠岸** | 速度 ≤ 1.05 u/s、角度 ≤ 13° | ★★ | 6,000 + 時間獎金 + 精準獎金（最多 1,500） |
| **HARD BUMP · 硬着陸** | 速度 ≤ 1.9 u/s、角度 ≤ 26° | ★ | 3,000 + 時間獎金 |
| **CRASH · 撞欄** | 以上全部超標 | ☆ | 0（泊岸失敗） |

- **時間獎金**：剩餘每秒 × 25 分；**精準獎金**：速度越慢、角度越直、越居中越高。
- **額外獎金**（結果卡分項列出）：禮讓獎金（+300／+500）、光環獎金（× combo）、最高連擊。
- 右上角 **SCORE** 係「即時總分」：泊岸潛力分 ＋ 已賺獎金 ＋ 已泊程數分數。
- **紀錄**：每條航線嘅最佳分同最高星數、總星數、靜音、語言設定會存喺瀏覽器 `localStorage`（`star-ferry-captain-3d:v1`），刷新都仲喺度。

### 操作一覽
| 動作 | 觸控 / 滑鼠 | 鍵盤 |
| --- | --- | --- |
| 轉舵 | 左右拖動舵輪（放開自動回中） | 按住 `A` / `D` 或 `←` / `→` |
| 車鐘（5 段：REVERSE・STOP・SLOW・HALF・FULL） | 撳／上下拉油門桿，或者直接撳段位 | `W` / `S` 或 `↑` / `↓` |
| 鳴笛（近船＝禮讓互動） | 撳「鳴笛」掣 | `空白鍵` |
| 開始 / 再嚟 / 下一航線 / 繼續第 2 程 | 畫面上嘅掣 | `Enter` / `空白鍵` |
| 暫停 | 左上 ⏸ | `Esc` / `P` |
| 重新開始 | 左上 ↺ | `R` |
| 靜音 | 左上 🔊 | `M` |
| 切換中／英 | 左上 🌐 | — |

### HUD 一覽
- **左上**：`天星小輪・泊岸王 3D` 中文名徽章（天星小輪圖示＋`STAR FERRY CAPTAIN 3D` 副標＋最佳星數），下面一排：航線切換、重置、靜音、中／英、暫停。
- **正上**：航線名（連泊挑戰會顯示「第 1 程／第 2 程」）、航程進度條、剩餘時間、船速、風向＋風速（陣風時金色晃動）、`⭕ 光環 x/2`、`×倍率 連擊 n`、`★ 獎金 +xxx`、以及 **兩個泊位狀態牌**（1 號泊位／2 號泊位：目標／空置／被佔）。
- **右上**：SCORE、該航線最佳星數、**船長稱號徽章**。
- **中央**：進場提示（對正泊位／慢速靠岸／太快…）、**黃色／藍色突發事件警示條**、鳴笛浮字、獎金 toast。
- **左下**：即時 **泊岸雷達**（船頭方向＋視野錐、兩個泊位（綠色目標／紅色被佔＋停泊船圖示）、光環門、碼頭、貨躉（讓路時轉黃）、浮標、水警輪、陣風／水警輪黃色閃警告）。
- **右下**：互動 **舵輪** ＋ **5 段油門桿** ＋ **鳴笛** 掣。

### 3D 場景與 v2 六大畫面升級
- **細節幾何**：天星小輪加咗倒角船舷扶手（沿船殼曲線嘅楯木＋黃銅欄）、雙層木地板、上下層木櫈排、窗格木條、駕駛台雷達同探照燈、煙囪斜度＋綠帶＋黑頂、兩側橙紅救生艇連吊臂、橙色救生圈（18 個 InstancedMesh）、防撞輪胎、黃銅纜樁、船頭船名帶；碼頭加咗兩座綠瓦大樓（桁架、柱廊、暖窗、霓虹招牌「天星」「尖沙咀」「維港夜遊」）、鐘樓、樁柱同護舷墊（InstancedMesh）、海濱欄杆、街燈、大樹、長櫈、兩個泊位浮台同號碼牌；貨躉加咗貨櫃、駕駛室、煙囪、桅杆、甲板吊機＋吊鈎、輪胎防撞；浮標加咗浮圈、格構腳架、太陽能板、黃銅鐘。水警輪係全新模型（閃紅藍燈）。
- **程序化 PBR 貼圖**：`MeshStandardMaterial` / `MeshPhysicalMaterial` 用 canvas 生成嘅 albedo ＋ roughness／metalness ＋ Sobel normal map（船殼綠／米白漆、甲板鋼、舊木、混凝土、橡膠、黃銅、貨櫃鋼、屋瓦），配合 PMREM 環境光（日落天際）。
- **即時平面水反射**：自訂 `PlanarReflection`（半浮點 render target＋鏡像虛擬相機）將天際線、碼頭、天星小輪、貨躉全部鏡像倒入水面 shader，按菲涅爾（掠射角）混合、加波形擾動；夜航反射霓虹。反射 pass 會隱藏水／霧／雨並獨立計 draw calls。
- **EffectComposer + UnrealBloomPass**：HDR 自發光（船窗、霓虹、泊位框、光環門、水警燈、街燈）超過閾值先起光暈（黃昏閾值 1.0、夜航 0.94），天空保持清晰。
- **體積感海霧／光束**：三層遠景霧幕（貼住海平面、夜航會調暗）、兩層低空薄霧、三塊斜射神光平面；再加 `THREE.FogExp2` 同水面距離霧，陣風時更厚。
- **電影調色 + 3D 雨**：`OutputPass`（ACES Filmic）→ 自訂 ColorGrade（飽和度、暖／冷 split-tone、S 曲線、暗角、輕微顆粒）；900 條（手機 340）3D 雨絲 `LineSegments`（跟風斜、跟鏡頭）、水面雨點漣漪（每滴隨機擴散圈，大雨／夜航更密）。
- **天星小輪動態**：隨浪 bob／roll／pitch、轉彎側傾、V 形泡沫航跡、船頭浪花、煙囪薄煙、左右紅綠航行燈＋桅燈（讓路時閃）、上下層暖窗；**夜航模式**天色／天際線／水面／燈光／霧／曝光平滑過渡（`nightMix`）。
- **資源管理**：所有 v2 加嘅 RT／材質／幾何都有 `dispose()`，`resize` 會同步調整 composer、reflection 同粒子尺度，`webglcontextlost/restored` 會重建 post-processing 同反射 RT。

### Web Audio 即時合成音效（無音檔）
天星小輪低音兩聲道汽笛（138 Hz＋174 Hz saw + 69 Hz sub）、**禮讓回應笛（兩聲短鳴）**、**光環門清音（連擊越高音越高）**、**陣風呼嘯（濾波噪音掃頻）**、**水警輪警笛**、**第 1 程完成小號角**、引擎低鳴（跟車鐘同船速變頻）、海浪底噪、車鐘「鏗」、泊岸防撞「砰」、成功和弦鐘聲、撞擊破裂、浮標鐘聲、UI 輕響。第一次觸控／按鍵後解鎖，左上角可靜音。

### 技術架構
```
src/
  app/                 layout.tsx（metadata / OG / icon）、page.tsx、globals.css（Tailwind 4 + 全部 HUD/overlay 樣式）
  components/          GameShell（canvas、輸入、rAF loop、__ferry debug API）、Hud、WheelControls（舵輪＋油門桿＋鳴笛）、
                       Radar（2D canvas 雷達：雙泊位／光環門／水警輪／警示閃）、Overlays（標題 4 航線＋稱號卡／暫停／
                       第 1 程完成／泊岸結果／失敗卡）、icons
  lib/game/            types、constants（泊位幾何、光環分、連擊倍率、禮讓獎金、船長稱號表）、routes（4 條航線＋光環門＋
                       突發事件表）、physics（固定步長船隻物理）、collision（船體 vs 碼頭／分隔浮台／停泊船／浮標／貨躉／水警輪）、
                       scoring（泊岸評級＋獎金＋連擊倍率＋船長稱號）、simulation（GameSim 狀態機：leg／legResults／occupied／
                       gates／combo／gust／police／yield）、storage（localStorage：bestByRoute＋totalStars）、i18n（中／英）
  lib/scene/           textures（canvas 貼圖：天空／天際線／窗帶／泊位框／鐘面／招牌／霧／神光／泊位牌／水警塗裝）、
                       pbrTextures（程序化 PBR albedo／roughness／normal）、materials（toon + 黑邊 + PBR 材質庫）、
                       ferry（天星小輪模型）、pier（雙泊位碼頭＋鐘樓＋海濱＋泊位框＋泊位牌）、harbour（水 shader 含平面反射／
                       雨漣漪、天空、天際線、浮標、貨躉、水警輪、光環門、霧幕、3D 雨）、reflection（PlanarReflection）、
                       post（EffectComposer：RenderPass → UnrealBloomPass → OutputPass → ColorGrade）、
                       world（WebGL 渲染器、跟船鏡頭、粒子池、場景同步）、audio（Web Audio）
tests/                 Vitest 單元測試（physics 17 / collision 20 / scoring 9 / simulation 27 / upgrades 25 = 98 個）
e2e/                   Playwright E2E（boot / gameplay / motion / stability / v2）× 3 個 viewport
scripts/               shoot.mjs（docs 截圖）、shoot-live.mjs（live 驗證＋下載截圖）
```

- **船隻物理**：固定步長 120 Hz（`PHYS_DT = 1/120`），accumulator 推進；FULL 2.0 / HALF 1.13 / SLOW 0.61 / REVERSE −0.87 u/s；舵效跟船速；**側風＋水流＋陣風 drift** 每步加落位置；船身 bob／roll／pitch 同物理分開。
- **泊位幾何**：兩個泊位中心 x = ±3.05（半寬 2.6，中間 0.9 闊分隔浮台），外牆 |x| ≥ 5.65；停泊中嘅天星小輪佔據一個泊位嘅 AABB（撞到＝`occupied` 失敗）。
- **碰撞**：船體 3 個圓（−1.45 / 0 / +1.45，半徑 0.86）對碼頭大樓／海濱牆、泊位背牆、中央分隔浮台、停泊船、貨躉 AABB；浮標用點到中線線段距離；水警輪用 AABB；船頭跨界即評分。
- **效能**：共用材質／幾何、InstancedMesh（救生圈、輪胎、木條、浮標零件、樁柱）、300 泡沫＋40 煙粒子池（`Points`＋自訂 shader）、`?quality=low` 降質（dpr 1、無 antialias、反射 0.3× 上限 560 px、Bloom 0.3×、雨絲 340 條）、`webglcontextlost/restored` 處理。主 pass 約 400 draw calls／~25k 三角形，反射 pass 約 370 draw calls。
- **Next.js 15 App Router + React 19 + TypeScript 5.9 + Tailwind CSS 4 + Three.js 0.187**，全靜態 client-side 遊戲（無 server route）。
- **套用過嘅 custom-skills**：`threejs-game-skills`（AAA graphics、toon + 描邊、粒子 VFX、Web Audio）、`diorama`、`motion-design-skill`、`game-creator`。

### 測試
- **`npx tsc --noEmit`**：clean；**`eslint .`**：0 errors / 0 warnings；**`next build`**：成功（全靜態 prerender）。※ 建置請用 **Node 22.14**（Tailwind 4 嘅 ESM 需要）。
- **Vitest 單元測試：98 passed**（5 個檔）
  - `physics.test.ts`（17）：五段車鐘終端速度、滑行／倒車煞停、二次阻力、航向、左右舵、最大偏航率、低速舵效、倒車反舵、舵延遲、風流橫推、確定性。
  - `collision.test.ts`（20）：船頭位置、3 個碰撞圓、點到線段距離、圓同矩形重疊、**雙泊位槽／分隔浮台／外牆**、`berthSlotAt`、**停泊船碰撞**、泊位背牆、浮標、貨躉 AABB、盆地邊界。
  - `scoring.test.ts`（9）：Perfect／Gentle／Hard／Crash 門檻、星數、泊岸分＋時間獎金＋精準獎金、格式化。
  - `simulation.test.ts`（27）：狀態機、固定步長、車鐘、鳴笛限制、三種評級、撞欄、最佳紀錄、碼頭／浮標／貨躉／逾時失敗、貨躉循環、邊界、進度、進場狀態、hudKey、確定性、storage 清洗。
  - `upgrades.test.ts`（25）：**鳴笛令貨躉／水警輪讓路（+300／+500、每船一次、減速 25%）**、**雙泊位目標選擇／佔位／撞停泊船**、**光環門收集／連擊倍率／過期／重複唔會再計**、**陣風預警＋風向疊加＋過期**、**水警輪生成／橫過／鳴笛／碰撞**、**連泊挑戰兩程合計／星取最低／continueLeg**、**船長稱號門檻**。
- **Playwright E2E**：每個 project 37 個 test（boot 7 + gameplay 13 + motion 6 + stability 4 + v2 7）：
  - **desktop 1440×900**：**37 passed**
  - **tablet 980×1400**：**34 passed / 3 skipped**（鍵盤相關略過；2 個長 autopilot、1 個 shuttle autopilot 只跑 desktop）
  - **mobile 390×844**：**31 passed / 6 skipped**（鍵盤、3 個 autopilot 長跑、90 秒 soak 同 restart 迴圈略過）
  - 覆蓋：中文名左上位置、四張航線卡＋船長稱號卡、開始／暫停／繼續／重開／返回、靜音同語言持久化、鍵盤操作、油門桿同舵輪真實拖曳（滑鼠＋CDP 觸控）、鳴笛一次性＋冷卻、航線循環（central → wanchai → night → shuttle → central）＋重置、風流橫移、貨躉移動＋雷達、泊位框五態、gentle／hard／crash 評級卡、pier／buoy／barge／timeout 失敗卡、邊界夾取、autopilot 真物理泊岸 Perfect Kiss 3★＋localStorage 持久化＋刷新後標題卡 `★ 3`、夜航泊岸、夜航 `nightMix`、雷達即時更新、90 秒 soak 無洩漏、WebGL context loss／restore、連續切換 4 條航線 12 次（含 shuttle）無洩漏、狂按輸入、**v2：鳴笛禮讓 +300／被佔泊位撞船失敗＋空泊位泊岸／光環門連擊 ×1→×1.5／陣風預警＋陣風生效＋水警輪警示＋鳴笛 +500／連泊兩程合計分＋稱號升級＋localStorage totalStars＋返回標題顯示稱號卡／v2 render pipeline（reflection、4 passes、bloom、8 層霧、雨絲數量）＋3 viewport 無 overflow／autopilot 連泊兩程**。
- **Live 實測**（`scripts/shoot-live.mjs` 對 https://star-ferry-captain-3d.vercel.app 三個 viewport）：HTTP 200、零 console／page error、零失敗 request、橫向 overflow 0、canvas buffer == viewport、品牌左上正確、真實拖曳舵輪同油門、泊位框轉綠、4 航線卡＋稱號卡、灣仔被佔泊位、光環門 +250、鳴笛禮讓 +300、陣風預警＋陣風生效、水警輪出現、連泊 2 程、reflection／bloom／霧／雨全開。

### 截圖（headless Chromium / SwiftShader）
| 桌面 1440×900 | 手機 390×844 |
| --- | --- |
| ![桌面標題](docs/screenshots/desktop-title.png) | ![手機標題](docs/screenshots/mobile-title.png) |
| ![桌面遊玩](docs/screenshots/desktop-play.png) | ![手機遊玩](docs/screenshots/mobile-play.png) |
| ![對正泊位（綠框）](docs/screenshots/desktop-approach.png) | ![手機對正泊位](docs/screenshots/mobile-approach.png) |
| ![雙泊位：被佔 vs 目標](docs/screenshots/desktop-berths.png) | ![手機雙泊位](docs/screenshots/mobile-berths.png) |
| ![連泊挑戰第 1 程完成](docs/screenshots/desktop-shuttle.png) | ![手機連泊挑戰](docs/screenshots/mobile-shuttle.png) |
| ![泊岸結果](docs/screenshots/desktop-result.png) | ![手機泊岸結果](docs/screenshots/mobile-result.png) |
| ![夜航強風挑戰](docs/screenshots/desktop-night.png) | ![手機夜航挑戰](docs/screenshots/mobile-night.png) |

平板 980×1400：`docs/screenshots/tablet-{title,play,approach,berths,shuttle,result,night}.png`

### 本機執行
```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm run start
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .
npm test             # vitest run（98 tests）
npm run test:e2e     # playwright test（desktop / tablet / mobile，共 111 test）
node scripts/shoot.mjs        # 重新產生 docs 截圖（自己起 next start）
BASE=https://star-ferry-captain-3d.vercel.app node scripts/shoot-live.mjs   # live 驗證＋下載截圖
```
- **`/api` 冇 server route**：分數同紀錄全部留喺用家自己部機（localStorage）。
- **Deploy**：`vercel.json` 指定 `framework: nextjs`、`regions: ["hkg1"]`；push 上 `main` 會自動部署。

### 已知限制
- headless SwiftShader 只有約 2–5 fps；真機 60 fps 未實測（主 pass 約 400 draw calls、~25k 三角形，反射 pass 另外 ~370 draw calls；手機可用 `?quality=low`）。
- 分數同紀錄只存本機，冇線上排行榜／多人。
- 音效要用家第一次觸控／按鍵後先解鎖；headless 無音效裝置，只驗到無 error。
- 直向手機鏡頭會裁切左右兩側少少海面（雷達照樣睇得晒全場）；泊位同天際線完整入鏡。

### 授權
[MIT](LICENSE) © 2026 Jacky
