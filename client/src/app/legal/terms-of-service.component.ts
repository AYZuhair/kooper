import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LegalBaseComponent } from './legal-base.component';

@Component({
  selector: 'app-tos',
  standalone: true,
  imports: [CommonModule, LegalBaseComponent],
  template: `
    <app-legal-base title="TERMS OF SERVICE" type="TERMS">
      <h1>TERMS OF SERVICE</h1>
      <p>Last Updated: April 12, 2026</p>
      
      <section>
        <h2>1. THE RESONANCE AGREEMENT</h2>
        <p>By accessing or utilizing the Kooper AI Neural Nexus (the "Platform"), you ("User" or "Node") agree to be bound by these Terms of Service. This is a binding agreement governed by the laws of the <strong>Republic of Iraq</strong>. If you do not agree, you must immediately terminate your neural sync and exit the platform.</p>
      </section>

      <section>
        <h2>2. EXPERIMENTAL NATURE & AI DISCLAIMER</h2>
        <p>Kooper AI is an experimental neural productivity platform utilizing advanced Large Language Models (LLMs) and cognitive mapping algorithms. You acknowledge that:</p>
        <ul>
          <li><strong>AI Hallucinations:</strong> The Platform may generate information that is factually incorrect, biased, or nonsensical. We do not warrant the accuracy of any output.</li>
          <li><strong>Non-Professional Advice:</strong> Outputs from Kooper AI do not constitute legal, medical, financial, or psychological advice. Reliance on Platform output is at your own sovereign risk.</li>
          <li><strong>Psychological Influence:</strong> The Platform's emotional detection and influence engines are for productivity optimization only. We are not responsible for the User's emotional or mental state resulting from interaction with the Platform.</li>
        </ul>
      </section>

      <section>
        <h2>3. LIMITATION OF LIABILITY</h2>
        <blockquote>
          TO THE MAXIMUM EXTENT PERMITTED UNDER THE LAWS OF IRAQ, KOOPER AI, ITS FOUNDERS, AND ITS AFFILIATES SHALL NOT BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES ARISING FROM YOUR USE OF THE PLATFORM. THIS INCLUDES, BUT IS NOT LIMITED TO, LOSS OF DATA, LOSS OF PROFIT, OR EMOTIONAL DISTRESS.
        </blockquote>
        <p>Our total liability for any claim arising out of these terms shall not exceed the amount you paid us to use the services in the past twelve months.</p>
      </section>

      <section>
        <h2>4. INTELLECTUAL SOVEREIGNTY</h2>
        <p>You retain ownership of the raw data you input into the Platform. However, you grant Kooper AI a non-exclusive, global license to process, analyze, and transform this data to generate your specialized Neural Signature and Platform outputs.</p>
        <p>The "Kooper AI" brand, the Singularity Engine, and the geometric UI architecture are the exclusive intellectual property of the Platform founders.</p>
      </section>

      <section>
        <h2>5. PROHIBITED CONDUCT</h2>
        <p>You agree not to use Kooper AI to:</p>
        <ul>
          <li>Generate content that violates the laws of the Republic of Iraq.</li>
          <li>Attempt to reverse-engineer the Singularity Engine or bypass the Private Lattice security.</li>
          <li>Utilize the Platform to automate malicious influence campaigns or spread misinformation.</li>
        </ul>
      </section>

      <section>
        <h2>6. JURISDICTION & DISPUTE RESOLUTION</h2>
        <p>Any disputes arising from these Terms shall be resolved exclusively within the courts of <strong>Baghdad, Iraq</strong>. Both parties agree to submit to the personal jurisdiction of such courts.</p>
      </section>

      <section>
        <h2>7. TERMINATION</h2>
        <p>We reserve the right to terminate your neural access at any time, without notice, if we believe you have breached these Terms or represent a risk to the integrity of the Neural Nexus.</p>
      </section>
    </app-legal-base>
  `
})
export class TermsOfServiceComponent {}
