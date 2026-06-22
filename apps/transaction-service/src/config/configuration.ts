export default () => ({
  port: parseInt(process.env.PORT ?? '3003', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  database: {
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    username: process.env.DATABASE_USER ?? 'fintech',
    password: process.env.DATABASE_PASSWORD ?? 'fintech_secret',
    name: process.env.DATABASE_NAME ?? 'fintech',
    schema: 'transaction',
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },
  rabbitmq: {
    url: process.env.RABBITMQ_URL ?? 'amqp://fintech:fintech_secret@localhost:5672',
    enabled: process.env.RABBITMQ_ENABLED !== 'false',
  },
  workersEnabled: process.env.WORKERS_ENABLED !== 'false',
  internalApiKey: process.env.INTERNAL_API_KEY ?? 'fintech-internal-api-key-change-me',
  workerId: process.env.WORKER_ID ?? 'txn-worker-1',
  circuitBreaker: {
    failureThreshold: parseInt(process.env.CB_FAILURE_THRESHOLD ?? '5', 10),
    resetTimeoutMs: parseInt(process.env.CB_RESET_TIMEOUT_MS ?? '30000', 10),
  },
  retry: {
    maxAttempts: parseInt(process.env.RETRY_MAX_ATTEMPTS ?? '5', 10),
  },
  lockTtlSeconds: 30,
  velocityLimitPerMinute: parseInt(process.env.VELOCITY_LIMIT_PER_MINUTE ?? '10', 10),
});
