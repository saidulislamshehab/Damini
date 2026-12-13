export const NAV_LINKS = [
  { label: 'Platform', href: '#platform' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'AI Explanations', href: '#ai-explanations' },
  { label: 'Why Damini', href: '#why-damini' },
  { label: 'FAQ', href: '#faq' },
] as const;

export const MARQUEE_ITEMS = [
  'Household Energy Intelligence',
  'Explainable AI',
  'Consumption Analytics',
  'Anomaly Detection',
  'Transparent Analysis',
  'Built for Bangladesh',
  'XGBoost + SHAP',
  'Non-Accusatory Diagnostics',
] as const;

export const PROBLEM_ITEMS = [
  {
    number: '01',
    title: 'Unexpected Consumption',
    description:
      'Your monthly consumption or prepaid deduction suddenly increases, but the reason behind the jump remains unclear.',
    metricLabel: 'BILL TOTALS',
    metricValue: 'Single lump sum',
  },
  {
    number: '02',
    title: 'Invisible Patterns',
    description:
      'Traditional electricity bills show aggregated totals, hiding the specific days or multi-day windows where unusual behavior occurred.',
    metricLabel: 'DAILY GRANULARITY',
    metricValue: 'Often buried',
  },
  {
    number: '03',
    title: 'No Clear Explanation',
    description:
      'A black-box "suspicious" flag without understandable reasoning leaves ordinary consumers guessing instead of making informed decisions.',
    metricLabel: 'CONSUMER CLARITY',
    metricValue: 'Missing context',
  },
] as const;

export const PLATFORM_CAPABILITIES = [
  { name: 'Historical consumption analysis', tag: 'Daily kWh CSV' },
  { name: 'Machine learning-based anomaly detection', tag: 'XGBoost' },
  { name: 'SHAP-based feature explanations', tag: 'TreeExplainer' },
  { name: 'Suspicious interval visualization', tag: 'Timeline bands' },
  { name: 'Alternative legitimate explanations', tag: 'False-positive guard' },
  { name: 'Safe verification guidance', tag: 'Consumer checklist' },
] as const;

export const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Upload Your Data',
    description:
      'Upload a standardized daily electricity consumption CSV file (date and kWh columns), with optional household vacation or outage dates.',
    tag: 'CSV SCHEMA VALIDATION',
  },
  {
    step: '02',
    title: 'Analyze Consumption',
    description:
      'The system validates completeness, checks for missing telemetry without distorting zero-usage days, and processes the series through the anomaly detection pipeline.',
    tag: 'XGBOOST PIPELINE',
  },
  {
    step: '03',
    title: 'Understand the Results',
    description:
      'Explore the interactive consumption timeline, highlighted unusual intervals, and plain-language SHAP attribution drivers.',
    tag: 'SHAP TREEEXPLAINER',
  },
  {
    step: '04',
    title: 'Verify Safely',
    description:
      'Review legitimate household explanations alongside practical, non-intrusive verification steps before contacting your electricity provider.',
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
  id: 'spike' | 'drop' | 'normal' | 'vacation';
  label: string;
  statusLabel: 'Normal Consumption Pattern' | 'Suspicious Pattern Detected';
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
  spike: {
    id: 'spike',
    label: 'Unusual Sustained Spike',
    statusLabel: 'Suspicious Pattern Detected',
    statusTone: 'caution',
    assessmentNote: 'Requires Further Investigation (Sample)',
    completenessPct: '100%',
    monthlyTotalKwh: '426.4 kWh',
    dailyAverageKwh: '14.2 kWh/day',
    flaggedWindow: 'Day 14 – Day 20',
    summary:
      'Consumption remained noticeably higher than the household’s recent baseline during Day 14 through Day 20.',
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
        label: 'Sustained elevation above rolling baseline',
        detail: 'Daily kWh more than doubled relative to the prior 14-day household pattern.',
        direction: 'up',
        relativeWeight: 84,
      },
      {
        label: 'Multi-day persistence without weekend dip',
        detail: 'Elevated draw continued steadily across seven consecutive days.',
        direction: 'up',
        relativeWeight: 62,
      },
      {
        label: 'Return to typical baseline after Day 20',
        detail: 'Later readings returned close to the initial household baseline.',
        direction: 'down',
        relativeWeight: 28,
      },
    ],
    alternatives: [
      'Additional household activity or guests staying at home.',
      'Seasonal appliance usage (such as continuous air conditioning or water heating).',
      'A change in normal appliance behavior, such as a faulty thermostat or pump.',
    ],
    verificationSteps: [
      'Review whether heavy appliances (AC, water pump, electric geyser) ran longer during Day 14–20.',
      'Check your household main breaker and visible meter display for expected reading progression.',
      'If unexplained, request an official meter inspection from your electricity distribution office.',
    ],
  },
  drop: {
    id: 'drop',
    label: 'Sudden Multi-Day Drop',
    statusLabel: 'Suspicious Pattern Detected',
    statusTone: 'caution',
    assessmentNote: 'Consumption Anomaly (Sample)',
    completenessPct: '96.7%',
    monthlyTotalKwh: '248.0 kWh',
    dailyAverageKwh: '8.3 kWh/day',
    flaggedWindow: 'Day 12 – Day 18',
    summary:
      'Recorded consumption dropped sharply below the household baseline between Day 12 and Day 18 without marked absence or outage dates.',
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
        label: 'Abrupt drop below 7-day rolling mean',
        detail: 'Recorded usage fell roughly 80% beneath the preceding week’s average.',
        direction: 'up',
        relativeWeight: 88,
      },
      {
        label: 'Repeated near-floor daily readings',
        detail: 'Consecutive days recorded unusually low kWh without reported absence.',
        direction: 'up',
        relativeWeight: 67,
      },
      {
        label: 'Consistent pre- and post-window baseline',
        detail: 'Usage before Day 12 and after Day 18 stayed steady.',
        direction: 'down',
        relativeWeight: 24,
      },
    ],
    alternatives: [
      'Unrecorded household vacation or temporary travel.',
      'Prolonged local power outage, transformer repair, or feeder maintenance.',
      'Meter display fault or missing/delayed portal readings.',
    ],
    verificationSteps: [
      'Confirm whether the household was away or experienced extended load shedding during Day 12–18.',
      'Compare your meter LCD reading directly against your billing statement.',
      'Never tamper with or open a utility meter seal; report suspected meter faults directly to your utility.',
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
      'Daily electricity readings remain steady around the household’s historical baseline with expected day-to-day variation.',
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
        label: 'Stable rolling daily average',
        detail: 'Day-to-day consumption stayed within normal household variance.',
        direction: 'down',
        relativeWeight: 78,
      },
      {
        label: 'No sustained structural shift',
        detail: 'No prolonged multi-day spikes or unexpected near-zero plateaus observed.',
        direction: 'down',
        relativeWeight: 64,
      },
    ],
    alternatives: [
      'Small daily fluctuations are normal as weather and appliance cycles change.',
    ],
    verificationSteps: [
      'No anomaly investigation is required for this period.',
      'Continue keeping periodic backups of your daily or monthly meter readings.',
    ],
  },
  vacation: {
    id: 'vacation',
    label: 'Vacation Context Applied',
    statusLabel: 'Normal Consumption Pattern',
    statusTone: 'normal',
    assessmentNote: 'Explained by Context (Sample)',
    completenessPct: '100%',
    monthlyTotalKwh: '274.2 kWh',
    dailyAverageKwh: '9.1 kWh/day',
    flaggedWindow: 'Day 12 – Day 18 (Vacation)',
    summary:
      'Low daily consumption between Day 12 and Day 18 aligns with the user-entered household vacation window.',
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
        label: 'Matches marked vacation dates',
        detail: 'Minimal standby load during Day 12–18 corresponds to reported travel.',
        direction: 'down',
        relativeWeight: 82,
      },
      {
        label: 'Expected refrigerator standby signature',
        detail: 'Steady ~1.8 kWh/day reflects normal unattended household appliances.',
        direction: 'down',
        relativeWeight: 54,
      },
    ],
    alternatives: [
      'Standby loads (refrigerator, router, security lights) explain remaining low usage.',
    ],
    verificationSteps: [
      'Your consumption pattern matches your reported household schedule.',
      'Always include vacation or outage dates when uploading CSVs to reduce false alarms.',
    ],
  },
};

export const KEY_FEATURES = [
  {
    number: '01',
    title: 'Intelligent Anomaly Detection',
    description:
      'Identify statistically unusual electricity consumption patterns across historical daily kWh records using an XGBoost model.',
    span: 'lg:col-span-7',
    accent: 'sq-mint',
  },
  {
    number: '02',
    title: 'Explainable AI',
    description:
      'Understand which consumption windows and behavioral patterns contributed most to the model’s assessment via SHAP TreeExplainer.',
    span: 'lg:col-span-5',
    accent: 'sq-sage',
  },
  {
    number: '03',
    title: 'Consumption Timeline',
    description:
      'Explore your historical electricity usage interactively with highlighted unusual intervals and baseline comparisons.',
    span: 'lg:col-span-5',
    accent: 'sq-ink',
  },
  {
    number: '04',
    title: 'Data Validation',
    description:
      'Detect missing dates, invalid formatting, or incomplete CSV records upfront—preserving genuine zero-usage outage days separately from missing data.',
    span: 'lg:col-span-7',
    accent: 'sq-mint',
  },
  {
    number: '05',
    title: 'Alternative Explanations',
    description:
      'Consider legitimate household events—vacations, guests, seasonal appliances, or grid outages—that naturally shift electricity usage.',
    span: 'lg:col-span-6',
    accent: 'sq-sage',
  },
  {
    number: '06',
    title: 'Actionable Guidance',
    description:
      'Receive practical, safe consumer verification steps instead of alarming accusations, helping you decide when to contact your utility.',
    span: 'lg:col-span-6',
    accent: 'sq-mint',
  },
] as const;

export const RESPONSIBLE_AI_DISTINCTIONS = [
  {
    category: 'Suspicious Statistical Patterns',
    meaning:
      'A sustained spike, sudden drop, or shift that diverges significantly from your own historical baseline.',
    canAiConfirm: 'Detected from kWh time-series patterns',
  },
  {
    category: 'Legitimate Household Changes',
    meaning:
      'Seasonal AC or heater use, visiting guests, home renovation, or household travel that alter normal demand.',
    canAiConfirm: 'Explained with user context; not distinguishable by kWh alone',
  },
  {
    category: 'Meter Malfunction',
    meaning:
      'Calibration drift, frozen LCD registers, or faulty smart-meter telemetry causing irregular readings.',
    canAiConfirm: 'Requires physical meter inspection by your utility',
  },
  {
    category: 'Missing Readings',
    meaning:
      'Communication drops, unrecorded days, or corrupted CSV exports where consumption data was not captured.',
    canAiConfirm: 'Flagged during CSV validation prior to analysis',
  },
  {
    category: 'Possible Unauthorized Consumption',
    meaning:
      'Downstream tapping or meter bypass that can only be verified through physical inspection—never proven by statistics alone.',
    canAiConfirm: 'Cannot be proven or attributed to a person by AI',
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
    question: 'How does the electricity consumption analysis work?',
    answer:
      'You upload a standardized CSV containing your daily electricity consumption (date and kWh) along with optional vacation or outage dates. Damini validates data completeness, runs an XGBoost anomaly detection model, and uses SHAP (TreeExplainer) to highlight which consumption intervals influenced the result.',
  },
  {
    question: 'What kind of data do I need to upload?',
    answer:
      'A CSV file with daily consumption records formatted with two columns: date (YYYY-MM-DD) and kwh (daily kilowatt-hours). You can also optionally provide vacation or power-outage date intervals to reduce false positives.',
  },
  {
    question: 'Does Damini confirm electricity theft?',
    answer:
      'No. Damini identifies statistically suspicious consumption patterns that may warrant closer review. It does not establish legal, physical, or forensic proof of electricity theft, nor can it identify any person or motivation.',
  },
  {
    question: 'Can a vacation or power outage affect the results?',
    answer:
      'Yes. Extended household travel or prolonged power outages naturally cause sharp drops in recorded electricity usage. Entering those dates as optional context helps distinguish expected low usage from unexplained anomalies.',
  },
  {
    question: 'Does Damini connect directly to DESCO or DPDC?',
    answer:
      'No. Damini is an independent consumer analysis tool and has no official partnership, real-time API connection, or automated scraping integration with DESCO, DPDC, BPDB, BREB, NESCO, or WZPDCL.',
  },
  {
    question: 'What is Explainable AI?',
    answer:
      'Explainable AI (XAI) refers to methods like SHAP (TreeExplainer) that show which specific input patterns—such as a multi-day spike or sudden baseline drop—pushed a model toward flagging an interval, rather than giving an unexplained yes/no score.',
  },
  {
    question: 'Is my consumption data used to identify other consumers?',
    answer:
      'No. Damini is scoped for single-household pattern analysis. It does not operate a cross-household surveillance network or compare your meter against named neighbors.',
  },
] as const;
