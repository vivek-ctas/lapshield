import mongoose, { type Document, Schema, type Model } from 'mongoose';
import { toJSON } from './plugins/toJSON.plugin.js';
import { paginate, type PaginateOptions, type PaginateResult } from './plugins/paginate.plugin.js';

export interface IProductImage {
  url: string;
  alt?: string;
}

export interface IProductSpec {
  label: string;
  value: string;
}

export interface IProduct extends Document {
  name: string;
  slug: string;
  subtitle?: string;
  ribbon?: string;
  short_description?: string;
  description?: string;
  full_html?: string;
  price: number;
  compare_at_price?: number;
  size: string;
  product_type?: string;
  images: IProductImage[];
  features: string[];
  specs: IProductSpec[];
  tags: string[];
  is_available: boolean;
  track_stock: boolean;
  stock_quantity?: number;
  sort_order: number;
  status: number; // 0 = draft, 1 = published, 2 = deleted
  meta_title?: string;
  meta_description?: string;
  created_at: Date;
  updated_at: Date;
}

export interface IProductModel extends Model<IProduct> {
  paginate(filter: Record<string, any>, options: PaginateOptions): Promise<PaginateResult<IProduct>>;
}

const productSchema = new Schema<IProduct, IProductModel>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    subtitle: { type: String, trim: true },
    ribbon: { type: String, trim: true },
    short_description: { type: String, trim: true },
    description: { type: String, trim: true },
    full_html: { type: String },
    price: { type: Number, required: true, min: 0 },
    compare_at_price: { type: Number, min: 0 },
    size: { type: String, required: true, trim: true, default: '14.2' },
    product_type: { type: String, trim: true, default: 'PRIVACY' },
    images: {
      type: [
        {
          url: { type: String, required: true, trim: true },
          alt: { type: String, trim: true },
        },
      ],
      default: [],
    },
    features: { type: [String], default: [] },
    specs: {
      type: [
        {
          label: { type: String, required: true, trim: true },
          value: { type: String, required: true, trim: true },
        },
      ],
      default: [],
    },
    tags: { type: [String], default: [] },
    is_available: { type: Boolean, default: true },
    track_stock: { type: Boolean, default: false },
    stock_quantity: { type: Number, min: 0 },
    sort_order: { type: Number, default: 0 },
    status: { type: Number, default: 1 }, // 0 draft, 1 published, 2 deleted
    meta_title: { type: String, trim: true },
    meta_description: { type: String, trim: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

productSchema.plugin(toJSON);
productSchema.plugin(paginate);

productSchema.index({ status: 1, sort_order: 1 });

export const Product = mongoose.model<IProduct, IProductModel>('tbl_product', productSchema);
