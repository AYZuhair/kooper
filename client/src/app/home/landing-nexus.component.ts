import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { LogoComponent } from '../components/logo.component';
import { I18nService } from '../services/i18n.service';

@Component({
  selector: 'app-landing-nexus',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, LogoComponent],
  animations: [
    trigger('revealNode', [
      transition(':enter', [
        style({ opacity: 0, scale: 0.8, transform: 'translateZ(-100px)' }),
        animate('800ms cubic-bezier(0.16, 1, 0.3, 1)', style({ opacity: 1, scale: 1, transform: 'translateZ(0)' }))
      ])
    ]),
    trigger('staggerText', [
      transition(':enter', [
        query('.reveal-item', [
          style({ opacity: 0, transform: 'translateY(20px)' }),
          stagger(100, [
            animate('600ms cubic-bezier(0.16, 1, 0.3, 1)', style({ opacity: 1, transform: 'translateY(0)' }))
          ])
        ], { optional: true })
      ])
    ])
  ],
  template: `
    <div class="nexus-viewport" [attr.dir]="i18n.dir">
      <!-- GLOBAL NEXUS HEADER -->
      <nav class="global-nexus-header">
         <div class="header-content">
            <div class="header-logo">KOOPER AI</div>
            <div class="header-actions">
               <button class="nav-btn-ghost" routerLink="/login">LOGIN</button>
               <button class="nav-btn-solid" routerLink="/register">INITIALIZE</button>
            </div>
         </div>
      </nav>

      <!-- 3D BACKGROUND LAYER -->
      <div class="neural-lattice" #lattice>
        <div class="node-field">
           <div *ngFor="let i of [1,2,3,4,5,6,7,8]" class="floating-node" [style.--delay]="i * 0.5 + 's'" [style.--x]="(i * 15) + '%'" [style.--y]="((i * 10) % 80) + '%'"></div>
        </div>
        <svg class="synapse-web" preserveAspectRatio="none">
           <defs>
              <linearGradient id="synGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                 <stop offset="0%" stop-color="var(--nexus-primary)" stop-opacity="0.1" />
                 <stop offset="50%" stop-color="var(--nexus-primary)" stop-opacity="0.3" />
                 <stop offset="100%" stop-color="var(--nexus-primary)" stop-opacity="0.1" />
              </linearGradient>
           </defs>
           <path d="M-100,200 Q200,400 500,100 T1200,300" stroke="url(#synGrad)" fill="none" stroke-width="2" class="synapse-line" />
           <path d="M-50,600 Q300,500 700,800 T1400,400" stroke="url(#synGrad)" fill="none" stroke-width="2" class="synapse-line alt" />
        </svg>
      </div>

      <!-- SCROLLABLE CONTENT -->
      <main class="content-scroll" (scroll)="onScroll($event)">
        
        <!-- PHASE 0: THE SINGULARITY -->
        <section class="phase hero-phase">
           <div class="parallax-container" [style.transform]="'translateZ(' + (scrollPos * 0.2) + 'px) rotateX(' + (scrollPos * 0.01 + mouseY) + 'deg) rotateY(' + (mouseX) + 'deg)'">
              <div class="singularity-orb" [@revealNode]>
                 <div class="orb-core">
                    <app-logo variant="transparent" [height]="180"></app-logo>
                 </div>
                 <div class="orb-ring ring-1" style="width: 400px; height: 400px;"></div>
                 <div class="orb-ring ring-2" style="width: 450px; height: 450px;"></div>
              </div>
              <div class="hero-text-cluster" [@staggerText]>
                 <h1 class="reveal-item">KOOPER <span class="neural-accent">AI</span></h1>
                 <p class="reveal-item subtitle">THE GLOBAL NEURAL PRODUCTIVITY TERMINAL</p>
                 <div class="reveal-item badge-cluster">
                    <span class="nexus-badge">v4.0 NEURAL CORE</span>
                    <span class="nexus-badge">QUANTUM SYNC</span>
                 </div>
              </div>
           </div>
           <div class="scroll-indicator">
              <div class="mouse-icon"><div class="wheel"></div></div>
              <span>INITIALIZE DESCENT</span>
           </div>
        </section>

        <!-- PHASE 1: PERSONAL RESONANCE MATRIX (Features) -->
        <section class="phase detail-phase">
           <div class="tech-grid-bg"></div>
           <div class="matrix-header">
              <span class="matrix-label">[ PERSONAL RESONANCE PROTOCOL ]</span>
              <h2>TAILORED FOR <span class="pulse-text">YOU</span></h2>
              <p class="matrix-desc">The first system designed to resonate with your unique cognitive frequency and emotional resonance.</p>
           </div>
           
           <div class="geometric-matrix">
              <!-- Feature 1: Cognitive Resonance -->
              <div class="matrix-shard" style="--shard-index: 1" (click)="selectedShard = 'cognitive'">
                 <div class="shard-hud">
                    <span class="hud-tag">ID: RESONANCE_01</span>
                    <mat-icon>psychology</mat-icon>
                 </div>
                 <div class="shard-content">
                    <h3>COGNITIVE RESONANCE</h3>
                    <p>Unlike generic AI, Kooper tailors its logic to mirror your thinking style, accelerating your native brilliance.</p>
                 </div>
                 <div class="shard-footer">SYNC: PERSONALIZED</div>
              </div>

              <!-- Feature 2: Emotional Influence -->
              <div class="matrix-shard" style="--shard-index: 2" (click)="selectedShard = 'emotion'">
                 <div class="shard-hud">
                    <span class="hud-tag">ID: RESONANCE_02</span>
                    <mat-icon>favorite</mat-icon>
                 </div>
                 <div class="shard-content">
                    <h3>EMOTIONAL INFLUENCE</h3>
                    <p>Synchronize with your emotional state. Kooper optimizes its output to balance your mood and amplify focus.</p>
                 </div>
                 <div class="shard-footer">STATE: RESPONSIVE</div>
              </div>

              <!-- Feature 3: Willpower Manifest -->
              <div class="matrix-shard" style="--shard-index: 3" (click)="selectedShard = 'willpower'">
                 <div class="shard-hud">
                    <span class="hud-tag">ID: RESONANCE_03</span>
                    <mat-icon>flash_on</mat-icon>
                 </div>
                 <div class="shard-content">
                    <h3>WILLPOWER MANIFEST</h3>
                    <p>Executing your raw intentions. The system predicts and automates workflows based on your drive.</p>
                 </div>
                 <div class="shard-footer">INTENT: MAPPED</div>
              </div>

              <!-- Feature 4: Neural Memory -->
              <div class="matrix-shard" style="--shard-index: 4" (click)="selectedShard = 'memory'">
                 <div class="shard-hud">
                    <span class="hud-tag">ID: RESONANCE_04</span>
                    <mat-icon>auto_awesome_motion</mat-icon>
                 </div>
                 <div class="shard-content">
                    <h3>NEURAL MEMORY</h3>
                    <p>A persistent reflection of your growth. Kooper remembers every nuance of your evolving expertise.</p>
                 </div>
                 <div class="shard-footer">HISTORY: ADAPTIVE</div>
              </div>

              <!-- Feature 5: Private Lattice -->
              <div class="matrix-shard" style="--shard-index: 5" (click)="selectedShard = 'security'">
                 <div class="shard-hud">
                    <span class="hud-tag">ID: RESONANCE_05</span>
                    <mat-icon>vpn_lock</mat-icon>
                 </div>
                 <div class="shard-content">
                    <h3>PRIVATE LATTICE</h3>
                    <p>Total sovereignty. Your neural frequency and data remains yours alone, shielded by quantum-grade locks.</p>
                 </div>
                 <div class="shard-footer">OS: SOVEREIGN</div>
              </div>

              <!-- Feature 6: Collective Impact -->
              <div class="matrix-shard" style="--shard-index: 6" (click)="selectedShard = 'impact'">
                 <div class="shard-hud">
                    <span class="hud-tag">ID: RESONANCE_06</span>
                    <mat-icon>language</mat-icon>
                 </div>
                 <div class="shard-content">
                    <h3>COLLECTIVE IMPACT</h3>
                    <p>Project your influence across the network. Connect your resonant frequency with chosen collaborators.</p>
                 </div>
                 <div class="shard-footer">REACH: GLOBAL</div>
              </div>
           </div>

           <!-- DEEP DIVE MODAL -->
           <div class="deep-dive-overlay" *ngIf="selectedShard" (click)="selectedShard = null">
              <div class="deep-dive-modal liquid-glass-heavy" (click)="$event.stopPropagation()">
                 <button class="modal-close" (click)="selectedShard = null"><mat-icon>close</mat-icon></button>
                 <div class="modal-body" *ngIf="selectedShard === 'cognitive'">
                    <mat-icon class="modal-icon">psychology</mat-icon>
                    <h2>DEEP COGNITIVE TAILORING</h2>
                    <p>Kooper AI doesn't just answer questions; it adapts to your heuristic patterns. By analyzing your decision-making history, it surfaces insights in the exact format your brain processes best, effectively becoming a second hemisphere for your thoughts.</p>
                    <div class="modal-stat">99.2% RESONANCE ACCURACY</div>
                 </div>
                 <div class="modal-body" *ngIf="selectedShard === 'emotion'">
                    <mat-icon class="modal-icon">favorite</mat-icon>
                    <h2>EMOTIONAL SYNC ENGINE</h2>
                    <p>Intelligence is more than logic. Kooper detects linguistic emotional vectors to understand when you are stressed, inspired, or fatigued. It then subtly pivots its interaction style to influence your resilience and maintain your creative peak.</p>
                    <div class="modal-stat">DYNAMIC MOOD CALIBRATION</div>
                 </div>
                 <div class="modal-body" *ngIf="selectedShard === 'willpower'">
                    <mat-icon class="modal-icon">flash_on</mat-icon>
                    <h2>WILLPOWER MANIFEST</h2>
                    <p>Execution at the speed of thought. Kooper maps your daily drives and recurring ambitions into an automated lattice of objective-driven agents. It doesn't just wait for commands; it anticipates your next manifestation.</p>
                    <div class="modal-stat">99.8% INTENT RESOLUTION</div>
                 </div>
                 <div class="modal-body" *ngIf="selectedShard === 'memory'">
                    <mat-icon class="modal-icon">auto_awesome_motion</mat-icon>
                    <h2>PERSISTENT NEURAL MEMORY</h2>
                    <p>A living mirror of your intellectual journey. Unlike standard models that reset, Kooper builds a recursive knowledge vault that grows as you grow, ensuring that every lesson learned is permanently indexed in your personal system.</p>
                    <div class="modal-stat">RECURSIVE INDEXING: ACTIVE</div>
                 </div>
                 <div class="modal-body" *ngIf="selectedShard === 'security'">
                    <mat-icon class="modal-icon">vpn_lock</mat-icon>
                    <h2>SOVEREIGN PRIVACY LATTICE</h2>
                    <p>Your intelligence is your own. We utilize decentralized quantum encryption to ensure that your resonant frequency—and all the data it contains—never touches a public server. Your neural signature is unique and uncrackable.</p>
                    <div class="modal-stat">ENCRYPTION: QUANTUM-GRADE</div>
                 </div>
                 <div class="modal-body" *ngIf="selectedShard === 'impact'">
                    <mat-icon class="modal-icon">language</mat-icon>
                    <h2>GLOBAL RESONANCE IMPACT</h2>
                    <p>Project your influence. Kooper allows you to synchronize your neural nodes with specific collaborators, effectively creating a distributed brain trust that can solve planetary-scale problems at low-latency speeds.</p>
                    <div class="modal-stat">NETWORK REACH: UNLIMITED</div>
                 </div>
              </div>
           </div>
        </section>

        <!-- PHASE 2: GLOBAL DISCOVERY -->
        <section class="phase library-phase">
           <div class="orbital-preview">
              <div class="preview-header">
                 <div class="label-accent">THE INTELLIGENCE MARKET</div>
                 <h2>DISCOVER YOUR AGENT</h2>
                 <p>Choose from thousands of specialized neural archetypes.</p>
              </div>
              <div class="agent-carousel-3d">
                 <div class="preview-node n1">
                    <mat-icon>code</mat-icon>
                    <span>LOGIC ENGINE</span>
                 </div>
                 <div class="preview-node n2">
                    <mat-icon>palette</mat-icon>
                    <span>MODERN VISION</span>
                 </div>
                 <div class="preview-node n3">
                    <mat-icon>terminal</mat-icon>
                    <span>DATA ANALYST</span>
                 </div>
              </div>
           </div>
        </section>

        <!-- PHASE 3: IGNITION -->
        <section class="phase cta-phase">
           <div class="ignition-card liquid-glass-heavy">
              <h2>READY FOR <span class="pulse-text">IGNITION?</span></h2>
              <p>Join the world's first decentralized neural productivity hub. Your dedicated intelligence starts here.</p>
              <div class="cta-actions">
                 <button class="nexus-primary-btn" routerLink="/register">
                    LAUNCH TERMINAL <mat-icon>rocket_launch</mat-icon>
                 </button>
                 <button class="nexus-secondary-btn" routerLink="/login">
                    RE-SYNC <mat-icon>login</mat-icon>
                 </button>
              </div>
           </div>
           
           <footer class="minimal-footer">
              <div class="footer-logo">KOOPER AI</div>
              <div class="footer-links">
               <a routerLink="/privacy">PRIVACY</a>
               <span class="divider">/</span>
               <a routerLink="/terms">PROTOCOL</a>
               <span class="divider">/</span>
               <a href="#">NETWORK</a>
            </div>
           </footer>
        </section>

      </main>
    </div>
  `,
  styles: [`
    .nexus-viewport {
      position: fixed; inset: 0; background: var(--bg-main);
      color: var(--content-primary); overflow: hidden;
      font-family: 'Outfit', sans-serif;
    }

    /* 3D Background lattice */
    .neural-lattice {
      position: absolute; inset: 0; pointer-events: none;
      perspective: 1200px; z-index: 1;
    }
    .node-field { width: 100%; height: 100%; position: relative; }
    .floating-node {
      position: absolute; width: 4px; height: 4px; border-radius: 50%;
      background: var(--nexus-primary); box-shadow: 0 0 15px var(--nexus-primary);
      left: var(--x); top: var(--y);
      animation: floatNode 10s infinite alternate ease-in-out;
      animation-delay: var(--delay);
      opacity: 0.2;
    }
    @keyframes floatNode {
      0% { transform: translateY(0) translateZ(0); opacity: 0.1; }
      100% { transform: translateY(-30px) translateZ(100px); opacity: 0.4; }
    }
    .synapse-web { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.3; }
    .synapse-line { stroke-dasharray: 1000; stroke-dashoffset: 1000; animation: drawLine 20s infinite linear; }
    .synapse-line.alt { animation-delay: -10s; }
    @keyframes drawLine { to { stroke-dashoffset: -1000; } }

    /* Scroll Engine */
    .content-scroll {
      position: absolute; inset: 0; overflow-y: scroll; 
      scroll-snap-type: y mandatory; z-index: 10;
      scrollbar-width: none;
    }
    .content-scroll::-webkit-scrollbar { display: none; }
    
    .phase {
      height: 100vh; width: 100%; position: relative;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      scroll-snap-align: start; padding: 40px;
    }

    /* Global Header */
    .global-nexus-header {
      position: fixed; top: 0; left: 0; width: 100%; 
      padding: 20px clamp(20px, 5vw, 60px);
      background: var(--nexus-surface); backdrop-filter: var(--nexus-glass-blur);
      -webkit-backdrop-filter: var(--nexus-glass-blur);
      border-bottom: 1px solid var(--border-adaptive); z-index: 1000;
      transition: all 0.4s ease;
      box-sizing: border-box;
    }
    .header-content { 
      display: flex; justify-content: space-between; align-items: center; 
      max-width: 1400px; margin: 0 auto; width: 100%;
    }
    .header-logo { font-size: 0.9rem; font-weight: 950; letter-spacing: 0.3em; color: var(--nexus-primary); }
    .header-actions { display: flex; gap: 20px; }
    .nav-btn-ghost { background: none; border: none; color: var(--content-secondary); font-weight: 800; font-size: 0.75rem; cursor: pointer; letter-spacing: 0.1em; transition: 0.2s; }
    .nav-btn-ghost:hover { color: var(--content-primary); }
    .nav-btn-solid { background: var(--nexus-primary); color: white; border: none; padding: 8px 18px; border-radius: 8px; font-weight: 900; font-size: 0.7rem; cursor: pointer; letter-spacing: 0.1em; }

    /* Deep Dive Modal System */
    .deep-dive-overlay {
      position: fixed; inset: 0; 
      background: var(--bg-overlay);
      backdrop-filter: blur(40px); -webkit-backdrop-filter: blur(40px);
      z-index: 2000; display: flex; align-items: center; justify-content: center;
      animation: modalFade 0.5s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes modalFade { from { opacity: 0; } }

    .deep-dive-modal {
      width: 100%; max-width: 700px; padding: 60px;
      position: relative;
      background: var(--nexus-surface);
      backdrop-filter: var(--nexus-glass-blur); -webkit-backdrop-filter: var(--nexus-glass-blur);
      border: 1px solid var(--nexus-primary);
      clip-path: polygon(0 0, 95% 0, 100% 5%, 100% 100%, 5% 100%, 0 95%);
      box-shadow: var(--glass-shadow);
      animation: modalShard 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    @keyframes modalShard { from { scale: 0.9; transform: translateY(40px) rotateX(10deg); } }

    .modal-close {
       position: absolute; top: 30px; right: 30px; 
       background: none; border: none; color: var(--content-tertiary); cursor: pointer;
       transition: 0.3s;
    }
    .modal-close:hover { color: var(--nexus-primary); transform: rotate(90deg) scale(1.2); }

    .modal-body { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 24px; padding: 20px; }
    .modal-icon { font-size: clamp(48px, 10vw, 80px); width: clamp(48px, 10vw, 80px); height: clamp(48px, 10vw, 80px); color: var(--nexus-primary); filter: drop-shadow(0 0 20px var(--nexus-primary)); margin-bottom: 10px; }
    .modal-body h2 { font-size: clamp(1.5rem, 5vw, 2.2rem); font-weight: 950; margin: 0; letter-spacing: -0.04em; color: var(--content-primary); }
    .modal-body p { font-size: clamp(0.9rem, 2vw, 1.1rem); color: var(--content-secondary); line-height: 1.8; font-weight: 500; max-width: 500px; margin: 0; }
    
    .modal-stat {
       margin-top: 20px; padding: 12px 24px; background: rgba(59, 130, 246, 0.1);
       border: 1px solid var(--nexus-primary); border-radius: 4px;
       font-family: monospace; font-size: 0.8rem; font-weight: 900; 
       color: var(--nexus-primary); letter-spacing: 0.2em;
    }

    .matrix-shard { cursor: pointer; }
    .matrix-desc { font-size: 1.2rem; color: var(--content-secondary); font-weight: 600; margin-top: 10px; max-width: 600px; margin-left: auto; margin-right: auto; }
    .hero-phase { perspective: 1000px; }
    .parallax-container {
      display: flex; flex-direction: column; align-items: center; gap: 40px;
      transform-style: preserve-3d; transition: transform 0.1s ease-out;
    }
    .singularity-orb {
      width: 240px; height: 240px; position: relative;
      display: flex; align-items: center; justify-content: center;
      transform-style: preserve-3d;
    }
    .orb-core { 
      z-index: 5; filter: drop-shadow(0 0 30px var(--nexus-primary));
      animation: coreRotate 20s infinite linear;
    }
    @keyframes coreRotate { from { transform: rotateY(0); } to { transform: rotateY(360deg); } }
    .orb-ring {
      position: absolute; border: 1px solid var(--nexus-primary);
      opacity: 0.2;
      border-radius: 50%; transform-style: preserve-3d;
    }
    .ring-1 { width: 300px; height: 300px; transform: rotateX(60deg) rotateY(10deg); animation: pulseRing 4s infinite ease-in-out; }
    .ring-2 { width: 350px; height: 350px; transform: rotateX(-45deg) rotateY(-20deg); animation: pulseRing 6s infinite ease-in-out reverse; }
    @keyframes pulseRing { 0%, 100% { scale: 1; opacity: 0.1; } 50% { scale: 1.1; opacity: 0.4; } }

    .hero-text-cluster { text-align: center; padding: 0 20px; }
    .hero-text-cluster h1 { font-size: clamp(3rem, 10vw, 6rem); font-weight: 950; margin: 0; letter-spacing: -0.05em; line-height: 0.9; }
    .neural-accent { color: transparent; -webkit-text-stroke: 1px var(--content-primary); position: relative; }
    .neural-accent::after { content: 'AI'; position: absolute; inset: 0; color: var(--nexus-primary); opacity: 0.6; filter: blur(10px); }
    .subtitle { font-size: clamp(0.6rem, 1.5vw, 0.9rem); font-weight: 900; letter-spacing: 0.4em; color: var(--content-tertiary); margin-top: 20px; }
    .badge-cluster { display: flex; gap: 12px; justify-content: center; margin-top: 24px; flex-wrap: wrap; }
    .nexus-badge { padding: 6px 16px; border-radius: 999px; background: rgba(255,255,255,0.05); border: 1px solid var(--border-adaptive); font-size: 0.7rem; font-weight: 900; color: var(--nexus-primary); letter-spacing: 0.1em; white-space: nowrap; }

    .scroll-indicator {
      position: absolute; bottom: 40px; display: flex; flex-direction: column; align-items: center; gap: 12px;
      font-size: 0.65rem; font-weight: 900; color: var(--content-tertiary); letter-spacing: 0.2em;
    }
    .mouse-icon { width: 24px; height: 40px; border: 2px solid var(--content-tertiary); border-radius: 12px; position: relative; }
    .mouse-icon .wheel { width: 2px; height: 6px; background: var(--nexus-primary); position: absolute; top: 8px; left: 50%; transform: translateX(-50%); animation: mouseScroll 2s infinite; }
    @keyframes mouseScroll { 0% { opacity: 1; transform: translate(-50%, 0); } 100% { opacity: 0; transform: translate(-50%, 15px); } }

    .detail-phase { background: var(--bg-main); overflow: hidden; position: relative; }
    .tech-grid-bg {
      position: absolute; inset: 0; 
      background-image: 
        radial-gradient(circle at 2px 2px, rgba(59, 130, 246, 0.1) 1px, transparent 0);
      background-size: 40px 40px;
      opacity: 0.5; pointer-events: none;
    }
    .detail-phase::after {
      content: ''; position: absolute; inset: 0;
      background: linear-gradient(0deg, transparent 50%, var(--nexus-primary) 50%);
      background-size: 100% 4px; pointer-events: none; z-index: 20;
      opacity: 0.02;
    }

    .matrix-header { text-align: center; margin-bottom: clamp(30px, 8vw, 60px); z-index: 5; padding: 0 20px; }
    .matrix-label { font-size: 0.7rem; font-weight: 900; color: var(--nexus-primary); letter-spacing: 0.3em; }
    .matrix-header h2 { font-size: clamp(2rem, 6vw, 3.5rem); font-weight: 950; margin: 10px 0 0; letter-spacing: -0.02em; }

    .geometric-matrix {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 24px;
      max-width: 1200px; width: 100%; z-index: 25; perspective: 1000px;
    }
    .matrix-shard {
      position: relative; padding: 40px 32px;
      background: var(--nexus-surface);
      backdrop-filter: var(--nexus-glass-blur); -webkit-backdrop-filter: var(--nexus-glass-blur);
      border: 1px solid var(--border-adaptive);
      clip-path: polygon(0 0, 90% 0, 100% 10%, 100% 100%, 10% 100%, 0 90%);
      transition: all 0.6s cubic-bezier(0.16, 1, 0.3, 1);
      transform: rotateY(15deg) rotateX(10deg);
      display: flex; flex-direction: column; gap: 20px;
      animation: shardEntry 1.2s cubic-bezier(0.16, 1, 0.3, 1) backwards;
      animation-delay: calc(var(--shard-index) * 0.15s);
      transform-style: preserve-3d;
    }
    
    .matrix-shard::before {
      content: ''; position: absolute; top: 0; left: 0; width: 30px; height: 30px;
      border-top: 2px solid var(--nexus-primary); border-left: 2px solid var(--nexus-primary);
      opacity: 0.5;
    }
    .matrix-shard::after {
      content: ''; position: absolute; bottom: 0; right: 0; width: 30px; height: 30px;
      border-bottom: 2px solid var(--nexus-primary); border-right: 2px solid var(--nexus-primary);
      opacity: 0.5;
    }

    .matrix-shard:hover {
      transform: rotateY(0) rotateX(0) translateZ(50px) scale(1.05);
      background: rgba(59, 130, 246, 0.08);
      border-color: var(--nexus-primary);
      box-shadow: 
        0 40px 80px rgba(0,0,0,0.5), 
        0 0 40px rgba(59, 130, 246, 0.15),
        inset 0 0 20px rgba(59, 130, 246, 0.05);
    }

    .matrix-shard:hover::before, .matrix-shard:hover::after { opacity: 1; filter: glow(0 0 10px var(--nexus-primary)); }

    .shard-hud { display: flex; justify-content: space-between; align-items: center; color: var(--nexus-primary); pointer-events: none; }
    .hud-tag { font-family: monospace; font-size: 0.6rem; font-weight: 950; opacity: 0.8; letter-spacing: 0.1em; }
    .shard-hud mat-icon { font-size: 28px; width: 28px; height: 28px; filter: drop-shadow(0 0 8px var(--nexus-primary)); }

    .shard-content h3 { font-size: 1.1rem; font-weight: 900; margin: 0; letter-spacing: -0.01em; color: var(--content-primary); }
    .shard-content p { font-size: 0.85rem; color: var(--content-secondary); line-height: 1.5; margin: 10px 0 0; }

    .shard-footer {
      margin-top: auto; font-family: monospace; font-size: 0.6rem; 
      font-weight: 900; color: var(--nexus-primary); opacity: 0.6;
      border-top: 1px solid rgba(59, 130, 246, 0.1); padding-top: 12px;
    }

    /* Library Phase */
    .library-phase { text-align: center; position: relative; z-index: 5; padding: 0 20px; }
    .label-accent { font-size: 0.75rem; font-weight: 900; color: var(--nexus-primary); letter-spacing: 0.3em; margin-bottom: 12px; }
    .library-phase h2 { font-size: clamp(2rem, 8vw, 4rem); font-weight: 950; margin: 0; letter-spacing: -0.03em; }
    .library-phase p { font-size: clamp(1rem, 2vw, 1.2rem); color: var(--content-secondary); font-weight: 600; margin-top: 10px; }
    
    .agent-carousel-3d {
      display: flex; gap: clamp(20px, 4vw, 40px); margin-top: 80px; justify-content: center;
      perspective: 1200px; flex-wrap: wrap;
    }
    .preview-node {
      width: 220px; height: 300px; 
      background: var(--nexus-surface);
      backdrop-filter: var(--nexus-glass-blur); -webkit-backdrop-filter: var(--nexus-glass-blur);
      border: 1px solid var(--border-adaptive);
      clip-path: polygon(0 0, 100% 0, 100% 85%, 85% 100%, 0 100%);
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px;
      transition: all 0.6s cubic-bezier(0.16, 1, 0.3, 1);
      transform: rotateY(20deg);
    }
    .preview-node:hover { transform: rotateY(0) translateZ(60px) scale(1.1); border-color: var(--nexus-primary); background: rgba(59, 130, 246, 0.1); }
    .preview-node.n2 { transform: rotateY(0) translateZ(40px); }
    .preview-node.n3 { transform: rotateY(-20deg); }
    .preview-node mat-icon { font-size: 64px; width: 64px; height: 64px; color: var(--nexus-primary); filter: drop-shadow(0 0 10px var(--nexus-primary)); }
    .preview-node span { font-weight: 950; font-size: 0.8rem; letter-spacing: 0.2em; color: var(--content-primary); }

    /* CTA Phase */
    .cta-phase { justify-content: center; background: none; }
    .ignition-card {
      padding: 100px 60px; text-align: center;
      max-width: 900px; width: 100%; 
      background: var(--nexus-surface);
      backdrop-filter: var(--nexus-glass-blur); -webkit-backdrop-filter: var(--nexus-glass-blur);
      clip-path: polygon(5% 0, 100% 0, 100% 90%, 95% 100%, 0 100%, 0 10%);
      border: 1px solid var(--nexus-primary);
      display: flex; flex-direction: column; align-items: center; gap: 40px;
      position: relative;
    }
    .ignition-card::before {
      content: ''; position: absolute; top: 0; left: 0; width: 100px; height: 2px; background: var(--nexus-primary);
    }
    .ignition-card h2 { font-size: clamp(2.5rem, 10vw, 5.5rem); font-weight: 950; margin: 0; letter-spacing: -0.05em; line-height: 1; text-transform: uppercase; }
    .pulse-text { color: var(--nexus-primary); animation: textSync 2s infinite alternate; }
    @keyframes textSync { 
       0% { opacity: 0.8; text-shadow: 0 0 10px transparent; } 
       100% { opacity: 1; text-shadow: 0 0 30px var(--nexus-primary); } 
    }
    
    body.light .pulse-text, body.cream .pulse-text { animation: textSyncLight 2s infinite alternate; }
    @keyframes textSyncLight {
       0% { opacity: 0.8; }
       100% { opacity: 1; text-shadow: 0 0 15px var(--nexus-primary); }
    }

    .cta-actions { display: flex; gap: 20px; width: 100%; justify-content: center; flex-wrap: wrap; }
    .nexus-primary-btn {
      padding: clamp(16px, 3vw, 24px) clamp(32px, 5vw, 48px); border-radius: 24px; background: var(--content-primary); color: var(--bg-main);
      border: none; font-size: clamp(0.9rem, 2vw, 1.1rem); font-weight: 950; cursor: pointer; display: flex; align-items: center; gap: 12px;
      transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .nexus-primary-btn:hover { transform: translateY(-8px); box-shadow: 0 30px 60px rgba(0,0,0,0.4); opacity: 0.95; }
    .nexus-secondary-btn {
      padding: 24px 48px; border-radius: 24px; background: var(--bg-surface-alt); color: var(--content-primary);
      border: 1px solid var(--border-adaptive); font-size: 1.1rem; font-weight: 950; cursor: pointer; display: flex; align-items: center; gap: 12px;
      transition: all 0.4s;
    }
    .nexus-secondary-btn:hover { transform: translateY(-8px); background: rgba(59, 130, 246, 0.1); border-color: var(--nexus-primary); }
 
     .minimal-footer {
       position: absolute; bottom: 40px; width: 100%; display: flex; justify-content: space-between;
       padding: 0 clamp(20px, 5vw, 60px); font-size: 0.7rem; font-weight: 900; color: var(--content-tertiary); letter-spacing: 0.2em;
       flex-wrap: wrap; gap: 20px;
     }
     .footer-links { display: flex; gap: 20px; }
     
     .scroll-indicator { z-index: 50; }
 
     @media (max-width: 1024px) {
       .geometric-matrix { grid-template-columns: repeat(2, 1fr); }
     }
 
     @media (max-width: 768px) {
       .global-nexus-header { padding: 15px 20px; }
       .header-logo { font-size: 0.7rem; }
       .nav-btn-solid { padding: 6px 12px; font-size: 0.6rem; }
       
       .geometric-matrix { grid-template-columns: 1fr; }
       .content-scroll { scroll-snap-type: none; }
       .phase { height: auto; padding: 120px 20px; min-height: 100vh; }
       .preview-node { transform: none !important; margin: 0 auto; width: 100%; height: 200px; max-width: 320px; }
       .agent-carousel-3d { flex-direction: column; transform: none; align-items: center; }
       .singularity-orb { scale: 0.7; }
       .parallax-container { gap: 20px; }
       
       .ignition-card { padding: 60px 20px; }
       .minimal-footer { position: relative; bottom: 0; padding-bottom: 40px; justify-content: center; text-align: center; }
     }
  `]
})
export class LandingNexusComponent implements OnInit {
  scrollPos = 0;
  mouseX = 0;
  mouseY = 0;
  selectedShard: string | null = null;

  constructor(public i18n: I18nService) {}

  ngOnInit(): void {
    window.addEventListener('mousemove', (e) => {
      this.mouseX = (e.clientX / window.innerWidth - 0.5) * 20;
      this.mouseY = (e.clientY / window.innerHeight - 0.5) * 20;
    });
  }

  onScroll(event: any) {
    this.scrollPos = event.target.scrollTop;
  }
}
