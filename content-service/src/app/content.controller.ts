import { Controller, Post, Get, Body, Param, UseGuards } from '@nestjs/common';
import { ContentService } from './content.service';
import { CreateContentDto, ContentResponseDto } from './dto/content.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('content')
@UseGuards(JwtAuthGuard)
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  @Post()
  async createContent(@Body() createContentDto: CreateContentDto): Promise<ContentResponseDto> {
    return this.contentService.createContent(createContentDto);
  }

  @Get('user/:userId')
  async getUserContent(@Param('userId') userId: string): Promise<ContentResponseDto[]> {
    return this.contentService.getUserContent(userId);
  }

  @Get(':id')
  async getContentById(@Param('id') id: string): Promise<ContentResponseDto> {
    return this.contentService.getContentById(id);
  }
} 