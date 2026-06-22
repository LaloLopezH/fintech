import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { DownstreamClient } from '../../src/resilience/downstream.client';
import { Rfc7807ExceptionFilter } from '../../src/filters/rfc7807-exception.filter';

describe('API BFF (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  const downstream = {
    request: jest.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DownstreamClient)
      .useValue(downstream)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.useGlobalFilters(new Rfc7807ExceptionFilter());
    await app.init();

    jwtService = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('proxies login to auth-service', async () => {
    downstream.request.mockResolvedValue({
      data: { token: 'jwt-token', expiresIn: 3600 },
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send({ username: 'senior.backend', password: 'Password123' })
      .expect(201);

    expect(response.body).toEqual({ token: 'jwt-token', expiresIn: 3600 });
    expect(downstream.request).toHaveBeenCalledWith(
      'auth',
      expect.objectContaining({
        method: 'POST',
        url: expect.stringContaining('/internal/auth/login'),
      }),
    );
  });

  it('returns wallet balance when authorized', async () => {
    downstream.request.mockResolvedValue({
      data: {
        walletId: 'wal_001',
        currency: 'PEN',
        availableBalance: '1500.00',
      },
    });

    const token = jwtService.sign({ sub: 'usr_1', username: 'senior.backend', role: 'USER' });

    const response = await request(app.getHttpServer())
      .get('/api/v1/wallets/wal_001/balance')
      .query({ currency: 'PEN' })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toEqual({
      walletId: 'wal_001',
      currency: 'PEN',
      availableBalance: '1500.00',
    });
  });

  it('returns paginated movements when authorized', async () => {
    downstream.request.mockResolvedValue({
      data: {
        walletId: 'wal_001',
        page: 1,
        pageSize: 20,
        total: 1,
        movements: [{ transactionId: 'txn_1', amount: '10.00', type: 'DEBIT', status: 'COMPLETED' }],
      },
    });

    const token = jwtService.sign({ sub: 'usr_1', username: 'senior.backend', role: 'USER' });

    const response = await request(app.getHttpServer())
      .get('/api/v1/wallets/wal_001/movements')
      .query({ page: '1', pageSize: '20', sort: 'createdAt:DESC' })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.page).toBe(1);
    expect(response.body.pageSize).toBe(20);
    expect(response.body.total).toBe(1);
    expect(response.body.movements).toHaveLength(1);
  });

  it('requires Idempotency-Key for transaction creation', async () => {
    const token = jwtService.sign({ sub: 'usr_1', username: 'senior.backend', role: 'USER' });

    await request(app.getHttpServer())
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send({
        walletId: 'wal_001',
        type: 'DEBIT',
        amount: '10.00',
        currency: 'PEN',
      })
      .expect(400);
  });

  it('proxies transaction creation with idempotency header', async () => {
    downstream.request.mockResolvedValue({
      data: { transactionId: 'txn_1', status: 'COMPLETED' },
    });

    const token = jwtService.sign({ sub: 'usr_1', username: 'senior.backend', role: 'USER' });

    const response = await request(app.getHttpServer())
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'bff-e2e-001')
      .set('Content-Type', 'application/json')
      .send({
        walletId: 'wal_001',
        type: 'DEBIT',
        amount: '10.00',
        currency: 'PEN',
        description: 'BFF e2e debit',
      })
      .expect(201);

    expect(response.body.transactionId).toBe('txn_1');
    expect(downstream.request).toHaveBeenCalledWith(
      'transaction',
      expect.objectContaining({
        headers: expect.objectContaining({ 'Idempotency-Key': 'bff-e2e-001' }),
      }),
    );
  });
});
