# TNGA Engine Test Bench — MERN Full-Stack Analytics

Full-stack MERN (**MongoDB, Express.js, React, Node.js**) application that ingests week-wise Excel reports from your server's mounted folder (`4.testing report/<machineId>/`), parses both raw `FTP` telemetry and formatted `PERFORMANCE TEST REPORT` blocks, stores normalized runs in MongoDB, and visualizes **RPM vs Power / Energy / Thermal / Pressure** curves with interactive engineering explanations.

## Folder Structure

```text
├── 4.testing report/           # Mounted server folder (configurable via MOUNTED_REPORT_DIR)
│   ├── 101/                    # Machine 101 weekly Excel reports (W40..W44)
│   ├── 102/                    # Machine 102 weekly Excel reports (W40..W44)
│   └── 103/                    # Machine 103 weekly Excel reports (W40..W44)
├── server/                     # Node.js + Express + Mongoose + Excel Parser + Chokidar Watcher
│   ├── src/
│   │   ├── config/db.js
│   │   ├── models/TestReport.js
│   │   ├── routes/reportRoutes.js
│   │   ├── services/excelParser.js
│   │   ├── services/reportRepository.js
│   │   └── services/reportSyncService.js
│   └── .env
└── client/                     # React + Vite + Tailwind CSS + Recharts Dashboard
```

## Quick Start

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
2. **Generate sample mounted Excel data (optional if your `4.testing report/` is already mounted):**
   ```bash
   node server/src/scripts/generateSampleMountedData.js
   ```
3. **Configure your ports & mounted folder path in the root `.env` (copy from `.env.example`):**
   ```env
   PORT=5000
   MONGO_HOST=127.0.0.1
   MONGO_PORT=27017
   MONGO_DB=tnga_test_bench
   MONGO_URI=mongodb://127.0.0.1:27017/tnga_test_bench
   CLIENT_PORT=5173
   CLIENT_PREVIEW_PORT=4173
   API_PROXY_TARGET=http://localhost:5000
   MOUNTED_REPORT_DIR=./4.testing report
   SYNC_INTERVAL_HOURS=4
   PRUNE_MISSING_FILES=false
   AUTO_WATCH=true
   VITE_DASHBOARD_REFRESH_MS=60000
   ```
   - On startup, all historical/existing Excel files in `MOUNTED_REPORT_DIR` (including nested subfolders inside each machine directory) are ingested into MongoDB (`TestReport` & `EngineCodeTarget` collections).
   - Scheduled sync runs automatically every **4 hours** (`SYNC_INTERVAL_HOURS=4`) to ingest new/updated Excel files into MongoDB while preserving historical records (`PRUNE_MISSING_FILES=false`).
   - The React dashboard automatically refreshes from MongoDB every 60 seconds (`VITE_DASHBOARD_REFRESH_MS=60000`).
4. **Start Backend & Frontend (two terminals):**
   ```bash
   npm run dev:server
   npm run dev:client
   ```
   Or build the React app and serve everything from Express on port 5000:
   ```bash
   npm run build:client
   npm start
   ```
