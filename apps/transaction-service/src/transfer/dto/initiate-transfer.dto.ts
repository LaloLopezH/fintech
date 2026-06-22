import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class InitiateTransferDto {
  @IsString()
  @MaxLength(64)
  sourceWalletId!: string;

  @IsString()
  @MaxLength(64)
  targetWalletId!: string;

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
  @MaxLength(64)
  correlationId?: string;
}
