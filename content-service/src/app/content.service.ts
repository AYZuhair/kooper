import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GeneratedContent } from './entities/generated-content.entity';
import { CreateContentDto, ContentResponseDto } from './dto/content.dto';

@Injectable()
export class ContentService {
  constructor(
    @InjectRepository(GeneratedContent)
    private contentRepository: Repository<GeneratedContent>,
  ) {}

  async createContent(createContentDto: CreateContentDto): Promise<ContentResponseDto> {
    const content = this.contentRepository.create(createContentDto);
    const savedContent = await this.contentRepository.save(content);
    
    return {
      id: savedContent.id,
      content: savedContent.content,
      userId: savedContent.userId,
      agentId: savedContent.agentId,
      prompt: savedContent.prompt,
      createdAt: savedContent.createdAt,
      updatedAt: savedContent.updatedAt,
    };
  }

  async getUserContent(userId: string): Promise<ContentResponseDto[]> {
    const contents = await this.contentRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });

    return contents.map(content => ({
      id: content.id,
      content: content.content,
      userId: content.userId,
      agentId: content.agentId,
      prompt: content.prompt,
      createdAt: content.createdAt,
      updatedAt: content.updatedAt,
    }));
  }

  async getContentById(id: string): Promise<ContentResponseDto> {
    const content = await this.contentRepository.findOne({ where: { id } });
    if (!content) {
      throw new Error('Content not found');
    }

    return {
      id: content.id,
      content: content.content,
      userId: content.userId,
      agentId: content.agentId,
      prompt: content.prompt,
      createdAt: content.createdAt,
      updatedAt: content.updatedAt,
    };
  }
} 