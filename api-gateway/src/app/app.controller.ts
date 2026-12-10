import { Controller, Get, Post, Body, Param, Req, All } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getData() {
    return this.appService.getData();
  }

  // Agent service routes
  @All('agents')
  async proxyAgents(@Req() req: any) {
    // Correctly extract the subpath and query string
    const fullUrl = req.url; 
    const pathWithQuery = fullUrl.includes('?') ? fullUrl.substring(fullUrl.indexOf('?')) : '';
    return this.appService.proxyToAgentService(
      `agents${pathWithQuery}`,
      req.method,
      req.body,
      req.headers,
    );
  }

  @All('agents/:id')
  async proxyAgentById(@Param('id') id: string, @Req() req: any) {
    return this.appService.proxyToAgentService(
      `agents/${id}`,
      req.method,
      req.body,
      req.headers,
    );
  }

  // Generation service routes
  @All('generate')
  async proxyGenerate(@Req() req: any) {
    const fullUrl = req.url;
    const pathWithQuery = fullUrl.includes('?') ? fullUrl.substring(fullUrl.indexOf('?')) : '';
    
    // Proxy request to Generation Service
    const response = await this.appService.proxyToGenerationService(
      `generate${pathWithQuery}`,
      req.method,
      req.body,
      req.headers,
    );

    // Track AI token usage asynchronously if it was a generation POST
    if (req.method === 'POST' && response && response.usage) {
      this.appService.proxyToAuthService('auth/usage/record', 'POST', {
        userId: req.user?.sub, // JWT payload
        agentId: req.body?.agentId || 'assistant',
        agentName: req.body?.agentName || 'Co-pilot',
        agentCategory: req.body?.agentCategory,
        promptTokens: response.usage.prompt_tokens || 0,
        completionTokens: response.usage.completion_tokens || 0
      }, {
        'Authorization': req.headers.authorization
      }).catch(err => console.error('Failed to report token usage:', err.message));
    }

    // Only return the content so we don't break frontend contracts, or return full if they want it
    // Wait, the client expects { content: string }, let's keep it safe. 
    // Actually, returning usage is fine, but to strictly preserve the contract:
    return { content: response.content };
  }

  // Content service routes
  @All('content')
  async proxyContent(@Req() req: any) {
    return this.appService.proxyToContentService(
      'content',
      req.method,
      req.body,
      req.headers,
    );
  }

  @All('content/:id')
  async proxyContentById(@Param('id') id: string, @Req() req: any) {
    return this.appService.proxyToContentService(
      `content/${id}`,
      req.method,
      req.body,
      req.headers,
    );
  }

  @All('content/user/:userId')
  async proxyUserContent(@Param('userId') userId: string, @Req() req: any) {
    return this.appService.proxyToContentService(
      `content/user/${userId}`,
      req.method,
      req.body,
      req.headers,
    );
  }

  // Auth service routes
  @All('auth/(.*)')
  async proxyAuth(@Req() req: any) {
    // Remove /api/auth from the start of the URL
    const path = req.url.replace(/^\/api\/auth/, '');
    return this.appService.proxyToAuthService(
      `auth${path}`,
      req.method,
      req.body,
      req.headers,
    );
  }

  @All('auth')
  async proxyAuthRoot(@Req() req: any) {
    const path = req.url.replace(/^\/api\/auth/, '');
    return this.appService.proxyToAuthService(
      `auth${path}`,
      req.method,
      req.body,
      req.headers,
    );
  }

  // Admin service routes (hosted in auth-service)
  @All('admin/(.*)')
  async proxyAdmin(@Req() req: any) {
    const path = req.url.replace(/^\/api\/admin/, '');
    return this.appService.proxyToAuthService(
      `admin${path}`,
      req.method,
      req.body,
      req.headers,
    );
  }

  @All('admin')
  async proxyAdminRoot(@Req() req: any) {
    const path = req.url.replace(/^\/api\/admin/, '');
    return this.appService.proxyToAuthService(
      `admin${path}`,
      req.method,
      req.body,
      req.headers,
    );
  }

  // Standalone Sys-Admin routes
  @All('sys-admin/(.*)')
  async proxySysAdmin(@Req() req: any) {
    const path = req.url.replace(/^\/api\/sys-admin/, '');
    return this.appService.proxyToAuthService(
      `sys-admin${path}`,
      req.method,
      req.body,
      req.headers,
    );
  }

  @All('sys-admin')
  async proxySysAdminRoot(@Req() req: any) {
    const path = req.url.replace(/^\/api\/sys-admin/, '');
    return this.appService.proxyToAuthService(
      `sys-admin${path}`,
      req.method,
      req.body,
      req.headers,
    );
  }
}
