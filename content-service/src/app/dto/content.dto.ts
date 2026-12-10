import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateContentDto {
  @IsString()
  @IsNotEmpty()
  content: string;

  @IsString()
  @IsNotEmpty()
  userId: string;

  @IsString()
  @IsOptional()
  agentId?: string;

  @IsString()
  @IsOptional()
  prompt?: string;
}

export class ContentResponseDto {
  id: string;
  content: string;
  userId: string;
  agentId?: string;
  prompt?: string;
  createdAt: Date;
  updatedAt: Date;
} 