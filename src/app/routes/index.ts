import { Router } from 'express';
import { userRoutes } from '../modules/user/user.route';
import { authRoutes } from '../modules/auth/auth.route';
import { couponRoutes } from '../modules/coupon/coupon.route';
import { adminRoutes } from '../modules/admin/admin.route';
import { categoryRoutes } from '../modules/category/category.route';
import { variantRoutes } from '../modules/variant/variant.route';
import { productRoutes } from '../modules/product/product.route';
import { cartRoutes } from '../modules/cart/cart.route';
import { orderRoutes } from '../modules/order/order.route';
import { wishlistRoutes } from '../modules/wishlist/wishlist.route';
import { addressRoutes } from '../modules/address/address.route';
import { customerRoutes } from '../modules/customer/customer.route';
import { bannerRoutes } from '../modules/banner/banner.route';
import { analyticsRoutes } from '../modules/analytics/analytics.route';
import { metaRoutes } from '../modules/meta/meta.route';
import { landingPageRoutes } from '../modules/landingpage/landingpage.route';

const router = Router();

const routes = [
  {
    path: '/user',
    route: userRoutes,
  },
  {
    path: '/auth',
    route: authRoutes,
  },
  {
    path: '/category',
    route: categoryRoutes,
  },
  {
    path: '/variant',
    route: variantRoutes,
  },
  {
    path: '/admin',
    route: adminRoutes
  },
  {
    path: '/coupon',
    route: couponRoutes,
  },
  {
    path: "/product",
    route: productRoutes
  },
  {
    path: "/cart",
    route: cartRoutes
  },
  {
    path: "/order",
    route: orderRoutes
  },
  {
    path: "/wishlist",
    route: wishlistRoutes
  },
  {
    path: "/address",
    route: addressRoutes
  },
  {
    path: "/customer",
    route: customerRoutes
  },
  {
    path: "/banner",
    route: bannerRoutes
  },
  {
    path: "/analytics",
    route: analyticsRoutes
  },
  {
    path: "/meta",
    route: metaRoutes
  },
  {
    path: "/landing-page",
    route: landingPageRoutes
  }
];

routes.forEach((route) => router.use(route.path, route.route));

const allRoutes = router;
export default allRoutes;
