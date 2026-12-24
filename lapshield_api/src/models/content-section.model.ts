import mongoose, { type Document, Schema } from 'mongoose';
import { toJSON } from './plugins/toJSON.plugin.js';

export interface IContentSection extends Document {
  key: string;
  items: any[];
  created_at: Date;
  updated_at: Date;
}

const contentSectionSchema = new Schema<IContentSection>(
  {
    key: { type: String, required: true, unique: true, trim: true, lowercase: true },
    items: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

contentSectionSchema.plugin(toJSON);

export const ContentSection = mongoose.model<IContentSection>(
  'tbl_content_section',
  contentSectionSchema,
);
