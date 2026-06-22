export default () => ({
  port: parseInt(process.env.PORT ?? '3005', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  database: {
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    username: process.env.DATABASE_USER ?? 'fintech',
    password: process.env.DATABASE_PASSWORD ?? 'fintech_secret',
    name: process.env.DATABASE_NAME ?? 'fintech',
    schema: 'admin',
  },
  services: {
    transaction: process.env.TRANSACTION_SERVICE_URL ?? 'http://localhost:3003',
    audit: process.env.AUDIT_SERVICE_URL ?? 'http://localhost:3004',
    wallet: process.env.WALLET_SERVICE_URL ?? 'http://localhost:3002',
  },
  internalApiKey: process.env.INTERNAL_API_KEY ?? 'fintech-internal-api-key-change-me',
  rabbitmq: {
    url: process.env.RABBITMQ_URL ?? 'amqp://fintech:fintech_secret@localhost:5672',
  },
});
