import { IsEnum, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { TransactionType } from '@fintech/shared-kernel';

export class CreateTransactionDto {
  @IsString()
  @MaxLength(64)
  walletId!: string;

  @IsEnum(TransactionType)
  type!: TransactionType;

  @IsString()
  @Matches(/^\d+(\.\d{1,4})?$/)
  amount!: string;

  @IsString()
  @MaxLength(3)
  currency!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  reference?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  externalReference?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  correlationId?: string;

  @IsOptional()
  metadata?: Record<string, unknown>;
}
