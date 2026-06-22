export default () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  services: {
    auth: process.env.AUTH_SERVICE_URL ?? 'http://localhost:3001',
    wallet: process.env.WALLET_SERVICE_URL ?? 'http://localhost:3002',
    transaction: process.env.TRANSACTION_SERVICE_URL ?? 'http://localhost:3003',
    audit: process.env.AUDIT_SERVICE_URL ?? 'http://localhost:3004',
    admin: process.env.ADMIN_SERVICE_URL ?? 'http://localhost:3005',
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? 'fintech-jwt-secret-change-in-production-min-32-chars',
  },
  internalApiKey: process.env.INTERNAL_API_KEY ?? 'fintech-internal-api-key-change-me',
  circuitBreaker: {
    failureThreshold: parseInt(process.env.CB_FAILURE_THRESHOLD ?? '5', 10),
    resetTimeoutMs: parseInt(process.env.CB_RESET_TIMEOUT_MS ?? '30000', 10),
    requestTimeoutMs: 10000,
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },
});
