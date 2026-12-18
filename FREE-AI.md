# 心動頻率如何選擇免費 AI

查核日期為 2026 年 12 月 17 日。這裡把「模型能不能把話接下去」、「學生能否免費使用」和「整班能不能同時試玩」分開檢查。模型與平台是兩件事，同一個模型在不同平台可能有不同額度、資料政策和延遲。

## 實際遊戲

年滿 18 歲可在 [遊戲首頁](https://holeinlove.github.io/final_project/) 選「即時 AI 聊天」，閱讀資料說明後按「同意並繼續」。不需登入或下載模型。希望離線遊玩，可選「規則練習」。

### v2.3 雲端模式

目前預設為 **Gemini 3.5 Flash-Lite**。遇到服務忙碌、額度不足或無法處理的模型 ID，依序切換至 **Gemini 3.8 Flash → Gemini 4 Hydrogen → Gemini 3.6 Flash → Z.ai GLM-4.7-Flash**，跳過仍在冷卻的模型。也可以單選 GLM。對話上方會顯示實際模型，若程式修正對白，會另行標示來源。

- 伺服器傳送角色設定和最近 15 則對話，包含這次輸入。NPC 同輪分段的氣泡合併成一則模型訊息。模型產生對白和表情，計分、時間、手勢與結算由程式處理。換模型時保留同一份上下文。
- 每次送出正常只呼叫一個模型。自動模式有備援時，第一個 Gemini 模型等 9.5 秒仍無內容就換下一個。後續 Gemini 候選有備援時等待 6.5 秒。若 Google 連續回報服務不可用或逾時，優先試可用的 GLM。收到內容後，每一段新文字都重設 20 秒的閒置計時，整輪生成最多 60 秒。若模型拒絕受理，會跳到下一個候選模型，每個模型最多一次。若模型輸出損壞或連線異常，最多再嘗試一次生成。遇到內容阻擋即停止。全部不可用時會暫停計時，同一則訊息最多手動重試一次。
- 每句依字數顯示 0.8 到 2 秒的輸入提示，播放期間不佔用玩家時間。記憶校對、界線保護及更正需要完整回覆才顯示。若回覆中斷，先撤回尚未確認的氣泡，按「重試」沿用同一則訊息。若伺服器已完成本回合，會直接送回同一份結果。
- 伺服器以加密回合狀態避免重複請求與計分。每局 45 分鐘後失效，後端會在開新局時清除過期資料。網站端上限為全站每分鐘 90 次、每天 2,400 次模型請求，每分頁 10 分鐘 60 次送出。這些只是遊戲的保護上限，實際用量還取決於 [Google 專案額度](https://ai.google.dev/gemini-api/docs/rate-limits) 及 [Z.ai 服務狀態](https://docs.z.ai/api-reference/api-code)。沒有保證的天數、同時人數或局數。
- 只用虛構內容。暱稱、職業、個性與配對偏好不送到遊戲後端。雲端對話與所選興趣可經伺服器送往服務商。依 [Google 免費服務條款](https://ai.google.dev/gemini-api/terms)，輸入和輸出可能用於改善產品。只在[支援區域](https://ai.google.dev/gemini-api/docs/available-regions)使用，英國、瑞士與歐洲經濟區請改用裝置 AI。

#### 真實瀏覽器試玩

[逐輪瀏覽四組實測和遊戲截圖](https://holeinlove.github.io/final_project/Heartline-cloud.html)。資料都來自測試腳本的虛構角色和輸入。

| 情境 | 實測 | 截圖和虛構測試資料 |
| --- | --- | --- |
| 桌機，許芷晴共 8 輪 | 玩家問價格與原因，接著提到禮物，第五輪角色仍記得對象和物品 | [答對妹妹與藍色圍巾](evidence/v2.2/gemini/turn-5.png) · [逐句紀錄](evidence/v2.2/gemini/turns.json) |
| 手機尺寸，沈若曦共 6 輪 | 玩家改口貓名並轉聊二手書店，第五輪角色使用更正後的名字 | [模型選擇](evidence/v2.2/pet/options.png) · [答對海苔](evidence/v2.2/pet/turn-5.png) · [逐句紀錄](evidence/v2.2/pet/turns.json) |
| 手機尺寸，林子翔共 5 輪 | 玩家從夜拍聊到貓咪並表示不需要建議，角色停止攝影教學，也想像了未提過的眼神 | [遊戲畫面](evidence/v2.2/camera/turn-5.png) · [逐句紀錄](evidence/v2.2/camera/turns.json) |
| 手機尺寸，單選 GLM | 角色回應在海邊散步的喜好並分享自己的偏好，這輪從送出到畫面完成約 11.6 秒 | [遊戲畫面](evidence/v2.2/glm-verified/turn-1.png) · [記錄](evidence/v2.2/glm-verified/turns.json) |

前兩局使用測試暱稱與虛構資料，在 Chrome 以正式雲端服務完成，模型紀錄為 Gemini 3.5 Flash-Lite。截圖保留遊戲介面、玩家輸入及最終顯示的內容。這 14 輪是功能測試，無法證明所有回答都正確。例如角色有時會主動給建議或想像沒有提到的外表。測試過程也遇過 Google 503 和 Z.ai 429，免費服務可能暫時沒有容量。Z.ai 的 1305 代表服務暫時過載。同一時段其他請求可能逾時。GLM 成功的案例是手動選擇，備援順序另用可重現的模擬測試驗證。

#### 伺服器及版本管理

GitHub Pages 只提供前端。原站以環境變數 HEARTLINE_CLOUD=1 執行 node scripts/web.mjs，再由 scripts/cloud/build.mjs 打包獨立 Worker，使用 D1 保存暫時計數和加密收據。私密設定只存在主機。自行架設時需改為自己的網站來源、伺服器網址及資料庫，並設定長度至少 40 的隨機 SESSION_SECRET。依本專案的命名，ZAI_API_KEY 專供 Google，chat_API 專供 Z.ai，兩者不可對調。請勿把金鑰放到靜態頁面、測試記錄或版本庫。Google 使用 [OpenAI 相容端點](https://ai.google.dev/gemini-api/docs/openai)，不會連到 OpenAI 的付費模型。

```dotenv
GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODELS=gemini-3.8-flash,gemini-4-hydrogen,gemini-3.6-flash
```

### 在玩家裝置執行

瀏覽器使用 [WebLLM 的 Chat Completions API](https://webllm.mlc.ai/docs/user/basic_usage.html) 執行量化版 [Qwen3.5 4B](https://huggingface.co/mlc-ai/Qwen3.5-4B-q4f16_1-MLC) 或 [Qwen3.5 2B](https://huggingface.co/mlc-ai/Qwen3.5-2B-q4f16_1-MLC)。選擇後才會從 Hugging Face 和 GitHub 讀取推論資源。這種方式不需要 API 金鑰、玩家帳號或推論費。聊天文字在玩家的瀏覽器處理。模型檔由瀏覽器自行快取，換裝置或清除網站資料可能要重新下載。

- 4B 是裝置 AI 的高品質選項，首次約 2.4 GB。建議使用有 5 GB 可用顯示記憶體的電腦。
- 2B 首次約 1.1 GB，適合想先試短對話的玩家。小模型容易混淆人物和物品，仍可能出現答非所問。
- 兩者都需要支援 WebGPU 與 shader-f16 的瀏覽器、足夠空間和顯示記憶體。學校管控的電腦、手機或停用硬體加速的環境可能無法載入。開始下載前可查看檔案大小，載入中可隨時取消。
- 遊戲保留本局的雙方發言，長訊息會節錄。針對已說過的家人、物品及寵物名字，會核對明確的話語和更正。重來後不帶入上一局的記憶。AI 生成表情與文字，程式驗證資料、套用動畫和計分。對話修正、界線保護與記憶校對有各自的來源標示。
- 若推論失敗，會暫停計時、保留待送出的句子。玩家可重試一次或主動結束。遊戲不會將玩家的瀏覽器對話自動轉送到其他模型服務。

## 雲端 API 比較

以下各平台均須由開發者自行開通服務。免費額度可能調整，請以各平台主控台為準。目前網站已接入 Google 與 Z.ai，其餘列為比較用的候選方案，玩家無需申請金鑰。

| 路徑 | 適用情境 | 重要限制 |
| --- | --- | --- |
| [OpenRouter 固定 GLM-5.3 免費版](https://openrouter.ai/z-ai/glm-5.3:free) | 適合一對一測試接話、角色一致性及短句追問 | [未購買額度的免費變體上限](https://openrouter.ai/collections/free-models)為每分鐘 20 次、每天 50 次，失敗也計入。每天至多約 4 局完整 12 輪。避免使用會隨機換模型的 [Free Router](https://openrouter.ai/openrouter/free)。 |
| [Z.ai GLM-4.7-Flash](https://docs.z.ai/guides/overview/pricing) | 輸入與輸出價格均列為免費，適合以零費用為首要條件的實驗 | [需申請 API 金鑰](https://docs.z.ai/guides/overview/quick-start)，仍受帳戶及平台限制。4.7-Flash、4.7-FlashX 和 5.3 是不同型號，不能借用其他型號的分數。 |
| [Groq Qwen3.8-27B 或 GPT-OSS-120B](https://console.groq.com/docs/rate-limits) | 有後端可保護金鑰、單班小量試玩 | 文件免費方案各列每分鐘 10 次、每天 100 次、每分鐘 8,000 tokens、每天 200,000 tokens。實際先觸及的上限生效。純計次最多約 8 局。須確認所用組織為免費方案。[資料保留說明](https://console.groq.com/docs/your-data) |
| [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/pricing) | Google AI Studio 已開放免費層的成人實驗 | [額度依專案而定](https://ai.google.dev/gemini-api/docs/rate-limits)。[服務條款](https://ai.google.dev/gemini-api/terms)對年齡與未付費服務的資料用途有限制，不宜輸入私人交友內容。 |
| [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) | 已有 Cloudflare Workers 免費方案與部署權限 | 每日免費 10,000 Neurons，實際輪數取決於模型和用量。需另外部署後端。 |

第三方 [AI Roleplay Bench](https://airoleplaybench.com/) 中，Robustness 測試短答、離題後的延續與細節回憶，查核時 GLM-5.3 得 85.8、Gemma-4-31B-it 得 70.0、Qwen3.8-27B 得 66.7。該項目和本遊戲遇到的情境接近，但評測情境、提示詞與語言有差異。這些數字只用於排定試驗優先順序，無法作為台灣繁中實際遊戲的成績。另參考 [Arena 中文評測](https://arena.ai/leaderboard/chat/text/chinese) 和 [多輪聊天評測](https://arena.ai/leaderboard/chat/text/multi-turn)。

## v2.1 裝置模型測試

測試用虛構玩家資料。先聊市集和價格，接著提到買了藍色圍巾要送妹妹，兩輪後詢問收禮人與禮物，再改聊坐過站。另一組測試先把小貓的名字從海鹽改成海苔，談完二手書店之後再追問。第三組模擬玩家指出跑題及對話重複。

開發時 4B 有一次完整回答了收禮人、物品和顏色，2B 在相同情境將圍巾說成禮卡。這個反例促使我們補上來源核對及修正標示。角色的語氣、生成長度仍有隨機性，一次答對不保證下次都對。

另以虛構句子試打了 [Pollinations 匿名模型](https://text.pollinations.ai/models)，取得模型無效及免費額度限制回應。[OVHcloud 公開文件](https://docs.ovhcloud.com/en/guides/public-cloud/ai-machine-learning/ai-endpoints-capabilities)列出每個 IP 每個模型每分鐘 2 次匿名請求，本次有一個模型回覆成功，但回傳年度剩餘額度為 0。這兩條路徑未用於公開遊戲。沒有拿玩家對話去測試這些服務。

### 在測試電腦重跑

1. 在 source 中安裝依賴，執行 `pnpm exec nuxt prepare`、`pnpm test`、`node scripts/web.mjs`。
2. 以本機靜態網站提供 `.data/static`。例如在同目錄執行 `python -m http.server 4279 --bind 127.0.0.1 --directory .data/static`。
3. 安裝 Chrome，執行 `node tests/web-ai.mjs`。會以獨立的測試瀏覽器設定檔載入 4B 模型，預設需要約 2.4 GB 流量。設定 TEST_DEVICE 為 small 可測試 2B。這兩個測試須依序執行。
4. 原始碼中的 `tests/dialogue.test.ts` 測試分數、回合、對話順序、人物更正、記憶和錯誤處理，無須模型或金鑰。
