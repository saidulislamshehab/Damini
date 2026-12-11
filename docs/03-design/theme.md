# Visual Design System & Theme

**Document Status:** `PROPOSED` (no existing frontend theme in repository)  
**Owner:** Shehab  
**Last Updated:** 2026-12-11

---

## 1. Design Principles

- **Trust & Clarity First:** Ordinary household consumers need calm, readable analytics—no flashy gradients, neon dashboards, or alarmist "THEFT!" banners.
- **Accessible by Default:** WCAG 2.1 AA contrast (`>= 4.5:1` for normal text); never rely on color alone (always pair color with icons and text labels).

---

## 2. Color Palette

| Token | Hex | Usage |
|---|---|---|
| `--bg-page` | `#F8FAFC` | Main light background |
| `--bg-surface` | `#FFFFFF` | Cards, upload panel, chart container |
| `--text-primary` | `#0F172A` | Headings & primary body copy |
| `--text-secondary` | `#475569` | Helper text, axis labels, disclaimers |
| `--brand-primary` | `#1D4ED8` | Primary CTA buttons, active links |
| `--status-normal` | `#047857` | Normal consumption badge & baseline line |
| `--status-suspicious` | `#B45309` | Suspicious pattern badge (amber—cautionary, not accusatory) |
| `--status-error` | `#B91C1C` | Validation / upload errors |
| `--chart-anomaly-band` | `rgba(217, 119, 6, 0.16)` | Shaded suspicious interval on consumption graph |
| `--chart-context-band` | `rgba(100, 116, 139, 0.15)` | User-marked vacation / outage interval |

---

## 3. Typography & Spacing

- **Font Stack:** `Inter, system-ui, -apple-system, sans-serif` (body & headings); `JetBrains Mono, monospace` for CSV headers, dates, and kWh numbers (`tabular-nums`).
- **Scale:** `H1 28px/700`, `H2 20px/600`, `Body 16px/400`, `Caption 13px/400`.
- **Spacing:** `4px` base unit; `16px–24px` card padding; `24px` section gaps.

---

## 4. Core UI Components & Graph Styling

- **Cards:** White surface, `1px solid #E2E8F0` border, `8px` radius, subtle shadow only on interactive dropzone.
- **Consumption Chart:** Solid `#1D4ED8` line for daily kWh, dashed `#64748B` line for household historical mean, shaded amber `ReferenceArea` for suspicious intervals, and distinct gap markers for missing (`null`) days.
- **XAI Factor Bars:** Horizontal bars showing positive (increases suspicion) vs. negative (supports normal) SHAP impact with plain-language descriptions.
