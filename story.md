# Damini — Explainable AI for Household Electricity Theft Detection & Consumption Intelligence

**Live Demo:** [https://damini-web.vercel.app/](https://damini-web.vercel.app/)

---

## Inspiration

Unexpected electricity bills and irregular meter readings are problems many households in Bangladesh face. A sudden increase in consumption might come from a new appliance, seasonal electricity usage, a billing error, or unauthorized consumption. Similarly, an unusual drop in recorded usage could indicate meter underreporting, but it might also be caused by a family vacation or a power outage.

For consumers served by utilities such as DESCO, DPDC, BPDB, and BREB, investigating these situations is not always straightforward. Most households do not have access to detailed daily consumption analytics or tools that explain unusual changes in their electricity usage.

Existing machine learning approaches can identify suspicious consumption patterns, but a prediction alone does not tell consumers much. Simply labeling a household as suspicious without explaining the underlying behavior can lead to confusion and false accusations.

This was the problem we wanted to address with **Damini**.

We wanted to build more than another electricity theft detection model. Our goal was to develop an explainable consumption analysis platform that helps households understand unusual electricity usage, see which patterns contributed to an AI prediction, and consider legitimate explanations before taking further action.

Our core idea was simple: AI should help consumers understand their electricity consumption, not make unverified accusations against them.

---

## What it does

Damini is an Explainable AI-powered electricity consumption analysis platform designed primarily for household consumers in Bangladesh.

It combines machine learning research, daily consumption analysis, and interactive visualizations to help users investigate unusual electricity usage patterns.

Its main capabilities include:

* **Daily Electricity Consumption Analysis:** Users can upload CSV files containing daily `date, kwh` readings. The application validates the uploaded data and processes it through the analysis API. It also supports a simulated or authorized automatic meter-fetch workflow without requesting utility portal passwords.

* **AI-Based Anomaly Detection:** Damini uses an XGBoost-based research model trained on historical customer consumption time series. The model was developed using 603 engineered statistical and weekly consumption features. The web application currently uses a deterministic mock inference bridge while the production inference integration is being modularized.

* **Explainable AI with SHAP:** We use SHAP TreeExplainer in our machine learning research to understand which consumption features contribute to individual predictions. These explanations help identify behavioral patterns behind suspicious results rather than relying entirely on an unexplained classification.

* **Interactive Consumption Visualization:** The React frontend presents daily and weekly consumption charts, highlights suspicious intervals, and displays explanation cards to help users understand unusual changes in their electricity usage.

* **Context-Aware Analysis:** Users can provide contextual information such as vacation periods and power outages. These intervals help distinguish potentially suspicious consumption changes from ordinary household circumstances.

* **Strict Data Validation and Privacy:** Damini validates uploaded CSV files, separates missing readings from genuine zero-consumption days, applies request rate limiting, and avoids logging raw household consumption records or vacation dates.

An important part of Damini's design is that a suspicious prediction is not treated as proof of electricity theft. The system presents statistical evidence, alternative legitimate explanations, and safe verification steps.

---

## How we built it

We divided the project into three main areas: the frontend application, the backend API, and the machine learning research pipeline.

### Architecture Overview

* **Frontend:** We developed the application using **React, TypeScript, and Vite**. It includes a landing page, daily analysis workspace, authentication pages, dashboard views, and user guidance sections. Recharts powers the consumption visualizations, including suspicious interval highlighting and explanation cards. We also implemented client-side CSV handling and workspace state management.

* **Backend:** We used **Python 3.11 and FastAPI** to build the REST API. The backend follows a modular structure with separate routes, Pydantic schemas, validation services, and middleware. It handles CSV uploads, request tracing through `X-Request-ID`, CORS enforcement, sliding-window rate limiting, and standardized error responses.

* **Machine Learning:** Our research pipeline was developed in **Python using Jupyter Notebook, XGBoost, scikit-learn, pandas, and NumPy**. We trained an XGBClassifier using 42,372 customer time series and engineered 603 features, including global statistical measurements and weekly consumption patterns.

* **Explainable AI:** We integrated **SHAP TreeExplainer** into the research pipeline to examine feature contributions for individual predictions. The application also includes an explanation-mapping service designed to translate model factors and contextual information into understandable, non-accusatory explanations.

* **Database and Workspace Infrastructure:** We designed PostgreSQL persistence for user profiles, meters, contextual intervals, and analysis reports. Neon authentication and serverless Hono functions support the workspace architecture. Database-backed functionality is optional for the stateless analysis workflow.

### Mathematical Foundation

Damini analyzes household electricity consumption through daily time-series readings.

Let the household's daily consumption be represented by:

\[
\mathbf{E} = (E_1, E_2, \ldots, E_{1034})
\]

where \(E_t\) represents the recorded electricity consumption in kWh on day \(t\).

Our research model uses 1,034 daily readings, divided into 147 weekly windows, to extract behavioral features.

We engineered **15 global statistical features**, including:

- Mean and standard deviation of consumption.
- Minimum and maximum usage.
- Number of zero-consumption days.
- Peak-to-average ratio.
- Total electricity consumption.
- Consumption trend.
- Coefficient of variation.
- Maximum consecutive zero-consumption period.

We also extracted **588 weekly windowed features** using four measurements for each weekly window:

- Mean consumption.
- Standard deviation.
- Number of zero-consumption days.
- Maximum consumption.

Together, these produce 603 features for the XGBoost classifier.

The model was trained using `XGBClassifier`, with `MinMaxScaler` applied within each training fold and `scale_pos_weight` used to address class imbalance.

For model evaluation, we used stratified cross-validation and a separate 80/20 train-test split. The tuned XGBoost model achieved a mean ROC-AUC of **0.8485 ± 0.0029** in five-fold stratified cross-validation.

### Explainable AI with SHAP

A model prediction becomes more useful when we can understand which features influenced it.

We used **SHAP (SHapley Additive exPlanations)** with TreeExplainer to calculate feature contributions.

The model output can be represented as:

\[
\hat{f}(\mathbf{x}) = \phi_0 + \sum_{i=1}^{M}\phi_i
\]

where:

- \(\phi_0\) represents the expected baseline model output.
- \(\phi_i\) represents the contribution of feature \(i\).
- \(M\) represents the total number of engineered features.

The Shapley value for a feature is calculated as:

\[
\phi_i(f,\mathbf{x}) =
\sum_{S \subseteq F \setminus \{i\}}
\frac{|S|!(|F|-|S|-1)!}{|F|!}
\left[
f_{S \cup \{i\}}(\mathbf{x}_{S \cup \{i\}})
-
f_S(\mathbf{x}_S)
\right]
\]

We used SHAP summary plots and individual force plots to investigate how consumption features influenced predictions, including true-positive, false-positive, and false-negative cases.

In Damini's consumer-facing design, the objective is to translate these technical explanations into understandable descriptions of unusual consumption behavior, alongside legitimate alternative causes and suggested verification steps.

---

## Challenges we ran into

Building Damini involved challenges across machine learning research, data processing, backend development, and application integration.

1. **Distinguishing Missing Readings from Zero Consumption:** One of our most important data-handling challenges was distinguishing missing sensor readings from actual zero-consumption days. A missing reading does not necessarily mean that a household consumed no electricity. Treating both situations identically could distort the analysis. We addressed this through strict CSV validation that preserves missing values separately from valid `0.0 kWh` readings.

2. **Working with Long Historical Time Series:** Our trained machine learning model expects 1,034 daily readings to generate its 603 features. However, ordinary consumers may only have 30–90 days of accessible consumption history. Bridging this difference between research data requirements and real-world consumer data remains an important engineering challenge.

3. **Integrating Research Models into a Web Application:** Our machine learning pipeline was initially developed in Jupyter Notebook, while the application uses a separate FastAPI backend. We designed an AI bridge and a consistent inference contract so the frontend and backend could be developed independently. The current web application uses deterministic mock inference while the production model integration is being modularized.

4. **Handling Legitimate Consumption Changes:** Vacations, load shedding, feeder outages, and seasonal changes can all affect household consumption. An anomaly detector that ignores these situations can incorrectly flag normal behavior. We addressed this at the application level by allowing users to provide contextual intervals that can be considered alongside suspicious patterns.

5. **Understanding the Limits of Theft Detection:** Electricity theft does not always produce the same consumption pattern. Underreporting can cause recorded consumption to decrease, while unauthorized downstream usage through a household's meter can increase recorded consumption. Since our current research classifier primarily focuses on consumption underreporting, we had to be careful not to present it as a universal electricity theft detector.

6. **Cross-Platform Development and Integration:** Working with separate frontend, backend, and AI components required clear API contracts and consistent development workflows. We also had to coordinate environment configurations, dependency versions, Git branches, and testing across different development environments.

---

## Accomplishments that we're proud of

* **A Research-Backed Machine Learning Model:** We developed a tuned XGBoost classifier using 42,372 customer time series and 603 engineered consumption features. The model achieved a five-fold cross-validation ROC-AUC of 0.8485 ± 0.0029.

* **Explainable Machine Learning Research:** We implemented SHAP TreeExplainer to investigate individual predictions and identify which consumption patterns influenced model outputs. This helped us move beyond simple anomaly labels and examine the reasoning behind predictions.

* **A Complete Web Application Interface:** We built a React and TypeScript application with dedicated analysis, authentication, guidance, and dashboard views, supported by interactive consumption visualizations.

* **A Structured Backend API:** We developed a FastAPI backend with strict CSV validation, request tracing, CORS enforcement, rate limiting, and standardized error handling.

* **Context-Aware Consumer Analysis:** We incorporated vacation and outage information into the analysis workflow, helping users consider legitimate reasons behind unusual electricity consumption.

* **Automated Testing and Integration:** We established separate backend and frontend test suites, with 18 passing backend tests and 16 passing frontend tests in the documented repository verification.

---

## What we learned

* **Anomaly Detection Needs Context:** An unusual consumption pattern does not automatically indicate electricity theft. Household behavior, vacations, outages, and seasonal changes must be considered before interpreting a prediction.

* **Explainability Matters to Ordinary Users:** Machine learning predictions are difficult to trust when users cannot understand why something was flagged. SHAP gave us a way to investigate the contribution of individual features and design more understandable explanations.

* **Research Models Need Real-World Adaptation:** A model that performs well on a research dataset is not automatically ready for production. Input requirements, missing data, shorter consumption histories, and probability calibration all matter when moving from experimentation to an actual application.

* **Good API Contracts Make Collaboration Easier:** Keeping the frontend, backend, and machine learning components connected through clearly defined API schemas made independent development and integration more manageable.

* **Responsible AI Is Part of the Engineering Process:** A system designed to identify suspicious electricity consumption must also communicate its limitations. We learned that avoiding false accusations is just as important as identifying unusual patterns.

---

## What's next for Damini

There are several areas we want to focus on as we continue developing the project:

* **Production XGBoost + SHAP Integration:** Complete the modular inference pipeline in `src/inference.py` and connect the trained research artifacts to the FastAPI application, replacing the current mock inference bridge.

* **Shorter Consumption-Window Adaptation:** Adapt the existing 1,034-day research model to work with shorter consumption histories, making it more practical for households with limited historical meter data.

* **Improved Model Evaluation and Calibration:** Expand evaluation with probability calibration, confusion matrices, false-positive and false-negative analysis, and additional performance measurements.

* **Real Utility Provider Integration:** Explore partnerships and authorized integrations with electricity distribution providers such as DESCO and DPDC. Since official public developer APIs are not currently available for these services, this will require appropriate access and authorization.

* **Expanded Anomaly Detection:** Investigate additional consumption anomalies, including missing telemetry, substituted consumption patterns, and artificially generated consumption curves.

* **Cross-Household Intelligence:** Explore opt-in peer comparison and 1D-CNN-based consumption embeddings to identify similarities between household consumption patterns while respecting user privacy.

---

**Our Vision:** We want Damini to make household electricity consumption easier to understand and suspicious billing patterns easier to investigate. By combining machine learning, explainability, and responsible consumer-focused design, we hope to give households better information before they make decisions or raise concerns with their electricity providers.

Damini identifies statistically unusual consumption patterns. It does not establish legal, physical, or forensic proof of electricity theft. Every suspicious result requires independent verification.
