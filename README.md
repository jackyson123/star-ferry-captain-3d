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

![桌面遊玩畫面](docs/screenshots/desktop-play.png)

---

## 🇭🇰 中文介紹

### 玩法（一開即玩得明）
你係天星小輪嘅船長：由中環或灣仔開船，橫渡維多利亞港，**對正尖沙咀碼頭泊位**，慢慢將船頭駛到黃色欄杆（水面上嗰個發光泊位框）入面。

- **綠色泊位框**＝已經對正中線、船頭角度啱、速度夠慢 → 而家靠岸就係 **PERFECT KISS（3★）**！
- **橙／紅色泊位框**＝太快、船頭太斜或者偏離中線，水面提示會即刻話你知要點修正。
- 船頭一掂到碼頭欄杆（fender line）就會即時評分：速度、船頭角度、橫向偏差三項決定 3★～0★。
- 撞到碼頭／海濱、貨躉、紅綠浮標，或者唔夠時間 → 泊岸失敗，可以即刻「再嚟一次」。

### 三條航線
| 航線 | 特色 | 風速 | 貨躉・浮標 | 限時 |
| --- | --- | --- | --- | --- |
| 🌤 **中環 → 尖沙咀**（難度 1/3） | 風平浪靜，最啱第一次揸天星小輪 | 12 kts | 1 貨躉・2 浮標 | 02:00 |
| 🌬 **灣仔 → 尖沙咀**（難度 2/3） | 側風吹埋嚟，兩隻貨躉同三個浮標要睇路 | 30 kts | 2 貨躉・3 浮標 | 02:20 |
| 🌃 **夜航強風挑戰**（難度 3/3） | 霓虹夜維港、強烈側風同水流，三隻貨躉衝過 | 50 kts | 3 貨躉・4 浮標 | 02:40 |

### 泊岸評級與分數
| 評級 | 條件 | 星 | 泊岸分 |
| --- | --- | --- | --- |
| **PERFECT KISS · 完美靠岸** | 速度 ≤ 0.5 u/s、船頭偏差 ≤ 6°、橫向偏差 ≤ 1.6 m | ★★★ | 10,000 + 時間獎金 + 精準獎金（最多 6,500） |
| **GENTLE BUMP · 輕柔靠岸** | 速度 ≤ 1.05 u/s、角度 ≤ 13° | ★★ | 6,000 + 時間獎金 + 精準獎金（最多 1,500） |
| **HARD BUMP · 硬着陸** | 速度 ≤ 1.9 u/s、角度 ≤ 26° | ★ | 3,000 + 時間獎金 |
| **CRASH · 撞欄** | 以上全部超標 | ☆ | 0（泊岸失敗） |

- **時間獎金**：剩餘每秒 × 25 分；**精準獎金**：速度越慢、角度越直、越居中越高。
- 右上角 **SCORE** 係「潛力分」：一路倒數（泊岸分＋剩餘時間獎金），成功泊岸就鎖定為最後得分。
- **紀錄**：每條航線嘅最佳分同最高星數、靜音、語言設定會存喺瀏覽器 `localStorage`（`star-ferry-captain-3d:v1`），刷新都仲喺度。

### 操作一覽
| 動作 | 觸控 / 滑鼠 | 鍵盤 |
| --- | --- | --- |
| 轉舵 | 左右拖動舵輪（放開自動回中） | 按住 `A` / `D` 或 `←` / `→` |
| 車鐘（5 段：REVERSE・STOP・SLOW・HALF・FULL） | 撳／上下拉油門桿，或者直接撳段位 | `W` / `S` 或 `↑` / `↓` |
| 鳴笛 | 撳「鳴笛」掣 | `空白鍵` |
| 開始 / 再嚟 / 下一航線 | 畫面上嘅掣 | `Enter` / `空白鍵` |
| 暫停 | 左上 ⏸ | `Esc` / `P` |
| 重新開始 | 左上 ↺ | `R` |
| 靜音 | 左上 🔊 | `M` |
| 切換中／英 | 左上 🌐 | — |

### HUD 一覽
- **左上**：`天星小輪・泊岸王 3D` 中文名徽章（天星小輪圖示＋`STAR FERRY CAPTAIN 3D` 副標＋最佳星數），下面一排：航線切換、重置、靜音、中／英、暫停。
- **正上**：航線名、航程進度條（天星小輪小圖示跟住進度行）、剩餘時間、船速、風向＋風速（`WIND: 12 kts ↗`）。
- **右上**：SCORE 同該航線最佳星數。
- **左下**：即時 **泊岸雷達**（船頭方向、泊位框、碼頭、貨躉、浮標、掃描光束）。
- **右下**：互動 **舵輪** ＋ **5 段油門桿**（FULL / HALF / SLOW / STOP / REVERSE）＋ **鳴笛** 掣。

### 3D 場景（Three.js 卡通 cel-shading Diorama）
- **天星小輪**：綠色船身＋白色腰線、雙層船艙（上下層暖黃發光窗帶）、綠色柱廊、白色煙囪（綠色橫帶＋黑頂）、橙紅色救生水泡（InstancedMesh）、黑色防撞輪胎、前後桅杆同彩色三角旗、船頭船尾木櫈同欄杆、左右紅綠航行燈＋白色桅燈（會閃）、鐘樓式駕駛台。**隨浪輕搖（pitch／roll）＋轉彎側傾**，船尾拖出 V 形泡沫航跡、高速時船頭起浪花、煙囪一路噴薄煙。
- **尖沙咀碼頭**：兩座綠瓦四坡頂碼頭大樓（白色柱廊、暖燈窗帶、綠色屋脊同波子裝飾）、中央鐘樓（四面鐘面）、木樁樁柱＋木材防撞欄、泊位凹槽（紅色橡膠護舷墊、上船跳板）、黃黑柱標、`尖沙咀碼頭 TSIM SHA TSUI PIER`／`天星小輪 STAR FERRY · SINCE 1888` 招牌、兩側海濱欄杆、街燈、大樹、長櫈。
- **泊位框**：水面上嘅箭嘴引導框，顏色跟住 `far / ok / fast / angle / offset` 即時變（金 → 綠 → 橙 → 琥珀 → 紅）並會呼吸閃動。
- **維港**：自訂 GLSL 卡通水（三段色帶＋高光浪線＋閃爍碎光）、手繪風格天空（日落橙紫漸層＋太陽；夜航係星空＋月亮）、2048px 手繪港島天際線（IFC 二期階梯塔頂、中銀大廈 X 交叉框、中環廣場金字塔頂、會展新翼弧頂、山脊、霓虹招牌「天星小輪」「維港」「星光大道」「香港」）、貨躉（貨櫃、駕駛室、桅燈）、紅綠浮標（會閃燈）。
- **夜航模式**：天色、天際線、水面、燈光、霧色、曝光全部平滑過渡到霓虹紫夜（`nightMix`），碼頭街燈同泊位框更亮。

### Web Audio 即時合成音效（無音檔）
天星小輪低音兩聲道汽笛（138 Hz＋174 Hz saw + 69 Hz sub，低通＋震音）、引擎低鳴（跟車鐘同船速變頻）、海浪底噪（循環棕噪＋低頻 LFO 起伏）、車鐘「鏗」、泊岸防撞「砰」（跟力度）、成功和弦鐘聲（星星越多音越多）、撞擊破裂、浮標鐘聲、UI 輕響。所有音效喺第一次觸控／按鍵後解鎖（瀏覽器自動播放政策），左上角可靜音。

### 技術架構
```
src/
  app/                 layout.tsx（metadata / OG / icon）、page.tsx、globals.css（Tailwind 4 + 全部 HUD/overlay 樣式）
  components/          GameShell（canvas、輸入、rAF loop、__ferry debug API）、Hud、WheelControls（舵輪＋油門桿＋鳴笛）、
                       Radar（2D canvas 雷達）、Overlays（標題／暫停／泊岸結果／失敗卡）、icons
  lib/game/            types、constants、routes（3 條航線）、physics（固定步長船隻物理）、collision（船體 vs 碼頭／浮標／貨躉）、
                       scoring（泊岸評級＋分數＋格式化）、simulation（GameSim 狀態機）、storage（localStorage）、i18n（中／英）
  lib/scene/           textures（canvas 貼圖：天空／天際線／窗帶／泊位框／鐘面／招牌）、materials（toon + 黑邊材質庫）、
                       ferry（天星小輪模型）、pier（尖沙咀碼頭＋海濱＋泊位框）、harbour（水 shader、天空、天際線、浮標、貨躉）、
                       world（WebGL 渲染器、跟船鏡頭、粒子池、場景同步）、audio（Web Audio）
tests/                 Vitest 單元測試（physics / collision / scoring / simulation）68 個
e2e/                   Playwright E2E（boot / gameplay / motion / stability）× 3 個 viewport
scripts/               shoot.mjs（docs 截圖）、shoot-live.mjs（live 驗證＋下載截圖）
```

- **船隻物理**：固定步長 120 Hz（`PHYS_DT = 1/120`），每 frame 用 accumulator 推進；`forward = (sin h, cos h)`，`額定速度 FULL 2.0 / HALF 1.13 / SLOW 0.61 / REVERSE −0.87 u/s`（線性＋二次水阻）；舵效跟船速（最低 34% 舵效，慢速都轉得）；倒車反舵；**側風＋水流 drift** 每步加落位置；每 frame 將船嘅位置／航向寫入 Three.js group，船身 bob／roll／pitch 同真物理分開（唔影響碰撞）。
- **碰撞**：船體用 3 個圓（沿中線 −1.45 / 0 / +1.45，半徑 0.86）同碼頭大樓／海濱牆、泊位背牆、貨躉 AABB 做測試；浮標用「點到船體中線線段距離」；船頭跨界（fender line）即評分；離航道會被夾返入盆地。
- **效能**：共用材質／幾何、救生水泡同輪胎用 `InstancedMesh`、300 粒泡沫＋40 粒煙粒子池（`Points` + 自訂 shader，世界單位大細）、`?quality=low` 降質（dpr 1、無 antialias）、`webglcontextlost/restored` 處理。冇 `toLocaleString`，SSR HTML 100% 確定。
- **Next.js 15 App Router + React 19 + TypeScript 5.9 + Tailwind CSS 4 + Three.js 0.187**，全靜態 client-side 遊戲（無 server route）。
- **套用過嘅 custom-skills**：`threejs-game-skills`（AAA graphics：形 → 材質 → 燈光、toon + 描邊、粒子 VFX、Web Audio）、`diorama`（維港小場景層次＋暖燈夜景）、`motion-design-skill`（彈入、脈衝、泊岸星級 pop、Fever 式提示節奏）、`game-creator`（每 frame 同步、粒子池、QA）。

### 測試
- **`npx tsc --noEmit`**：clean；**`eslint .`**：0 errors / 0 warnings；**`next build`**：成功（首頁 183 kB、First Load JS 285 kB、全靜態 prerender）。※ 建置請用 **Node 22.14**（Tailwind 4 嘅 ESM 需要；Node 22.11 會報錯）。
- **Vitest 單元測試：68 passed**（4 個檔）
  - `physics.test.ts`（14）：五段車鐘終端速度、滑行／倒車煞停、二次阻力公式、航向＝前進方向、左右舵、最大偏航率同角度 wrap、低速舵效較弱、倒車反舵、舵跟隨延遲、風流橫推唔改航向、確定性。
  - `collision.test.ts`（15）：船頭位置、3 個碰撞圓、點到線段距離、圓同矩形重疊、泊位槽內唔撞牆、碼頭／海濱撞牆、凹槽背牆、浮標、貨躉 AABB、盆地邊界夾取。
  - `scoring.test.ts`（9）：Perfect／Gentle／Hard／Crash 門檻（邊界含等號）、星數、泊岸分＋時間獎金＋精準獎金公式、時間越多分越高、格式化（千分位、mm:ss、風向箭嘴角度）。
  - `simulation.test.ts`（30）：狀態機（title／playing／paused／docked／failed）、固定步長、車鐘同鳴笛限制、三種泊岸評級、撞欄、最佳紀錄保留、碼頭／浮標／貨躉／逾時失敗、貨躉移動同循環、邊界夾取、進度、進場狀態、hudKey、確定性、storage 清洗。
- **Playwright E2E**（逐個 spec × viewport 跑，全部綠燈）：
  - **desktop 1440×900**：29 passed（boot 7 + gameplay 12 + motion 6 + stability 4）
  - **tablet 980×1400**：27 passed（boot 7 + gameplay 10 + motion 6 + stability 4）
  - **mobile 390×844**：24 passed / 5 skipped（鍵盤、兩個 autopilot 長跑、mobile 略過嘅 soak／restart 迴圈）
  - 覆蓋：中文名左上位置、三張航線卡、開始／暫停／繼續／重開／返回、靜音同語言持久化、鍵盤完整操作、**車鐘掣點擊＋油門桿拖曳（滑鼠同真實 CDP 觸控）帶動前進／滑行／倒車**、**舵輪拖曳（滑鼠＋觸控）令航向轉向、放開回中**、鳴笛一次性＋冷卻、航線循環＋重置、**風流真實令靜船橫移**、貨躉移動同雷達資料、**泊位框顏色五態（far/ok/fast/angle/offset）**、gentle／hard／crash 評級卡、pier／buoy／barge／timeout 失敗卡、邊界夾取、**autopilot 由起點真物理泊岸攞 Perfect Kiss 3★＋localStorage 持久化＋刷新後標題卡顯示最佳 `★ 3`**、夜航航線泊岸、夜航 `nightMix` 過渡、雷達即時更新、90 秒模擬 soak 無洩漏（geometries／textures／sceneChildren 不變）、WebGL context loss／restore、連續切換 9 次唔洩漏、狂按輸入唔爆。
- **Live 實測**（`scripts/shoot-live.mjs` 對 https://star-ferry-captain-3d.vercel.app 三個 viewport）：HTTP 200、零 console／page error、零失敗 request、橫向 overflow 0、canvas buffer == viewport、品牌左上正確、真實拖曳舵輪同油門、泊岸框轉色。

### 截圖（headless Chromium / SwiftShader）
| 桌面 1440×900 | 手機 390×844 |
| --- | --- |
| ![桌面標題](docs/screenshots/desktop-title.png) | ![手機標題](docs/screenshots/mobile-title.png) |
| ![桌面遊玩](docs/screenshots/desktop-play.png) | ![手機遊玩](docs/screenshots/mobile-play.png) |
| ![對正泊位（綠框）](docs/screenshots/desktop-approach.png) | ![手機對正泊位](docs/screenshots/mobile-approach.png) |
| ![泊岸結果](docs/screenshots/desktop-result.png) | ![手機泊岸結果](docs/screenshots/mobile-result.png) |
| ![夜航強風挑戰](docs/screenshots/desktop-night.png) | ![手機夜航挑戰](docs/screenshots/mobile-night.png) |

平板 980×1400：`docs/screenshots/tablet-{title,play,approach,result,night}.png`

### 本機執行
```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm run start
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .
npm test             # vitest run（68 tests）
npm run test:e2e     # playwright test（desktop / tablet / mobile）
node scripts/shoot.mjs        # 重新產生 docs 截圖（自己起 next start）
```
- **`/api` 冇 server route**：分數同紀錄全部留喺用家自己部機（localStorage）。
- **Deploy**：`vercel.json` 指定 `framework: nextjs`、`regions: ["hkg1"]`。

### 已知限制
- headless SwiftShader 只有幾 fps；真機 60 fps 未實測（桌面約 250–350 draw calls、~18k 三角形；手機更低）。
- 分數同紀錄只存本機，冇線上排行榜／多人。
- 音效要用家第一次觸控／按鍵後先解鎖；headless 無音效裝置，只驗到無 error。
- 直向手機鏡頭會裁切左右兩側少少海面（雷達照樣睇得晒全場）；泊位同天際線完整入鏡。

### 授權
[MIT](LICENSE) © 2026 Jacky
