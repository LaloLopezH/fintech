import { Injectable, Logger } from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';

import { ConfigService } from '@nestjs/config';

import axios from 'axios';

import { Repository } from 'typeorm';

import { generateId } from '@fintech/shared-kernel';

import { ReconciliationRunEntity } from '../database/entities/reconciliation-run.entity';

import { ReconciliationIssueEntity } from '../database/entities/reconciliation-issue.entity';

import { ReplayRunEntity } from '../database/entities/replay-run.entity';

import { DlqMessageEntity } from '../database/entities/dlq-message.entity';

import { DlqConsumerService } from '../messaging/dlq-consumer.service';



@Injectable()

export class AdminService {

  private readonly logger = new Logger(AdminService.name);



  constructor(

    @InjectRepository(ReconciliationRunEntity)

    private readonly reconciliationRuns: Repository<ReconciliationRunEntity>,

    @InjectRepository(ReconciliationIssueEntity)

    private readonly reconciliationIssues: Repository<ReconciliationIssueEntity>,

    @InjectRepository(ReplayRunEntity)

    private readonly replayRuns: Repository<ReplayRunEntity>,

    @InjectRepository(DlqMessageEntity)

    private readonly dlqMessages: Repository<DlqMessageEntity>,

    private readonly config: ConfigService,

    private readonly dlqConsumer: DlqConsumerService,

  ) {}



  async runReconciliation(): Promise<ReconciliationRunEntity> {

    const runId = generateId('rec');

    let run: ReconciliationRunEntity = await this.reconciliationRuns.save({

      id: runId,

      status: 'RUNNING',

      issuesFound: 0,

      summary: null,

      completedAt: null,

    });



    const issues: Partial<ReconciliationIssueEntity>[] = [];

    const headers = { 'X-Internal-Api-Key': this.config.get<string>('internalApiKey') };



    try {

      const transactionUrl = this.config.get<string>('services.transaction');

      const response = await axios.post(

        `${transactionUrl}/internal/reconcile`,

        {},

        { headers, timeout: 10000 },

      );



      const data = response.data as {

        valid: boolean;

        issues: Array<{ code: string; message: string; details?: Record<string, unknown> }>;

      };



      run.summary = response.data as Record<string, unknown>;

      run.status = data.valid ? 'COMPLETED' : 'COMPLETED_WITH_ISSUES';



      for (const issue of data.issues ?? []) {

        issues.push({

          id: generateId('iss'),

          runId,

          severity: issue.code.includes('LEDGER') ? 'HIGH' : 'MEDIUM',

          code: issue.code,

          message: issue.message,

          details: issue.details ?? null,

        });

      }

    } catch (error) {

      this.logger.warn('Transaction reconcile unavailable, running basic checks');



      const auditUrl = this.config.get<string>('services.audit');

      try {

        const chain = await axios.get(`${auditUrl}/internal/audit/verify-chain`, {

          headers,

          timeout: 5000,

        });



        if (!(chain.data as { valid: boolean }).valid) {

          issues.push({

            id: generateId('iss'),

            runId,

            severity: 'HIGH',

            code: 'AUDIT_CHAIN_INVALID',

            message: 'Audit chain verification failed',

            details: chain.data as Record<string, unknown>,

          });

        }

      } catch {

        issues.push({

          id: generateId('iss'),

          runId,

          severity: 'MEDIUM',

          code: 'AUDIT_UNAVAILABLE',

          message: 'Could not verify audit chain',

          details: null,

        });

      }



      run.summary = { mode: 'basic_checks', transactionServiceAvailable: false };

      run.status = issues.length ? 'COMPLETED_WITH_ISSUES' : 'COMPLETED';

    }



    if (issues.length) {

      await this.reconciliationIssues.save(issues);

      run.issuesFound = issues.length;

    }



    run.completedAt = new Date();

    return this.reconciliationRuns.save(run);

  }



  async replayEvents(filter?: Record<string, unknown>): Promise<ReplayRunEntity> {

    const run = await this.replayRuns.save({
      id: generateId('rpl'),
      status: 'RUNNING',
      eventsRequested: 0,
      eventsReplayed: 0,
      filter: filter ?? null,
    });



    try {

      const transactionUrl = this.config.get<string>('services.transaction');

      const headers = { 'X-Internal-Api-Key': this.config.get<string>('internalApiKey') };

      const response = await axios.post(

        `${transactionUrl}/internal/replay/outbox`,

        filter ?? {},

        { headers, timeout: 30000 },

      );



      const data = response.data as { replayed: number; eventIds: string[] };

      run.eventsRequested = Array.isArray(filter?.eventIds) ? (filter.eventIds as string[]).length : data.replayed;

      run.eventsReplayed = data.replayed;

      run.status = 'COMPLETED';

    } catch (error) {

      this.logger.error('Replay engine failed', error);

      run.status = 'FAILED';

    }



    run.completedAt = new Date();

    return this.replayRuns.save(run);

  }



  async replayDlq(messageIds?: string[]): Promise<{ replayed: number; messages: DlqMessageEntity[] }> {

    const qb = this.dlqMessages.createQueryBuilder('d').where('d.status = :status', { status: 'PENDING' });



    if (messageIds?.length) {

      qb.andWhere('d.id IN (:...ids)', { ids: messageIds });

    }



    const messages = await qb.getMany();

    const now = new Date();



    for (const message of messages) {

      await this.dlqConsumer.republish(message);

      message.status = 'REPLAYED';

      message.replayedAt = now;

    }



    await this.dlqMessages.save(messages);

    return { replayed: messages.length, messages };

  }



  async getMetricsSummary() {

    const [reconciliationCount, openIssues, replayCount, dlqPending] = await Promise.all([

      this.reconciliationRuns.count(),

      this.reconciliationIssues.count(),

      this.replayRuns.count(),

      this.dlqMessages.count({ where: { status: 'PENDING' } }),

    ]);



    const lastRun = await this.reconciliationRuns.find({

      order: { startedAt: 'DESC' },

      take: 1,

    });



    return {

      reconciliationRuns: reconciliationCount,

      reconciliationIssues: openIssues,

      replayRuns: replayCount,

      dlqPending,

      lastReconciliationRun: lastRun[0] ?? null,

    };

  }

}


