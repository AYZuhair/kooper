import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Agent } from 'shared-interfaces';
import { ApiService } from '../services/api.service';
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { I18nService } from '../services/i18n.service';

@Component({
  selector: 'app-agent-library',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    ReactiveFormsModule,
    FormsModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  animations: [
    trigger('staggerEntry', [
      transition(':enter', [
        query('.nexus-hero, .nexus-search-row, .nexus-chip-list, .agent-card', [
          style({ opacity: 0, transform: 'translateY(24px)' }),
          stagger(80, [
            animate('500ms cubic-bezier(0.16, 1, 0.3, 1)', style({ opacity: 1, transform: 'translateY(0)' }))
          ])
        ], { optional: true })
      ])
    ]),
    trigger('pulseIcon', [
      transition(':enter', [
        style({ scale: 0.8, opacity: 0 }),
        animate('400ms cubic-bezier(0.175, 0.885, 0.32, 1.275)', style({ scale: 1, opacity: 1 }))
      ])
    ])
  ],
  template: `
    <div class="nexus-library-container" [@staggerEntry] [attr.dir]="i18n.dir" [attr.lang]="i18n.lang">
      
      <!-- HERO HEADER -->
      <section class="nexus-hero">
        <div class="hero-label">INTELLIGENCE NETWORK</div>
        <h1 class="hero-title">{{ i18n.t('aiAgentLibraryTitle') }}</h1>
        <p class="hero-subtitle">{{ i18n.t('aiAgentLibrarySubtitle') }}</p>
      </section>

      <!-- COMMAND BAR -->
      <section class="nexus-command-row">
        <div class="nexus-search-glass" [formGroup]="searchForm">
           <mat-icon>search</mat-icon>
           <input
             formControlName="search"
             [placeholder]="i18n.t('searchByPlaceholder')"
           />
           <div class="search-glow"></div>
        </div>

        <div class="nexus-chip-list">
           <button 
             class="nexus-chip" 
             [class.active]="currentCategory === ''" 
             (click)="setCategory('')"
           >
             {{ i18n.t('allCategoriesChip') }}
           </button>
           <button 
             *ngFor="let cat of availableCategories" 
             class="nexus-chip" 
             [class.active]="currentCategory === cat"
             (click)="setCategory(cat)"
           >
             {{ cat }}
           </button>
        </div>
      </section>

      <!-- AGENTS GRID -->
      <section class="nexus-grid-section">
        <div *ngIf="loading" class="nexus-bento-grid">
          <div *ngFor="let i of [1,2,3,4,5,6]" class="sk-card" 
               [style.opacity]="0.6"
               style="height: 240px; border-radius: 32px; padding: 24px; display: flex; flex-direction: column; gap: 16px;">
             <div class="sk-avatar" style="width: 56px; height: 56px; border-radius: 16px;"></div>
             <div class="sk-line thick" style="width: 60%"></div>
             <div class="sk-line"></div>
             <div class="sk-line long"></div>
             <div style="margin-top: auto; display: flex; gap: 8px;">
                <div class="sk-line short" style="height: 32px; border-radius: 12px; flex: 1;"></div>
             </div>
          </div>
        </div>

        <div *ngIf="!loading && agents.length === 0" class="nexus-empty-state">
           <mat-icon>cloud_off</mat-icon>
           <p>{{ i18n.t('noAgentsFoundMessage') }}</p>
        </div>

        <div *ngIf="!loading && agents.length > 0" class="nexus-bento-grid">
          <div
            *ngFor="let agent of agents"
            class="agent-card"
            [routerLink]="['/agents', agent.id]"
          >
            <div class="card-glow"></div>
            <div class="card-header">
               <div class="icon-orb" [@pulseIcon]>
                  <mat-icon>{{ agent.icon }}</mat-icon>
               </div>
               <div class="header-text">
                  <span class="category-tag">{{ agent.category }}</span>
                  <h3>{{ agent.translations?.[i18n.lang]?.name || agent.name }}</h3>
               </div>
            </div>
            <div class="card-body">
               <p>{{ agent.translations?.[i18n.lang]?.description || agent.description }}</p>
            </div>
            <div class="card-footer">
               <button class="nexus-action-btn">
                  {{ i18n.t('useAgentButton') }}
                  <mat-icon>arrow_forward</mat-icon>
               </button>
            </div>
          </div>
        </div>
      </section>

      <div class="grid-spacer"></div>
    </div>
  `,
  styles: [`
    .nexus-library-container {
      max-width: 1200px; margin: 0 auto; padding: 40px 24px;
      display: flex; flex-direction: column; gap: 40px;
    }

    /* Hero */
    .nexus-hero { display: flex; flex-direction: column; gap: 8px; }
    .hero-label { font-size: 0.75rem; font-weight: 900; color: var(--primary-blue); letter-spacing: 0.15em; }
    .hero-title { font-size: 3rem; font-weight: 900; margin: 0; color: var(--content-primary); letter-spacing: -0.02em; }
    .hero-subtitle { font-size: 1.15rem; color: var(--content-secondary); font-weight: 500; max-width: 600px; margin: 0; }

    /* Command Row */
    .nexus-command-row { display: flex; flex-direction: column; gap: 24px; }
    
    .nexus-search-glass {
      position: relative; display: flex; align-items: center; gap: 16px;
      padding: 16px 24px; background: var(--bg-surface-alt);
      backdrop-filter: var(--blur-medium); 
      -webkit-backdrop-filter: var(--blur-medium); 
      border-radius: 18px;
      border: 1px solid var(--border-adaptive); box-shadow: 0 4px 20px rgba(0,0,0,0.03);
      transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .nexus-search-glass:focus-within {
      background: var(--bg-surface); transform: translateY(-2px);
      box-shadow: 0 12px 40px var(--shadow-accent); border-color: var(--primary-blue);
    }
    
    .nexus-search-glass mat-icon { color: var(--content-tertiary); font-size: 24px; width: 24px; height: 24px; }
    .nexus-search-glass input {
      flex: 1; border: none; background: none; font-size: 1.1rem; font-weight: 600;
      color: var(--content-primary); outline: none;
    }
    
    /* Chips */
    .nexus-chip-list { display: flex; flex-wrap: wrap; gap: 10px; }
    .nexus-chip {
      padding: 8px 20px; border-radius: 999px; border: 1px solid var(--border-adaptive);
      background: var(--bg-surface-alt); color: var(--content-secondary); font-weight: 700; font-size: 0.9rem;
      cursor: pointer; transition: 0.2s;
    }
    .nexus-chip:hover { border-color: var(--primary-blue); color: var(--primary-blue); transform: translateY(-1px); }
    .nexus-chip.active { background: var(--primary-blue); border-color: var(--primary-blue); color: white; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3); }

    /* Bento Grid */
    .nexus-bento-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
      gap: 32px;
    }
    
    .agent-card {
      position: relative; z-index: 1; padding: 32px; border-radius: 28px;
      background: var(--bg-surface-alt); backdrop-filter: var(--blur-medium);
      -webkit-backdrop-filter: var(--blur-medium);
      border: 1px solid var(--border-adaptive); cursor: pointer;
      display: flex; flex-direction: column; gap: 20px; transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
      overflow: hidden;
    }
    
    .agent-card:hover {
      transform: translateY(-8px) scale(1.02); background: var(--bg-surface);
      border-color: var(--primary-blue); box-shadow: 0 30px 60px rgba(0,0,0,0.12);
    }
    
    .card-glow {
      position: absolute; top: 0; left: 0; width: 100%; height: 100%;
      background: radial-gradient(circle at 50% 0%, rgba(59, 130, 246, 0.1), transparent 70%);
      opacity: 0; transition: 0.4s; z-index: -1;
    }
    .agent-card:hover .card-glow { opacity: 1; }

    .card-header { display: flex; align-items: flex-start; gap: 20px; }
    .icon-orb {
      width: 56px; height: 56px; border-radius: 18px; background: rgba(59, 130, 246, 0.1);
      display: flex; align-items: center; justify-content: center; color: var(--primary-blue);
      transition: 0.3s;
    }
    body.dark .icon-orb { background: rgba(59, 130, 246, 0.2); color: #60a5fa; }
    .agent-card:hover .icon-orb { background: #3b82f6; color: white; transform: rotate(-5deg); }
    .icon-orb mat-icon { font-size: 32px; width: 32px; height: 32px; }

    .header-text { display: flex; flex-direction: column; gap: 4px; }
    .header-text h3 { margin: 0; font-size: 1.3rem; font-weight: 800; color: var(--content-primary); }

    .card-body p { margin: 0; font-size: 1rem; color: var(--content-secondary); line-height: 1.6; font-weight: 500; }

    .card-footer { margin-top: auto; padding-top: 10px; }
    .nexus-action-btn {
      display: flex; align-items: center; gap: 8px; border: none; background: none;
      color: var(--primary-blue); font-weight: 800; font-size: 0.95rem; cursor: pointer; transition: 0.2s;
    }
    .nexus-action-btn mat-icon { font-size: 18px; width: 18px; height: 18px; transition: 0.2s; }
    .agent-card:hover .nexus-action-btn mat-icon { transform: translateX(4px); }

    /* States */
    .nexus-loading-state, .nexus-empty-state {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 100px 0; color: var(--content-tertiary); gap: 16px;
    }
    .loading-spinner {
      width: 40px; height: 40px; border: 4px solid rgba(59, 130, 246, 0.1);
      border-top-color: var(--primary-blue); border-radius: 50%; animation: spin 1s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .nexus-empty-state mat-icon { font-size: 48px; width: 48px; height: 48px; color: var(--content-tertiary); opacity: 0.5; }

    .grid-spacer { height: 60px; }

    @media (max-width: 768px) {
      .hero-title { font-size: 2.2rem; }
      .nexus-bento-grid { grid-template-columns: 1fr; }
      .nexus-search-glass input { font-size: 1rem; }
    }
  `]
})
export class AgentLibraryComponent implements OnInit, OnDestroy {
  agents: Agent[] = [];
  allAgents: Agent[] = [];
  loading = true;
  searchForm: FormGroup;
  availableCategories: string[] = [];
  hasFilters = false;
  currentCategory = '';
  private destroy$ = new Subject<void>();

  constructor(
    private apiService: ApiService,
    private fb: FormBuilder,
    public i18n: I18nService
  ) {
    this.searchForm = this.fb.group({
      search: [''],
    });
  }

  ngOnInit(): void {
    this.loadAllAgents();
    this.setupFormListeners();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadAllAgents(): void {
    this.apiService.getAgents().subscribe({
      next: (agents: Agent[]) => {
        this.allAgents = agents;
        this.agents = agents;
        this.availableCategories = this.getUniqueCategories(agents);
        this.loading = false;
      },
      error: (error: any) => {
        console.error('Error loading agents:', error);
        this.loading = false;
      },
    });
  }

  private setupFormListeners(): void {
    this.searchForm.get('search')?.valueChanges
      .pipe(takeUntil(this.destroy$), debounceTime(300), distinctUntilChanged())
      .subscribe((search) => {
        this.loadFilteredAgents(search?.trim(), this.currentCategory);
      });
  }

  setCategory(cat: string) {
    this.currentCategory = cat;
    this.loadFilteredAgents(this.searchForm.get('search')?.value?.trim(), cat);
  }

  private loadFilteredAgents(search?: string, category?: string): void {
    this.apiService.getAgents(search, category).subscribe({
      next: (agents: Agent[]) => {
        this.agents = agents;
      },
      error: (error: any) => {
        console.error('Error loading filtered agents:', error);
      },
    });
  }

  private getUniqueCategories(agents: Agent[]): string[] {
    const categories = agents.map((agent) => agent.category);
    return [...new Set(categories)].sort();
  }
}
