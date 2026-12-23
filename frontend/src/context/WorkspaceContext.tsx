import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { RealtimeProvider, useLiveQuery } from '@neon/realtime-react';
import { SHOWCASE_SCENARIOS, type ShowcasePoint, type ShowcaseScenario } from '../data/landingData';
import { isNeonAuthEnabled } from '../lib/neonConfig';
import { authClient, getAuthBearerToken } from '../lib/neonAuth';
import { getRealtimeClient } from '../lib/neonRealtime';
import {
  createIntervalApi,
  createMeterApi,
  createReportApi,
  deleteIntervalApi,
  deleteMeterApi,
  deleteNotificationApi,
  deleteReportApi,
  fetchSealedQueriesApi,
  fetchWorkspaceSnapshot,
  mapIntervalRow,
  mapMeterRow,
  mapNotificationRow,
  mapPreferencesRow,
  mapReportRow,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  setPrimaryMeterApi,
  updateIntervalApi,
  updateMeterApi,
  updateReportApi,
  upsertPreferencesApi,
  upsertProfileApi,
  type PostgresIntervalRow,
  type PostgresMeterRow,
  type PostgresReportRow,
  type SealedWorkspaceQueries,
} from '../lib/neonApi';
import {
  DEFAULT_PREFERENCES,
  WorkspaceContext,
  type AuthActionResult,
  type ContextInterval,
  type DashboardNotification,
  type HouseholdMeter,
  type SavedReport,
  type ToastMessage,
  type UserPreferences,
  type UserProfile,
} from './workspaceStore';

const INITIAL_INTERVALS: ContextInterval[] = [
  {
    id: 'ctx-1',
    type: 'vacation',
    startDate: '2026-11-12',
    endDate: '2026-11-18',
    note: 'Family trip outside Dhaka',
    meterId: 'm-1',
  },
  {
    id: 'ctx-2',
    type: 'outage',
    startDate: '2026-10-24',
    endDate: '2026-10-25',
    note: 'Scheduled feeder maintenance',
    meterId: 'm-1',
  },
];

const INITIAL_METERS: HouseholdMeter[] = [
  {
    id: 'm-1',
    label: 'Primary Apartment (Mirpur)',
    meterType: 'Prepaid Smart',
    utility: 'DESCO',
    appliances: '1.5 Ton Inverter AC, Refrigerator, Water Pump',
    meterNumber: 'MTR-DHK-4092',
    isPrimary: true,
    createdAt: '2026-09-01',
  },
  {
    id: 'm-2',
    label: 'Parents Residence',
    meterType: 'Postpaid Digital',
    utility: 'DPDC',
    appliances: 'Refrigerator, Ceiling Fans, Television',
    meterNumber: 'MTR-DHK-8821',
    isPrimary: false,
    createdAt: '2026-10-05',
  },
];

const INITIAL_REPORTS: SavedReport[] = [
  {
    id: 'rep-drop-01',
    title: 'November Household Consumption Audit',
    createdAt: '2026-12-10',
    sourceName: 'november_daily_kwh.csv (Sample)',
    scenario: SHOWCASE_SCENARIOS.drop,
    meterId: 'm-1',
    analysisSource: 'csv',
    riskCategory: 'caution',
    modelVersion: 'xgb-windowed-v1',
    status: 'needs_review',
  },
  {
    id: 'rep-normal-02',
    title: 'October Baseline Verification',
    createdAt: '2026-11-02',
    sourceName: 'october_daily_kwh.csv (Sample)',
    scenario: SHOWCASE_SCENARIOS.normal,
    meterId: 'm-1',
    analysisSource: 'csv',
    riskCategory: 'normal',
    modelVersion: 'xgb-windowed-v1',
    status: 'completed',
  },
  {
    id: 'rep-spike-03',
    title: 'Summer Cooling Spike Check',
    createdAt: '2026-09-18',
    sourceName: 'september_daily_kwh.csv (Sample)',
    scenario: SHOWCASE_SCENARIOS.spike,
    meterId: 'm-2',
    analysisSource: 'auto_fetch',
    riskCategory: 'caution',
    modelVersion: 'xgb-windowed-v1',
    status: 'reviewed',
  },
];

const INITIAL_NOTIFICATIONS: DashboardNotification[] = [
  {
    id: 'ntf-1',
    type: 'review_required',
    title: 'Review suggested: November Household Consumption Audit',
    message: 'A consumption drop pattern was detected. Check against your vacation or outage calendar.',
    link: '/dashboard/reports/rep-drop-01',
    isRead: false,
    createdAt: '2026-12-10T08:00:00.000Z',
  },
  {
    id: 'ntf-2',
    type: 'meter_registered',
    title: 'Meter registered: Primary Apartment (Mirpur)',
    message: 'Added DESCO prepaid smart meter to your household workspace.',
    link: '/dashboard/meters/m-1',
    isRead: true,
    createdAt: '2026-09-01T10:00:00.000Z',
  },
];

function buildCustomCsvReport(
  fileName: string,
  points: ShowcasePoint[],
  completenessPct: string,
  meterId?: string | null
): SavedReport {
  const total = points.reduce((sum, p) => sum + p.kwh, 0);
  const avg = points.length > 0 ? total / points.length : 0;
  const hasLowDip = points.some((p) => p.kwh < avg * 0.35);

  const customScenario: ShowcaseScenario = {
    id: hasLowDip ? 'drop' : 'normal',
    label: `CSV Upload (${fileName})`,
    statusLabel: hasLowDip ? 'Suspicious Pattern Detected' : 'Normal Consumption Pattern',
    statusTone: hasLowDip ? 'caution' : 'normal',
    assessmentNote: 'Client-Side CSV Preview',
    completenessPct,
    monthlyTotalKwh: `${total.toFixed(1)} kWh`,
    dailyAverageKwh: `${avg.toFixed(1)} kWh/day`,
    flaggedWindow: hasLowDip ? 'Low-usage days detected' : 'None',
    summary: hasLowDip
      ? `Parsed ${points.length} daily readings from ${fileName}. One or more readings dipped sharply below the period average (${avg.toFixed(1)} kWh/day).`
      : `Parsed ${points.length} daily readings from ${fileName}. Readings remained close to the period average (${avg.toFixed(1)} kWh/day).`,
    series: points.map((p) => ({
      ...p,
      baseline: Number(avg.toFixed(2)),
      flagged: p.kwh < avg * 0.35,
    })),
    factors: [
      {
        label: hasLowDip ? 'Days below 35% of period average' : 'Consistent daily baseline',
        detail: hasLowDip
          ? 'Low-consumption days contributed to baseline divergence in this preview.'
          : 'Consumption stayed near the household rolling daily mean.',
        direction: hasLowDip ? 'up' : 'down',
        relativeWeight: hasLowDip ? 76 : 68,
      },
    ],
    alternatives: [
      'Household vacation, temporary absence, or local load shedding.',
      'Full XGBoost + SHAP TreeExplainer scoring runs when connected to FastAPI.',
    ],
    verificationSteps: [
      'Cross-check any low days against your logged vacation or outage calendar.',
      'Compare your meter LCD reading against your utility statement.',
    ],
  };

  return {
    id: `rep_${crypto.randomUUID().slice(0, 8)}`,
    title: `CSV Analysis: ${fileName}`,
    createdAt: new Date().toISOString().slice(0, 10),
    sourceName: fileName,
    scenario: customScenario,
    meterId: meterId ?? null,
    analysisSource: 'csv',
    riskCategory: hasLowDip ? 'caution' : 'normal',
    modelVersion: 'client-preview',
    status: hasLowDip ? 'needs_review' : 'completed',
  };
}

interface TxWaiters {
  meters?: (txid: string, timeoutMs?: number) => Promise<unknown>;
  intervals?: (txid: string, timeoutMs?: number) => Promise<unknown>;
  reports?: (txid: string, timeoutMs?: number) => Promise<unknown>;
}

function RealtimeSyncBridge({
  sealed,
  initialMeters,
  initialIntervals,
  initialReports,
  onMetersData,
  onIntervalsData,
  onReportsData,
  onStatusChange,
  txWaitersRef,
}: {
  sealed: SealedWorkspaceQueries;
  initialMeters: PostgresMeterRow[];
  initialIntervals: PostgresIntervalRow[];
  initialReports: PostgresReportRow[];
  onMetersData: (rows: HouseholdMeter[]) => void;
  onIntervalsData: (rows: ContextInterval[]) => void;
  onReportsData: (rows: SavedReport[]) => void;
  onStatusChange: (status: string) => void;
  txWaitersRef: React.MutableRefObject<TxWaiters>;
}) {
  const refreshQueries = useCallback(async () => {
    const token = await getAuthBearerToken();
    if (!token) throw new Error('Not authenticated');
    return fetchSealedQueriesApi(token);
  }, []);

  const metersSub = useLiveQuery(sealed.meters, {
    initialData: initialMeters,
    refreshQuery: async () => (await refreshQueries()).meters,
  });

  const intervalsSub = useLiveQuery(sealed.intervals, {
    initialData: initialIntervals,
    refreshQuery: async () => (await refreshQueries()).intervals,
  });

  const reportsSub = useLiveQuery(sealed.reports, {
    initialData: initialReports,
    refreshQuery: async () => (await refreshQueries()).reports,
  });

  useEffect(() => {
    txWaitersRef.current = {
      meters: (txid, timeoutMs = 10_000) => metersSub.utils.awaitTxId(txid, timeoutMs),
      intervals: (txid, timeoutMs = 10_000) => intervalsSub.utils.awaitTxId(txid, timeoutMs),
      reports: (txid, timeoutMs = 10_000) => reportsSub.utils.awaitTxId(txid, timeoutMs),
    };
  }, [metersSub.utils, intervalsSub.utils, reportsSub.utils, txWaitersRef]);

  useEffect(() => {
    if (metersSub.data) onMetersData(metersSub.data.map(mapMeterRow));
  }, [metersSub.data, onMetersData]);

  useEffect(() => {
    if (intervalsSub.data) onIntervalsData(intervalsSub.data.map(mapIntervalRow));
  }, [intervalsSub.data, onIntervalsData]);

  useEffect(() => {
    if (reportsSub.data) onReportsData(reportsSub.data.map(mapReportRow));
  }, [reportsSub.data, onReportsData]);

  useEffect(() => {
    onStatusChange(metersSub.status);
  }, [metersSub.status, onStatusChange]);

  return null;
}

function useToasts() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((tone: ToastMessage['tone'], message: string) => {
    const id = `tst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return { toasts, pushToast, dismissToast };
}

function LiveNeonWorkspaceProvider({ children }: { children: ReactNode }) {
  const sessionHook = authClient!.useSession();
  const realtimeClient = useMemo(() => getRealtimeClient(), []);
  const sessionUser = sessionHook.data?.user;
  const { toasts, pushToast, dismissToast } = useToasts();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [hydrating, setHydrating] = useState(false);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [intervals, setIntervals] = useState<ContextInterval[]>([]);
  const [meters, setMeters] = useState<HouseholdMeter[]>([]);
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [notifications, setNotifications] = useState<DashboardNotification[]>([]);
  const [rawMeters, setRawMeters] = useState<PostgresMeterRow[]>([]);
  const [rawIntervals, setRawIntervals] = useState<PostgresIntervalRow[]>([]);
  const [rawReports, setRawReports] = useState<PostgresReportRow[]>([]);
  const [sealedQueries, setSealedQueries] = useState<SealedWorkspaceQueries | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<string>('idle');
  const [lastTxId, setLastTxId] = useState<string | null>(null);
  const txWaitersRef = useRef<TxWaiters>({});
  const skipNextAutoHydrateRef = useRef(false);

  const hydrateFromNeon = useCallback(async () => {
    const token = await getAuthBearerToken();
    if (!token) {
      setUser(null);
      setSealedQueries(null);
      return;
    }

    setHydrating(true);
    try {
      const [snapshot, sealed] = await Promise.all([
        fetchWorkspaceSnapshot(token),
        fetchSealedQueriesApi(token),
      ]);

      setRawMeters(snapshot.meters);
      setRawIntervals(snapshot.intervals);
      setRawReports(snapshot.reports);
      setMeters(snapshot.meters.map(mapMeterRow));
      setIntervals(snapshot.intervals.map(mapIntervalRow));
      setReports(snapshot.reports.map(mapReportRow));
      setNotifications((snapshot.notifications ?? []).map(mapNotificationRow));
      if (snapshot.preferences) {
        setPreferences(mapPreferencesRow(snapshot.preferences));
      }
      setSealedQueries(sealed);

      if (snapshot.profile) {
        setUser({
          name: snapshot.profile.name,
          email: snapshot.profile.email,
          city: snapshot.profile.city,
          utility: snapshot.profile.utility,
          meterNumber: snapshot.profile.meter_number,
        });
      } else {
        setUser({
          name: snapshot.user.name || 'Household User',
          email: snapshot.user.email,
          city: 'Dhaka',
          utility: 'DESCO',
          meterNumber: '',
        });
      }
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to sync workspace from Neon.');
    } finally {
      setHydrating(false);
    }
  }, [pushToast]);

  useEffect(() => {
    if (sessionHook.isPending || !sessionUser) return;
    if (skipNextAutoHydrateRef.current) {
      skipNextAutoHydrateRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void hydrateFromNeon();
    }, 0);
    return () => clearTimeout(timer);
  }, [sessionHook.isPending, sessionUser, hydrateFromNeon]);

  const login = async (email: string, password = ''): Promise<AuthActionResult> => {
    if (!authClient) return { ok: false, error: 'Auth client unavailable.' };
    try {
      const res = await authClient.signIn.email({ email, password });
      if (res.error) {
        return { ok: false, error: res.error.message || 'Invalid email or password.' };
      }
      const signedInUser = res.data?.user;
      if (signedInUser) {
        setUser({
          name: signedInUser.name || 'Household User',
          email: signedInUser.email || email,
          city: 'Dhaka',
          utility: 'DESCO',
          meterNumber: '',
        });
      }
      await hydrateFromNeon().catch(() => undefined);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Sign-in failed.' };
    }
  };

  const register = async (profile: UserProfile, password = ''): Promise<AuthActionResult> => {
    if (!authClient) return { ok: false, error: 'Auth client unavailable.' };
    try {
      skipNextAutoHydrateRef.current = true;
      const res = await authClient.signUp.email({
        email: profile.email,
        password,
        name: profile.name,
      });
      if (res.error) {
        skipNextAutoHydrateRef.current = false;
        return { ok: false, error: res.error.message || 'Account creation failed.' };
      }
      setUser(profile);
      const token = await getAuthBearerToken();
      if (token) {
        const { txid } = await upsertProfileApi(token, profile).catch(() => ({ profile: null, txid: '' }));
        setLastTxId(txid || null);
      }
      await hydrateFromNeon().catch(() => undefined);
      return { ok: true };
    } catch (err) {
      skipNextAutoHydrateRef.current = false;
      return { ok: false, error: err instanceof Error ? err.message : 'Account creation failed.' };
    }
  };

  const logout = async () => {
    if (authClient) {
      await authClient.signOut();
    }
    setUser(null);
    setSealedQueries(null);
    setMeters([]);
    setIntervals([]);
    setReports([]);
    setNotifications([]);
  };

  const updateUser = async (patch: Partial<UserProfile>) => {
    const next = user ? { ...user, ...patch } : null;
    if (next) setUser(next);
    const token = await getAuthBearerToken();
    if (token && next) {
      try {
        const { txid } = await upsertProfileApi(token, next);
        setLastTxId(txid || null);
        pushToast('success', 'Profile saved.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to save profile.');
      }
    }
  };

  const updatePreferences = async (patch: Partial<UserPreferences>) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    const token = await getAuthBearerToken();
    if (token) {
      try {
        await upsertPreferencesApi(token, next);
        pushToast('success', 'Preferences updated.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to save preferences.');
      }
    }
  };

  const addInterval = (item: Omit<ContextInterval, 'id'>) => {
    const optimisticId = `int_${crypto.randomUUID().slice(0, 8)}`;
    setIntervals((prev) => [{ ...item, id: optimisticId }, ...prev]);
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      try {
        const { txid } = await createIntervalApi(token, { ...item, id: optimisticId });
        setLastTxId(txid || null);
        pushToast('success', 'Context interval saved.');
        if (txid && txWaitersRef.current.intervals) {
          await txWaitersRef.current.intervals(txid).catch(() => undefined);
        }
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to save context interval.');
      }
    })();
  };

  const updateInterval = (id: string, patch: Omit<ContextInterval, 'id'>) => {
    setIntervals((prev) => prev.map((x) => (x.id === id ? { ...patch, id } : x)));
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      try {
        const { txid } = await updateIntervalApi(token, id, patch);
        setLastTxId(txid || null);
        pushToast('success', 'Context interval updated.');
        if (txid && txWaitersRef.current.intervals) {
          await txWaitersRef.current.intervals(txid).catch(() => undefined);
        }
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to update interval.');
      }
    })();
  };

  const removeInterval = (id: string) => {
    setIntervals((prev) => prev.filter((x) => x.id !== id));
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      try {
        const { txid } = await deleteIntervalApi(token, id);
        setLastTxId(txid || null);
        pushToast('info', 'Context interval deleted.');
        if (txid && txWaitersRef.current.intervals) {
          await txWaitersRef.current.intervals(txid).catch(() => undefined);
        }
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to delete interval.');
      }
    })();
  };

  const addMeter = (meter: Omit<HouseholdMeter, 'id'>) => {
    const optimisticId = `mtr_${crypto.randomUUID().slice(0, 8)}`;
    const isPrimary = Boolean(meter.isPrimary) || meters.length === 0;
    setMeters((prev) => [
      ...(isPrimary ? prev.map((m) => ({ ...m, isPrimary: false })) : prev),
      { ...meter, id: optimisticId, isPrimary, createdAt: new Date().toISOString() },
    ]);
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      try {
        const { txid } = await createMeterApi(token, { ...meter, id: optimisticId, isPrimary });
        setLastTxId(txid || null);
        pushToast('success', `Meter "${meter.label}" registered.`);
        if (txid && txWaitersRef.current.meters) {
          await txWaitersRef.current.meters(txid).catch(() => undefined);
        }
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to register meter.');
      }
    })();
  };

  const updateMeter = (id: string, patch: Omit<HouseholdMeter, 'id'>) => {
    setMeters((prev) =>
      prev.map((m) => {
        if (m.id === id) return { ...m, ...patch, id };
        return patch.isPrimary ? { ...m, isPrimary: false } : m;
      })
    );
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      try {
        const { txid } = await updateMeterApi(token, id, patch);
        setLastTxId(txid || null);
        pushToast('success', `Meter "${patch.label}" updated.`);
        if (txid && txWaitersRef.current.meters) {
          await txWaitersRef.current.meters(txid).catch(() => undefined);
        }
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to update meter.');
      }
    })();
  };

  const setPrimaryMeter = (id: string) => {
    setMeters((prev) => prev.map((m) => ({ ...m, isPrimary: m.id === id })));
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      try {
        const { txid } = await setPrimaryMeterApi(token, id);
        setLastTxId(txid || null);
        pushToast('success', 'Primary meter updated.');
        if (txid && txWaitersRef.current.meters) {
          await txWaitersRef.current.meters(txid).catch(() => undefined);
        }
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to set primary meter.');
      }
    })();
  };

  const removeMeter = (id: string) => {
    setMeters((prev) => prev.filter((x) => x.id !== id));
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      try {
        const { txid } = await deleteMeterApi(token, id);
        setLastTxId(txid || null);
        pushToast('info', 'Meter removed. Historical reports preserved.');
        if (txid && txWaitersRef.current.meters) {
          await txWaitersRef.current.meters(txid).catch(() => undefined);
        }
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to remove meter.');
      }
    })();
  };

  const persistReport = (next: SavedReport): SavedReport => {
    setReports((prev) => [next, ...prev]);
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      try {
        const { txid } = await createReportApi(token, next);
        setLastTxId(txid || null);
        pushToast('success', `Report "${next.title}" saved.`);
        if (txid && txWaitersRef.current.reports) {
          await txWaitersRef.current.reports(txid).catch(() => undefined);
        }
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to save report.');
      }
    })();
    return next;
  };

  const saveScenarioReport = (
    scenarioId: ShowcaseScenario['id'],
    meterId?: string | null
  ): SavedReport => {
    const scenario = SHOWCASE_SCENARIOS[scenarioId];
    return persistReport({
      id: `rep_${crypto.randomUUID().slice(0, 8)}`,
      title: `${scenario.label} Analysis`,
      createdAt: new Date().toISOString().slice(0, 10),
      sourceName: `sample_${scenarioId}.csv`,
      scenario,
      meterId: meterId ?? null,
      analysisSource: 'sample',
      riskCategory: scenario.statusTone,
      modelVersion: 'xgb-windowed-v1',
      status: scenario.statusTone === 'caution' ? 'needs_review' : 'completed',
    });
  };

  const saveCustomCsvReport = (
    fileName: string,
    points: ShowcasePoint[],
    completenessPct: string,
    meterId?: string | null
  ): SavedReport => {
    return persistReport(buildCustomCsvReport(fileName, points, completenessPct, meterId));
  };

  const saveAnalysisReport = (
    title: string,
    sourceName: string,
    scenario: ShowcaseScenario,
    meta?: { meterId?: string | null; analysisSource?: string; modelVersion?: string }
  ): SavedReport => {
    return persistReport({
      id: `rep_${crypto.randomUUID().slice(0, 8)}`,
      title,
      createdAt: new Date().toISOString().slice(0, 10),
      sourceName,
      scenario,
      meterId: meta?.meterId ?? null,
      analysisSource: meta?.analysisSource ?? 'csv',
      riskCategory: scenario.statusTone,
      modelVersion: meta?.modelVersion ?? 'xgb-windowed-v1',
      status: scenario.statusTone === 'caution' ? 'needs_review' : 'completed',
    });
  };

  const updateReport = (
    id: string,
    patch: { title: string; status?: SavedReport['status']; meterId?: string | null }
  ) => {
    setReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              title: patch.title,
              status: patch.status ?? r.status,
              meterId: patch.meterId !== undefined ? patch.meterId : r.meterId,
            }
          : r
      )
    );
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      try {
        await updateReportApi(token, id, patch);
        pushToast('success', 'Report updated.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to update report.');
      }
    })();
  };

  const deleteReport = (id: string) => {
    setReports((prev) => prev.filter((r) => r.id !== id));
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      try {
        const { txid } = await deleteReportApi(token, id);
        setLastTxId(txid || null);
        pushToast('info', 'Report deleted.');
        if (txid && txWaitersRef.current.reports) {
          await txWaitersRef.current.reports(txid).catch(() => undefined);
        }
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to delete report.');
      }
    })();
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      await markNotificationReadApi(token, id).catch(() => undefined);
    })();
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      await markAllNotificationsReadApi(token).catch(() => undefined);
      pushToast('success', 'All notifications marked as read.');
    })();
  };

  const deleteNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    void (async () => {
      const token = await getAuthBearerToken();
      if (!token) return;
      await deleteNotificationApi(token, id).catch(() => undefined);
    })();
  };

  const effectiveUser =
    user ??
    (sessionUser
      ? {
          name: sessionUser.name || 'Household User',
          email: sessionUser.email,
          city: 'Dhaka',
          utility: 'DESCO',
          meterNumber: '',
        }
      : null);
  const effectiveMeters = effectiveUser ? meters : [];
  const effectiveIntervals = effectiveUser ? intervals : [];
  const effectiveReports = effectiveUser ? reports : [];
  const effectiveNotifications = effectiveUser ? notifications : [];
  const unreadCount = effectiveNotifications.filter((n) => !n.isRead).length;
  const effectiveRealtimeStatus = effectiveUser ? realtimeStatus : 'idle';

  const content = (
    <>
      {realtimeClient && sealedQueries && sessionUser && (
        <RealtimeSyncBridge
          sealed={sealedQueries}
          initialMeters={rawMeters}
          initialIntervals={rawIntervals}
          initialReports={rawReports}
          onMetersData={setMeters}
          onIntervalsData={setIntervals}
          onReportsData={setReports}
          onStatusChange={setRealtimeStatus}
          txWaitersRef={txWaitersRef}
        />
      )}
      <WorkspaceContext.Provider
        value={{
          user: effectiveUser,
          authLoading: sessionHook.isPending || hydrating,
          isNeonBacked: true,
          realtimeStatus: effectiveRealtimeStatus,
          lastTxId,
          login,
          register,
          logout,
          updateUser,
          preferences,
          updatePreferences,
          intervals: effectiveIntervals,
          addInterval,
          updateInterval,
          removeInterval,
          meters: effectiveMeters,
          addMeter,
          updateMeter,
          setPrimaryMeter,
          removeMeter,
          reports: effectiveReports,
          saveCustomCsvReport,
          saveScenarioReport,
          saveAnalysisReport,
          updateReport,
          deleteReport,
          notifications: effectiveNotifications,
          unreadCount,
          markNotificationRead,
          markAllNotificationsRead,
          deleteNotification,
          toasts,
          pushToast,
          dismissToast,
        }}
      >
        {children}
      </WorkspaceContext.Provider>
    </>
  );

  if (realtimeClient) {
    return <RealtimeProvider client={realtimeClient}>{content}</RealtimeProvider>;
  }
  return content;
}

function DemoWorkspaceProvider({ children }: { children: ReactNode }) {
  const { toasts, pushToast, dismissToast } = useToasts();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [intervals, setIntervals] = useState<ContextInterval[]>(INITIAL_INTERVALS);
  const [meters, setMeters] = useState<HouseholdMeter[]>(INITIAL_METERS);
  const [reports, setReports] = useState<SavedReport[]>(INITIAL_REPORTS);
  const [notifications, setNotifications] = useState<DashboardNotification[]>(INITIAL_NOTIFICATIONS);

  const login = (email: string, _password?: string, name = 'Rahim Uddin'): AuthActionResult => {
    setUser({
      name,
      email,
      city: 'Dhaka',
      utility: 'DESCO',
      meterNumber: 'MTR-DHK-4092',
    });
    return { ok: true };
  };

  const register = (profile: UserProfile): AuthActionResult => {
    setUser(profile);
    return { ok: true };
  };

  const logout = () => setUser(null);

  const updateUser = (patch: Partial<UserProfile>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : null));
    pushToast('success', 'Profile saved.');
  };

  const updatePreferences = (patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
    pushToast('success', 'Preferences updated.');
  };

  const addInterval = (item: Omit<ContextInterval, 'id'>) => {
    setIntervals((prev) => [{ ...item, id: `ctx-${Date.now()}` }, ...prev]);
    pushToast('success', 'Context interval saved.');
  };

  const updateInterval = (id: string, patch: Omit<ContextInterval, 'id'>) => {
    setIntervals((prev) => prev.map((x) => (x.id === id ? { ...patch, id } : x)));
    pushToast('success', 'Context interval updated.');
  };

  const removeInterval = (id: string) => {
    setIntervals((prev) => prev.filter((x) => x.id !== id));
    pushToast('info', 'Context interval deleted.');
  };

  const addMeter = (meter: Omit<HouseholdMeter, 'id'>) => {
    const id = `m-${Date.now()}`;
    const isPrimary = Boolean(meter.isPrimary) || meters.length === 0;
    setMeters((prev) => [
      ...(isPrimary ? prev.map((m) => ({ ...m, isPrimary: false })) : prev),
      { ...meter, id, isPrimary, createdAt: new Date().toISOString().slice(0, 10) },
    ]);
    setNotifications((prev) => [
      {
        id: `ntf-${Date.now()}`,
        type: 'meter_registered',
        title: `Meter registered: ${meter.label}`,
        message: `Added ${meter.utility} meter to your workspace.`,
        link: `/dashboard/meters/${id}`,
        isRead: false,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    pushToast('success', `Meter "${meter.label}" registered.`);
  };

  const updateMeter = (id: string, patch: Omit<HouseholdMeter, 'id'>) => {
    setMeters((prev) =>
      prev.map((m) => {
        if (m.id === id) return { ...m, ...patch, id };
        return patch.isPrimary ? { ...m, isPrimary: false } : m;
      })
    );
    pushToast('success', `Meter "${patch.label}" updated.`);
  };

  const setPrimaryMeter = (id: string) => {
    setMeters((prev) => prev.map((m) => ({ ...m, isPrimary: m.id === id })));
    pushToast('success', 'Primary meter updated.');
  };

  const removeMeter = (id: string) => {
    setMeters((prev) => prev.filter((x) => x.id !== id));
    pushToast('info', 'Meter removed.');
  };

  const saveScenarioReport = (
    scenarioId: ShowcaseScenario['id'],
    meterId?: string | null
  ): SavedReport => {
    const scenario = SHOWCASE_SCENARIOS[scenarioId];
    const next: SavedReport = {
      id: `rep-${Date.now()}`,
      title: `${scenario.label} Analysis`,
      createdAt: '2026-12-13',
      sourceName: `sample_${scenarioId}.csv`,
      scenario,
      meterId: meterId ?? null,
      analysisSource: 'sample',
      riskCategory: scenario.statusTone,
      modelVersion: 'xgb-windowed-v1',
      status: scenario.statusTone === 'caution' ? 'needs_review' : 'completed',
    };
    setReports((prev) => [next, ...prev]);
    return next;
  };

  const saveCustomCsvReport = (
    fileName: string,
    points: ShowcasePoint[],
    completenessPct: string,
    meterId?: string | null
  ): SavedReport => {
    const next = buildCustomCsvReport(fileName, points, completenessPct, meterId);
    setReports((prev) => [next, ...prev]);
    return next;
  };

  const saveAnalysisReport = (
    title: string,
    sourceName: string,
    scenario: ShowcaseScenario,
    meta?: { meterId?: string | null; analysisSource?: string; modelVersion?: string }
  ): SavedReport => {
    const next: SavedReport = {
      id: `rep-${Date.now()}`,
      title,
      createdAt: '2026-12-13',
      sourceName,
      scenario,
      meterId: meta?.meterId ?? null,
      analysisSource: meta?.analysisSource ?? 'csv',
      riskCategory: scenario.statusTone,
      modelVersion: meta?.modelVersion ?? 'xgb-windowed-v1',
      status: scenario.statusTone === 'caution' ? 'needs_review' : 'completed',
    };
    setReports((prev) => [next, ...prev]);
    return next;
  };

  const updateReport = (
    id: string,
    patch: { title: string; status?: SavedReport['status']; meterId?: string | null }
  ) => {
    setReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              title: patch.title,
              status: patch.status ?? r.status,
              meterId: patch.meterId !== undefined ? patch.meterId : r.meterId,
            }
          : r
      )
    );
    pushToast('success', 'Report updated.');
  };

  const deleteReport = (id: string) => {
    setReports((prev) => prev.filter((r) => r.id !== id));
    pushToast('info', 'Report deleted.');
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    pushToast('success', 'All notifications marked as read.');
  };

  const deleteNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        authLoading: false,
        isNeonBacked: false,
        realtimeStatus: 'demo',
        lastTxId: null,
        login,
        register,
        logout,
        updateUser,
        preferences,
        updatePreferences,
        intervals,
        addInterval,
        updateInterval,
        removeInterval,
        meters,
        addMeter,
        updateMeter,
        setPrimaryMeter,
        removeMeter,
        reports,
        saveCustomCsvReport,
        saveScenarioReport,
        saveAnalysisReport,
        updateReport,
        deleteReport,
        notifications,
        unreadCount,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  if (isNeonAuthEnabled && authClient) {
    return <LiveNeonWorkspaceProvider>{children}</LiveNeonWorkspaceProvider>;
  }
  return <DemoWorkspaceProvider>{children}</DemoWorkspaceProvider>;
}
