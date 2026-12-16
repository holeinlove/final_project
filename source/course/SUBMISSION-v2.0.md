# 心動頻率｜線上聊天模擬攻略傳

## 一、網站連結

[線上遊戲](https://holeinlove.github.io/final_project/) · [程式原始碼](https://github.com/holeinlove/final_project) · [下載中心](https://holeinlove.github.io/final_project/downloads.html) · [角色劇場](https://holeinlove.github.io/final_project/#studio)

## 二、網站介面截圖

[遊戲首頁](evidence/v2.0/web-home.png) · [手機版](evidence/v2.0/web-mobile-home.png) · [聊天](evidence/v2.0/web-chat-1.png) · [角色劇場](evidence/v2.0/web-studio.png) · [通關回顧](evidence/v2.0/web-win-0.png)

## 三、規格說明

這款遊戲讓想練習開場和接話的成年人，從一則生活動態開始對話。四位角色有不同的職業、喜好及相處方式。每局最多十二回合，可以在結算時回看原話、分數、改寫建議及六個面向的表現。練習目標包含聆聽、表達自己、辨識情境和尊重界線。

## 四、生成式 AI 與調整過程

[生成實驗回放](Heartline-conversation.html) · [規格書](Heartline-spec.md) · [開發與測試](ITERATION-AND-ACCEPTANCE.md)

網頁 v2.2 預設以 Gemini 3.5 Flash-Lite 對話，另有三個 Gemini 候選和 GLM-4.7-Flash 備援。[更正記憶的實測畫面](evidence/v2.2/pet/turn-5.png)。本機 Qwen3 提供對話、情緒與行為標記，由程式驗證並計分。網頁 v2.1 另可選用 WebLLM，在瀏覽器執行 Qwen3.5 即時回覆。另保留規則練習，供無 WebGPU 或離線時使用。[免費模型比較與方法](FREE-AI.md)及[實際畫面](evidence/v2.1/quality/turn-5.png)可查驗。生成圖像用於場景與角色參考，可動角色由分層向量圖組成。困難包括模型記錯玩家行程、角色轉換話題過快或反覆重說同一句。修正後以對照組、跨角色與瀏覽器實測驗證。

此頁供閱讀及試玩。正式繳交資料另以課程規定的 PDF 和影片連結提供。
