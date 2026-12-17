import { TestReport } from '../models/TestReport.js';
import { getDbMode, fallbackStore } from '../config/db.js';

export const reportRepository = {
  async upsertByFilePath(doc) {
    if (getDbMode() === 'mongodb') {
      await TestReport.findOneAndUpdate({ filePath: doc.filePath }, doc, {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      });
    } else {
      fallbackStore.upsertByFilePath(doc);
    }
  },

  async findFileMetaMap() {
    const map = new Map();
    if (getDbMode() === 'mongodb') {
      const docs = await TestReport.find({}, { filePath: 1, fileModifiedAt: 1, fileSize: 1 }).lean();
      docs.forEach((d) => {
        map.set(d.filePath, {
          fileModifiedAt: d.fileModifiedAt ? new Date(d.fileModifiedAt).getTime() : null,
          fileSize: d.fileSize ?? null,
        });
      });
      return map;
    }

    fallbackStore.getAll().forEach((d) => {
      map.set(d.filePath, {
        fileModifiedAt: d.fileModifiedAt ? new Date(d.fileModifiedAt).getTime() : null,
        fileSize: d.fileSize ?? null,
      });
    });
    return map;
  },

  async countAll() {
    if (getDbMode() === 'mongodb') {
      return TestReport.countDocuments();
    }
    return fallbackStore.getAll().length;
  },

  async pruneMissingPaths(validPaths) {
    const validSet = new Set(validPaths);
    if (getDbMode() === 'mongodb') {
      const res = await TestReport.deleteMany({ filePath: { $nin: Array.from(validSet) } });
      return res.deletedCount || 0;
    }
    return fallbackStore.pruneMissingPaths(validSet);
  },

  async findAll(filter = {}) {
    if (getDbMode() === 'mongodb') {
      const query = {};
      if (filter.machineId) query.machineId = filter.machineId;
      if (filter.weekNumber) query.weekNumber = Number(filter.weekNumber);
      if (filter.year) query.year = Number(filter.year);
      return TestReport.find(query).sort({ machineId: 1, year: 1, weekNumber: 1 }).lean();
    }

    let items = fallbackStore.getAll();
    if (filter.machineId) items = items.filter((i) => i.machineId === String(filter.machineId));
    if (filter.weekNumber) items = items.filter((i) => i.weekNumber === Number(filter.weekNumber));
    if (filter.year) items = items.filter((i) => i.year === Number(filter.year));
    return [...items].sort((a, b) => {
      if (a.machineId !== b.machineId) return a.machineId.localeCompare(b.machineId);
      if (a.year !== b.year) return (a.year || 0) - (b.year || 0);
      return a.weekNumber - b.weekNumber;
    });
  },

  async findById(id) {
    if (getDbMode() === 'mongodb') {
      return TestReport.findById(id).lean();
    }
    return fallbackStore.getAll().find((i) => i._id === id) || null;
  },
};
