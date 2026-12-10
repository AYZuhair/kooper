export function sharedInterfaces(): string {
  return 'shared-interfaces';
}

export interface AgentTranslation {
  name?: string;
  description?: string;
  fields?: { label: string }[];
}

export interface Agent {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  promptTemplate: string;
  placeholders: Array<{ key: string; label: string }>;
  // Optional fields for chat agent actions (used only in chat)
  fields?: Array<{
    key: string;
    label: string;
    type?: string;
    required?: boolean;
    placeholder?: string;
  }>;
  translations?: { [lang: string]: AgentTranslation };
}
