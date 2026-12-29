import mongoose, { type Document, Schema, type Model } from 'mongoose';
import { toJSON } from './plugins/toJSON.plugin.js';
import type { DeviceType } from '../config/catalog-constants.js';

export interface IDevice extends Document {
  brand: string;
  device_name: string;
  series?: string;
  model_number: string;
  model_years: number[];
  screen_size: number;
  screen_resolution?: string;
  aspect_ratio?: string;
  device_type: DeviceType;
  compatible_product_ids: mongoose.Types.ObjectId[];
  status: number;
  created_at: Date;
  updated_at: Date;
}

export interface IDeviceModel extends Model<IDevice> {}

const deviceSchema = new Schema<IDevice, IDeviceModel>(
  {
    brand: { type: String, required: true, trim: true },
    device_name: { type: String, required: true, trim: true },
    series: { type: String, trim: true, default: '' },
    model_number: { type: String, required: true, trim: true, uppercase: true, unique: true },
    model_years: { type: [Number], default: [] },
    screen_size: { type: Number, required: true, min: 1 },
    screen_resolution: { type: String, trim: true, default: '' },
    aspect_ratio: { type: String, trim: true, default: '' },
    device_type: { type: String, enum: ['laptop', 'tablet', 'mobile'], default: 'laptop' },
    compatible_product_ids: { type: [Schema.Types.ObjectId], ref: 'tbl_product', default: [] },
    status: { type: Number, enum: [0, 1], default: 1 },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    collection: 'tbl_device',
  },
);

deviceSchema.plugin(toJSON);
deviceSchema.index({ brand: 1, device_type: 1, screen_size: 1 });
deviceSchema.index({ compatible_product_ids: 1 });

export const Device = mongoose.model<IDevice, IDeviceModel>('tbl_device', deviceSchema);
