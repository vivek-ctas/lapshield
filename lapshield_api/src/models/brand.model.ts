import mongoose, { type Document, Schema, type Model } from 'mongoose';
import { toJSON } from './plugins/toJSON.plugin.js';

export interface IBrand extends Document {
  name: string;
  slug: string;
  aliases: string[];
  sort_order: number;
  status: number; // 1 = active, 0 = inactive
  created_at: Date;
  updated_at: Date;
}

export interface IBrandModel extends Model<IBrand> {}

const brandSchema = new Schema<IBrand, IBrandModel>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    aliases: { type: [String], default: [] },
    sort_order: { type: Number, default: 0 },
    status: { type: Number, enum: [0, 1], default: 1 },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    collection: 'tbl_brand',
  },
);

brandSchema.plugin(toJSON);
brandSchema.index({ status: 1, sort_order: 1 });

export const Brand = mongoose.model<IBrand, IBrandModel>('tbl_brand', brandSchema);
