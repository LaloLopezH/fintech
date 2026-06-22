import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ReverseTransactionDto {
  @IsString()
  @MaxLength(64)
  transactionId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  reason?: string;
}
