process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL ??= 'silent';
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-0123456789';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-0123456789';
process.env.ADMIN_EMAIL ??= 'admin@voyago.test';
process.env.ADMIN_PASSWORD ??= 'admin-password-123';
// Server URLs without a database (CI: service containers). Tests use their own
// MongoDB database and Redis logical DB 15, so they never touch dev data.
const mongo = (process.env.MONGO_TEST_URL ?? 'mongodb://127.0.0.1:27017').replace(/\/+$/, '');
const redis = (process.env.REDIS_TEST_URL ?? 'redis://127.0.0.1:6379').replace(/\/+$/, '');
process.env.MONGO_URI = `${mongo}/VoyaGo-User-test`;
process.env.REDIS_URL = `${redis}/15`;
