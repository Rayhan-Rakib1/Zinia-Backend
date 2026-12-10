# Zinnia Ecommerce Server

<div align="center">

![Zinnia](https://img.shields.io/badge/Zinnia-Ecommerce-orange?style=for-the-badge)
![Version](https://img.shields.io/badge/version-1.0.0-green?style=for-the-badge)
![License](https://img.shields.io/badge/license-ISC-orange?style=for-the-badge)

A production-oriented ecommerce REST API for Zinnia Bangladesh, built with Node.js, Express 5, TypeScript, and MongoDB.

[Features](#-features) • [Technology Stack](#-technology-stack) • [Installation](#-installation) • [API Documentation](#-api-documentation) • [Deployment](#-deployment)

</div>

---

## Table of Contents

- [Overview](#-overview)
- [Features](#-features)
- [Technology Stack](#-technology-stack)
- [Architecture](#-architecture)
- [Installation](#-installation)
- [Environment Variables](#-environment-variables)
- [Database Setup](#-database-setup)
- [API Documentation](#-api-documentation)
- [Deployment](#-deployment)
- [Project Structure](#-project-structure)
- [Scripts](#-scripts)
- [Contributing](#-contributing)
- [License](#-license)

---

## Overview

Zinnia Ecommerce Server is the backend API for the Zinnia storefront and administration platform. It provides customer authentication, catalog management, carts, wishlist and address handling, checkout and order management, coupons, landing pages, banners, analytics, and Meta Catalog integration.

### Highlights

- Role-based customer and admin authentication
- JWT and Google OAuth login support
- MongoDB/Mongoose ecommerce data models
- Product variants, categories, and image uploads
- Cart, wishlist, address, coupon, and order workflows
- Admin dashboard analytics and customer management
- Cloudflare R2 file storage
- Google Analytics 4 and Meta Pixel/Catalog support
- Centralized validation and error handling

---

## Features

### Authentication and Users

- Customer registration and login
- Password reset through OTP
- JWT-based request authorization
- Google OAuth 2.0 login
- Current-user and admin profile endpoints
- Customer blocking status enforcement

### Catalog Management

- Category and variant management
- Product creation and updates
- Product image and meta-image uploads
- Featured, new-arrival, search, and suggested-product endpoints
- Public product lookup by slug
- Product variant support

### Shopping Experience

- Add, update, and remove cart items
- Customer wishlist
- Customer address management
- Guest order tracking
- Checkout preview and order creation
- Coupon validation and coupon usage

### Orders and Customers

- Customer order history
- Guest and authenticated checkout
- Admin order creation
- Order status updates
- Payment status updates
- Customer status management
- Admin order and customer views

### Storefront Content

- Banner management
- Public and admin landing pages
- Meta/Catalog integration
- Meta event forwarding
- Google Analytics reporting

### Administration

- Super-admin seeding
- Admin authentication and profile endpoints
- Dashboard overview analytics
- Coupon and catalog administration
- Category, product, and variant CRUD operations

---

## Technology Stack

### Backend

- Node.js
- Express 5
- TypeScript
- Mongoose 9
- MongoDB

### Authentication and Security

- JSON Web Tokens
- bcrypt
- Passport.js
- Google OAuth 2.0
- Cookie-based tokens
- CORS allow-list
- Zod request validation

### Integrations and Services

- Cloudflare R2 via AWS S3 SDK
- Nodemailer
- Google Analytics 4
- Meta Pixel and Meta Catalog
- Multer for multipart uploads

### Development and Deployment

- ts-node-dev
- TypeScript compiler
- ESLint
- Prettier
- Vercel

---

## Architecture

The API follows a modular Express structure:

- **Routes** map HTTP endpoints under `/api/v1`
- **Controllers** handle HTTP requests and responses
- **Services** contain business logic
- **Models** define Mongoose schemas and database behavior
- **Validations** validate request bodies and parameters with Zod
- **Middlewares** handle authentication, authorization, uploads, CORS, and errors
- **Scripts** provide administrative seeding and database maintenance

---

## Installation

### Prerequisites

- Node.js 18 or later
- npm or Bun
- MongoDB or MongoDB Atlas
- Cloudflare R2 credentials for file uploads
- Google OAuth credentials if Google login is enabled

### 1. Clone the Repository

```bash
git clone https://github.com/Rayhan-Rakib1/Zinia-Backend.git
cd Zinia-Backend
```

### 2. Install Dependencies

Using npm:

```bash
npm install
```

Using Bun:

```bash
bun install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=mongodb://127.0.0.1:27017/zinnia

JWT_ACCESS_SECRET=replace-with-a-long-random-secret
JWT_ACCESS_EXPIRES=1d
BCRYPT_SALT_ROUNDS=10

EMAIL_USER=
EMAIL_PASS=

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:5000/api/v1/auth/google/callback

CLIENT_URL=http://localhost:3000
CORS_ORIGINS=http://localhost:3000,http://localhost:3001,https://admin.zinniabd.com,https://zinniabd.com

CLOUDFLARE_R2_ENDPOINT=
CLOUDFLARE_R2_ACCESS_KEY_ID=
CLOUDFLARE_R2_SECRET_ACCESS_KEY=
CLOUDFLARE_R2_BUCKET=
CLOUDFLARE_R2_PUBLIC_URL=

GOOGLE_ANALYTICS_PROPERTY_ID=
GOOGLE_ANALYTICS_MEASUREMENT_ID=
GOOGLE_ANALYTICS_CLIENT_EMAIL=
GOOGLE_ANALYTICS_PRIVATE_KEY=
GOOGLE_ANALYTICS_CREDENTIALS_JSON=

META_PIXEL_ID=
META_ACCESS_TOKEN=
META_CATALOG_ACCESS_TOKEN=
META_CATALOG_ID=
META_GRAPH_API_VERSION=v25.0
META_CURRENCY=BDT
META_SITE_URL=https://zinniabd.com
META_CATALOG_BRAND=Zinnia Bangladesh
META_TEST_EVENT_CODE=
```

> Never commit real secrets or credentials to Git.

### 4. Run the Development Server

```bash
npm run dev
```

The default server URL is:

```text
http://localhost:5000
```

Verify the server by opening:

```text
http://localhost:5000/
```

Expected response:

```text
Hello From Ecommerce Server!
```

---

## Environment Variables

| Variable | Purpose |
| --- | --- |
| `PORT` | API server port |
| `NODE_ENV` | Development or production mode |
| `DATABASE_URL` | MongoDB connection string |
| `JWT_ACCESS_SECRET` | JWT signing secret |
| `JWT_ACCESS_EXPIRES` | JWT lifetime |
| `BCRYPT_SALT_ROUNDS` | Password hashing cost |
| `EMAIL_USER` | SMTP/Nodemailer account |
| `EMAIL_PASS` | SMTP/Nodemailer password |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `GOOGLE_CALLBACK_URL` | Google OAuth callback URL |
| `CLIENT_URL` | Frontend URL used for redirects |
| `CORS_ORIGINS` | Comma-separated allowed origins |
| `CLOUDFLARE_R2_*` | Cloudflare R2 connection and public URL |
| `GOOGLE_ANALYTICS_*` | Google Analytics 4 credentials |
| `META_*` | Meta Pixel and Catalog configuration |

---

## Database Setup

The application connects automatically to MongoDB when the server starts.

Example local MongoDB connection:

```text
mongodb://127.0.0.1:27017/zinnia
```

Example MongoDB Atlas connection:

```text
mongodb+srv://<username>:<password>@<cluster>.mongodb.net/zinnia
```

### Seed the Super Admin

```bash
npm run seed:admin
```

Review the admin seeding script before running it in production and replace placeholder credentials with environment-based values.

### Seed Categories

```bash
npm run seed:category
```

### Create Commerce Indexes

```bash
npm run migrate:commerce-indexes
```

---

## API Documentation

### Base URLs

```text
Local: http://localhost:5000/api/v1
Production: https://your-deployed-domain/api/v1
```

### Authentication

Protected endpoints require a valid JWT. Depending on the endpoint, authentication is provided through the configured cookie or Bearer authorization header:

```http
Authorization: Bearer <access-token>
Cookie: <auth-cookie>
```

### Main Route Groups

| Resource | Base Path |
| --- | --- |
| Authentication | `/api/v1/auth` |
| Users | `/api/v1/user` |
| Admin | `/api/v1/admin` |
| Customers | `/api/v1/customer` |
| Categories | `/api/v1/category` |
| Variants | `/api/v1/variant` |
| Products | `/api/v1/product` |
| Cart | `/api/v1/cart` |
| Orders | `/api/v1/order` |
| Wishlist | `/api/v1/wishlist` |
| Addresses | `/api/v1/address` |
| Coupons | `/api/v1/coupon` |
| Banners | `/api/v1/banner` |
| Analytics | `/api/v1/analytics` |
| Meta | `/api/v1/meta` |
| Landing Pages | `/api/v1/landing-page` |

### Authentication Endpoints

```http
POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/forgot-password
POST   /api/v1/auth/verify-otp
POST   /api/v1/auth/reset-password
GET    /api/v1/auth/me
GET    /api/v1/auth/google
GET    /api/v1/auth/google/callback
```

### Catalog Endpoints

```http
GET    /api/v1/category
POST   /api/v1/category
GET    /api/v1/product
GET    /api/v1/product/featured
GET    /api/v1/product/new-arrivals
GET    /api/v1/product/search
GET    /api/v1/product/slug/:slug
POST   /api/v1/product
PATCH  /api/v1/product/:id
DELETE /api/v1/product/:id
```

### Cart, Wishlist, and Address Endpoints

```http
POST   /api/v1/cart/add-item
GET    /api/v1/cart/my-cart
DELETE /api/v1/cart/remove-item
PATCH  /api/v1/cart/update-quantity

GET    /api/v1/wishlist/my-wishlist
GET    /api/v1/address/my-addresses
```

### Order Endpoints

```http
POST   /api/v1/order/preview
POST   /api/v1/order
POST   /api/v1/order/create-order
POST   /api/v1/order/track
GET    /api/v1/order/my-orders
GET    /api/v1/order/my-orders/:id
GET    /api/v1/order/admin/all
POST   /api/v1/order/admin/create
GET    /api/v1/order/admin/:id
PATCH  /api/v1/order/admin/:id/status
PATCH  /api/v1/order/admin/:id/payment-status
```

### Analytics and Meta Endpoints

```http
GET    /api/v1/analytics/admin/overview
POST   /api/v1/meta/events
```

### Successful Response Format

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Request successful",
  "meta": null,
  "data": {}
}
```

### Error Response Format

```json
{
  "statusCode": 400,
  "success": false,
  "message": "Validation error"
}
```

---

## Deployment

### Build for Production

```bash
npm run build
```

The compiled JavaScript is written to the `dist/` directory.

### Start Compiled Output

```bash
node dist/server.js
```

### Deploy to Vercel

The repository includes `vercel.json`, configured to serve `dist/server.js`.

Before deployment:

1. Set all required environment variables in Vercel.
2. Run `npm run build` locally or through the deployment build step.
3. Use a production MongoDB connection string.
4. Configure the production frontend URLs in `CLIENT_URL` and `CORS_ORIGINS`.
5. Set the Google OAuth callback to the deployed API URL.

```bash
vercel
vercel --prod
```

---

## Project Structure

```text
src/
├── app.ts
├── server.ts
├── app/
│   ├── builder/
│   │   └── QueryBuilder.ts
│   ├── config/
│   │   └── index.ts
│   ├── constants/
│   ├── errors/
│   ├── interface/
│   ├── middlewares/
│   ├── modules/
│   │   ├── address/
│   │   ├── admin/
│   │   ├── analytics/
│   │   ├── auth/
│   │   ├── banner/
│   │   ├── cart/
│   │   ├── category/
│   │   ├── coupon/
│   │   ├── customer/
│   │   ├── landingpage/
│   │   ├── meta/
│   │   ├── order/
│   │   ├── product/
│   │   ├── review/
│   │   ├── user/
│   │   ├── variant/
│   │   └── wishlist/
│   ├── routes/
│   │   └── index.ts
│   └── utils/
│       ├── multer.ts
│       ├── r2Storage.ts
│       ├── sendOtp.ts
│       └── sendResponse.ts
└── scripts/
    ├── createSuperAdmin.ts
    ├── migrateCommerceIndexes.ts
    └── seedCategory.ts
```

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server with hot reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Fix ESLint issues |
| `npm run prettier` | Format source files |
| `npm run prettier:fix` | Format source files with Prettier |
| `npm run seed:admin` | Create or update the seeded super admin |
| `npm run seed:category` | Seed default categories |
| `npm run migrate:commerce-indexes` | Create ecommerce database indexes |

---

## Contributing

1. Create a feature branch from the main branch.
2. Keep module changes isolated and follow the existing route/controller/service/model pattern.
3. Add Zod validation for externally submitted data.
4. Run linting and a TypeScript build before opening a pull request.
5. Do not commit `.env`, credentials, or private keys.

```bash
npm run lint
npm run build
```

---

## License

This project is licensed under the ISC License.

---

## Author

**Zinnia Bangladesh**

GitHub: [Rayhan-Rakib1/Zinia-Backend](https://github.com/Rayhan-Rakib1/Zinia-Backend)
