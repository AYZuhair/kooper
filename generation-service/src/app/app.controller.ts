import { Controller, Get, Post, Body } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getData() {
    return this.appService.getData();
  }

  @Post('generate')
  generateContent(@Body() body: { prompt: string }) {
    return this.appService.generateContent(body.prompt);
  }
}
