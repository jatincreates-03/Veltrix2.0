import { generateInsights, type Insight } from './intelligence';
import type { AppState } from './types';

/**
 * AXIOM is the future assistant surface. Server-side AI is intentionally
 * excluded from this build, so AXIOM ships with a deterministic, local
 * intelligence provider that implements the same contract a hosted
 * AXIOM service would later satisfy.
 */
export interface AxiomProvider {
  id: string;
  label: string;
  kind: 'local' | 'server';
  getInsights: (state: AppState) => Insight[];
}

export const localAxiomProvider: AxiomProvider = {
  id: 'axiom-local-rules',
  label: 'Local intelligence engine',
  kind: 'local',
  getInsights: generateInsights,
};

export interface AxiomReadiness {
  providerId: string;
  providerLabel: string;
  status: 'ready';
  serverIntegration: boolean;
  capabilities: string[];
  note: string;
}

export function getAxiomReadiness(): AxiomReadiness {
  return {
    providerId: localAxiomProvider.id,
    providerLabel: localAxiomProvider.label,
    status: 'ready',
    serverIntegration: false,
    capabilities: ['Portfolio signals', 'Budget variance detection', 'Schedule risk', 'Decision prompts'],
    note: 'Runs entirely in this workspace. AXIOM server integration is intentionally out of scope for this build; the provider interface is ready for it.',
  };
}
