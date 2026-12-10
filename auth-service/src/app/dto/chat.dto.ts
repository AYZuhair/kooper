import { IsString, IsArray, IsOptional, IsNotEmpty, IsUUID, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class ChatMessageDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsString()
  @IsOptional()
  agentId?: string;

  @IsString()
  @IsOptional()
  agentName?: string;

  @IsString()
  @IsNotEmpty()
  sender: string;

  @IsString()
  @IsOptional()
  senderName?: string;

  @IsString()
  @IsOptional()
  senderAvatar?: string;

  @IsString()
  @IsNotEmpty()
  text: string;

  @IsString()
  @IsNotEmpty()
  createdAt: string;

  @IsString()
  @IsOptional()
  mediaUrl?: string;

  @IsString()
  @IsOptional()
  replyToMessageId?: string;

  @IsArray()
  @IsOptional()
  mentions?: string[];

  @IsOptional()
  reactions?: { [emoji: string]: string[] };

  @IsArray()
  @IsOptional()
  readBy?: string[];

  @IsOptional()
  isPinned?: boolean;

  @IsOptional()
  systemEvent?: {
    type: string;
    data: any;
  };
}

export class CreateChatSessionDto {
  @IsArray()
  @IsString({ each: true })
  participantIds: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  agentIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  agentNames?: string[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChatMessageDto)
  @IsOptional()
  messages?: ChatMessageDto[];

  @IsString()
  @IsOptional()
  groupName?: string;

  @IsString()
  @IsOptional()
  groupAvatar?: string;
}

export class UpdateChatSessionDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChatMessageDto)
  messages?: ChatMessageDto[];

  @IsString()
  @IsOptional()
  groupName?: string;

  @IsString()
  @IsOptional()
  groupAvatar?: string;
}

export class ChatSessionResponseDto {
  id: string;
  participants: { id: string; username: string; name: string; profilePicUrl?: string }[];
  isGroup: boolean;
  groupName?: string;
  groupAvatar?: string;
  agentIds: string[];
  agentNames: string[];
  messages: ChatMessageDto[];
  createdAt: string;
  updatedAt: string;
} 