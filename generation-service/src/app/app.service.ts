import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class AppService {
  constructor(private configService: ConfigService) {}

  getData(): { message: string } {
    return { message: 'Generation Service API' };
  }

  async generateContent(prompt: string): Promise<{ content: string; usage?: any }> {
    try {
      const apiKey = this.configService.get<string>('GROQ_API_KEY');
      const apiUrl = this.configService.get<string>('GROQ_API_URL');

      if (!apiKey) {
        throw new Error('GROQ_API_KEY not configured');
      }

      const response = await axios.post(
        apiUrl,
        {
          model: 'llama-3.1-8b-instant',
          messages: [
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 1000
        },
        {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const generatedContent = response.data.choices[0]?.message?.content;
      
      if (!generatedContent) {
        throw new Error('No content generated from Groq API');
      }

      return {
        content: generatedContent,
        usage: response.data.usage // Pass raw token usage counts back to gateway
      };
    } catch (error) {
      console.error('Error calling Groq API:', error.message);
      throw new Error(`Failed to generate content: ${error.message}`);
    }
  }
}
