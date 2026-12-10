import { Controller, Get, Param, NotFoundException, Query } from '@nestjs/common';
import { AppService } from './app.service';
import { Agent } from '../types';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getData() {
    return this.appService.getData();
  }

  @Get('agents')
  getAllAgents(
    @Query('search') search?: string,
    @Query('category') category?: string
  ): Agent[] {
    return this.appService.getFilteredAgents(search, category);
  }

  @Get('agents/:id')
  getAgentById(@Param('id') id: string): Agent {
    const agent = this.appService.getAgentById(id);
    if (!agent) {
      throw new NotFoundException(`Agent with ID ${id} not found`);
    }
    return agent;
  }
}
