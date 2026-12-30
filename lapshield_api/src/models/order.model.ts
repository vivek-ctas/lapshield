import mongoose, { type Document, Schema, type Model } from 'mongoose';
import { toJSON } from './plugins/toJSON.plugin.js';
import { paginate, type PaginateOptions, type PaginateResult } from './plugins/paginate.plugin.js';

export type OrderStatus =
  'pending_payment' | 'payment_verified' | 'shipped' | 'delivered' | 'cancelled';

export interface IOrderItem {
  product_id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  image_url: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface IOrderEmailLog {
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  last_error?: string;
  sent_at?: Date;
}

export interface IOrder extends Document {
  order_code: string;
  client_order_id: string;
  customer: {
    name: string;
    phone: string;
    email: string;
  };
  shipping_address: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
    landmark?: string;
  };
  billing_same_as_delivery: boolean;
  billing_address?: {
    full_name: string;
    country: string;
    address: string;
    city: string;
    postal_code: string;
  };
  items: IOrderItem[];
  subtotal: number;
  shipping_fee: number;
  total: number;
  currency: 'INR';
  discount_code?: string;
  payment: {
    method: 'upi_manual';
    status: 'pending' | 'verified';
    paid_amount?: number;
    utr?: string;
    verified_at?: Date;
    verified_by?: mongoose.Types.ObjectId;
    note?: string;
  };
  status: OrderStatus;
  status_history: Array<{
    status: OrderStatus;
    at: Date;
    by?: string;
    note?: string;
  }>;
  tracking?: {
    courier?: string;
    tracking_number?: string;
    tracking_url?: string;
  };
  admin_note?: string;
  customer_note?: string;
  emails: {
    confirmation: IOrderEmailLog;
    payment_verified: IOrderEmailLog;
    shipped: IOrderEmailLog;
  };
  meta?: {
    ip?: string;
    user_agent?: string;
  };
  created_at: Date;
  updated_at: Date;
}

export interface IOrderModel extends Model<IOrder> {
  paginate(filter: Record<string, any>, options: PaginateOptions): Promise<PaginateResult<IOrder>>;
}

const emailLogSchema = new Schema<IOrderEmailLog>(
  {
    status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
    attempts: { type: Number, default: 0 },
    last_error: { type: String },
    sent_at: { type: Date },
  },
  { _id: false },
);

const orderSchema = new Schema<IOrder, IOrderModel>(
  {
    order_code: { type: String, required: true, unique: true, trim: true },
    client_order_id: { type: String, required: true, unique: true, trim: true },
    customer: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true, lowercase: true },
    },
    shipping_address: {
      line1: { type: String, required: true, trim: true },
      line2: { type: String, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      pincode: { type: String, required: true, trim: true },
      country: { type: String, trim: true, default: 'India' },
      landmark: { type: String, trim: true },
    },
    billing_same_as_delivery: { type: Boolean, default: true },
    billing_address: {
      full_name: { type: String, trim: true },
      country: { type: String, trim: true },
      address: { type: String, trim: true },
      city: { type: String, trim: true },
      postal_code: { type: String, trim: true },
    },
    items: [
      {
        product_id: { type: Schema.Types.ObjectId, ref: 'tbl_product', required: true },
        name: { type: String, required: true, trim: true },
        slug: { type: String, required: true, trim: true },
        image_url: { type: String, required: true, trim: true },
        unit_price: { type: Number, required: true },
        quantity: { type: Number, required: true, min: 1 },
        line_total: { type: Number, required: true },
      },
    ],
    subtotal: { type: Number, required: true },
    shipping_fee: { type: Number, required: true },
    total: { type: Number, required: true },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    discount_code: { type: String, trim: true },
    payment: {
      method: { type: String, enum: ['upi_manual'], default: 'upi_manual' },
      status: { type: String, enum: ['pending', 'verified'], default: 'pending' },
      paid_amount: { type: Number },
      utr: { type: String, trim: true },
      verified_at: { type: Date },
      verified_by: { type: Schema.Types.ObjectId, ref: 'tbl_user' },
      note: { type: String, trim: true },
    },
    status: {
      type: String,
      enum: ['pending_payment', 'payment_verified', 'shipped', 'delivered', 'cancelled'],
      default: 'pending_payment',
    },
    status_history: [
      {
        status: {
          type: String,
          enum: ['pending_payment', 'payment_verified', 'shipped', 'delivered', 'cancelled'],
          required: true,
        },
        at: { type: Date, default: Date.now },
        by: { type: String },
        note: { type: String },
      },
    ],
    tracking: {
      courier: { type: String, trim: true },
      tracking_number: { type: String, trim: true },
      tracking_url: { type: String, trim: true },
    },
    admin_note: { type: String, trim: true },
    customer_note: { type: String, trim: true },
    emails: {
      confirmation: { type: emailLogSchema, default: () => ({ status: 'pending', attempts: 0 }) },
      payment_verified: {
        type: emailLogSchema,
        default: () => ({ status: 'pending', attempts: 0 }),
      },
      shipped: { type: emailLogSchema, default: () => ({ status: 'pending', attempts: 0 }) },
    },
    meta: {
      ip: { type: String },
      user_agent: { type: String },
    },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

orderSchema.plugin(toJSON);
orderSchema.plugin(paginate);

orderSchema.index({ status: 1, created_at: -1 });
orderSchema.index({ 'customer.email': 1 });
orderSchema.index({ 'customer.phone': 1 });

export const Order = mongoose.model<IOrder, IOrderModel>('tbl_order', orderSchema);
