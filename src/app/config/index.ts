import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.join(process.cwd(), '.env') });
    // console.log(process.env.DATABASE_URL);


const normalizeDatabaseUrl = () => {
  const configuredUrl =
    process.env.DATABASE_URL?.trim() ||
    process.env.MONGODB_URI?.trim();

  if (!configuredUrl) {
    return undefined;
  }

  return configuredUrl
    .replace(/^DATABASE_URL=/i, '')
    .replace(/^MONGODB_URI=/i, '')
    .trim();
};

export default {
  port: process.env.PORT || 5000,
  node_env: process.env.NODE_ENV || 'development',
  database_url: normalizeDatabaseUrl(),
  jwt_access_secret: process.env.JWT_ACCESS_SECRET,
  jwt_access_expires: process.env.JWT_ACCESS_EXPIRES || '1d',
  email_pass: process.env.EMAIL_PASS,
  email_user: process.env.EMAIL_USER,
  bcrypt_salt_rounds: process.env.BCRYPT_SALT_ROUNDS || '10',
  google_client_id: process.env.GOOGLE_CLIENT_ID,
  google_client_secret: process.env.GOOGLE_CLIENT_SECRET,
  google_callback_url: process.env.GOOGLE_CALLBACK_URL,
  google_analytics: {
    property_id: process.env.GOOGLE_ANALYTICS_PROPERTY_ID,
    measurement_id: process.env.GOOGLE_ANALYTICS_MEASUREMENT_ID,
    client_email: process.env.GOOGLE_ANALYTICS_CLIENT_EMAIL,
    private_key: process.env.GOOGLE_ANALYTICS_PRIVATE_KEY,
    credentials_json: process.env.GOOGLE_ANALYTICS_CREDENTIALS_JSON,
  },
  meta: {
    pixel_id: process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID,
    access_token: process.env.META_ACCESS_TOKEN,
    catalog_access_token: process.env.META_CATALOG_ACCESS_TOKEN || process.env.META_ACCESS_TOKEN,
    catalog_id: process.env.META_CATALOG_ID,
    graph_api_version: process.env.META_GRAPH_API_VERSION || 'v25.0',
    currency: process.env.META_CURRENCY || 'BDT',
    site_url: process.env.META_SITE_URL || process.env.CLIENT_URL || 'https://zinniabd.com',
    catalog_brand: process.env.META_CATALOG_BRAND || 'Zinnia Bangladesh',
    test_event_code: process.env.META_TEST_EVENT_CODE,
  },
  client_url: process.env.CLIENT_URL || 'http://localhost:3000',
  cors_origins: (
    process.env.CORS_ORIGINS ||
    [
      'http://localhost:3000',
      'http://localhost:3001',
      'https://admin.zinniabd.com',
      'https://zinniabd.com',
    ].join(',')
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  cloudflare_r2: {
    endpoint: process.env.CLOUDFLARE_R2_ENDPOINT,
    access_key_id: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID,
    secret_access_key: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
    bucket: process.env.CLOUDFLARE_R2_BUCKET,
    public_url: process.env.CLOUDFLARE_R2_PUBLIC_URL,
  },
  mongooseOptions: {
    serverSelectionTimeoutMS: 30000,
    connectTimeoutMS: 30000,
    socketTimeoutMS: 60000,
    retryWrites: true,
    w: 'majority',
    minPoolSize: 10,
    maxPoolSize: 50,
    tls: true,
    tlsAllowInvalidCertificates: false,
    tlsAllowInvalidHostnames: false,
    directConnection: false,
  },
};
