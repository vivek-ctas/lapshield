import mongoose from 'mongoose';
import config from '../config/config.js';
import { Device } from '../models/device.model.js';
import { Product } from '../models/product.model.js';
import { logger } from '../config/logger.js';

interface DeviceSeedItem {
  brand: string;
  device_name: string;
  series: string;
  model_number: string;
  model_years: number[];
  screen_size: number;
  aspect_ratio: string;
  device_type: 'laptop' | 'tablet' | 'mobile';
}

const DEVICES: DeviceSeedItem[] = [
  {
    brand: 'Apple',
    device_name: 'MacBook Air 13-inch M4',
    series: 'MacBook Air',
    model_number: 'A3240',
    model_years: [2025, 2026],
    screen_size: 13.6,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Apple',
    device_name: 'MacBook Air 15-inch M4',
    series: 'MacBook Air',
    model_number: 'A3241',
    model_years: [2025, 2026],
    screen_size: 15.3,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Apple',
    device_name: 'MacBook Air 13-inch M3',
    series: 'MacBook Air',
    model_number: 'A3113',
    model_years: [2024],
    screen_size: 13.6,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Apple',
    device_name: 'MacBook Air 15-inch M3',
    series: 'MacBook Air',
    model_number: 'A3114',
    model_years: [2024],
    screen_size: 15.3,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Apple',
    device_name: 'MacBook Air 15-inch M2',
    series: 'MacBook Air',
    model_number: 'A2941',
    model_years: [2023],
    screen_size: 15.3,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Apple',
    device_name: 'MacBook Air 13-inch M2',
    series: 'MacBook Air',
    model_number: 'A2681',
    model_years: [2022, 2023],
    screen_size: 13.6,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Apple',
    device_name: 'MacBook Pro 14-inch M3/M4',
    series: 'MacBook Pro',
    model_number: 'A2992',
    model_years: [2023, 2024, 2025],
    screen_size: 14.2,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Apple',
    device_name: 'MacBook Pro 16-inch M3/M4',
    series: 'MacBook Pro',
    model_number: 'A2991',
    model_years: [2023, 2024, 2025],
    screen_size: 16.2,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Dell',
    device_name: 'Dell XPS 13',
    series: 'XPS',
    model_number: '9340',
    model_years: [2024, 2025],
    screen_size: 13.4,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Dell',
    device_name: 'Dell XPS 15',
    series: 'XPS',
    model_number: '9530',
    model_years: [2023, 2024],
    screen_size: 15.6,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Dell',
    device_name: 'Dell Inspiron 14',
    series: 'Inspiron',
    model_number: '5440',
    model_years: [2024, 2025],
    screen_size: 14,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Dell',
    device_name: 'Dell Inspiron 15',
    series: 'Inspiron',
    model_number: '3530',
    model_years: [2023, 2024, 2025],
    screen_size: 15.6,
    aspect_ratio: '16:9',
    device_type: 'laptop',
  },
  {
    brand: 'HP',
    device_name: 'HP Pavilion 14',
    series: 'Pavilion',
    model_number: '14-dv2000',
    model_years: [2023, 2024],
    screen_size: 14,
    aspect_ratio: '16:9',
    device_type: 'laptop',
  },
  {
    brand: 'HP',
    device_name: 'HP Pavilion 15',
    series: 'Pavilion',
    model_number: '15-eg3000',
    model_years: [2023, 2024, 2025],
    screen_size: 15.6,
    aspect_ratio: '16:9',
    device_type: 'laptop',
  },
  {
    brand: 'HP',
    device_name: 'HP Spectre x360 14',
    series: 'Spectre',
    model_number: '14-eu0000',
    model_years: [2024, 2025],
    screen_size: 14,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Lenovo',
    device_name: 'Lenovo ThinkPad X1 Carbon Gen 12',
    series: 'ThinkPad',
    model_number: '21KC',
    model_years: [2024, 2025],
    screen_size: 14,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Lenovo',
    device_name: 'Lenovo IdeaPad Slim 5 14',
    series: 'IdeaPad',
    model_number: '14IMH9',
    model_years: [2024, 2025],
    screen_size: 14,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Lenovo',
    device_name: 'Lenovo IdeaPad Slim 3 15',
    series: 'IdeaPad',
    model_number: '15IAH8',
    model_years: [2023, 2024],
    screen_size: 15.6,
    aspect_ratio: '16:9',
    device_type: 'laptop',
  },
  {
    brand: 'Asus',
    device_name: 'Asus Zenbook 14 OLED',
    series: 'Zenbook',
    model_number: 'UX3405',
    model_years: [2024, 2025],
    screen_size: 14,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Asus',
    device_name: 'Asus VivoBook 15',
    series: 'VivoBook',
    model_number: 'X1504',
    model_years: [2023, 2024, 2025],
    screen_size: 15.6,
    aspect_ratio: '16:9',
    device_type: 'laptop',
  },
  {
    brand: 'Acer',
    device_name: 'Acer Swift Go 14',
    series: 'Swift',
    model_number: 'SFG14-73',
    model_years: [2024, 2025],
    screen_size: 14,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Samsung',
    device_name: 'Samsung Galaxy Book4 Pro 14',
    series: 'Galaxy Book',
    model_number: 'NP940XGK',
    model_years: [2024, 2025],
    screen_size: 14,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
  {
    brand: 'Samsung',
    device_name: 'Samsung Galaxy Book4 Pro 16',
    series: 'Galaxy Book',
    model_number: 'NP960XGK',
    model_years: [2024, 2025],
    screen_size: 16,
    aspect_ratio: '16:10',
    device_type: 'laptop',
  },
];

async function main() {
  await mongoose.connect(config.mongoose.url);
  const products = await Product.find({ status: 1 })
    .select('_id name brand size screen_size device_type')
    .lean();

  let upserted = 0;
  for (const d of DEVICES) {
    const matchedIds = products
      .filter((p: any) => {
        if (p.device_type && p.device_type !== d.device_type) return false;
        const pSize =
          typeof p.screen_size === 'number' ? p.screen_size : parseFloat(String(p.size || '0'));
        if (!pSize) return false;
        const sizeClose = Math.abs(pSize - d.screen_size) <= 0.7;
        const brandMatch =
          !p.brand ||
          p.brand.toLowerCase() === 'universal' ||
          p.brand.toLowerCase() === d.brand.toLowerCase();
        return sizeClose && brandMatch;
      })
      .map((p: any) => p._id);

    await Device.findOneAndUpdate(
      { model_number: d.model_number },
      {
        $set: {
          ...d,
          compatible_product_ids: matchedIds,
          status: 1,
        },
      },
      { upsert: true, new: true },
    );
    upserted += 1;
  }

  logger.info(`Seeded/updated ${upserted} devices in tbl_device.`);
  process.exit(0);
}

main().catch((err) => {
  logger.error(err);
  process.exit(1);
});
