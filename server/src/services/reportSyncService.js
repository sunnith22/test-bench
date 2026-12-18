import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import chokidar from 'chokidar';
import { parseTestReportFile } from './excelParser.js';
import { reportRepository } from './reportRepository.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../../..');

const SUPPORTED_EXTS = new Set(['.xlsx', '.xlsm', '.xlsb', '.xls', '.csv']);

let syncState = {
  mountedDir: '',
  lastSyncAt: null,
  nextSyncAt: null,
  syncIntervalHours: 4,
  isSyncing: false,
  totalFiles: 0,
  parsedCount: 0,
  newOrUpdatedCount: 0,
  skippedUnchangedCount: 0,
  dbTotalReports: 0,
  machines: [],
  errors: [],
  watching: false,
};

let watcher = null;
let syncDebounceTimer = null;
let scheduledTimer = null;

export function getMountedDirPath() {
  const configured = process.env.MOUNTED_REPORT_DIR;
  if (!configured) {
    throw new Error('MOUNTED_REPORT_DIR must be defined in .env');
  }
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(PROJECT_ROOT, configured);
}

export function getSyncIntervalHours() {
  const hours = Number(process.env.SYNC_INTERVAL_HOURS);
  if (!Number.isFinite(hours) || hours <= 0) {
    throw new Error('SYNC_INTERVAL_HOURS must be a positive number in .env');
  }
  return hours;
}

export function getSyncStatus() {
  return syncState;
}

function collectExcelFilesRecursively(dirPath, results = []) {
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch (err) {
    console.warn(`[Sync] Unable to read directory (${dirPath}): ${err.message}`);
    return results;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name.startsWith('~$')) continue;
    const fullPath = path.resolve(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectExcelFilesRecursively(fullPath, results);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (SUPPORTED_EXTS.has(ext)) {
        results.push(fullPath);
      }
    }
  }
  return results;
}

function ensureMountedDirReadable(mountedDir) {
  if (fs.existsSync(mountedDir)) return true;
  try {
    fs.mkdirSync(mountedDir, { recursive: true });
    return true;
  } catch (err) {
    console.warn(`[Sync] Mounted directory not accessible (${mountedDir}): ${err.message}`);
    return false;
  }
}

export async function syncMountedFolder(options = {}) {
  const { force = false } = options;
  const mountedDir = getMountedDirPath();
  syncState.mountedDir = mountedDir;

  if (syncState.isSyncing) {
    return syncState;
  }

  syncState.isSyncing = true;
  const errors = [];
  const validPaths = [];
  const machinesFound = new Set();
  let newOrUpdatedCount = 0;
  let skippedUnchangedCount = 0;

  try {
    if (!ensureMountedDirReadable(mountedDir)) {
      const dbTotalReports = await reportRepository.countAll();
      syncState = {
        ...syncState,
        isSyncing: false,
        dbTotalReports,
        errors: [{ file: mountedDir, error: `Mounted folder not accessible: ${mountedDir}` }],
      };
      return syncState;
    }

    const existingMetaMap = force ? new Map() : await reportRepository.findFileMetaMap();
    const entries = fs.readdirSync(mountedDir, { withFileTypes: true });
    const machineDirs = entries.filter((e) => {
      if (e.name.startsWith('.')) return false;
      if (e.isDirectory()) return true;
      if (e.isSymbolicLink()) {
        try {
          return fs.statSync(path.join(mountedDir, e.name)).isDirectory();
        } catch {
          return false;
        }
      }
      return false;
    });

    for (const dirEntry of machineDirs) {
      const machineId = dirEntry.name;
      machinesFound.add(machineId);
      const machinePath = path.join(mountedDir, machineId);
      const files = collectExcelFilesRecursively(machinePath);

      for (const fullPath of files) {
        validPaths.push(fullPath);
        try {
          const stat = fs.statSync(fullPath);
          const existing = existingMetaMap.get(fullPath);
          if (
            !force &&
            existing &&
            existing.fileSize === stat.size &&
            existing.fileModifiedAt === stat.mtime.getTime()
          ) {
            skippedUnchangedCount += 1;
            continue;
          }

          const parsed = parseTestReportFile(fullPath, machineId);
          if (parsed.points.length === 0) {
            errors.push({ file: fullPath, error: 'No RPM performance data rows detected' });
            continue;
          }
          await reportRepository.upsertByFilePath(parsed);
          newOrUpdatedCount += 1;
        } catch (err) {
          errors.push({ file: fullPath, error: err.message });
        }
      }
    }

    // Preserve old MongoDB records by default; prune only when explicitly enabled
    if (process.env.PRUNE_MISSING_FILES === 'true' && validPaths.length > 0) {
      await reportRepository.pruneMissingPaths(validPaths);
    }

    const dbTotalReports = await reportRepository.countAll();
    const intervalHours = Number(process.env.SYNC_INTERVAL_HOURS) || 4;

    syncState = {
      ...syncState,
      mountedDir,
      lastSyncAt: new Date().toISOString(),
      nextSyncAt: syncState.nextSyncAt || new Date(Date.now() + intervalHours * 3600 * 1000).toISOString(),
      syncIntervalHours: intervalHours,
      isSyncing: false,
      totalFiles: validPaths.length,
      parsedCount: newOrUpdatedCount + skippedUnchangedCount,
      newOrUpdatedCount,
      skippedUnchangedCount,
      dbTotalReports,
      machines: Array.from(machinesFound).sort(),
      errors,
    };

    console.log(
      `[Sync] Scanned ${mountedDir}: ${validPaths.length} files found, ${newOrUpdatedCount} ingested/updated, ${skippedUnchangedCount} unchanged, ${errors.length} failed, ${dbTotalReports} total in DB across machines [${syncState.machines.join(', ')}]`
    );
    if (errors.length > 0) {
      console.warn('[Sync] Sample parse errors (first 10):', errors.slice(0, 10));
    }
  } catch (err) {
    syncState.isSyncing = false;
    syncState.errors = [{ file: mountedDir, error: err.message }];
    console.error('[Sync] Failed:', err);
  }

  return syncState;
}

export function startScheduledSync() {
  const intervalHours = getSyncIntervalHours();
  const intervalMs = Math.round(intervalHours * 60 * 60 * 1000);

  if (scheduledTimer) {
    clearInterval(scheduledTimer);
  }

  syncState.syncIntervalHours = intervalHours;
  syncState.nextSyncAt = new Date(Date.now() + intervalMs).toISOString();

  scheduledTimer = setInterval(async () => {
    console.log(`[Scheduler] Running ${intervalHours}-hour scheduled MongoDB sync...`);
    await syncMountedFolder();
    syncState.nextSyncAt = new Date(Date.now() + intervalMs).toISOString();
  }, intervalMs);

  console.log(
    `[Scheduler] Automatic sync scheduled every ${intervalHours} hour(s) (next run: ${syncState.nextSyncAt})`
  );
}

export function startFolderWatcher() {
  if (process.env.AUTO_WATCH === 'false') return;
  const mountedDir = getMountedDirPath();
  if (!ensureMountedDirReadable(mountedDir)) {
    syncState.watching = false;
    return;
  }

  if (watcher) {
    watcher.close();
  }

  watcher = chokidar.watch(mountedDir, {
    ignored: /(^|[/\\])\..|~\$/,
    persistent: true,
    ignoreInitial: true,
    followSymlinks: false,
    depth: 4,
    awaitWriteFinish: {
      stabilityThreshold: 800,
      pollInterval: 200,
    },
  });

  const scheduleSync = (eventName, targetPath) => {
    console.log(`[Watcher] ${eventName}: ${targetPath}`);
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = setTimeout(() => {
      syncMountedFolder();
    }, 600);
  };

  watcher
    .on('add', (p) => scheduleSync('File added', p))
    .on('change', (p) => scheduleSync('File modified', p))
    .on('addDir', (p) => scheduleSync('Folder added', p))
    .on('error', (err) => {
      console.warn(`[Watcher] Non-fatal watcher error (${err.message}); scheduled ${syncState.syncIntervalHours}h sync remains active.`);
      syncState.watching = false;
    });

  syncState.watching = true;
  console.log(`[Watcher] Monitoring mounted folder: ${mountedDir}`);
}
