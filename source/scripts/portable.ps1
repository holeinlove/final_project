$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $project 'release'
$pkg = Join-Path $project '.data\Heartline-Windows'
New-Item -ItemType Directory -Force -Path $pkg, "$pkg\scripts", "$pkg\release" | Out-Null
Copy-Item -LiteralPath "$project\scripts\start.cjs" -Destination "$pkg\scripts" -Force
Copy-Item -LiteralPath "$dist\heartline.tgz","$dist\heartline.tgz.sha256","$project\public\Noto-LICENSE.txt" -Destination "$pkg\release" -Force
Copy-Item -LiteralPath "$project\node_modules\@fontsource-variable\nunito\LICENSE" -Destination "$pkg\release\Nunito-LICENSE.txt" -Force
Copy-Item -LiteralPath "$dist\Heartline-Offline.html","$project\Start-Demo.cmd","$project\Start-Heartline.cmd","$project\Stop-Heartline.cmd" -Destination $pkg -Force
@"
Heartline 心動頻率｜線上聊天模擬攻略傳

只想遊玩或看動畫
  請先解壓縮，雙擊 Heartline-Offline.html。使用最新版 Chrome 或 Edge。
  不需安裝 Node、帳號、API 金鑰或上網。這個版本使用預設規則對話。
  進入「角色劇場」即可切換四位角色、十種情緒和慢放。

已準備本機 AI 的電腦
  Windows 10/11 內建 tar，Node 22.14 以上。雙擊 Start-Heartline.cmd。
  首次開局先等模型載入。程式會開啟 http://127.0.0.1:4173/
  如未連接模型，可雙擊 Start-Demo.cmd，在 4174 埠開啟規則示範。
  遊玩期間請保留啟動視窗，結束後雙擊 Stop-Heartline.cmd。
  此壓縮檔不包含 Node、llama.cpp 或大型模型。安裝方式見完整原始碼的 README.md。

適合成年人使用，請以虛構資料練習。分數只適用於這一局，
不能推斷真實人物的心意，或取代對方的明確同意。
"@ | Set-Content -LiteralPath "$pkg\開始遊玩.txt" -Encoding utf8
Compress-Archive -Path "$pkg\*" -DestinationPath "$dist\Heartline-Windows.zip" -Force
(Get-Item "$dist\Heartline-Windows.zip").Length
