# HTTP Tool Bridge Contract

UI 在 `HTTP Tool Bridge` 模式下會呼叫以下端點。

## 啟動方式

在專案根目錄執行：

```bash
g++ -std=c++17 src/backend_bridge.cpp src/api.cpp src/gamerule.cpp src/blocks.cpp -o blockblast_backend.exe
node ui/server.js
```

建議改用（可先清理舊行程再啟動，避免堆積）：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\restart-server.ps1
```

啟動後：
- API Base: `http://localhost:8080/api`

`ui/server.js` 會啟動並長駐呼叫 `blockblast_backend.exe`，所有 `/api/*` 請求都會轉發到 C++ 核心。

## Base URL

例如：`http://localhost:8080/api`

## 1) 取得狀態

- Method: `GET`
- Path: `/state`
- Response JSON:

```json
{
  "board": [[0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0]],
  "choices": [
    {"name": "Line4_R2", "cells": [[0,0],[1,0],[2,0],[3,0]]},
    {"name": "Dot_R0", "cells": [[0,0]]},
    {"name": "L3_R1", "cells": [[0,0],[1,0],[1,1]]}
  ],
  "score": 0,
  "gameOver": false
}
```

## 2) 重新開始遊戲

- Method: `POST`
- Path: `/new-turn`
- Body: `{}`
- 行為: 清空整個 8x8 棋盤、分數歸零、重新產生 3 個方塊。
- Response: 同 `/state`

## 3) 放置方塊

- Method: `POST`
- Path: `/place`
- Body JSON:

```json
{
  "choiceIndex": 1,
  "x": 3,
  "y": 4
}
```

- Response: 同 `/state`
- 錯誤建議: 回傳 `4xx` + 文字訊息（UI 會直接顯示）

## 備註

- `choiceIndex` 是 1 到 3。
- 旋轉由系統在出塊時隨機決定，玩家端不傳旋轉參數。
- `board` 固定是 8x8，`0` 代表空格，`>0` 代表已放置方塊的 ID（同一塊的所有格子會是同一個 ID）。
