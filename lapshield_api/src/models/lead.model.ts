import mongoose, { type Document, Schema, type Model } from 'mongoose';
import { toJSON } from './plugins/toJSON.plugin.js';
import { paginate, type PaginateOptions, type PaginateResult } from './plugins/paginate.plugin.js';

export type LeadStatus = 'new' | 'contacted' | 'closed';

export interface ILead extends Document {
  name: string;
  email: string;
  phone?: string;
  message: string;
  source: string;
  status: LeadStatus;
  admin_note?: string;
  meta?: {
    ip?: string;
    user_agent?: string;
  };
  created_at: Date;
  updated_at: Date;
}

export interface ILeadModel extends Model<ILead> {
  paginate(filter: Record<string, any>, options: PaginateOptions): Promise<PaginateResult<ILead>>;
}

const leadSchema = new Schema<ILead, ILeadModel>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    message: { type: String, required: true, trim: true },
    source: { type: String, trim: true, default: 'contact_form' },
    status: { type: String, enum: ['new', 'contacted', 'closed'], default: 'new' },
    admin_note: { type: String, trim: true },
    meta: {
      ip: { type: String },
      user_agent: { type: String },
    },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

leadSchema.plugin(toJSON);
leadSchema.plugin(paginate);

leadSchema.index({ status: 1, created_at: -1 });
leadSchema.index({ email: 1 });

export const Lead = mongoose.model<ILead, ILeadModel>('tbl_leads', leadSchema);
