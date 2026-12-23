# Damini — Explainable AI-Powered Electricity Theft Detection & Consumption Intelligence System

## Inspiration

Electricity is an essential part of everyday life, but many households in Bangladesh experience unexpected electricity bills, unusual consumption patterns, and concerns about possible meter irregularities. Unfortunately, ordinary consumers often lack the tools and technical knowledge to understand what is happening with their electricity usage.

We wanted to address this problem by building something that makes electricity consumption analysis more transparent and accessible.

Our inspiration was to create a system that does more than simply classify electricity consumption as normal or suspicious. We wanted to help users understand *why* a pattern might be unusual, when the change occurred, and what legitimate circumstances could explain it.

This led us to develop **Damini**, an explainable AI-powered electricity consumption intelligence platform designed for household consumers in Bangladesh.

Our goal is not to accuse households or make unverified claims about electricity theft. Instead, we want to provide understandable, evidence-based insights that help people investigate unusual consumption patterns more confidently.

## What It Does

Damini analyzes household electricity consumption data and identifies statistically suspicious patterns that may require further investigation.

Users can upload their daily electricity consumption records through a CSV file or use the application's simulated automatic meter-fetch functionality. They can also provide contextual information, such as vacation periods and power outages, to help interpret unusual changes.

The platform provides:

- **AI-Powered Anomaly Detection:** Uses an XGBoost classifier developed through our machine learning research to identify suspicious electricity consumption patterns.
- **Explainable AI with SHAP:** Uses SHAP TreeExplainer in the research pipeline to understand which consumption features contribute to individual model predictions.
- **Interactive Consumption Visualization:** Displays daily and weekly consumption charts and highlights suspicious intervals.
- **Context-Aware Analysis:** Considers user-provided vacation periods and power outages to distinguish potentially suspicious changes from ordinary household circumstances.
- **Consumer-Friendly Explanations:** Presents understandable explanations, possible alternative causes, and suggested verification steps.
- **Data Validation and Privacy:** Validates uploaded CSV files, distinguishes missing readings from genuine zero-consumption days, applies request rate limiting, and avoids logging raw household consumption records.

An important principle behind Damini is that a suspicious prediction is not proof of electricity theft. The system provides statistical evidence and encourages independent verification rather than making accusations.

## How We Built It

We divided the project into three major development areas: frontend application development, backend engineering, and machine learning research.

### Architecture Overview

**Frontend**

We developed the frontend using React, TypeScript, and Vite. It provides the user interface for uploading consumption data, exploring analysis results, viewing interactive charts, and accessing guidance and dashboard pages.

Recharts powers the consumption visualizations, including highlighted suspicious intervals and explanation cards.

**Backend**

We used Python 3.11 and FastAPI to develop the REST API. The backend handles CSV uploads, input validation, request processing, rate limiting, and communication with the AI service layer.

We designed the backend around a modular structure so that the machine learning inference component can be connected without changing the entire application.

**Machine Learning Research**

Our machine learning research was conducted using Python and Jupyter Notebook.

We trained an XGBoost classifier using a dataset containing 42,372 customer time series. Through feature engineering, we developed 603 features consisting of 15 global statistical features and 588 weekly windowed features.

These features capture different aspects of electricity consumption, including average usage, variation, zero-consumption days, consumption trends, and weekly patterns.

Our tuned XGBoost model achieved a five-fold cross-validation ROC-AUC of **0.8485 ± 0.0029** in our research experiments.

**Explainable AI**

We used SHAP TreeExplainer to investigate how individual features contribute to model predictions. We also explored global feature importance and individual prediction explanations.

Our explanation-mapping service is designed to translate technical factors and contextual information into understandable summaries and safe verification checklists.

**Database and Infrastructure**

We designed PostgreSQL persistence for user profiles, meters, contextual intervals, and analysis reports. Neon authentication and serverless Hono functions support the workspace infrastructure, which is still being integrated.

### Current Application Integration

An important distinction is that our trained XGBoost model and SHAP experiments are part of the research pipeline, while the current application uses a deterministic mock inference bridge through `ai_bridge.py` with `USE_MOCK_AI=true`.

The production inference module is still being modularized. This separation allows us to develop and test the application architecture while preparing the research model for proper integration.

## Mathematical Foundation

Damini analyzes household electricity consumption as a time-series problem.

Let a household's daily electricity consumption be represented by:

\[
X = [x_1, x_2, x_3, \ldots, x_{1034}]
\]

where each \(x_i\) represents a daily electricity consumption reading.

Our research model uses 1,034 daily readings to construct 603 engineered features.

These features include:

- Global statistical features, such as mean, standard deviation, minimum, maximum, total usage, and consumption trends.
- Weekly windowed features, including weekly mean, standard deviation, zero-consumption days, and maximum consumption.

The engineered feature vector is passed to the XGBoost classifier:

\[
\hat{y} = f(X)
\]

where \(\hat{y}\) represents the model's predicted output.

For explainability, SHAP estimates the contribution of individual features to a prediction:

\[
f(x) = \phi_0 + \sum_{i=1}^{n}\phi_i
\]

Here, \(\phi_0\) is the baseline model output and \(\phi_i\) represents the contribution of a particular feature.

This helps us investigate which consumption patterns influence a prediction instead of relying only on an unexplained classification.

## Challenges We Ran Into

Building Damini involved several technical and practical challenges.

**1. Working with Time-Series Data**

Electricity consumption data contains missing values, irregular patterns, and significant differences between households. We needed to clean the data and engineer meaningful features that could capture unusual consumption behavior.

**2. Model-to-Application Compatibility**

Our research model expects 1,034 daily readings, but ordinary consumers may only have 30–90 days of available consumption history. Connecting the research model to a practical application therefore requires additional preprocessing and model adaptation.

**3. Limited Access to Real-Time Meter Data**

Access to standardized electricity meter data is a major challenge. We could not rely on an official, documented public developer API from Bangladesh's major electricity distribution utilities. Therefore, our current automatic meter-fetch functionality uses simulated data.

**4. Explainability and False Positives**

An unusual consumption pattern does not necessarily mean electricity theft. Vacations, load shedding, outages, and changes in household routines can produce similar patterns.

We needed to consider these circumstances and design explanations that help users understand possible causes instead of presenting predictions as definite conclusions.

**5. Integrating Different Components**

Connecting the frontend, backend, database infrastructure, and machine learning research pipeline required careful coordination. Each component had its own requirements, and we needed consistent API contracts and data structures to bring everything together.

**6. Improving Real-World Reliability**

We learned that strong research metrics alone do not guarantee reliable real-world performance. Our model still requires further evaluation, probability calibration, more representative training data, and improvements in its ability to recognize different types of electricity consumption anomalies.

These challenges taught us that developing a useful AI-powered product requires much more than training a machine learning model.

## Teamwork and Collaboration

Damini was developed through collaboration between team members working across machine learning research, frontend development, backend engineering, documentation, and integration.

We divided responsibilities according to different areas of the project:

- **Fahmid — AI/ML & Research Lead:** Led the project initiative and machine learning research.
- **Erin — AI/ML Engineer:** Contributed to the AI and machine learning development.
- **Shehab — Frontend Developer:** Worked on the React-based user interface and application experience.
- **Turja — Backend Developer:** Worked on the FastAPI backend, API architecture, validation, and application integration.
- **Md Tanjimul Islam (Tanjim) — Documentation & Integration Coordinator:** Contributed to documentation, coordination, and integration between different project components.

One of our biggest teamwork lessons was understanding that completing individual components is not enough. They must also communicate correctly and work together as one product.

We had to coordinate API structures, discuss technical decisions, share progress, test integrations, and resolve issues across different development areas.

Working collaboratively helped us connect our individual contributions into a unified platform. It also taught us how important communication, responsibility, and shared problem-solving are in building a software project.

## What We Learned

Throughout Damini's development, we gained practical experience in applying machine learning to a real-world problem.

We learned how to work with time-series datasets, perform data preprocessing, engineer statistical and weekly features, train and evaluate an XGBoost classifier, and explore model explainability using SHAP.

We also gained experience in developing REST APIs with FastAPI, building interfaces with React and TypeScript, validating uploaded data, designing application architecture, and integrating independently developed components.

One of our most important lessons was that an AI prediction should never automatically be treated as the truth. A model can identify suspicious patterns, but real-world decisions require context, careful interpretation, and independent verification.

We also learned that research models and production applications have different requirements. A model trained on a particular dataset must be adapted and tested against the type, frequency, and quality of data that a real application will receive.

Working as a team taught us how to divide responsibilities, communicate technical decisions, coordinate development, and solve integration problems together.

Most importantly, Damini helped us understand that building responsible AI is not only about achieving good performance metrics. It is also about transparency, reliability, privacy, usability, and continuous improvement.

## What's Next

We see Damini as a platform that can evolve beyond manually uploaded daily electricity consumption records.

Our next major goal is to introduce **IoT-based electricity monitoring**.

### IoT-Based Monitoring with 15-Minute Readings

We plan to integrate IoT-enabled electricity monitoring devices that can collect household consumption readings automatically at **15-minute intervals**.

This would provide 96 readings per day, offering much more detailed information than a single daily reading.

With this higher-resolution data, Damini could investigate consumption behavior throughout the day, identify unusual changes more precisely, and support more continuous monitoring.

### Adapting and Improving the AI Model

The existing research model was developed using daily readings, so it cannot simply be applied to 15-minute interval data without adaptation.

We plan to develop a new preprocessing and feature-engineering pipeline designed specifically for higher-frequency consumption data.

Our future AI development goals include:

- Adapting the existing research pipeline to support 15-minute interval readings.
- Developing new features to capture hourly, daily, and intraday consumption patterns.
- Training and evaluating models using suitable higher-frequency electricity consumption datasets.
- Improving predictive performance through better feature engineering and hyperparameter optimization.
- Reducing false positives while maintaining effective anomaly detection.
- Evaluating probability calibration and model performance on unseen, representative data.
- Extending SHAP-based explanations to help users understand unusual intraday consumption patterns.

### Other Future Improvements

We also plan to:

- Integrate live IoT data collection and automated monitoring.
- Explore authorized partnerships and integrations with electricity utility data sources.
- Improve the system's ability to identify different types of consumption anomalies, including unusual increases and underreporting patterns.
- Expand contextual analysis and consumer-friendly explanations.
- Strengthen database persistence, reporting, and monitoring capabilities.

Our long-term vision is to transform Damini into an intelligent electricity consumption monitoring platform that combines IoT data collection with explainable AI to help households better understand their electricity usage and investigate unusual patterns.

## Our Vision

We believe that technology should make complex systems easier to understand.

With Damini, we aim to bring together machine learning, explainable AI, and future IoT-based monitoring to make electricity consumption analysis more transparent, accessible, and reliable for households in Bangladesh.

We are building toward a system that does not simply tell users that something looks unusual, but also helps them understand why it might be unusual and what they can do next.

**Damini — Making Electricity Consumption Smarter, More Transparent, and Explainable.**

*Responsible AI Disclaimer: Damini identifies statistically suspicious electricity consumption patterns. Its predictions do not establish legal, physical, or forensic proof of electricity theft. All suspicious results require appropriate independent verification.*
