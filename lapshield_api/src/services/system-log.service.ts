import httpStatus from 'http-status';
import { SystemLog } from '../models/system-log.model.js';
import { User } from '../models/user.model.js';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listSystemLogs(query: Record<string, any> = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

  const andConditions: Record<string, any>[] = [];

  if (query.operation) {
    andConditions.push({ operation: String(query.operation).toUpperCase() });
  }
  if (query.action) {
    const action = String(query.action).trim().toLowerCase();
    // Older logs have no `action`; fall back to the coarse operation enum.
    andConditions.push({ $or: [{ action }, { operation: action.toUpperCase() }] });
  }
  if (query.key) {
    andConditions.push({ key: String(query.key).trim() });
  }
  if (query.method) {
    andConditions.push({ method: String(query.method).toUpperCase() });
  }
  if (query.success === 'true') {
    andConditions.push({ success: { $ne: false } });
  } else if (query.success === 'false') {
    andConditions.push({ success: false });
  }
  if (query.from || query.to) {
    const range: Record<string, Date> = {};
    if (query.from) {
      const d = new Date(String(query.from));
      if (!Number.isNaN(d.getTime())) range.$gte = d;
    }
    if (query.to) {
      const d = new Date(String(query.to));
      if (!Number.isNaN(d.getTime())) range.$lte = d;
    }
    if (Object.keys(range).length > 0) {
      andConditions.push({ created_at: range });
    }
  }
  if (query.q && String(query.q).trim()) {
    const qStr = String(query.q).trim();
    const rx = new RegExp(escapeRegex(qStr), 'i');
    const matchedUsers = await User.find({ $or: [{ name: rx }, { email: rx }] })
      .select('_id')
      .limit(50)
      .lean();
    const userIds = matchedUsers.map((u) => u._id);

    andConditions.push({
      $or: [
        { key: rx },
        { operation: rx },
        { action: rx },
        { method: rx },
        { path: rx },
        { route_pattern: rx },
        { entity_collection: rx },
        { entity_id: rx },
        { message: rx },
        { error: rx },
        { user_email: rx },
        { user_name: rx },
        { actor_role: rx },
        { ip_address: rx },
        ...(userIds.length > 0 ? [{ operation_by: { $in: userIds } }] : []),
      ],
    });
  }

  const filter =
    andConditions.length === 0
      ? {}
      : andConditions.length === 1
        ? andConditions[0]
        : { $and: andConditions };

  const allowedSort = new Set([
    'created_at',
    'operation',
    'action',
    'key',
    'actor_role',
    'user_email',
    'status_code',
    'duration_ms',
  ]);
  const sortField = allowedSort.has(String(query.sortBy)) ? String(query.sortBy) : 'created_at';
  const sortDir = String(query.sortDir).toLowerCase() === 'asc' ? 1 : -1;

  const [total_results, logs] = await Promise.all([
    SystemLog.countDocuments(filter),
    SystemLog.find(filter)
      .populate('operation_by', 'name email role')
      .sort({ [sortField]: sortDir })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  const total_pages = Math.max(1, Math.ceil(total_results / limit));
  const results = logs.map((doc: any) => ({
    ...doc,
    id: String(doc._id),
    actor: doc.operation_by
      ? {
          id: String(doc.operation_by._id || doc.operation_by.id || ''),
          name: doc.operation_by.name || '',
          email: doc.operation_by.email || '',
          role: doc.operation_by.role || doc.actor_role || '',
        }
      : null,
  }));

  return {
    status: httpStatus.OK,
    message: 'System logs fetched successfully.',
    data: {
      results,
      page,
      limit,
      total_pages,
      total_results,
    },
  };
}

export async function getSystemLogStats(query: Record<string, any> = {}) {
  const match: Record<string, any> = {};
  if (query.from || query.to) {
    const range: Record<string, Date> = {};
    if (query.from) {
      const d = new Date(String(query.from));
      if (!Number.isNaN(d.getTime())) range.$gte = d;
    }
    if (query.to) {
      const d = new Date(String(query.to));
      if (!Number.isNaN(d.getTime())) range.$lte = d;
    }
    if (Object.keys(range).length > 0) {
      match.created_at = range;
    }
  }

  const [byOperationRows, byKeyRows, byActionRows, successRows] = await Promise.all([
    SystemLog.aggregate([{ $match: match }, { $group: { _id: '$operation', count: { $sum: 1 } } }]),
    SystemLog.aggregate([
      { $match: match },
      { $group: { _id: '$key', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 30 },
    ]),
    SystemLog.aggregate([
      { $match: match },
      { $group: { _id: '$action', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 30 },
    ]),
    // Success split is derived from the audit logs themselves (CVH parity) so the
    // KPI cards always agree with the list below them.
    SystemLog.aggregate([{ $match: match }, { $group: { _id: '$success', count: { $sum: 1 } } }]),
  ]);

  const byOperation = Object.fromEntries(
    byOperationRows.map((r: any) => [r._id || 'UNKNOWN', r.count as number]),
  );
  const total = successRows.reduce((sum: number, r: any) => sum + (r.count || 0), 0);
  const succeeded = (successRows.find((r: any) => r._id === true)?.count as number) || 0;
  const failed = (successRows.find((r: any) => r._id === false)?.count as number) || 0;

  return {
    status: httpStatus.OK,
    message: 'System log stats fetched successfully.',
    data: {
      total,
      succeeded,
      failed,
      byOperation,
      byKey: Object.fromEntries(byKeyRows.map((r: any) => [r._id || 'unknown', r.count as number])),
      byAction: Object.fromEntries(
        byActionRows.map((r: any) => [r._id || 'unknown', r.count as number]),
      ),
    },
  };
}

export async function getSystemLogKeys() {
  const keys = await SystemLog.distinct('key');
  return {
    status: httpStatus.OK,
    message: 'System log modules fetched successfully.',
    data: {
      keys: keys.filter(Boolean).sort(),
    },
  };
}
