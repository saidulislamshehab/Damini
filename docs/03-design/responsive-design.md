# Responsive Design Specification

**Document Status:** `PROPOSED`  
**Owner:** Shehab  
**Last Updated:** 2026-12-11

---

## 1. Mobile-First Approach

Many household consumers in Bangladesh will open the tool on Android smartphones. All layouts must be designed mobile-first (`360px`+) and enhanced at desktop breakpoints.

---

## 2. Breakpoints

| Breakpoint | Width | Layout Behavior |
|---|---|---|
| Mobile (default) | `< 640px` | Single-column stack; full-width buttons; collapsible context inputs. |
| Tablet (`md`) | `640px – 1023px` | 2-column summary cards; full-width chart above explanation list. |
| Desktop (`lg`) | `>= 1024px` | Max container `1200px`; 2-column grid for XAI factors + verification checklist. |

---

## 3. Component Responsiveness

- **Navigation:** Simple top bar with brand title and 2 links (`Analyze`, `How It Works`)—no complex hamburger drawer needed for MVP.
- **Consumption Chart:** Wrap Recharts in `<ResponsiveContainer width="100%" height={300}>` (`240px` on mobile), hide dense X-axis tick labels automatically (`interval="preserveStartEnd"`), and provide touch-friendly tooltips.
- **Forms & Touch Targets:** Minimum `44px × 44px` tap targets for file upload button, sample profile buttons, and date inputs.
- **Tables (if raw readings previewed):** Horizontal scroll wrapper (`overflow-x-auto`) on mobile, showing only essential columns (`date`, `kwh`, `status`).
