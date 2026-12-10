import { Routes } from '@angular/router';
import { HistoryListComponent } from './history/history-list.component';
import { HistoryDetailComponent } from './history/history-detail.component';
import { ChatPageComponent } from './chat/chat-page.component';
import { EmailVerifiedGuard } from './services/auth.guard';
import { GuestRestrictionGuard } from './services/guest-restriction.guard';


export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./home/home.component').then((m) => m.HomeComponent),
    data: { 
      animation: 'HomePage',
      seo: {
        title: 'Neural Hub',
        description: 'Welcome to the core of Kooper AI. The world\'s first neural productivity hub for collaborative intelligence and specialized AI agents.',
        keywords: 'AI assistant, neural network, productivity, kooper ai'
      }
    },
  },
  {
    path: 'agents',
    canActivate: [EmailVerifiedGuard],
    loadComponent: () =>
      import('./agent-library/agent-library.component').then(
        (m) => m.AgentLibraryComponent
      ),
    data: { 
      animation: 'AgentsPage',
      seo: {
        title: 'Agent Library',
        description: 'Explore the Kooper Agent Library. Discover specialized AI nodes, autonomous assistants, and customized workflow automation models.',
        keywords: 'AI library, agent bot, automated agents, model discovery'
      }
    },
  },
  {
    path: 'agents/:id',
    loadComponent: () =>
      import('./agent-executor/agent-executor.component').then(
        (m) => m.AgentExecutorComponent
      ),
    data: { animation: 'AgentDetailPage' },
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./auth/login.component').then((m) => m.LoginComponent),
    data: { 
      animation: 'LoginPage',
      seo: {
        title: 'Login',
        description: 'Securely access your Kooper AI workspace. Initialize your neural connection and resume your intelligent workflows.',
        keywords: 'ai login, secure access, neural sync'
      }
    },
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./auth/register.component').then((m) => m.RegisterComponent),
    data: { 
      animation: 'RegisterPage',
      seo: {
        title: 'Join the Network',
        description: 'Create your Kooper AI identity today. Join the world\'s most advanced neural productivity platform and automate your future.',
        keywords: 'join ai, create ai account, neural registration'
      }
    },
  },
  {
    path: 'verify-email',
    loadComponent: () => import('./auth/verify-email.component').then(m => m.VerifyEmailComponent),
  },
  {
    path: 'chat',
    canActivate: [EmailVerifiedGuard, GuestRestrictionGuard],
    loadComponent: () => import('./chat/chat-page.component').then(m => m.ChatPageComponent),
    data: { 
      animation: 'ChatPage',
      seo: {
        title: 'Neural Terminal',
        description: 'Enter the Neural Terminal for high-velocity collaborative AI dialogue. Sync with nodes and execute intelligent commands in real-time.',
        keywords: 'real-time ai, neural chat, collaborative terminal'
      }
    }
  },
  {
    path: 'chat/:id',
    canActivate: [EmailVerifiedGuard, GuestRestrictionGuard],
    loadComponent: () => import('./chat/chat-page.component').then(m => m.ChatPageComponent),
    data: { 
      animation: 'ChatPage',
      seo: {
        title: 'Conversation Node',
        description: 'Resume your neural dialogue in the specialized conversation node. Precise collaborative intelligence at your fingertips.',
        keywords: 'ai dialogue, conversation sync, neural memory'
      }
    }
  },
  {
    path: 'agent-executor',
    canActivate: [EmailVerifiedGuard],
    loadComponent: () => import('./agent-executor/agent-executor.component').then(m => m.AgentExecutorComponent),
  },
  {
    path: 'history',
    canActivate: [EmailVerifiedGuard, GuestRestrictionGuard],
    loadComponent: () => import('./history/history-list.component').then(m => m.HistoryListComponent),
  },
  {
    path: 'history/:id',
    canActivate: [EmailVerifiedGuard, GuestRestrictionGuard],
    component: HistoryDetailComponent,
  },
  {
    path: 'settings',
    canActivate: [EmailVerifiedGuard],
    loadComponent: () => import('./settings/settings.component').then(m => m.SettingsComponent),
  },
  {
    path: 'friends',
    canActivate: [EmailVerifiedGuard, GuestRestrictionGuard],
    loadComponent: () => import('./friends/friends.component').then(m => m.FriendsComponent),
    data: {
      seo: {
        title: 'Social Nexus',
        description: 'Manage your neural connections in the Social Nexus. Connect with other nodes and build your collaborative intelligence network.',
        keywords: 'ai network, social hub, neural friends'
      }
    }
  },
  {
    path: 'terms',
    loadComponent: () => import('./legal/terms-of-service.component').then(m => m.TermsOfServiceComponent),
    data: { seo: { title: 'Terms of Service', description: 'Legal framework and Iraq-governed usage terms for Kooper AI.' } }
  },
  {
    path: 'privacy',
    loadComponent: () => import('./legal/privacy-policy.component').then(m => m.PrivacyPolicyComponent),
    data: { seo: { title: 'Privacy Policy', description: 'Detailed disclosure on neural data handling and emotional detection privacy.' } }
  },
  {
    path: 'nexus',
    canActivate: [EmailVerifiedGuard, GuestRestrictionGuard],
    loadComponent: () => import('./nexus/nexus-chamber.component').then(m => m.NexusChamberComponent),
    data: { seo: { title: 'The Nexus Chamber', description: 'Advanced multi-agent collaboration, generative execution node, and emotional telemetry suite.' } }
  },
];
