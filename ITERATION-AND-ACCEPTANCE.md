# 心動頻率 v2.1 開發與驗收

## 瀏覽器即時 AI

[選擇模型](evidence/v2.1/quality/options.png) · [禮物記憶](evidence/v2.1/quality/turn-5.png) · [跨話題記憶](evidence/v2.1/pet/turn-5.png) · [測試方法與免費額度](FREE-AI.md)

現在可在支援 WebGPU 的裝置直接載入模型。遊戲檢查每段話的說話者，保留原始對話順序。模型重複先前的追問時，保留本輪新內容，刪掉重複句。若角色又離題，會檢查玩家的提醒並標記校正來源。合成測試各局詳見以下紀錄。

- 陳宇哲的[面試與傾聽](evidence/v2.1/listen/turns.json)
- 林子翔的[咖啡店與改口](evidence/v2.1/cafe/turns.json)
- 許芷晴的[市集與價格](evidence/v2.1/replay/turns.json)，另比較[4B](evidence/v2.1/quality/turns.json)和[2B](evidence/v2.1/small/turns.json)對收禮人的記憶
- 沈若曦的[寵物名字與換話題](evidence/v2.1/pet/turns.json)

## v2.0 規則練習的修正紀錄

## 角色為什麼會一直換話題？

舊版規則會挑選下一句還沒說過的興趣資料。玩家還在說市集和價格，角色就可能說到電影或甜點。第四回合也可能硬插入休息情境。當不清楚玩家意思時，同一角色只有一句困惑回覆。

新版先辨認玩家的問題、目前主題和最近的分享。玩家提到「太貴」時可以延續先前的市集話題。若說「怎麼突然說到電影」，會回頭處理誤解。明確要求「換聊電影」才換題。移除固定回合的休息回覆，並檢查當局已說過的句子。提醒角色偏題的內容分為 0，避免把提到電影當作聊到對方興趣。

| 對照 | 第三回合 | 第八回合 | 逐句記錄 |
|---|---|---|---|
| 原版 | [偏題](evidence/v2.0/before-turn-3.png) | [反覆同一句](evidence/v2.0/before-turn-8.png) | [資料](evidence/v2.0/before-dialogue.json) |
| 修正版 | [接回市集](evidence/v2.0/after-turn-3.png) | [針對不同提醒回應](evidence/v2.0/after-turn-8.png) | [資料](evidence/v2.0/after-dialogue.json) |

以改寫過的虛構輸入在 Chrome 的 390 × 844 手機視窗重播。舊版最後四次逐字相同，修正版八回合沒有重複。另將十二種訊息分別對四人連續送出十二次，檢查 48 局的回覆是否重複。這些測試只能代表已驗證的情境，仍可能聽錯新詞、反諷和複雜的語意。

## 驗證範圍

- 24 個單元與整合測試，包含語境修復、計分、界線、事件、時間及錯誤處理。通過型別檢查與程式建置。
- 修正版公開規則版以四個新的瀏覽器工作階段試玩，關閉速度加分，四人各得 84、81、83、85 分。重玩分數皆回到 35。第一次上線驗證的環境是 Sites，[通關紀錄](evidence/v2.0/sites-games.txt) 和[八回合測試](evidence/v2.0/sites-dialogue.txt) 可核對。
- 舊版展示檔曾沿用離線的安全政策，會擋住託管平台載入自有檔案。託管版本已允許同來源的必要資源，另測瀏覽器錯誤與跨站請求。
- [四十種姿勢及表情](evidence/v2.0/animation.json) 以瀏覽器逐幀取樣。每種表情的臉部和身體都有變化。
- [本機 AI 路線](evidence/v2.0/local-runs.json) 與 [記憶追問](evidence/v2.0/memory-http.json) 使用 Qwen3，和公開規則版分開測試。分數只用來檢查通關與計分，沒有進行大規模使用者研究。
