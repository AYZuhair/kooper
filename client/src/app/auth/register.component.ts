import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '../services/auth.service';
import { GOOGLE_CLIENT_ID } from '../google.config';
import { MatIconModule } from '@angular/material/icon';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { LogoComponent } from '../components/logo.component';
import { I18nService } from '../services/i18n.service';

@Component({
  standalone: true,
  selector: 'app-register',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatInputModule,
    MatIconModule,
    RouterLink,
    LogoComponent,
  ],
  animations: [
    trigger('authEntrance', [
      transition(':enter', [
        query('.auth-stagger', [
          style({ opacity: 0, transform: 'translateY(20px) scale(0.98)' }),
          stagger(50, [
            animate('600ms cubic-bezier(0.23, 1, 0.32, 1)', style({ opacity: 1, transform: 'none', scale: 1 }))
          ])
        ], { optional: true })
      ])
    ])
  ],
  template: `

    <div class="auth-page-wrapper" [@authEntrance] [attr.dir]="i18n.dir">
      
      <!-- Desktop Immersive Side (Left) -->
      <div class="auth-visual-side hidden-mobile">
        <div class="visual-content">
          <app-logo variant="transparent" [height]="120" class="floating-logo"></app-logo>
          <h1 class="brand-text">Kooper <span class="accent">AI</span></h1>
          <p class="brand-subtext">Initialize your neural coordinates and join the global lattice.</p>
          
          <div class="feature-pills">
            <div class="f-pill"><mat-icon>auto_awesome</mat-icon> Agentic Intelligence</div>
            <div class="f-pill"><mat-icon>hub</mat-icon> Neural Networking</div>
            <div class="f-pill"><mat-icon>security</mat-icon> Encrypted Nodes</div>
          </div>
        </div>
        <div class="visual-mesh"></div>
      </div>

      <!-- Auth Form Side (Right on Desktop, Centered on Mobile) -->
      <div class="auth-form-side">
        <div class="auth-monolith-border hidden-mobile"></div>
        <div class="auth-monolith-pane auth-stagger">
          <div class="mobile-only-header hidden-desktop">
            <app-logo variant="transparent" [height]="60"></app-logo>
            <h1 class="auth-title">Kooper <span class="accent">AI</span></h1>
          </div>

          <div class="auth-form-header">
            <h2 class="form-title">Create Identity</h2>
            <p class="form-subtitle">Join the first true neural productivity ecosystem.</p>
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="auth-form">
            <div class="auth-form-grid">
               <div class="form-field-wrapper auth-stagger">
                 <label>{{ i18n.t('register_nameLabel') }}</label>
                 <div class="input-glass">
                   <mat-icon>person</mat-icon>
                   <input formControlName="name" placeholder="Agent Name" required />
                 </div>
               </div>

               <div class="form-field-wrapper auth-stagger">
                 <label>{{ i18n.t('register_usernameLabel') || 'Username' }}</label>
                 <div class="input-glass">
                   <mat-icon>alternate_email</mat-icon>
                   <input formControlName="username" placeholder="Unique ID" required />
                 </div>
               </div>

               <div class="form-field-wrapper auth-stagger">
                 <label>{{ i18n.t('register_emailLabel') }}</label>
                 <div class="input-glass">
                   <mat-icon>email</mat-icon>
                   <input formControlName="email" type="email" placeholder="agent@kooper.ai" required />
                 </div>
               </div>

               <div class="form-field-wrapper auth-stagger">
                 <label>{{ i18n.t('register_passwordLabel') }}</label>
                 <div class="input-glass">
                   <mat-icon>lock_open</mat-icon>
                   <input formControlName="password" type="password" placeholder="••••••••" required />
                 </div>
               </div>
            </div>

            <div class="auth-error-chip auth-stagger" *ngIf="error">
               <mat-icon>error_outline</mat-icon>
               <span>{{ error }}</span>
            </div>

            <div class="auth-actions-elite auth-stagger">
              <button class="auth-primary-btn" type="submit" [disabled]="form.invalid || loading">
                <mat-icon>person_add</mat-icon> 
                {{ loading ? 'INITIALIZING...' : i18n.t('register_registerButton') }}
              </button>
            </div>
          </form>

          <div class="auth-footer auth-stagger">
            <span>Synchronized before?</span>
            <a routerLink="/login">{{ i18n.t('register_loginLink') }}</a>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      :host { display: block; overflow: hidden; height: 100vh; background: var(--bg-main); }
      .auth-page-wrapper { height: 100vh; display: flex; position: relative; z-index: 10; }
      
      /* Visual Side (Desktop) */
      .auth-visual-side { 
        flex: 1.2; background: #04070f; position: relative; overflow: hidden;
        display: flex; align-items: center; justify-content: center; padding: 60px;
      }
      .visual-content { position: relative; z-index: 20; text-align: center; max-width: 500px; }
      .brand-text { font-size: 4rem; font-weight: 900; color: white; margin: 24px 0 12px; letter-spacing: -0.05em; }
      .brand-text .accent { color: #3b82f6; }
      .brand-subtext { font-size: 1.2rem; color: #94a3b8; line-height: 1.6; font-weight: 500; }
      
      .feature-pills { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; margin-top: 40px; }
      .f-pill { 
        background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); 
        padding: 8px 16px; border-radius: 12px; color: #cbd5e1; font-size: 0.85rem; font-weight: 700;
        display: flex; align-items: center; gap: 8px;
      }
      .f-pill mat-icon { font-size: 16px; width: 16px; height: 16px; color: #3b82f6; }

      .visual-mesh { 
        position: absolute; inset: 0; 
        background: radial-gradient(circle at 20% 30%, rgba(59, 130, 246, 0.25) 0%, transparent 45%),
                    radial-gradient(circle at 80% 70%, rgba(139, 92, 246, 0.2) 0%, transparent 45%),
                    radial-gradient(circle at 50% 50%, rgba(15, 23, 42, 0.8) 0%, transparent 70%);
        filter: blur(100px); animation: meshFloat 25s infinite alternate;
      }
      @keyframes meshFloat { from { transform: scale(1) translate(0,0); } to { transform: scale(1.3) translate(5%, 5%); } }
      
      .auth-monolith-border {
        position: absolute; left: 0; top: 0; bottom: 0; width: 1px;
        background: linear-gradient(to bottom, transparent, rgba(59, 130, 246, 0.5), transparent);
        z-index: 100;
      }
      .auth-monolith-border::after {
        content: ''; position: absolute; top: 0; left: -1px; width: 3px; height: 100px;
        background: linear-gradient(to bottom, transparent, #3b82f6, transparent);
        filter: blur(2px); animation: scanLine 4s infinite linear;
      }
      @keyframes scanLine { from { top: -100px; } to { top: 100%; } }

      /* Form Side */
      .auth-form-side { 
        flex: 1; display: flex; flex-direction: column; 
        background: var(--bg-surface); position: relative;
        box-shadow: -40px 0 100px rgba(0,0,0,0.1);
      }
      
      .auth-monolith-pane { 
        width: 100%; max-width: 680px; margin: auto; padding: 60px;
        display: flex; flex-direction: column; justify-content: center;
        min-height: 100vh;
      }
      
      .auth-form-header { margin-bottom: 32px; }
      .form-title { font-size: 2rem; font-weight: 900; margin: 0; letter-spacing: -0.03em; color: var(--content-primary); }
      .form-subtitle { font-size: 0.95rem; font-weight: 600; color: var(--content-secondary); margin: 8px 0 0; }

      .auth-form { display: flex; flex-direction: column; gap: 20px; }
      .auth-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
      .form-field-wrapper { display: flex; flex-direction: column; gap: 6px; }
      .form-field-wrapper label { font-size: 0.7rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.12em; color: var(--content-tertiary); padding-left: 4px; }

      .input-glass { 
         background: var(--bg-surface-alt); border: 1px solid var(--border-adaptive); border-radius: 16px;
         display: flex; align-items: center; padding: 0 16px; transition: 0.3s;
      }
      .input-glass:focus-within { background: var(--bg-surface); border-color: #3b82f6; box-shadow: 0 0 0 4px rgba(59,130,246,0.1); transform: translateY(-1px); }
      .input-glass mat-icon { color: var(--content-tertiary); font-size: 18px; width: 18px; height: 18px; margin-right: 12px; }
      .input-glass input { flex: 1; height: 52px; border: none; background: none; outline: none; font-weight: 700; font-size: 0.95rem; color: var(--content-primary); }

      .auth-error-chip { background: rgba(239, 68, 68, 0.05); color: #ef4444; padding: 12px 16px; border-radius: 12px; border: 1px solid rgba(239, 68, 68, 0.1); display: flex; align-items: center; gap: 10px; font-size: 0.85rem; font-weight: 700; }

      .auth-actions-elite { display: flex; flex-direction: column; gap: 16px; margin-top: 12px; }
      
      .auth-primary-btn {
         background: var(--content-primary); color: var(--bg-main); border: none; height: 58px; border-radius: 16px;
         font-weight: 900; font-size: 1rem; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 10px;
         transition: 0.3s;
      }
      .auth-primary-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 15px 30px rgba(0,0,0,0.1); filter: brightness(1.2); }
      .auth-primary-btn:disabled { opacity: 0.5; }

      .auth-divider { border-bottom: 1px solid var(--border-adaptive); text-align: center; height: 10px; margin: 4px 0; }
      .auth-divider span { background: var(--bg-surface); padding: 0 12px; font-size: 0.6rem; font-weight: 900; color: var(--content-tertiary); letter-spacing: 0.2em; }

      .google-auth-btn { background: var(--bg-surface); border: 1px solid var(--border-adaptive); color: var(--content-primary); height: 54px; border-radius: 14px; font-weight: 800; font-size: 0.8rem; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 12px; transition: 0.3s; }
      .google-auth-btn:hover { background: var(--bg-surface-alt); border-color: #3b82f6; }
      .google-auth-btn img { width: 16px; height: 16px; }

      .auth-footer { text-align: center; margin-top: 24px; font-weight: 700; font-size: 0.85rem; color: var(--content-tertiary); display: flex; align-items: center; justify-content: center; gap: 6px; }
      .auth-footer a { color: #3b82f6; text-decoration: none; border-bottom: 1.5px solid transparent; transition: 0.3s; }
      .auth-footer a:hover { border-bottom-color: #3b82f6; }

      .hidden-desktop { display: none !important; }

      @media (max-width: 1024px) {
         .auth-visual-side { display: none; }
         .auth-page-wrapper { justify-content: center; }
         .auth-form-side { flex: 1; padding: 20px; width: 100%; background: var(--bg-main); border-left: none; }
         .auth-monolith-pane { max-width: 100%; padding: 40px 20px; min-height: auto; }
         .auth-form-grid { grid-template-columns: 1fr; gap: 16px; }
         .hidden-desktop { display: flex !important; }
         .mobile-only-header { flex-direction: column; align-items: center; gap: 12px; margin-bottom: 32px; }
         .mobile-only-header .auth-title { font-size: 2rem; margin: 0; }
         .form-title { text-align: center; }
         .form-subtitle { text-align: center; }
      }
    `,
  ],
})
export class RegisterComponent {
  form: FormGroup;
  loading = false;
  error: string | null = null;

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router,
    public i18n: I18nService
  ) {
    this.form = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(50)]],
      email: ['', [Validators.required, Validators.email]],
      phone: [''],
      password: ['', [Validators.required, Validators.minLength(6)]],
      username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(20), Validators.pattern('^[a-zA-Z0-9_-]+$')]],
    });
  }

  onSubmit() {
    if (this.form.invalid) return;
    this.loading = true;
    this.error = null;
    const { name, email, password, phone, username } = this.form.value;
    this.auth.register(name, email, password, phone, username).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.error?.message || 'Registration failed';
      },
    });
  }
}
