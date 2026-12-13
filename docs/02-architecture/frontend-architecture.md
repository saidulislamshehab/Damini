# Frontend Architecture

**Document Status:** `PROPOSED`  
**Owner:** Shehab  
**Last Updated:** 2026-12-11

---

## 1. Framework & Tooling

- **Framework:** React 18+ with TypeScript and Vite.
- **Styling:** Tailwind CSS implementing [theme.md](file:///I:/Damini/xai-electricity-theft/docs/03-design/theme.md) and [responsive-design.md](file:///I:/Damini/xai-electricity-theft/docs/03-design/responsive-design.md).
- **Charting:** Recharts (`ResponsiveContainer`, `ComposedChart` / `AreaChart` with `ReferenceArea` for suspicious intervals and vacation/outage bands).

---

## 2. Page Structure & Component Hierarchy

- **Pages (Minimal MVP):**
  1. **Analyze Page (`/analyze` & `/dashboard/analyze`):** Choose **Manual CSV Upload** or **Automatic Meter Fetch** (Meter ID + Provider), optionally add vacation/outage date ranges, submit, and view the full XAI report.
  2. **How It Works & Methodology (`/about`):** Explains the `XGBClassifier + SHAP TreeExplainer` pipeline, data privacy, known limitations, and the non-accusatory disclaimer.

```text
App
├── Navbar (Brand, Analyze, How It Works)
├── AnalyzePage
│   ├── DisclaimerBanner (Non-accusatory notice)
│   ├── UploadPanel
│   │   ├── InputModeTabs (Manual CSV Upload | Automatic Meter Fetch)
│   │   ├── CsvDropzone (drag-and-drop + template download)
│   │   ├── AutoMeterFetchForm (Provider + Meter ID telemetry lookup)
│   │   ├── SampleProfileSelector (Unusual Drop, Baseline Spike, Normal, Vacation FP)
│   │   └── ContextDateInputs (Optional vacation/outage ranges)
│   └── AnalysisResults (shown after submit)
│       ├── StatusSummaryCard (Status badge, risk band, completeness %)
│       ├── ConsumptionChart (Daily kWh + baseline + shaded anomaly intervals)
│       ├── XaiFactorsList (Top SHAP drivers in plain language)
│       ├── AlternativeExplanationsCard (Legitimate causes)
│       └── VerificationChecklist (Safe consumer next steps)
└── Footer
```

---

## 3. State Management & Mock API Strategy

- **State:** Local React state (`useState` / `useReducer`) is sufficient for MVP; no Redux/Zustand needed.
- **UI States:** Every analysis flow must explicitly handle **Idle**, **Validating**, **Loading** (spinner/skeleton), **Error** (actionable banner from `ErrorResponse`), **Empty/Incomplete Data Warning**, and **Success**.
- **Mock API Mode:** Use `VITE_USE_MOCK_API=true` in `.env.local` so Shehab can build and test all UI components against static JSON fixtures in `frontend/src/mocks/` (matching [api-contract.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/api-contract.md)) before Turja finishes the backend.

---

## 4. Accessibility & Testing

- **Accessibility:** Keyboard-navigable file upload, `aria-live="polite"` on analysis status updates, and paired icon + text labels on all status badges.
- **Testing:** Vitest + React Testing Library for CSV validation messages, mock API rendering, and error states.
