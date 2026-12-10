import { Injectable } from '@nestjs/common';
import { Agent } from '../types';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class AppService {
  private agents: Agent[];

  constructor() {
    this.loadAgents();
  }

  private loadAgents(): void {
    try {
      // Try multiple possible paths for the agents.json file
      const possiblePaths = [
        path.join(__dirname, 'agents.json'),
        path.join(__dirname, '..', 'agents.json'),
        path.join(__dirname, '..', '..', 'agents.json'),
        path.join(process.cwd(), 'agent-service', 'src', 'agents.json')
      ];
      
      let agentsData = null;
      for (const agentsPath of possiblePaths) {
        try {
          agentsData = fs.readFileSync(agentsPath, 'utf8');
          console.log(`Successfully loaded agents from: ${agentsPath}`);
          break;
        } catch (err) {
          console.log(`Failed to load from: ${agentsPath}`);
        }
      }
      
      if (agentsData) {
        this.agents = JSON.parse(agentsData);
        console.log(`Loaded ${this.agents.length} agents`);
      } else {
        console.error('Could not find agents.json in any expected location');
        this.agents = [];
      }
    } catch (error) {
      console.error('Error loading agents:', error);
      this.agents = [];
    }
  }

  getData(): { message: string } {
    return { message: 'Agent Service API' };
  }

  getAllAgents(): Agent[] {
    return this.agents;
  }

  getFilteredAgents(search?: string, category?: string): Agent[] {
    let filteredAgents = [...this.agents];

    // Apply search filter
    if (search && search.trim()) {
      const searchTerm = search.toLowerCase().trim();
      filteredAgents = filteredAgents.filter(agent =>
        agent.name.toLowerCase().includes(searchTerm) ||
        agent.description.toLowerCase().includes(searchTerm)
      );
    }

    // Apply category filter
    if (category && category.trim()) {
      const categoryTerm = category.toLowerCase().trim();
      filteredAgents = filteredAgents.filter(agent =>
        agent.category.toLowerCase() === categoryTerm
      );
    }

    return filteredAgents;
  }

  getAgentById(id: string): Agent | null {
    return this.agents.find(agent => agent.id === id) || null;
  }
}
