import httpStatus from 'http-status';
import { Order } from '../models/order.model.js';
import { Product } from '../models/product.model.js';
import { Lead } from '../models/lead.model.js';
import { BlogPost } from '../models/blog-post.model.js';
import { Brand } from '../models/brand.model.js';
import { Category } from '../models/category.model.js';
import { Device } from '../models/device.model.js';
import { SystemLog } from '../models/system-log.model.js';

export const getDashboardSummary = async () => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [
    totalOrders,
    pendingAgg,
    revenueAgg,
    todayOrders,
    publishedProducts,
    draftProducts,
    outOfStockProducts,
    publishedBlogPosts,
    newLeads,
    lowStockCount,
    activeBrands,
    totalBrands,
    activeCategories,
    totalCategories,
    activeDevices,
    totalDevices,
    productsByDeviceTypeRaw,
    productsByBrandRaw,
    logs24h,
    failed24h,
    recentLogsRaw,
    topProducts,
    statusAgg,
    recentOrdersRaw,
    recentLeadsRaw,
  ] = await Promise.all([
    Order.countDocuments({}),
    Order.aggregate([
      { $match: { status: 'pending_payment' } },
      { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$total' } } },
    ]),
    Order.aggregate([
      { $match: { status: { $in: ['payment_verified', 'shipped', 'delivered'] } } },
      { $group: { _id: null, totalRevenue: { $sum: '$total' } } },
    ]),
    Order.countDocuments({ created_at: { $gte: startOfToday } }),
    Product.countDocuments({ status: 1 }),
    Product.countDocuments({ status: 0 }),
    Product.countDocuments({ status: 1, is_available: false }),
    BlogPost.countDocuments({ status: 1 }),
    Lead.countDocuments({ status: 'new' }),
    Product.countDocuments({ status: 1, track_stock: true, stock_quantity: { $lte: 5 } }),
    Brand.countDocuments({ status: 1 }),
    Brand.countDocuments({ status: { $ne: 2 } }),
    Category.countDocuments({ status: 1 }),
    Category.countDocuments({ status: { $ne: 2 } }),
    Device.countDocuments({ status: 1 }),
    Device.countDocuments({ status: { $ne: 2 } }),
    Product.aggregate([
      { $match: { status: 1 } },
      { $group: { _id: '$device_type', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Product.aggregate([
      { $match: { status: 1, brand: { $nin: ['', null] } } },
      { $group: { _id: '$brand', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
    ]),
    SystemLog.countDocuments({ created_at: { $gte: since24h } }),
    SystemLog.countDocuments({ created_at: { $gte: since24h }, success: false }),
    SystemLog.find({})
      .sort({ created_at: -1 })
      .limit(5)
      .select('operation action key user_email success message created_at')
      .lean(),
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.slug',
          name: { $first: '$items.name' },
          units: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.line_total' },
        },
      },
      { $sort: { units: -1 } },
      { $limit: 5 },
    ]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.find({})
      .sort({ created_at: -1 })
      .limit(5)
      .select('order_code customer total status payment.status created_at')
      .lean(),
    Lead.find({}).sort({ created_at: -1 }).limit(5).select('name email status created_at').lean(),
  ]);

  const ordersByStatus: Record<string, number> = {
    pending_payment: 0,
    payment_verified: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };
  for (const row of statusAgg) {
    if (row._id && row._id in ordersByStatus) {
      ordersByStatus[row._id] = row.count;
    }
  }

  return {
    status: httpStatus.OK,
    message: 'Dashboard summary fetched.',
    data: {
      totalOrders,
      pendingPaymentsCount: pendingAgg[0]?.count || 0,
      pendingPaymentsAmount: pendingAgg[0]?.amount || 0,
      totalRevenue: revenueAgg[0]?.totalRevenue || 0,
      todayOrders,
      publishedProducts,
      publishedBlogPosts,
      newLeads,
      lowStockCount,
      catalogStats: {
        draftProducts,
        outOfStockProducts,
        activeBrands,
        totalBrands,
        activeCategories,
        totalCategories,
        activeDevices,
        totalDevices,
      },
      productsByDeviceType: productsByDeviceTypeRaw.map((row: any) => ({
        type: String(row._id || 'laptop'),
        count: Number(row.count || 0),
      })),
      productsByBrand: productsByBrandRaw.map((row: any) => ({
        brand: String(row._id || 'Other'),
        count: Number(row.count || 0),
      })),
      systemHealth: {
        logs24h,
        failed24h,
      },
      recentLogs: recentLogsRaw.map((log: any) => ({
        id: String(log._id),
        operation: String(log.operation || 'UPDATE'),
        action: log.action || null,
        key: String(log.key || 'system'),
        user_email: log.user_email || null,
        success: log.success !== false,
        message: log.message || null,
        created_at: log.created_at,
      })),
      topProducts,
      ordersByStatus,
      recentOrders: recentOrdersRaw.map((o: any) => ({
        id: String(o._id),
        order_code: o.order_code,
        customer_name: o.customer?.name || 'Customer',
        total: o.total,
        status: o.status,
        payment_status: o.payment?.status || 'pending',
        created_at: o.created_at,
      })),
      recentLeads: recentLeadsRaw.map((l: any) => ({
        id: String(l._id),
        name: l.name,
        email: l.email,
        status: l.status,
        created_at: l.created_at,
      })),
    },
  };
};

function formatIstDateKey(d: Date): string {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const ist = new Date(d.getTime() + istOffsetMs);
  return ist.toISOString().slice(0, 10);
}

export const getSalesTrend = async (range: '7d' | '30d' = '7d') => {
  const days = range === '30d' ? 30 : 7;
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  since.setHours(0, 0, 0, 0);

  const rows = await Order.aggregate([
    { $match: { created_at: { $gte: since }, status: { $ne: 'cancelled' } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$created_at', timezone: '+05:30' } },
        orders: { $sum: 1 },
        revenue: { $sum: '$total' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const byDate = new Map<string, { orders: number; revenue: number }>();
  for (const r of rows) {
    byDate.set(r._id, { orders: r.orders, revenue: r.revenue });
  }

  const trend: Array<{ date: string; orders: number; revenue: number }> = [];
  for (let i = 0; i < days; i += 1) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = formatIstDateKey(d);
    const hit = byDate.get(key);
    trend.push({
      date: key,
      orders: hit?.orders || 0,
      revenue: hit?.revenue || 0,
    });
  }

  return {
    status: httpStatus.OK,
    message: 'Sales trend fetched.',
    data: { range, trend },
  };
};
