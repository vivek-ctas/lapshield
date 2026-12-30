import mongoose, { type Document, Schema, type Model } from 'mongoose';
import { toJSON } from './plugins/toJSON.plugin.js';
import { paginate, type PaginateOptions, type PaginateResult } from './plugins/paginate.plugin.js';

export interface IBlogPost extends Document {
  title: string;
  slug: string;
  excerpt: string;
  cover_image: string;
  content: string;
  author: string;
  read_time: string;
  tags: string[];
  published_at?: Date;
  status: number; // 0 = draft, 1 = published, 2 = deleted
  meta_title?: string;
  meta_description?: string;
  created_at: Date;
  updated_at: Date;
}

export interface IBlogPostModel extends Model<IBlogPost> {
  paginate(
    filter: Record<string, any>,
    options: PaginateOptions,
  ): Promise<PaginateResult<IBlogPost>>;
}

const blogPostSchema = new Schema<IBlogPost, IBlogPostModel>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    excerpt: { type: String, required: true, trim: true },
    cover_image: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    author: { type: String, trim: true, default: 'Lapshield Team' },
    read_time: { type: String, trim: true, default: '2 min read' },
    tags: { type: [String], default: [] },
    published_at: { type: Date },
    status: { type: Number, default: 1 }, // 0 draft, 1 published, 2 deleted
    meta_title: { type: String, trim: true },
    meta_description: { type: String, trim: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

blogPostSchema.plugin(toJSON);
blogPostSchema.plugin(paginate);

blogPostSchema.index({ status: 1, published_at: -1 });

export const BlogPost = mongoose.model<IBlogPost, IBlogPostModel>('tbl_blog_post', blogPostSchema);
