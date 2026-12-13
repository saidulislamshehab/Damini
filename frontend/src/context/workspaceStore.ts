import { createContext, useContext } from 'react';
import type { ShowcasePoint, ShowcaseScenario } from '../data/landingData';

export interface UserProfile {
  name: string;
  email: string;
  city: string;
  utility: string;
  meterNumber: string;
}

export interface ContextInterval {
  id: string;
  type: 'vacation' | 'outage';
  startDate: string;
  endDate: string;
  note: string;
}

export interface HouseholdMeter {
  id: string;
  label: string;
  meterType: 'Prepaid Smart' | 'Postpaid Digital';
  utility: string;
  appliances: string;
}

export interface SavedReport {
  id: string;
  title: string;
  createdAt: string;
  sourceName: string;
  scenario: ShowcaseScenario;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

export interface WorkspaceContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  isNeonBacked: boolean;
  realtimeStatus: string;
  lastTxId: string | null;
  login: (email: string, password?: string, name?: string) => Promise<AuthActionResult> | AuthActionResult;
  register: (profile: UserProfile, password?: string) => Promise<AuthActionResult> | AuthActionResult;
  logout: () => Promise<void> | void;
  updateUser: (patch: Partial<UserProfile>) => Promise<void> | void;
  intervals: ContextInterval[];
  addInterval: (item: Omit<ContextInterval, 'id'>) => void;
  removeInterval: (id: string) => void;
  meters: HouseholdMeter[];
  addMeter: (meter: Omit<HouseholdMeter, 'id'>) => void;
  removeMeter: (id: string) => void;
  reports: SavedReport[];
  saveCustomCsvReport: (
    fileName: string,
    points: ShowcasePoint[],
    completenessPct: string
  ) => SavedReport;
  saveScenarioReport: (scenarioId: ShowcaseScenario['id']) => SavedReport;
  saveAnalysisReport: (title: string, sourceName: string, scenario: ShowcaseScenario) => SavedReport;
  deleteReport: (id: string) => void;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }
  return ctx;
}
