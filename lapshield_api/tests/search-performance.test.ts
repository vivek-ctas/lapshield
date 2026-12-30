process.env.NODE_ENV = 'test';
process.env.MONGODB_URL = process.env.MONGODB_URL || 'mongodb://127.0.0.1:27017/lapshield';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-123456';

import { afterEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { Product } from '../src/models/product.model.js';
import { Brand } from '../src/models/brand.model.js';
import { Category } from '../src/models/category.model.js';
import { Device } from '../src/models/device.model.js';
import {
  invalidateCatalogSnapshot,
  searchAutocomplete,
  queryCatalog,
} from '../src/services/catalog-snapshot.service.js';

function chainMock(value: unknown) {
  const obj: any = {
    sort: vi.fn(() => obj),
    select: vi.fn(() => obj),
    limit: vi.fn(() => obj),
    lean: vi.fn(async () => value),
  };
  return obj;
}

describe('Search performance (5,000 products, §7 / §11.2)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    invalidateCatalogSnapshot();
  });

  it('serves autocomplete and catalog queries with low p95 latency at 5,000 products', async () => {
    const brands = ['Apple', 'Dell', 'HP', 'Lenovo', 'Asus', 'Acer', 'Samsung'];
    const devices = [
      'MacBook Pro',
      'MacBook Air',
      'XPS',
      'ThinkPad',
      'IdeaPad',
      'Zenbook',
      'Pavilion',
    ];
    const big = Array.from({ length: 5000 }, (_, i) => {
      const brand = brands[i % brands.length]!;
      const dev = devices[i % devices.length]!;
      const sz = [13.3, 13.6, 14, 14.2, 15.6, 16, 16.2][i % 7]!;
      return {
        _id: new mongoose.Types.ObjectId(),
        slug: `${brand.toLowerCase()}-${dev.toLowerCase().replace(/\s+/g, '-')}-${i}`,
        name: `${dev} ${sz} Privacy Screen Guard ${brand}`,
        subtitle: 'Precision fit',
        price: 1000 + (i % 30) * 50,
        images: [{ url: 'https://cdn.example.com/p.png' }],
        size: String(sz),
        screen_size: sz,
        product_type: i % 2 === 0 ? 'PRIVACY' : 'SCREEN_PROTECTOR',
        is_privacy: i % 2 === 0,
        device_type: i % 25 === 0 ? 'tablet' : 'laptop',
        brand,
        device_name: dev,
        series: dev.split(' ').pop(),
        model_numbers: [`A${3100 + (i % 900)}`],
        model_years: [2022 + (i % 5)],
        aspect_ratio: '16:10',
        finish: i % 3 === 0 ? 'Matte' : 'Glossy',
        tags: [],
        search_keywords: [],
        category_ids: [],
        is_available: true,
        created_at: new Date('2026-01-01T00:00:00.000Z'),
      };
    });

    vi.spyOn(Product, 'find').mockImplementation(() => chainMock(big) as any);
    vi.spyOn(Brand, 'find').mockImplementation(
      () =>
        chainMock(
          brands.map((name, idx) => ({
            _id: new mongoose.Types.ObjectId(),
            name,
            slug: name.toLowerCase(),
            aliases: idx === 0 ? ['mac', 'macbook'] : [],
            status: 1,
          })),
        ) as any,
    );
    vi.spyOn(Category, 'find').mockImplementation(() => chainMock([]) as any);
    vi.spyOn(Device, 'find').mockImplementation(() => chainMock([]) as any);

    // Warm snapshot build once
    await searchAutocomplete('macbook');

    const queries = [
      'macbook',
      'lenovo thinkpad',
      'a31',
      '13.3',
      'macbok',
      'privacy screen',
      'hp pavilion 2024',
      'dell xps 16',
    ];

    const samples: number[] = [];
    for (let round = 0; round < 20; round += 1) {
      for (const q of queries) {
        const t0 = performance.now();
        const res = await searchAutocomplete(`${q} ${round}`);
        samples.push(performance.now() - t0);
        expect(Array.isArray(res.products)).toBe(true);
      }
    }
    samples.sort((a, b) => a - b);
    const p95 = samples[Math.floor(samples.length * 0.95)] ?? 0;

    // Catalog query over 5,000 docs also completes quickly
    const t0 = performance.now();
    const cat = await queryCatalog({ brand: ['Apple'], size: ['14.2'], page: 1, limit: 12 });
    const catMs = performance.now() - t0;

    console.log(
      `[PERF] 5000 products — autocomplete p95: ${p95.toFixed(2)} ms, catalog filtered query: ${catMs.toFixed(2)} ms`,
    );
    expect(p95).toBeLessThan(150);
    expect(catMs).toBeLessThan(200);
    expect(cat.results.length).toBeLessThanOrEqual(12);
  });
});
