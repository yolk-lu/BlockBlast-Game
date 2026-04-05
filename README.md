# BlockBlast_Game

8x8 BlockBlast 小遊戲專案，核心規則由 C++ 實作，並提供：

- CLI 版本（`main.cpp`）
- Web UI + HTTP Bridge（`ui/server.js` + `blockblast_backend.exe`）
- 前端兩種入口：Legacy 版與 ESM 版

## 特色

- 8x8 棋盤
- 每回合 3 個方塊（系統隨機旋轉）
- 可拖曳或手動輸入座標放置
- 行/列消除機制與分數計算
- Game Over 判定
- Restart（完整重開：清盤 + 分數歸零 + 重新出塊）

## 專案結構

```text
BlockBlast_Game/
├─ main.cpp
├─ src/
│  ├─ blocks.h / blocks.cpp
│  ├─ gamerule.h / gamerule.cpp
│  ├─ api.h / api.cpp
│  └─ backend_bridge.cpp
├─ ui/
│  ├─ server.js
│  ├─ app.js
│  ├─ app.esm.js
│  ├─ index.html
│  ├─ index.esm.html
│  ├─ adapters/
│  ├─ adapters-esm/
│  └─ API_CONTRACT.md
└─ scripts/
   └─ restart-server.ps1
```

## 環境需求

- Windows（目前流程以 PowerShell 與 `*.exe` 輸出為主）
- `g++`（支援 C++17）
- Node.js（執行 `ui/server.js`）

## 快速啟動（推薦）

在專案根目錄執行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\restart-server.ps1
```

腳本會：

1. 清掉舊的 server / backend 行程
2. 重新編譯 `blockblast_backend.exe`
3. 啟動 `ui/server.js`
4. 做健康檢查（`/api/state`）

啟動成功後：

- GUI: http://localhost:8080/
- ESM GUI: http://localhost:8080/index.esm.html
- API Base: http://localhost:8080/api

## 手動啟動

### 1) 編譯 C++ backend

```bash
g++ -std=c++17 src/backend_bridge.cpp src/api.cpp src/gamerule.cpp src/blocks.cpp -o blockblast_backend.exe
```

### 2) 啟動 UI + HTTP bridge

```bash
node ui/server.js
```

## CLI 版本（可選）

若要玩 CLI（不透過網頁）：

```bash
g++ -std=c++17 main.cpp src/api.cpp src/gamerule.cpp src/blocks.cpp -o blockblast.exe
./blockblast.exe
```

CLI 指令格式：

```text
方塊編號 x y
例如: 2 3 4
```

## 遊戲規則摘要

- 每次提供 3 個方塊
- 放完 3 塊前不刷新該回合的顏色
- 方塊放置失敗會回報錯誤
- 當目前可用方塊都無法再放置時 -> `gameOver = true`
- `POST /api/new-turn` 目前語意為「重新開始整局」

## HTTP API

詳細請看：

- `ui/API_CONTRACT.md`

主要端點：

- `GET /api/state`
- `POST /api/place`
- `POST /api/new-turn`（Restart）

## 前端模式

在 UI 的 Adapter Mode 可切換：

- `HTTP Tool Bridge`：走 C++ backend（正式 demo 建議）
- `Local (JS Engine)`：純前端邏輯（方便前端單獨除錯）

## 常見問題

### 1) `Permission denied` 無法覆蓋 `blockblast_backend.exe`

通常是舊 backend 行程還在佔用。請改用：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\restart-server.ps1
```

### 2) `Repository not found`（推 GitHub）

請確認：

- remote URL 正確
- GitHub 倉庫存在
- 本機 Git 憑證有該倉庫權限

### 3) 放置失敗但不確定是不是 Game Over

專案已在 `/api/place` 失敗回應加入 debug 資訊（含是否送到後端、當下 `gameOver` 狀態），可直接看 UI status 區塊。

## 授權

目前未指定授權（No License）。如需開源釋出，建議補上 `LICENSE`。
