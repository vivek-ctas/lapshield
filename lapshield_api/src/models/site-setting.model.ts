import mongoose, { type Document, Schema } from 'mongoose';
import { toJSON } from './plugins/toJSON.plugin.js';

export interface ISiteSetting extends Document {
  key: string;
  brand: {
    name: string;
    tagline: string;
    email: string;
    phone_display: string;
    phone_href: string;
    whatsapp_number: string;
    website: string;
    address: string;
    logo_url: string;
    hero_image: string;
    privacy_image: string;
    blue_light_image: string;
    clear_image: string;
    social_links: Array<{ name: string; href: string }>;
  };
  shipping: {
    free_shipping_min_items: number;
    shipping_fee: number;
    method_label: string;
  };
  payment: {
    upi_id: string;
    payee_name: string;
    gpay_number: string;
    phonepe_number: string;
    instruction_text: string;
    qr_image_url?: string;
  };
  notifications: {
    admin_emails: string[];
  };
  orders: {
    unpaid_expiry_hours: number;
  };
  created_at: Date;
  updated_at: Date;
}

const siteSettingSchema = new Schema<ISiteSetting>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    brand: {
      name: { type: String, default: 'Lapshield' },
      tagline: { type: String, default: 'Millimeter-exact laptop screen guards, factory-direct.' },
      email: { type: String, default: 'lapshieldtechy@gmail.com' },
      phone_display: { type: String, default: '9519521212' },
      phone_href: { type: String, default: 'tel:+919519521212' },
      whatsapp_number: { type: String, default: '919519521212' },
      website: { type: String, default: 'www.lapshield.in' },
      address: { type: String, default: 'Hyderabad, Telangana, India' },
      logo_url: {
        type: String,
        default:
          'https://assets.zyrosite.com/cdn-cgi/image/format=auto,w=768,fit=crop/2SpwSwMzOzgJrLgJ/site-logo-copy-N6pAfa71bneHKv4a.png',
      },
      hero_image: {
        type: String,
        default:
          'https://assets.zyrosite.com/cdn-cgi/image/format=auto,w=1440,fit=crop/2SpwSwMzOzgJrLgJ/matte-finish-laptop-TBhIDfNuVIeweNAt.jpg',
      },
      privacy_image: {
        type: String,
        default:
          'https://assets.zyrosite.com/2SpwSwMzOzgJrLgJ/7797f750-d7d9-4393-bf10-24a08418dd72-9zFgz5TPRDZtNZYh.jpg',
      },
      blue_light_image: {
        type: String,
        default:
          'https://assets.zyrosite.com/2SpwSwMzOzgJrLgJ/anti-blue-laptop-bVaxBCKTZJLfkZJp.jpg',
      },
      clear_image: {
        type: String,
        default:
          'https://assets.zyrosite.com/2SpwSwMzOzgJrLgJ/laptop-screen-guard-clear-cmV0CDaZiu5lAbeD.jpg',
      },
      social_links: {
        type: [
          {
            name: { type: String, required: true },
            href: { type: String, required: true },
          },
        ],
        default: [
          { name: 'Facebook', href: 'https://www.facebook.com/' },
          { name: 'Instagram', href: 'https://www.instagram.com/' },
          { name: 'LinkedIn', href: 'https://www.linkedin.com/' },
          { name: 'X', href: 'https://www.twitter.com/' },
        ],
      },
    },
    shipping: {
      free_shipping_min_items: { type: Number, default: 3, min: 1 },
      shipping_fee: { type: Number, default: 80, min: 0 },
      method_label: {
        type: String,
        default: 'Standard Shipping By Delhivery / Amazon / Shiprocket',
      },
    },
    payment: {
      upi_id: { type: String, default: '8185047354@ybl' },
      payee_name: { type: String, default: 'Lapshield Techy' },
      gpay_number: { type: String, default: '8185047354' },
      phonepe_number: { type: String, default: '8185047354' },
      instruction_text: {
        type: String,
        default:
          'Pay via PhonePe / GPay on 8185047354 and enter your order code as the payment note.',
      },
      qr_image_url: { type: String, default: '' },
    },
    notifications: {
      admin_emails: { type: [String], default: ['lapshieldtechy@gmail.com'] },
    },
    orders: {
      unpaid_expiry_hours: { type: Number, default: 0, min: 0 },
    },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

siteSettingSchema.plugin(toJSON);

export const SiteSetting = mongoose.model<ISiteSetting>('tbl_site_setting', siteSettingSchema);
