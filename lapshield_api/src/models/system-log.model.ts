import mongoose, { type Document, Schema } from 'mongoose';
import { toJSON } from './plugins/toJSON.plugin.js';

export type SystemLogOperation = 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT' | 'CRON';

export const SYSTEM_LOG_OPERATIONS: SystemLogOperation[] = [
  'CREATE',
  'UPDATE',
  'DELETE',
  'LOGIN',
  'LOGOUT',
  'CRON',
];

export interface ISystemLogChange {
  field: string;
  from: unknown;
  to: unknown;
}

export interface ISystemLog extends Document {
  operation: SystemLogOperation;
  /** Fine-grained action (create, update, delete, import, export, login, ...). */
  action?: string | null;
  operation_by?: mongoose.Types.ObjectId | null;
  actor_role?: string | null;
  user_email?: string | null;
  user_name?: string | null;
  organization_id?: mongoose.Types.ObjectId | null;
  key: string;
  operation_data?: unknown[];
  ip_address?: string | null;
  user_agent?: string | null;
  method?: string | null;
  path?: string | null;
  route_pattern?: string | null;
  entity_collection?: string | null;
  entity_id?: string | null;
  status_code?: number;
  success?: boolean;
  message?: string | null;
  error?: string | null;
  duration_ms?: number | null;
  params?: unknown;
  query?: unknown;
  before?: unknown;
  after?: unknown;
  changes?: ISystemLogChange[];
  meta?: unknown;
  created_at: Date;
  updated_at: Date;
}

const systemLogSchema = new Schema<ISystemLog>(
  {
    operation: { type: String, enum: SYSTEM_LOG_OPERATIONS, required: true },
    action: { type: String, trim: true, default: null },
    operation_by: { type: Schema.Types.ObjectId, ref: 'tbl_user', default: null },
    actor_role: { type: String, trim: true, default: null },
    user_email: { type: String, trim: true, lowercase: true, default: null },
    user_name: { type: String, trim: true, default: null },
    organization_id: { type: Schema.Types.ObjectId, ref: 'tbl_organization', default: null },
    key: { type: String, trim: true, required: true },
    operation_data: { type: [Schema.Types.Mixed], default: [] },
    ip_address: { type: String, trim: true, default: null },
    user_agent: { type: String, trim: true, default: null },
    method: { type: String, trim: true, default: null },
    path: { type: String, trim: true, default: null },
    route_pattern: { type: String, trim: true, default: null },
    entity_collection: { type: String, trim: true, default: null },
    entity_id: { type: String, trim: true, default: null },
    status_code: { type: Number, default: 200 },
    success: { type: Boolean, default: true },
    message: { type: String, trim: true, default: null },
    error: { type: String, default: null },
    duration_ms: { type: Number, default: null },
    params: { type: Schema.Types.Mixed, default: null },
    query: { type: Schema.Types.Mixed, default: null },
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
    changes: {
      type: [
        {
          _id: false,
          field: { type: String, trim: true, required: true },
          from: { type: Schema.Types.Mixed, default: null },
          to: { type: Schema.Types.Mixed, default: null },
        },
      ],
      default: [],
    },
    meta: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

systemLogSchema.index({ created_at: -1 });
systemLogSchema.index({ key: 1, created_at: -1 });
systemLogSchema.index({ operation: 1, created_at: -1 });
systemLogSchema.index({ action: 1, created_at: -1 });
systemLogSchema.index({ operation_by: 1, created_at: -1 });
systemLogSchema.index({ user_email: 1, created_at: -1 });
systemLogSchema.index({ success: 1, created_at: -1 });
systemLogSchema.index({ entity_collection: 1, entity_id: 1, created_at: -1 });

systemLogSchema.plugin(toJSON);

export const SystemLog = mongoose.model<ISystemLog>(
  'tbl_system_log',
  systemLogSchema,
  'tbl_system_logs',
);
