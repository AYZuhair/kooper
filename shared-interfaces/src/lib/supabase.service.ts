import { createClient, SupabaseClient } from '@supabase/supabase-js';

export class SupabaseService {
  private client: SupabaseClient;

  constructor(url: string, key: string) {
    this.client = createClient(url, key);
  }

  getClient(): SupabaseClient {
    return this.client;
  }
}

// Factory for NestJS if needed
export const createSupabaseClient = (url: string, key: string) => {
  return createClient(url, key);
};
