export const NAV_LINKS = [
  { label: 'Platform', href: '/#platform' },
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'AI Explanations', href: '/#ai-explanations' },
  { label: 'CSV Guide', href: '/guide' },
  { label: 'FAQ', href: '/#faq' },
  { label: 'About', href: '/about' },
] as const;

export const MARQUEE_ITEMS = [
  'Household Energy Intelligence',
  'Manual CSV + Auto Meter Fetch',
  'XGBClassifier + SHAP TreeExplainer',
  '603 Daily & Weekly Features',
  'Non-Accusatory Anomaly Detection',
  'Null vs Zero-Day Validation',
  'Built for Bangladesh',
  'Consumer First',
] as const;

export const PROBLEM_ITEMS = [
  {
    number: '01',
    title: 'Unexpected Consumption Shifts',
    description:
      'Your monthly bill or prepaid balance changes sharply—whether through unusual drops, missing periods, or unexpected spikes—without explaining what happened day by day.',
    metricLabel: 'BILL TOTALS',
    metricValue: 'Single lump sum',
  },
  {
    number: '02',
    title: 'Invisible Weekly Patterns',
    description:
      'Traditional statements hide rolling weekly baselines, zero-usage streaks, and sudden drops relative to your household’s own historical consumption.',
    metricLabel: 'WEEKLY WINDOWS',
    metricValue: 'Often buried',
  },
  {
    number: '03',
    title: 'Black-Box Scores Without Context',
    description:
      'An unexplained flag ignores legitimate causes like family vacations, Bangladesh load shedding, or missing readings—leaving consumers with guesswork.',
    metricLabel: 'CONSUMER CLARITY',
    metricValue: 'Missing context',
  },
] as const;

export const PLATFORM_CAPABILITIES = [
  { name: 'Manual CSV upload & automatic meter fetch', tag: 'Dual ingestion' },
  { name: '603 global & weekly windowed time-series features', tag: 'features_v2' },
  { name: 'Tuned XGBClassifier anomaly pattern scoring', tag: 'XGBoost' },
  { name: 'SHAP TreeExplainer feature attribution', tag: 'Weekly drivers' },
  { name: 'Descriptive baseline check for sudden upward spikes', tag: 'Baseline alert' },
  { name: 'Legitimate causes & safe verification steps', tag: 'Vacation / Outage' },
] as const;

export const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Upload or Fetch Your Data',
    description:
      'Upload a standardized daily electricity consumption CSV file manually, or use Automatic Meter Fetch with your provider and meter reference ID—plus optional vacation or outage dates.',
    tag: 'CSV OR AUTO-FETCH',
  },
  {
    step: '02',
    title: 'Extract Features & Analyze',
    description:
      'The backend checks data completeness (separating missing null gaps from explicit 0.0 kWh outage days), computes global and weekly statistical features, and runs the XGBoost classifier.',
    tag: 'XGBOOST + FEATURES_V2',
  },
  {
    step: '03',
    title: 'Inspect SHAP Explanations',
    description:
      'Explore the interactive consumption timeline, highlighted unusual intervals, and plain-language SHAP TreeExplainer attributions showing which weekly windows drove the assessment.',
    tag: 'SHAP TREEEXPLAINER',
  },
  {
    step: '04',
    title: 'Verify Safely',
    description:
      'Review legitimate household explanations (vacations, load shedding, appliance shifts) alongside safe consumer verification steps before contacting your utility.',
    tag: 'RESPONSIBLE GUIDANCE',
  },
] as const;

export interface ShowcasePoint {
  date: string;
  kwh: number;
  baseline: number;
  flagged?: boolean;
  context?: 'vacation' | 'outage';
}

export interface ShowcaseScenario {
  id: 'drop' | 'spike' | 'normal' | 'vacation';
  label: string;
  statusLabel:
    | 'Normal Consumption Pattern'
    | 'Suspicious Pattern Detected'
    | 'Baseline Spike Notice';
  statusTone: 'normal' | 'caution';
  assessmentNote: string;
  completenessPct: string;
  monthlyTotalKwh: string;
  dailyAverageKwh: string;
  flaggedWindow: string;
  summary: string;
  series: ShowcasePoint[];
  factors: {
    label: string;
    detail: string;
    direction: 'up' | 'down';
    relativeWeight: number;
  }[];
  alternatives: string[];
  verificationSteps: string[];
}

export const SHOWCASE_SCENARIOS: Record<ShowcaseScenario['id'], ShowcaseScenario> = {
  drop: {
    id: 'drop',
    label: 'Unusual Drop (XGBoost + SHAP)',
    statusLabel: 'Suspicious Pattern Detected',
    statusTone: 'caution',
    assessmentNote: 'Primary XGBoost Target (Sample)',
    completenessPct: '96.7%',
    monthlyTotalKwh: '248.0 kWh',
    dailyAverageKwh: '8.3 kWh/day',
    flaggedWindow: 'Day 12 – Day 18',
    summary:
      'Recorded consumption dropped sharply below your historical household baseline during Day 12–18 with repeated low-usage days and no marked absence or outage dates.',
    series: [
      { date: 'D01', kwh: 11.2, baseline: 11.0 },
      { date: 'D03', kwh: 11.4, baseline: 11.1 },
      { date: 'D05', kwh: 10.8, baseline: 11.0 },
      { date: 'D07', kwh: 11.5, baseline: 11.1 },
      { date: 'D09', kwh: 11.1, baseline: 11.1 },
      { date: 'D11', kwh: 10.9, baseline: 11.0 },
      { date: 'D12', kwh: 2.1, baseline: 11.0, flagged: true },
      { date: 'D14', kwh: 1.8, baseline: 10.9, flagged: true },
      { date: 'D16', kwh: 2.3, baseline: 10.9, flagged: true },
      { date: 'D18', kwh: 2.0, baseline: 10.8, flagged: true },
      { date: 'D20', kwh: 11.2, baseline: 10.9 },
      { date: 'D22', kwh: 11.5, baseline: 11.0 },
      { date: 'D24', kwh: 10.9, baseline: 11.0 },
      { date: 'D26', kwh: 11.3, baseline: 11.1 },
      { date: 'D28', kwh: 11.0, baseline: 11.0 },
      { date: 'D30', kwh: 11.4, baseline: 11.1 },
    ],
    factors: [
      {
        label: 'Sharp percentage drop from historical mean (pct_drop)',
        detail: 'Recorded daily kWh dropped roughly 80% beneath the household’s prior rolling baseline.',
        direction: 'up',
        relativeWeight: 88,
      },
      {
        label: 'Cluster of low-usage days in weekly window (mean_w / low_usage_days)',
        detail: 'Multiple consecutive days fell below 10% of typical household demand without vacation context.',
        direction: 'up',
        relativeWeight: 72,
      },
      {
        label: 'Normal usage outside the flagged window',
        detail: 'Readings before Day 12 and after Day 18 stayed aligned with your historical baseline.',
        direction: 'down',
        relativeWeight: 26,
      },
    ],
    alternatives: [
      'Unrecorded household vacation or temporary travel.',
      'Prolonged Bangladesh load shedding, transformer repair, or feeder outage.',
      'Meter LCD/display fault or delayed portal reading synchronization.',
    ],
    verificationSteps: [
      'Confirm whether the household was unoccupied or experienced extended load shedding during Day 12–18.',
      'Compare your meter LCD reading directly against your latest utility statement.',
      'Never tamper with or open a meter seal; contact your utility provider if readings do not match.',
    ],
  },
  spike: {
    id: 'spike',
    label: 'Baseline Spike (Descriptive)',
    statusLabel: 'Baseline Spike Notice',
    statusTone: 'caution',
    assessmentNote: 'Descriptive Baseline Comparison (Sample)',
    completenessPct: '100%',
    monthlyTotalKwh: '426.4 kWh',
    dailyAverageKwh: '14.2 kWh/day',
    flaggedWindow: 'Day 14 – Day 20',
    summary:
      'Consumption rose noticeably above your recent household baseline during Day 14–20. Because the trained XGBoost model targets underreporting drops, upward spikes are surfaced descriptively rather than as a theft classification.',
    series: [
      { date: 'D01', kwh: 10.2, baseline: 10.4 },
      { date: 'D03', kwh: 10.6, baseline: 10.5 },
      { date: 'D05', kwh: 9.9, baseline: 10.4 },
      { date: 'D07', kwh: 10.8, baseline: 10.5 },
      { date: 'D09', kwh: 10.3, baseline: 10.5 },
      { date: 'D11', kwh: 10.7, baseline: 10.6 },
      { date: 'D13', kwh: 11.2, baseline: 10.6 },
      { date: 'D14', kwh: 21.4, baseline: 10.7, flagged: true },
      { date: 'D16', kwh: 22.8, baseline: 10.8, flagged: true },
      { date: 'D18', kwh: 23.1, baseline: 10.8, flagged: true },
      { date: 'D20', kwh: 21.9, baseline: 10.9, flagged: true },
      { date: 'D22', kwh: 11.4, baseline: 10.9 },
      { date: 'D24', kwh: 10.9, baseline: 10.8 },
      { date: 'D26', kwh: 10.5, baseline: 10.7 },
      { date: 'D28', kwh: 11.0, baseline: 10.7 },
      { date: 'D30', kwh: 10.4, baseline: 10.6 },
    ],
    factors: [
      {
        label: 'Sustained elevation above rolling weekly mean',
        detail: 'Daily kWh more than doubled relative to the prior 14-day household baseline.',
        direction: 'up',
        relativeWeight: 82,
      },
      {
        label: 'Peak-to-average shift (peak_to_avg)',
        detail: 'Consecutive peak days elevated the period’s peak-to-average ratio.',
        direction: 'up',
        relativeWeight: 60,
      },
      {
        label: 'Model Scope Reminder',
        detail: 'Upward bill spikes require baseline review and physical line/appliance checks; the XGBoost classifier is trained primarily on drop patterns.',
        direction: 'down',
        relativeWeight: 32,
      },
    ],
    alternatives: [
      'Seasonal air conditioner, water heater, or continuous summer cooling usage.',
      'Additional household occupancy or visiting guests.',
      'Faulty appliance thermostat, water pump, or downstream line issue (requires physical check).',
    ],
    verificationSteps: [
      'Check whether heavy appliances (AC, water pump, electric geyser) ran longer during Day 14–20.',
      'Turn off household breakers briefly and observe whether the meter still advances (without touching meter seals).',
      'Request an official meter and line inspection from your electricity distribution office if unexplained.',
    ],
  },
  normal: {
    id: 'normal',
    label: 'Normal Household',
    statusLabel: 'Normal Consumption Pattern',
    statusTone: 'normal',
    assessmentNote: 'Aligned With Baseline (Sample)',
    completenessPct: '100%',
    monthlyTotalKwh: '331.5 kWh',
    dailyAverageKwh: '11.1 kWh/day',
    flaggedWindow: 'None',
    summary:
      'Daily electricity readings remain steady around the household’s historical baseline with expected day-to-day variation and low coefficient of variation (cv_usage).',
    series: [
      { date: 'D01', kwh: 10.8, baseline: 11.0 },
      { date: 'D03', kwh: 11.2, baseline: 11.0 },
      { date: 'D05', kwh: 11.6, baseline: 11.1 },
      { date: 'D07', kwh: 10.5, baseline: 11.0 },
      { date: 'D09', kwh: 11.1, baseline: 11.0 },
      { date: 'D11', kwh: 11.4, baseline: 11.1 },
      { date: 'D13', kwh: 10.7, baseline: 11.1 },
      { date: 'D15', kwh: 11.9, baseline: 11.1 },
      { date: 'D17', kwh: 11.3, baseline: 11.1 },
      { date: 'D19', kwh: 10.6, baseline: 11.0 },
      { date: 'D21', kwh: 11.5, baseline: 11.1 },
      { date: 'D23', kwh: 11.1, baseline: 11.1 },
      { date: 'D25', kwh: 10.8, baseline: 11.0 },
      { date: 'D27', kwh: 11.4, baseline: 11.1 },
      { date: 'D29', kwh: 11.0, baseline: 11.1 },
      { date: 'D30', kwh: 11.2, baseline: 11.1 },
    ],
    factors: [
      {
        label: 'Stable rolling weekly means (mean_w*)',
        detail: 'Day-to-day consumption stayed within typical household variance.',
        direction: 'down',
        relativeWeight: 78,
      },
      {
        label: 'Zero prolonged drop streaks (max_zero_streak = 0)',
        detail: 'No sudden multi-day drop windows or unexplained zero-kWh plateaus observed.',
        direction: 'down',
        relativeWeight: 64,
      },
    ],
    alternatives: ['Small daily fluctuations are normal as weather and appliance cycles change.'],
    verificationSteps: [
      'No anomaly investigation is required for this period.',
      'Continue keeping periodic exports of your daily or monthly meter readings.',
    ],
  },
  vacation: {
    id: 'vacation',
    label: 'Vacation Context Applied',
    statusLabel: 'Normal Consumption Pattern',
    statusTone: 'normal',
    assessmentNote: 'Contextualized by Vacation Dates (Sample)',
    completenessPct: '100%',
    monthlyTotalKwh: '274.2 kWh',
    dailyAverageKwh: '9.1 kWh/day',
    flaggedWindow: 'Day 12 – Day 18 (Vacation)',
    summary:
      'Low daily consumption (~1.8 kWh/day standby load) between Day 12 and Day 18 aligns with the user-entered household vacation dates.',
    series: [
      { date: 'D01', kwh: 11.1, baseline: 11.0 },
      { date: 'D03', kwh: 11.4, baseline: 11.1 },
      { date: 'D05', kwh: 10.9, baseline: 11.0 },
      { date: 'D07', kwh: 11.2, baseline: 11.1 },
      { date: 'D09', kwh: 11.0, baseline: 11.0 },
      { date: 'D11', kwh: 10.8, baseline: 11.0 },
      { date: 'D12', kwh: 1.9, baseline: 11.0, context: 'vacation' },
      { date: 'D14', kwh: 1.7, baseline: 10.9, context: 'vacation' },
      { date: 'D16', kwh: 1.8, baseline: 10.9, context: 'vacation' },
      { date: 'D18', kwh: 1.9, baseline: 10.8, context: 'vacation' },
      { date: 'D20', kwh: 11.3, baseline: 10.9 },
      { date: 'D22', kwh: 11.2, baseline: 11.0 },
      { date: 'D24', kwh: 10.8, baseline: 11.0 },
      { date: 'D26', kwh: 11.1, baseline: 11.0 },
      { date: 'D28', kwh: 11.4, baseline: 11.1 },
      { date: 'D30', kwh: 11.0, baseline: 11.0 },
    ],
    factors: [
      {
        label: 'Low usage overlaps marked vacation dates',
        detail: 'Day 12–18 drop corresponds directly to user-entered household absence context.',
        direction: 'down',
        relativeWeight: 82,
      },
      {
        label: 'Consistent refrigerator standby baseline',
        detail: 'Residual ~1.8 kWh/day reflects unattended household appliances rather than meter drop-out.',
        direction: 'down',
        relativeWeight: 54,
      },
    ],
    alternatives: [
      'Standby appliances (refrigerator, router, security lighting) account for minimal daily load.',
    ],
    verificationSteps: [
      'Your consumption pattern matches your reported household schedule.',
      'Always include vacation or outage intervals when analyzing CSV exports to reduce false alarms.',
    ],
  },
};

export const KEY_FEATURES = [
  {
    number: '01',
    title: 'XGBoost Pattern Detection',
    description:
      'Evaluates global consumption statistics and rolling weekly windows using a tuned XGBClassifier trained on large-scale daily smart-meter time series.',
    span: 'lg:col-span-7',
    accent: 'sq-mint',
  },
  {
    number: '02',
    title: 'SHAP TreeExplainer Attribution',
    description:
      'Translates feature-level SHAP values (such as pct_drop, low_usage_days, and weekly means) into plain consumer language.',
    span: 'lg:col-span-5',
    accent: 'sq-sage',
  },
  {
    number: '03',
    title: 'Consumption Timeline',
    description:
      'Explore daily electricity usage interactively with highlighted anomaly windows, baseline references, and vacation/outage bands.',
    span: 'lg:col-span-5',
    accent: 'sq-ink',
  },
  {
    number: '04',
    title: 'Dual Ingestion & Data Validation',
    description:
      'Supports both manual CSV uploads and automatic meter telemetry fetch while keeping valid 0.0 kWh outage days separate from missing null gaps.',
    span: 'lg:col-span-7',
    accent: 'sq-mint',
  },
  {
    number: '05',
    title: 'Descriptive Spike & Context Guard',
    description:
      'Surfaces unexpected upward spikes via household-baseline comparison while accounting for vacations, outages, and seasonal appliances.',
    span: 'lg:col-span-6',
    accent: 'sq-sage',
  },
  {
    number: '06',
    title: 'Actionable Consumer Guidance',
    description:
      'Provides safe, practical meter and breaker verification steps instead of alarming accusations or uncalibrated probability claims.',
    span: 'lg:col-span-6',
    accent: 'sq-mint',
  },
] as const;

export const RESPONSIBLE_AI_DISTINCTIONS = [
  {
    category: 'Consumption Underreporting / Drops',
    meaning:
      'Sustained reductions, compressed magnitudes, or unexpected zero-day streaks relative to your historical baseline (primary target of the XGBoost model).',
    canAiConfirm: 'Flagged statistically; requires meter inspection',
  },
  {
    category: 'Legitimate Household Changes',
    meaning:
      'Family travel, seasonal AC/heater shifts, visiting guests, or energy-efficient appliance upgrades that naturally change daily kWh.',
    canAiConfirm: 'Contextualized via user dates; not proven by kWh alone',
  },
  {
    category: 'Meter Malfunction or Drift',
    meaning:
      'Frozen LCD registers, calibration drift, or hardware faults producing flat or irregular readings.',
    canAiConfirm: 'Requires physical inspection by your utility',
  },
  {
    category: 'Missing Telemetry vs. Load Shedding',
    meaning:
      'Unrecorded portal export gaps (null) versus actual 0.0 kWh days during power outages or feeder maintenance in Bangladesh.',
    canAiConfirm: 'Separated during CSV validation (completeness %)',
  },
  {
    category: 'Possible Unauthorized Consumption',
    meaning:
      'Meter bypass or downstream line tapping—cannot be legally proven or attributed to any person from time-series statistics alone.',
    canAiConfirm: 'Never proven or attributed by AI',
  },
] as const;

export const BANGLADESH_UTILITIES = [
  { abbr: 'DESCO', name: 'Dhaka Electric Supply Company' },
  { abbr: 'DPDC', name: 'Dhaka Power Distribution Company' },
  { abbr: 'BPDB', name: 'Bangladesh Power Development Board' },
  { abbr: 'BREB', name: 'Bangladesh Rural Electrification Board (Palli Bidyut)' },
  { abbr: 'NESCO', name: 'Northern Electricity Supply Company' },
  { abbr: 'WZPDCL', name: 'West Zone Power Distribution Company' },
] as const;

export const FAQ_ITEMS = [
  {
    question: 'What is Damini?',
    answer:
      'Damini is an Explainable AI-based web application built to help household electricity consumers in Bangladesh analyze daily electricity consumption records, spot statistically unusual patterns, and understand what drove the assessment in plain language.',
  },
  {
    question: 'How does the underlying XGBoost + SHAP ML model work?',
    answer:
      'The research model uses a tuned XGBClassifier trained on 42,372 daily smart-meter time series with 603 engineered features (15 global statistics such as pct_drop, zero_days, cv_usage, and trend, plus weekly windowed averages and peaks). SHAP TreeExplainer then identifies which weekly windows and patterns pushed the prediction.',
  },
  {
    question: 'How do Manual CSV Upload and Automatic Meter Fetch work?',
    answer:
      'You can upload a standardized CSV file (date, kwh) manually, or select Automatic Meter Fetch with your distribution provider and Meter ID. In the MVP, Automatic Fetch retrieves telemetry from a simulated/authorized feed—never asking for utility portal passwords.',
  },
  {
    question: 'Does Damini confirm electricity theft?',
    answer:
      'No. Damini identifies statistically suspicious consumption patterns (such as compressed drops or unexpected gaps) that warrant closer review. It does not establish legal, physical, or forensic proof of theft, nor can it identify any person.',
  },
  {
    question: 'Can a vacation or power outage affect the results?',
    answer:
      'Yes. Extended household travel or prolonged load shedding naturally creates sharp drops or 0.0 kWh days. Providing optional vacation or outage dates helps prevent false positives, and CSV validation keeps explicit 0.0 kWh days separate from missing null gaps.',
  },
  {
    question: 'Does Damini connect directly to DESCO or DPDC?',
    answer:
      'No. Damini is an independent consumer analysis tool and has no official partnership, real-time API connection, or automated scraping integration with DESCO, DPDC, BPDB, BREB, NESCO, or WZPDCL.',
  },
  {
    question: 'Why does Damini avoid showing a raw confidence percentage?',
    answer:
      'In class-imbalanced anomaly datasets (8.53% positive rate with scale_pos_weight ≈ 10.72), raw classifier probabilities are uncalibrated. Until probability calibration is validated, Damini presents transparent risk labels and SHAP explanations rather than misleading percentages.',
  },
  {
    question: 'Is my consumption data used to identify other consumers?',
    answer:
      'No. Damini is scoped for single-household pattern analysis. It does not operate a cross-household surveillance network or compare your meter against named neighbors.',
  },
] as const;
