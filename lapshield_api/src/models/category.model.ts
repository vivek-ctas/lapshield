import mongoose, { type Document, Schema, type Model } from 'mongoose';
import { toJSON } from './plugins/toJSON.plugin.js';
import type { DeviceType } from '../config/catalog-constants.js';

export interface ICategoryRule {
  device_type?: DeviceType | null;
  brand?: string | null;
  privacy?: boolean | null;
  other?: boolean;
}

export interface ICategory extends Document {
  name: string;
  slug: string;
  parent_id: mongoose.Types.ObjectId | null;
  level: number; // derived server-side: 0 (main), 1 (group), 2 (leaf)
  description?: string;
  image?: string;
  sort_order: number;
  status: number; // 1 = active, 0 = inactive
  rule: ICategoryRule;
  created_at: Date;
  updated_at: Date;
}

export interface ICategoryModel extends Model<ICategory> {}

const categorySchema = new Schema<ICategory, ICategoryModel>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    parent_id: { type: Schema.Types.ObjectId, ref: 'tbl_category', default: null },
    level: { type: Number, default: 0, min: 0, max: 2 },
    description: { type: String, trim: true, default: '' },
    image: { type: String, trim: true, default: '' },
    sort_order: { type: Number, default: 0 },
    status: { type: Number, enum: [0, 1], default: 1 },
    rule: {
      type: {
        device_type: { type: String, enum: ['laptop', 'tablet', 'mobile', null], default: null },
        brand: { type: String, trim: true, default: null },
        privacy: { type: Boolean, default: null },
        other: { type: Boolean, default: false },
      },
      default: () => ({}),
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    collection: 'tbl_category',
  },
);

categorySchema.plugin(toJSON);
categorySchema.index({ parent_id: 1, sort_order: 1 });
categorySchema.index({ status: 1, level: 1, sort_order: 1 });

export const Category = mongoose.model<ICategory, ICategoryModel>('tbl_category', categorySchema);
