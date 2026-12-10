import { IsEmail, IsString, MinLength, IsOptional } from 'class-validator';
import { IsAlphanumeric, Length } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  name: string;

  @IsString()
  @IsAlphanumeric()
  @Length(3, 20)
  username: string;

  @IsString()
  phone?: string;
}

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  password: string;
}

export class ProfileUpdateDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @IsAlphanumeric()
  @Length(3, 20)
  username?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsString()
  currentPassword?: string;

  @IsOptional()
  @IsString()
  theme?: string;

  @IsOptional()
  @IsString()
  profilePicUrl?: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsString()
  datetimeFormat?: string;

  @IsOptional()
  @IsString()
  fontSize?: string;

  @IsOptional()
  @IsString()
  uiScaling?: string;

  @IsOptional()
  colorBlindMode?: boolean;

  @IsOptional()
  notifications?: {
    email?: boolean;
    push?: boolean;
    newsletter?: boolean;
  };

  @IsOptional()
  twoFactorEnabled?: boolean;

  @IsOptional()
  chatPreferences?: any;

  @IsOptional()
  @IsString()
  uiIntensity?: 'auto' | 'performance' | 'polish';
}

export class AuthResponseDto {
  access_token: string;
  user: {
    id: string;
    email: string;
    name: string;
    phone?: string;
    theme?: string;
    profilePicUrl?: string;
    language?: string;
    timezone?: string;
    datetimeFormat?: string;
    fontSize?: string;
    uiScaling?: string;
    colorBlindMode?: boolean;
    notifications?: {
      email?: boolean;
      push?: boolean;
      newsletter?: boolean;
    };
    twoFactorEnabled?: boolean;
    lastLoginAt?: string;
    emailVerified?: boolean;
    username: string;
    chatPreferences?: any;
    uiIntensity?: 'auto' | 'performance' | 'polish';
  };
}

export class CreateAgentHistoryDto {
  agentId: string;
  agentName: string;
  agentCategory: string;
  input: any;
  output: string;
}

export class UpdateAgentHistoryDto {
  output: string;
}

export class AgentHistoryResponseDto {
  id: string;
  agentId: string;
  agentName: string;
  agentCategory: string;
  input: any;
  output: string;
  createdAt: string;
  updatedAt: string;
}
