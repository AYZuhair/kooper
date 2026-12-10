import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LegalBaseComponent } from './legal-base.component';

@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [CommonModule, LegalBaseComponent],
  template: `
    <app-legal-base title="PRIVACY POLICY" type="PRIVACY">
      <h1>PRIVACY POLICY</h1>
      <p>Effective Date: April 12, 2026</p>

      <section>
        <h2>1. DATA COLLECTION & NEURAL SYNCING</h2>
        <p>In the process of establishing a "Personal Resonance," Kooper AI collects several layers of data:</p>
        <ul>
          <li><strong>Identity Data:</strong> Name, Email, and authentication credentials.</li>
          <li><strong>Linguistic Vectors:</strong> The patterns of your language, which we analyze to mirror your cognitive style.</li>
          <li><strong>Emotional Metadeta:</strong> Sentiment analysis scores derived from your interactions to enable "Emotional Influence" balancing.</li>
        </ul>
      </section>

      <section>
        <h2>2. HOW WE USE YOUR RESONANCE</h2>
        <p>Your data is used exclusively to calibrate the Singularity Engine to your unique neural frequency. We do not sell your cognitive profiles to third parties. Data is used for:</p>
        <ul>
          <li>Personalizing agent responses and workflows.</li>
          <li>Optimizing emotional balancing algorithms.</li>
          <li>Maintaining security via the Private Lattice.</li>
        </ul>
      </section>

      <section>
        <h2>3. THE PRIVATE LATTICE (SECURITY)</h2>
        <p>We utilize decentralized encryption to shield your neural signature. While data is processed on our secure Iraqi-hosted nodes, we employ end-to-end "Lattice Encryption" where applicable to ensure privacy.</p>
      </section>

      <section>
        <h2>4. EMOTIONAL DETECTION DISCLOSURES</h2>
        <p>Kooper AI utilizes advanced sentiment analysis to detect your current "Operational Status" (e.g., focused, fatigued, stressed). This data is processed in real-time and is used to pivot the Platform's interaction style to maintain your peak performance.</p>
      </section>

      <section>
        <h2>5. DATA SOVEREIGNTY (YOUR RIGHTS)</h2>
        <p>Under Iraqi law and our own "Personal Resonance" philosophy, you have the right to:</p>
        <ul>
          <li><strong>Request Access:</strong> View the data associated with your Neural Signature.</li>
          <li><strong>Neural Erase:</strong> Request the complete deletion of your profile and historical sync data.</li>
          <li><strong>Opt-Out:</strong> Disable specific emotional detection layers in your settings.</li>
        </ul>
      </section>

      <section>
        <h2>6. THIRD-PARTY NODES</h2>
        <p>We may utilize third-party AI models (e.g., OpenAI, Anthropic) via API to assist in complex reasoning. These nodes receive anonymized text vectors only. No personal identity data is shared with external intelligence nodes.</p>
      </section>

      <section>
        <h2>7. CONTACT US</h2>
        <p>For questions regarding your data sovereignty, contact the Kooper AI Legal Node at: <strong>legal&#64;kooper.ai</strong></p>
      </section>
    </app-legal-base>
  `
})
export class PrivacyPolicyComponent {}
