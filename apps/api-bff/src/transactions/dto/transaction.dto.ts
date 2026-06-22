import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TransactionType } from '@fintech/shared-kernel';

export class CreateTransactionDto {
  @ApiProperty({ example: 'wal_001' })
  @IsString()
  @IsNotEmpty()
  walletId!: string;

  @ApiProperty({ enum: TransactionType })
  @IsEnum(TransactionType)
  type!: TransactionType;

  @ApiProperty({ example: '25.50' })
  @IsString()
  @Matches(/^\d+(\.\d{1,4})?$/)
  amount!: string;

  @ApiProperty({ example: 'PEN' })
  @IsString()
  @MinLength(3)
  currency!: string;

  @ApiPropertyOptional({ example: 'Pago QR comercio' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'qr_789456' })
  @IsOptional()
  @IsString()
  externalReference?: string;
}

export class TransferDto {
  @ApiProperty({ example: 'wal_001' })
  @IsString()
  @IsNotEmpty()
  sourceWalletId!: string;

  @ApiProperty({ example: 'wal_002' })
  @IsString()
  @IsNotEmpty()
  targetWalletId!: string;

  @ApiProperty({ example: '100.00' })
  @IsString()
  @Matches(/^\d+(\.\d{1,4})?$/)
  amount!: string;

  @ApiProperty({ example: 'PEN' })
  @IsString()
  currency!: string;

  @ApiPropertyOptional({ example: 'Transferencia entre usuarios' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class ReversalDto {
  @ApiPropertyOptional({ example: 'Merchant refund' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ example: 'rev_123456' })
  @IsOptional()
  @IsString()
  externalReference?: string;
}
