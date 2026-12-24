import httpStatus from 'http-status';
import { Order } from '../models/order.model.js';
import { Product } from '../models/product.model.js';
import { Lead } from '../models/lead.model.js';

export const getDashboardSummary = async () => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    totalOrders,
    pendingAgg,
    revenueAgg,
    todayOrders,
    publishedProducts,
    newLeads,
    lowStockCount,
    topProducts,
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
    Lead.countDocuments({ status: 'new' }),
    Product.countDocuments({ status: 1, track_stock: true, stock_quantity: { $lte: 5 } }),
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
  ]);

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
      newLeads,
      lowStockCount,
      topProducts,
    },
  };
};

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

  return {
    status: httpStatus.OK,
    message: 'Sales trend fetched.',
    data: { range, trend: rows.map((r) => ({ date: r._id, orders: r.orders, revenue: r.revenue })) },
  };
};
