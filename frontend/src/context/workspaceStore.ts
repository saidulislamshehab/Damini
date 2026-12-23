import { createContext, useContext } from 'react';
import type { ShowcasePoint, ShowcaseScenario } from '../data/landingData';

export type ContextIntervalType =
  | 'vacation'
  | 'temporary_absence'
  | 'load_shedding'
  | 'outage'
  | 'maintenance'
  | 'other';

export type UtilityProviderName =
  | 'DESCO'
  | 'DPDC'
  | 'BPDB'
  | 'BREB'
  | 'BREB / Palli Bidyut'
  | 'NESCO'
  | 'WZPDCL'
  | 'Other';

export type DateFormatOption = 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'DD MMM YYYY';
export type DateRangeOption = '7d' | '30d' | '90d' | '6m' | '12m';

export interface UserProfile {
  name: string;
  email: string;
  city: string;
  utility: string;
  meterNumber: string;
}

export interface UserPreferences {
  dateFormat: DateFormatOption;
  defaultDateRange: DateRangeOption;
  emailNotifications: boolean;
  reviewAlerts: boolean;
  reportAlerts: boolean;
  meterAlerts: boolean;
}

export interface ContextInterval {
  id: string;
  type: ContextIntervalType;
  startDate: string;
  endDate: string;
  note: string;
  meterId?: string | null;
}

export interface HouseholdMeter {
  id: string;
  label: string;
  meterType: 'Prepaid Smart' | 'Postpaid Digital';
  utility: string;
  appliances: string;
  meterNumber?: string;
  isPrimary?: boolean;
  createdAt?: string;
}

export interface SavedReport {
  id: string;
  title: string;
  createdAt: string;
  sourceName: string;
  scenario: ShowcaseScenario;
  meterId?: string | null;
  analysisSource?: string;
  riskCategory?: string;
  modelVersion?: string;
  status?: 'completed' | 'reviewed' | 'needs_review' | 'archived';
}

export interface DashboardNotification {
  id: string;
  type: 'analysis_complete' | 'review_required' | 'report_saved' | 'meter_registered' | 'meter_updated';
  title: string;
  message: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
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
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void> | void;
  intervals: ContextInterval[];
  addInterval: (item: Omit<ContextInterval, 'id'>) => void;
  updateInterval: (id: string, patch: Omit<ContextInterval, 'id'>) => void;
  removeInterval: (id: string) => void;
  meters: HouseholdMeter[];
  addMeter: (meter: Omit<HouseholdMeter, 'id'>) => void;
  updateMeter: (id: string, patch: Omit<HouseholdMeter, 'id'>) => void;
  setPrimaryMeter: (id: string) => void;
  removeMeter: (id: string) => void;
  reports: SavedReport[];
  saveCustomCsvReport: (
    fileName: string,
    points: ShowcasePoint[],
    completenessPct: string,
    meterId?: string | null
  ) => SavedReport;
  saveScenarioReport: (scenarioId: ShowcaseScenario['id'], meterId?: string | null) => SavedReport;
  saveAnalysisReport: (
    title: string,
    sourceName: string,
    scenario: ShowcaseScenario,
    meta?: { meterId?: string | null; analysisSource?: string; modelVersion?: string }
  ) => SavedReport;
  updateReport: (id: string, patch: { title: string; status?: SavedReport['status']; meterId?: string | null }) => void;
  deleteReport: (id: string) => void;
  notifications: DashboardNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  toasts: ToastMessage[];
  pushToast: (tone: ToastMessage['tone'], message: string) => void;
  dismissToast: (id: string) => void;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  dateFormat: 'YYYY-MM-DD',
  defaultDateRange: '30d',
  emailNotifications: false,
  reviewAlerts: true,
  reportAlerts: true,
  meterAlerts: true,
};

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }
  return ctx;
}
