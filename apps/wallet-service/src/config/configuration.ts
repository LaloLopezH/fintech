export default () => ({
  port: parseInt(process.env.PORT ?? '3002', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  database: {
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    username: process.env.DATABASE_USER ?? 'fintech',
    password: process.env.DATABASE_PASSWORD ?? 'fintech_secret',
    name: process.env.DATABASE_NAME ?? 'fintech',
    schema: 'wallet',
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
    balanceTtlSeconds: 30,
    movementsTtlSeconds: 30,
  },
  rabbitmq: {
    url: process.env.RABBITMQ_URL ?? 'amqp://fintech:fintech_secret@localhost:5672',
    queue: 'wallet.queue',
    exchange: 'domain.events',
  },
  internalApiKey: process.env.INTERNAL_API_KEY ?? 'fintech-internal-api-key-change-me',
  transactionService: {
    url: process.env.TRANSACTION_SERVICE_URL ?? 'http://transaction-service:3003',
  },
});
