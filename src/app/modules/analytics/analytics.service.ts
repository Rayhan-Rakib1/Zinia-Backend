import { PipelineStage, Types } from "mongoose";
import { CustomerModel } from "../customer/customer.model";
import { OrderItemModel } from "../orderitem/orderitem.model";
import { OrderModel } from "../order/order.model";
import { ProductModel } from "../product/product.model";
import { getGa4TrafficAndConversion } from "./ga4.service";
import { metaServices } from "../meta/meta.service";

const REVENUE_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "COMPLETED"];
const ORDER_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "COMPLETED", "CANCELLED", "RETURNED", "REFUNDED"];
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

type AnalyticsRangeDays = 7 | 30 | 90;

const clampRangeDays = (value: unknown): AnalyticsRangeDays => {
  const parsed = Number(value);
  if (![7, 30, 90].includes(parsed)) return 30;
  return parsed as AnalyticsRangeDays;
};

const getDhakaDayStart = (date: Date) => {
  const shifted = new Date(date.getTime() + DHAKA_OFFSET_MS);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - DHAKA_OFFSET_MS);
};

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
};

const getPercentChange = (current: number, previous: number) => {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
};

const getProductStockExpression = {
  $cond: [
    { $eq: ["$type", "VARIABLE"] },
    {
      $ifNull: [
        {
          $min: {
            $map: {
              input: {
                $filter: {
                  input: "$variants",
                  as: "variant",
                  cond: { $eq: ["$$variant.is_active", true] },
                },
              },
              as: "variant",
              in: "$$variant.stock_quantity",
            },
          },
        },
        0,
      ],
    },
    { $ifNull: ["$stock_quantity", 0] },
  ],
};

const getDashboardOverview = async (query: Record<string, unknown>) => {
  const rangeDays = clampRangeDays(query.rangeDays);
  const todayStart = getDhakaDayStart(new Date());
  const tomorrowStart = addDays(todayStart, 1);
  const yesterdayStart = addDays(todayStart, -1);
  const rangeStart = addDays(todayStart, -(rangeDays - 1));

  const activeOrderFilter = { status: { $in: REVENUE_STATUSES } };
  const todayFilter = { created_at: { $gte: todayStart, $lt: tomorrowStart } };
  const yesterdayFilter = { created_at: { $gte: yesterdayStart, $lt: todayStart } };

  const [
    todayOrders,
    yesterdayOrders,
    totalOrders,
    pendingOrders,
    deliveredOrders,
    totalCustomers,
    yesterdayCustomers,
    statusCounts,
    salesByDay,
    recentOrders,
    lowStockProducts,
    topSellingProducts,
    trafficAndConversion,
  ] = await Promise.all([
    OrderModel.aggregate([
      { $match: { ...activeOrderFilter, ...todayFilter } },
      { $group: { _id: null, totalSales: { $sum: "$total" }, totalOrders: { $sum: 1 } } },
    ]),
    OrderModel.aggregate([
      { $match: { ...activeOrderFilter, ...yesterdayFilter } },
      { $group: { _id: null, totalSales: { $sum: "$total" }, totalOrders: { $sum: 1 } } },
    ]),
    OrderModel.countDocuments({}),
    OrderModel.countDocuments({ status: "PENDING" }),
    OrderModel.countDocuments({ status: { $in: ["DELIVERED", "COMPLETED"] } }),
    CustomerModel.countDocuments({}),
    CustomerModel.countDocuments({ created_at: { $lt: todayStart } }),
    OrderModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    OrderModel.aggregate([
      { $match: { ...activeOrderFilter, created_at: { $gte: rangeStart, $lt: tomorrowStart } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$created_at",
              timezone: "Asia/Dhaka",
            },
          },
          value: { $sum: "$total" },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    OrderModel.find({})
      .populate({ path: "customer", select: "_id name email phone" })
      .sort({ created_at: -1 })
      .limit(5)
      .lean(),
    ProductModel.aggregate([
      {
        $lookup: {
          from: "productvariants",
          localField: "_id",
          foreignField: "product",
          as: "variants",
        },
      },
      {
        $addFields: {
          dashboard_stock: getProductStockExpression,
          dashboard_price: {
            $cond: [
              { $eq: ["$type", "VARIABLE"] },
              { $ifNull: [{ $min: "$variants.price" }, 0] },
              { $ifNull: ["$price", 0] },
            ],
          },
          dashboard_sku: {
            $cond: [
              { $eq: ["$type", "VARIABLE"] },
              { $ifNull: [{ $first: "$variants.sku" }, null] },
              "$sku",
            ],
          },
        },
      },
      {
        $match: {
          status: { $nin: ["DISCONTINUED"] },
          $expr: { $lte: ["$dashboard_stock", "$low_stock_threshold"] },
        },
      },
      { $sort: { dashboard_stock: 1, updated_at: -1 } },
      { $limit: 5 },
      {
        $project: {
          name: 1,
          slug: 1,
          sku: "$dashboard_sku",
          stock: "$dashboard_stock",
          threshold: "$low_stock_threshold",
          image: { $arrayElemAt: ["$images", 0] },
        },
      },
    ]),
    OrderItemModel.aggregate([
      {
        $lookup: {
          from: "orders",
          localField: "order_id",
          foreignField: "_id",
          as: "order",
        },
      },
      { $unwind: "$order" },
      { $match: { "order.status": { $in: REVENUE_STATUSES } } },
      {
        $group: {
          _id: "$product_id",
          name: { $first: "$product_name" },
          image: { $first: "$product_image" },
          sold: { $sum: "$quantity" },
          revenue: { $sum: "$total" },
        },
      },
      { $sort: { sold: -1, revenue: -1 } },
      { $limit: 5 },
    ] as PipelineStage[]),
    getGa4TrafficAndConversion(rangeDays),
  ]);

  const today = todayOrders[0] || { totalSales: 0, totalOrders: 0 };
  const yesterday = yesterdayOrders[0] || { totalSales: 0, totalOrders: 0 };
  const statusMap = new Map(statusCounts.map((item) => [item._id, item.count]));
  const salesMap = new Map(salesByDay.map((item) => [item._id, item.value]));
  const metaTracking = metaServices.getMetaTrackingStatus();

  const dailySales = Array.from({ length: rangeDays }, (_, index) => {
    const date = addDays(rangeStart, index);
    const label = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Dhaka",
      month: "short",
      day: "numeric",
    }).format(date);
    const key = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);

    return {
      label,
      value: Number(salesMap.get(key) || 0),
    };
  });

  const orderStatusSummary = ORDER_STATUSES.map((status) => {
    const count = Number(statusMap.get(status) || 0);
    return {
      status,
      count,
      percent: totalOrders > 0 ? (count / totalOrders) * 100 : 0,
    };
  });

  return {
    rangeDays,
    generatedAt: new Date().toISOString(),
    metrics: {
      todaySales: {
        value: Number(today.totalSales || 0),
        trend: getPercentChange(Number(today.totalSales || 0), Number(yesterday.totalSales || 0)),
      },
      totalOrders: {
        value: totalOrders,
        trend: getPercentChange(Number(today.totalOrders || 0), Number(yesterday.totalOrders || 0)),
      },
      pendingOrders: {
        value: pendingOrders,
      },
      deliveredOrders: {
        value: deliveredOrders,
      },
      totalCustomers: {
        value: totalCustomers,
        trend: getPercentChange(totalCustomers, yesterdayCustomers),
      },
      lowStockProducts: {
        value: lowStockProducts.length,
      },
    },
    salesOverview: dailySales,
    orderStatusSummary,
    recentOrders: recentOrders.map((order: any) => ({
      _id: order._id,
      order_number: order.order_number,
      customer_name: order.customer?.name || order.shipping_full_name,
      status: order.status,
      total: order.total,
      payment_method: order.payment_method,
      payment_status: order.payment_status,
      created_at: order.created_at,
    })),
    lowStockProducts,
    topSellingProducts: topSellingProducts.map((product) => ({
      _id: product._id instanceof Types.ObjectId ? product._id.toString() : product._id,
      name: product.name,
      image: product.image,
      sold: product.sold,
      revenue: product.revenue,
    })),
    trafficAndConversion,
    metaTracking,
    unavailable: {
      trafficAndConversion: trafficAndConversion.message,
      trackingEvents: metaTracking.conversionsApi.message,
    },
  };
};

export const analyticsServices = {
  getDashboardOverview,
};
