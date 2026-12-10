import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { AxiosResponse, AxiosError } from 'axios';

@Injectable()
export class AppService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  getData(): { message: string } {
    return { message: 'Welcome to Kooper AI API Gateway!' };
  }

  async proxyToAgentService(path: string, method: string, body?: any, headers?: any) {
    const serverIp = this.configService.get('INTERNAL_SERVER_IP', '127.0.0.1');
    const agentServiceUrl = `http://${serverIp}:${this.configService.get('AGENT_SERVICE_PORT', 3001)}/api/${path}`;
    
    try {
      const requestConfig: any = { method, url: agentServiceUrl, headers };
      if (['POST', 'PUT', 'PATCH'].includes(method.toUpperCase()) && body !== undefined) {
        requestConfig.data = body;
      }
      const response = await firstValueFrom(
        this.httpService.request(requestConfig)
      ) as AxiosResponse<any>;
      return response.data;
    } catch (error) {
      const axiosError = error as AxiosError;
      throw new HttpException(
        axiosError.response?.data || 'Agent service error',
        axiosError.response?.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async proxyToGenerationService(path: string, method: string, body?: any, headers?: any) {
    const serverIp = this.configService.get('INTERNAL_SERVER_IP', '127.0.0.1');
    const generationServiceUrl = `http://${serverIp}:${this.configService.get('GENERATION_SERVICE_PORT', 3002)}/api/${path}`;
    
    try {
      const requestConfig: any = { method, url: generationServiceUrl, headers };
      if (['POST', 'PUT', 'PATCH'].includes(method.toUpperCase()) && body !== undefined) {
        requestConfig.data = body;
      }
      const response = await firstValueFrom(
        this.httpService.request(requestConfig)
      ) as AxiosResponse<any>;
      return response.data;
    } catch (error) {
      const axiosError = error as AxiosError;
      throw new HttpException(
        axiosError.response?.data || 'Generation service error',
        axiosError.response?.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async proxyToContentService(path: string, method: string, body?: any, headers?: any) {
    const serverIp = this.configService.get('INTERNAL_SERVER_IP', '127.0.0.1');
    const contentServiceUrl = `http://${serverIp}:${this.configService.get('CONTENT_SERVICE_PORT', 3004)}/api/${path}`;
    
    try {
      const requestConfig: any = { method, url: contentServiceUrl, headers };
      if (['POST', 'PUT', 'PATCH'].includes(method.toUpperCase()) && body !== undefined) {
        requestConfig.data = body;
      }
      const response = await firstValueFrom(
        this.httpService.request(requestConfig)
      ) as AxiosResponse<any>;
      return response.data;
    } catch (error) {
      const axiosError = error as AxiosError;
      throw new HttpException(
        axiosError.response?.data || 'Content service error',
        axiosError.response?.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async proxyToAuthService(path: string, method: string, body?: any, headers?: any) {
    const serverIp = this.configService.get('INTERNAL_SERVER_IP', '127.0.0.1');
    const authServiceUrl = `http://${serverIp}:${this.configService.get('AUTH_SERVICE_PORT', 3003)}/api/${path}`;
    
    try {
      const requestConfig: any = { method, url: authServiceUrl, headers };
      if (['POST', 'PUT', 'PATCH'].includes(method.toUpperCase()) && body !== undefined) {
        requestConfig.data = body;
      }
      const response = await firstValueFrom(
        this.httpService.request(requestConfig)
      ) as AxiosResponse<any>;
      return response.data;
    } catch (error) {
      const axiosError = error as AxiosError;
      throw new HttpException(
        axiosError.response?.data || 'Auth service error',
        axiosError.response?.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
