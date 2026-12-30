import httpStatus from 'http-status';
import mongoose from 'mongoose';
import { Device } from '../models/device.model.js';
import { ApiError } from '../utils/ApiError.js';
import { normalizeModelNumber } from '../config/catalog-constants.js';
import { invalidateCatalogSnapshot } from './catalog-snapshot.service.js';

type DeviceListOptions = {
  q?: string;
  status?: string;
  device_type?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
};

function parseSort(
  sortBy?: string,
  fallback: Record<string, 1 | -1> = { brand: 1, device_name: 1 },
) {
  if (!sortBy) return fallback;
  const [field, dir] = String(sortBy).split(':');
  const allowed = new Set([
    'brand',
    'device_name',
    'model_number',
    'screen_size',
    'device_type',
    'status',
    'created_at',
  ]);
  if (!field || !allowed.has(field)) return fallback;
  return { [field]: dir === 'desc' ? -1 : 1 } as Record<string, 1 | -1>;
}

export async function listDevices(options: DeviceListOptions | string = {}) {
  // backward compat: listDevices(qString)
  const opts: DeviceListOptions = typeof options === 'string' ? { q: options } : options;
  const page = Math.max(1, Number(opts.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(opts.limit) || 100));
  const query: Record<string, any> = {};
  if (opts.q && opts.q.trim()) {
    const escaped = opts.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    query.$or = [
      { brand: regex },
      { device_name: regex },
      { series: regex },
      { model_number: regex },
    ];
  }
  if (opts.status === '0' || opts.status === '1') query.status = Number(opts.status);
  if (opts.device_type && ['laptop', 'tablet', 'mobile'].includes(opts.device_type))
    query.device_type = opts.device_type;

  const sort = parseSort(opts.sortBy);
  const [total_results, devices] = await Promise.all([
    Device.countDocuments(query),
    Device.find(query)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);
  const total_pages = Math.max(1, Math.ceil(total_results / limit));
  const results = devices.map((d: any) => ({
    ...d,
    id: String(d._id),
    compatible_product_ids: (d.compatible_product_ids || []).map(String),
  }));
  return {
    status: httpStatus.OK,
    message: 'Devices fetched successfully.',
    data: {
      results,
      devices: results, // backward compat
      page,
      limit,
      total_pages,
      total_results,
    },
  };
}

export async function createDevice(body: Record<string, any>) {
  const model_number = normalizeModelNumber(body.model_number);
  if (!model_number) throw new ApiError(httpStatus.BAD_REQUEST, 'Model number is required');

  const existing = await Device.findOne({ model_number }).lean();
  if (existing) throw new ApiError(httpStatus.CONFLICT, `Device ${model_number} already exists`);

  const compatible_product_ids = Array.isArray(body.compatible_product_ids)
    ? body.compatible_product_ids
        .filter((id: string) => mongoose.Types.ObjectId.isValid(id))
        .map((id: string) => new mongoose.Types.ObjectId(id))
    : [];

  const device = await Device.create({
    brand: String(body.brand).trim(),
    device_name: String(body.device_name).trim(),
    series: String(body.series || '').trim(),
    model_number,
    model_years: Array.isArray(body.model_years) ? body.model_years.map(Number) : [],
    screen_size: Number(body.screen_size),
    aspect_ratio: String(body.aspect_ratio || '').trim(),
    device_type: body.device_type || 'laptop',
    compatible_product_ids,
    status: body.status === 0 ? 0 : 1,
  });

  invalidateCatalogSnapshot();
  return {
    status: httpStatus.CREATED,
    message: 'Device created successfully.',
    data: { device },
  };
}

export async function updateDevice(deviceId: string, body: Record<string, any>) {
  const device = await Device.findById(deviceId);
  if (!device) throw new ApiError(httpStatus.NOT_FOUND, 'Device not found');

  if (body.brand !== undefined) device.brand = String(body.brand).trim();
  if (body.device_name !== undefined) device.device_name = String(body.device_name).trim();
  if (body.series !== undefined) device.series = String(body.series).trim();
  if (body.model_number !== undefined) {
    const model_number = normalizeModelNumber(body.model_number);
    if (!model_number) throw new ApiError(httpStatus.BAD_REQUEST, 'Model number is required');
    const existing = await Device.findOne({ model_number, _id: { $ne: device._id } }).lean();
    if (existing) throw new ApiError(httpStatus.CONFLICT, `Device ${model_number} already exists`);
    device.model_number = model_number;
  }
  if (Array.isArray(body.model_years)) device.model_years = body.model_years.map(Number);
  if (body.screen_size !== undefined) device.screen_size = Number(body.screen_size);
  if (body.aspect_ratio !== undefined) device.aspect_ratio = String(body.aspect_ratio).trim();
  if (body.device_type !== undefined) device.device_type = body.device_type;
  if (body.status !== undefined) device.status = body.status === 0 ? 0 : 1;
  if (Array.isArray(body.compatible_product_ids)) {
    device.compatible_product_ids = body.compatible_product_ids
      .filter((id: string) => mongoose.Types.ObjectId.isValid(id))
      .map((id: string) => new mongoose.Types.ObjectId(id));
  }

  await device.save();
  invalidateCatalogSnapshot();
  return {
    status: httpStatus.OK,
    message: 'Device updated successfully.',
    data: { device },
  };
}

export async function deleteDevice(deviceId: string) {
  const device = await Device.findById(deviceId);
  if (!device) throw new ApiError(httpStatus.NOT_FOUND, 'Device not found');
  await device.deleteOne();
  invalidateCatalogSnapshot();
  return { status: httpStatus.OK, message: 'Device deleted.' };
}
