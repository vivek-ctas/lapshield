import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import config from '../config/config.js';
import { logger } from '../config/logger.js';
import { Product } from '../models/product.model.js';
import { BlogPost } from '../models/blog-post.model.js';
import { ContentSection } from '../models/content-section.model.js';
import { SiteSetting } from '../models/site-setting.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const run = async () => {
  const catalogPath = pathToFileURL(
    path.resolve(__dirname, '../../../lapshield_website/src/data/catalog.ts'),
  ).href;
  const blogPath = pathToFileURL(
    path.resolve(__dirname, '../../../lapshield_website/src/data/blog.ts'),
  ).href;

  const {
    BRAND,
    HOME_GALLERY,
    PILLARS,
    INSTALL_STEPS,
    REVIEWS,
    STATS,
    PRODUCTS,
  } = (await import(catalogPath)) as any;
  const { BLOG_ENTRIES } = (await import(blogPath)) as any;

  await mongoose.connect(config.mongoose.url);
  logger.info(`[SEED-STATIC] Connected to ${config.mongoose.url}`);

  // 1. Upsert Site Settings (brand + defaults)
  await SiteSetting.findOneAndUpdate(
    { key: 'default' },
    {
      $setOnInsert: {
        key: 'default',
        shipping: {
          free_shipping_min_items: 3,
          shipping_fee: 80,
          method_label: 'Standard Shipping By Delhivery / Amazon / Shiprocket',
        },
        payment: {
          upi_id: '8185047354@ybl',
          payee_name: 'Lapshield Techy',
          gpay_number: '8185047354',
          phonepe_number: '8185047354',
          instruction_text:
            'Pay via PhonePe / GPay on 8185047354 and enter your order code as the payment note.',
        },
        notifications: {
          admin_emails: [BRAND.email],
        },
        orders: {
          unpaid_expiry_hours: 0,
        },
      },
      $set: {
        brand: {
          name: BRAND.name,
          tagline: BRAND.tagline,
          email: BRAND.email,
          phone_display: BRAND.phoneDisplay,
          phone_href: BRAND.phoneHref,
          whatsapp_number: BRAND.whatsappNumber,
          website: BRAND.website,
          address: 'Hyderabad, Telangana, India',
          logo_url: BRAND.logoUrl,
          hero_image: BRAND.heroImage,
          privacy_image: BRAND.privacyImage,
          blue_light_image: BRAND.blueLightImage,
          clear_image: BRAND.clearImage,
          social_links: [
            { name: 'Facebook', href: 'https://www.facebook.com/' },
            { name: 'Instagram', href: 'https://www.instagram.com/' },
            { name: 'LinkedIn', href: 'https://www.linkedin.com/' },
            { name: 'X', href: 'https://www.twitter.com/' },
          ],
        },
      },
    },
    { upsert: true, new: true },
  );
  logger.info('[SEED-STATIC] Upserted site settings.');

  // 2. Upsert Content Sections
  const sections: Record<string, any[]> = {
    home_gallery: HOME_GALLERY,
    pillars: PILLARS,
    install_steps: INSTALL_STEPS,
    reviews: REVIEWS,
    stats: STATS,
  };

  for (const [key, items] of Object.entries(sections)) {
    await ContentSection.findOneAndUpdate(
      { key },
      { $set: { key, items } },
      { upsert: true, new: true },
    );
  }
  logger.info(`[SEED-STATIC] Upserted ${Object.keys(sections).length} content sections.`);

  // 3. Upsert Products by slug
  for (let i = 0; i < PRODUCTS.length; i += 1) {
    const p = PRODUCTS[i];
    if (!p) continue;
    await Product.findOneAndUpdate(
      { slug: p.slug },
      {
        $set: {
          name: p.name,
          slug: p.slug,
          subtitle: p.subtitle,
          ribbon: p.ribbon,
          short_description: p.description || p.subtitle,
          description: p.description || p.subtitle,
          full_html: p.fullHtml || '',
          price: p.price,
          size: p.size,
          product_type: p.type || 'PRIVACY',
          images: p.image ? [{ url: p.image, alt: p.name }] : [],
          is_available: true,
          sort_order: i + 1,
          status: 1,
        },
      },
      { upsert: true, new: true },
    );
  }
  logger.info(`[SEED-STATIC] Upserted ${PRODUCTS.length} products.`);

  // 4. Upsert Blog Posts by slug
  for (const post of BLOG_ENTRIES) {
    await BlogPost.findOneAndUpdate(
      { slug: post.slug },
      {
        $set: {
          title: post.title,
          slug: post.slug,
          excerpt: post.description,
          cover_image: post.image,
          content: post.content,
          read_time: post.readTime,
          published_at: new Date(post.date),
          status: 1,
        },
      },
      { upsert: true, new: true },
    );
  }
  logger.info(`[SEED-STATIC] Upserted ${BLOG_ENTRIES.length} blog posts.`);

  await mongoose.disconnect();
  logger.info('[SEED-STATIC] Completed.');
};

run().catch((err) => {
  logger.error(`[SEED-STATIC] failed: ${(err as Error).message}`);
  process.exit(1);
});
