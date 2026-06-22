import { IsArray, IsOptional, IsString } from 'class-validator';

export class ReplayEventsDto {
  @IsOptional()
  filter?: Record<string, unknown>;
}

export class ReplayDlqDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  messageIds?: string[];
}
