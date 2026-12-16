# 心動頻率 Heartline

[線上遊玩](https://holeinlove.github.io/final_project/) · [角色劇場](https://holeinlove.github.io/final_project/#studio) · [下載中心](https://holeinlove.github.io/final_project/downloads.html) · [對話與生成紀錄](https://holeinlove.github.io/final_project/Heartline-conversation.html)

![心動頻率首頁](evidence/v2.0/web-home.png)

這是一款以台灣生活為背景的繁體中文聊天練習遊戲。觀察對方的生活動態，自由輸入訊息，從角色的表情及回覆練習分享自己與尊重對方的界線。結算能逐句查看評分依據和改寫建議。角色皆為虛構成年人，請用虛構資料。遊戲分數無法代表真人的喜好或同意。

### 怎麼玩

1. 用瀏覽器開啟首頁，選「開始遊戲」，輸入暱稱並確認已成年。
2. 翻閱四位角色的照片和生活動態。可以換下一位，也能直接開始聊天。
3. 從 35 分出發，在 12 回合或 10 分鐘玩家作答時間內取得 80 分。限時事件可選 30 秒、60 秒或關閉。
4. 結束後查看逐句回顧、六維能力和建議，下載當局 JSON 或重玩。重新整理會清掉這一局。

### 版本差異

- 公開網頁在瀏覽器內執行情境規則。雙擊 [Heartline.html](Heartline.html) 也能在離線時遊玩。四位角色各有十種情緒及對應的手勢、表情和姿勢。
- 本機 AI 版採用 Nuxt、Vue、TypeScript、Nitro、llama.cpp 和 Qwen3-4B-Instruct-2507。對話生成、計分和表情處理分開驗證。模型及執行環境不放在 Git 儲存庫。
- [對話紀錄](Heartline-conversation.html) 是虛構案例的真實模型測試回放。沒有上傳玩家的原始錄影或私人聊天。

### 在本機開發與啟動

在 `source` 目錄使用 Node.js 22.14 以上與 pnpm。

```powershell
pnpm install --frozen-lockfile --ignore-scripts
pnpm exec nuxt prepare
pnpm test
pnpm run verify
pnpm dev
```

無模型也能進入示範模式。如要在 Windows 用本機 AI，請在 `%LOCALAPPDATA%\ChatDatingStudio\runtime` 放置 [Qwen3-4B-Instruct-2507-Q5_K_M.gguf](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF)，在子目錄 `llama` 放入 [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b13335) 的 llama-server.exe 和相應 DLL。先完成上方的 verify，再雙擊 `Start-Heartline.cmd`。使用 `Stop-Heartline.cmd` 停止這份程式啟動的服務。已有推論伺服器時，可參考 .env.example 設定後端環境變數。請勿將憑證提交到版本庫。

[規格書](Heartline-spec.md) · [驗收紀錄](ITERATION-AND-ACCEPTANCE.md) · [離線使用說明](PORTABLE-README.md) · [作業摘要](SUBMISSION-v2.0.md)

### AI 協作範圍

ChatGPT 協助整理發想和規格，Codex 協作設計與實作、測試及撰寫文件。圖片生成工具產生角色參考、生活圖和背景，遊戲中的人物另以分層 SVG 實作。可查看 [角色提示詞](assets/prompt.txt)、[場景提示詞](assets/scenes-prompt.txt)、[動態圖提示詞](assets/posts-prompt.txt) 和 [對話實驗](Heartline-conversation.html)。目前遊戲用於練習，語意判斷和改寫建議都可能出錯。
