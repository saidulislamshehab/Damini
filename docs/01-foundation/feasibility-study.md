# Feasibility Study: Meter Data Acquisition & MVP Viability

**Document Status:** `RESEARCH REQUIRED` / `DECISION PENDING`  
**Last Updated:** 2026-12-11

---

## 1. Purpose

The project's core unresolved feasibility question is: **How can ordinary household consumers in Bangladesh provide sufficiently detailed electricity consumption data to our existing AI model?**

Per our repository audit ([notebooks/01_explore_data.ipynb](file:///I:/Damini/xai-electricity-theft/notebooks/01_explore_data.ipynb)), the existing trained `XGBClassifier` (`final_xgboost_windowed_model.json`) expects **daily kWh consumption** over **1,034 days (147 seven-day weeks)** to construct 603 features (`features_v2`). Any proposed acquisition method must be evaluated against this reality.

---

## 2. Evaluation of Proposed Approaches

### Approach A: Meter Number-Based Data Acquisition

- **Utilities Researched:** DESCO, DPDC, BPDB, BREB (Palli Bidyut), NESCO, WZPDCL.
- **Findings (`VERIFIED` via web search on 2026-12-11; subject to portal changes):**
  - **No official public developer APIs** exist for third-party applications at any of the six utilities.
  - **DESCO:** Operates an internal web portal API (`https://prepaid.desco.org.bd/api`) for smart prepaid meters, explored by community wrappers (e.g., `python-desco` / `desco`). Requires consumer username/password, session cookies, and CSRF tokens. A meter number alone does **not** grant unauthenticated access to consumption history.
  - **DPDC:** Operates `spm.dpdc.org.bd` and the DPDC Smart Meter Customer App behind restricted session tokens/firewalls.
  - **NESCO, WZPDCL, BPDB, BREB:** Provide consumer-authenticated web portals (`customer.nesco.gov.bd`, `miscbill.bpdb.gov.bd`) or mobile apps (e.g., WZPDCL Customer Service app) for prepaid/smart meters, with varying availability of daily vs. monthly kWh logs.
  - **Conventional Postpaid Meters:** Provide no online daily/hourly telemetry; readings are collected monthly by utility staff.
- **Risks:** Credential security liability (handling consumer utility passwords), CAPTCHA/WAF breakage, IP blocking, and coverage gaps for non-smart meters.
- **Sources (accessed 2026-12-11):**
  - DESCO Portal (`desco.org.bd`), DPDC Smart Meter Portal (`dpdc.org.bd`), NESCO Customer Portal (`customer.nesco.gov.bd`), BPDB Portal (`miscbill.bpdb.gov.bd`), `python-desco` community wrapper (GitHub/PyPI).

### Approach B: Electricity Bill Upload (PDF / Image OCR)

- **Data Available on Bills:** Utility name, meter/account number, billing period, previous reading, current reading, total monthly kWh, tariff slab, and BDT amount.
- **Granularity Mismatch (`CRITICAL`):** A monthly electricity bill provides **1 aggregate data point per month**. It **cannot** populate daily or weekly windowed features (`mean_w0..w146`, `std_w0..w146`, `zero_days_w0..w146`) required by the trained XGBoost model.
- **Feasibility:** Useful only for a *separate, limited monthly billing anomaly check* (e.g., comparing 12+ months of bills), **not** as an input to the existing XAI model.

### Approach C: Hardware-Based Meter Data Acquisition (ESP32 + Optical Pulse Reader)

- **Technology:** ESP32 microcontroller + non-invasive optical sensor (e.g., TCRT5000 or phototransistor) mounted over the meter's exterior Impulse/CAL LED (typically 1000 or 3200 imp/kWh), logging 10–15 minute or daily kWh via Wi-Fi/MQTT.
- **Electrical Safety:** Optical LED reading is **non-invasive** (no breaking of utility seals, no tapping live wires). Current-transformer (CT) clamps inside distribution panels **must** be installed by a qualified electrician and are not recommended for consumer DIY.
- **Practical Constraints in Bangladesh:**
  - Prepaid meters in apartments are often inside locked metal lobby enclosures, blocking Wi-Fi and requiring external antennas/extenders.
  - Requires nearby USB power, light-shielding enclosure, ~500–1,500 BDT hardware cost per household, and **months/years of continuous logging** before a cold-start household has enough history for time-series modeling.

---

## 3. Detailed Feasibility Comparison Matrix

| Criterion | Approach A: Meter Number | Approach B: Bill Upload | Approach C: Hardware (ESP32 Optical) | Fallback: Manual CSV / Portal Export Upload |
|---|---|---|---|---|
| **Technical feasibility** | Low–Medium (unofficial scraping only) | High (OCR/PDF parsing) | Medium (IoT + Wi-Fi in meter box) | **High** |
| **Data availability** | Smart prepaid portals only; no public API | Widely available (monthly) | Requires installing physical device | Consumer exports from portal or uses template |
| **Data granularity** | Daily / Monthly (varies by utility) | **Monthly only** | 10–15 min / Daily | **Daily** (matches model) |
| **AI model compatibility** | Partial (if daily history exported) | **Incompatible** (too coarse) | Compatible (after aggregation & cold-start) | **Directly compatible** |
| **Detection reliability** | Medium (depends on utility data gaps) | Very Low (cannot localize weeks/days) | High (real-time, accurate) | **High** (clean time-series input) |
| **Development complexity** | High (fragile scrapers, auth) | Medium (OCR errors on local bills) | High (firmware + hardware + backend) | **Low–Medium** |
| **Consumer accessibility** | Medium (must share utility login) | High (everyone has bills) | Low (hardware cost & setup) | **Medium** (requires CSV/export step) |
| **Implementation cost** | Low (software only) | Low (software only) | Medium–High (~500–1,500 BDT/unit) | **Zero** |
| **External dependencies** | High (utility portal uptime/CAPTCHAs) | Low | Hardware supply chain & Wi-Fi | **None** |
| **Legal requirements** | High (portal ToS, credential privacy) | Low | Low if non-invasive; seal rules apply | **Low** (user-provided data) |
| **Electrical safety** | Safe (software only) | Safe (software only) | Safe **only** if strictly external optical | **Completely safe** |
| **Scalability** | Low (rate limits, breaking portals) | High | Low (physical distribution) | **High** |
| **MVP suitability** | **Not Recommended** | **Not Suitable for AI Model** | **Not Suitable for MVP** | **Recommended Primary MVP Method** |

---

## 4. Evidence-Based Recommendations

1. **Primary MVP Method (`PROPOSED`):** **Manual Daily Consumption CSV Upload** (with a downloadable CSV template, step-by-step guide for exporting data from DESCO/DPDC/NESCO consumer portals where available, and pre-loaded sample household profiles for demonstration).
2. **Secondary Fallback Method:** A clearly labeled **Monthly Bill Trend Check** (simple statistical comparison of user-entered monthly bills) *only* if future scope permits — explicitly separated from the XGBoost XAI model.
3. **Long-Term Production Integration:** Official data-sharing partnerships with DESCO/DPDC/NESCO/BPDB or an optional, certified non-invasive ESP32 optical pulse companion device.

---

## 5. Go / No-Go Criteria & Unresolved Research Questions

- **Go Criteria for MVP:** AI team confirms a practical minimum daily history length (e.g., 30–90 days via model adaptation, or padded/windowed inference) and validates CSV schema compatibility.
- **Unresolved Questions:**
  1. Can Erin & AI Team retrain/adapt the model to accept 30–90 days of daily data instead of requiring 1,034 days?
  2. Which Bangladesh utility portals currently allow consumers to download daily kWh CSV/Excel histories without scraping? *(Requires team verification with real DESCO/DPDC/NESCO accounts.)*
