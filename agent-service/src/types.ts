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
  fields?: Array<{ key: string; label: string; required?: boolean }>;
  translations?: { [lang: string]: AgentTranslation };
}
