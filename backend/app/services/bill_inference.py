from __future__ import annotations

import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import shap
from xgboost import XGBClassifier

from app.config import settings
from app.schemas.analysis import (
    BillAnalysisResponse,
    BillChartData,
    BillRuleNote,
    BillSampleProfile,
    TopFactor,
)

BASE_NAMES = [
    "cv",
    "min_ratio",
    "max_ratio",
    "median_ratio",
    "mom_min",
    "mom_mean",
    "mom_abs_max",
    "last3_vs_prev9",
    "near_zero_months",
    "trend_rel",
    "last_vs_mean",
]
PEER_NAMES = [
    "vs_peer_level",
    "vs_peer_last3",
    "drop_minus_peer_drop",
    "peer_corr",
    "peer_gap",
]
FEATURE_NAMES = BASE_NAMES + PEER_NAMES

BILL_SAMPLE_PROFILES: list[BillSampleProfile] = [
    BillSampleProfile(
        key="normal",
        label="Normal Household (12 Months)",
        description="Steady 12-month billing pattern around ~200 kWh/month.",
        months=[200.0, 205.0, 198.0, 210.0, 202.0, 199.0, 207.0, 204.0, 201.0, 206.0, 203.0, 200.0],
    ),
    BillSampleProfile(
        key="suspicious",
        label="Late-Year Sharp Drop (12 Months)",
        description="Pronounced drop in the last 4 months compared to earlier billing history.",
        months=[210.0, 198.0, 205.0, 190.0, 220.0, 230.0, 215.0, 200.0, 90.0, 80.0, 75.0, 70.0],
    ),
    BillSampleProfile(
        key="faulty",
        label="Repeated Zero-Bill Months (12 Months)",
        description="Multiple intermittent zero-kWh billing months indicating potential meter fault or vacancy.",
        months=[200.0, 210.0, 0.0, 0.0, 0.0, 205.0, 198.0, 0.0, 0.0, 202.0, 200.0, 0.0],
    ),
]

BILL_DISCLAIMER = (
    "Screening aid only, never legal or forensic proof of electricity theft. "
    "Peer comparison bands are derived from the SGCC smart-meter dataset and are "
    "unvalidated on Bangladeshi utility tariffs."
)


class BillModelUnavailableError(Exception):
    """Raised when the 12-month XGBoost model artifacts cannot be loaded."""

    def __init__(self, message: str = "12-month bill anomaly model artifacts are unavailable.") -> None:
        super().__init__(message)
        self.message = message


@dataclass
class _LoadedBillArtifacts:
    model: XGBClassifier
    explainer: shap.TreeExplainer
    feat_names: list[str]
    thresholds: dict[str, float]
    edges: np.ndarray
    peer_ref: np.ndarray


_ARTIFACTS_LOCK = threading.Lock()
_LOADED_ARTIFACTS: _LoadedBillArtifacts | None = None


def _required_artifact_paths(model_dir: Path) -> list[Path]:
    return [
        model_dir / "bill_model.json",
        model_dir / "feat_names.joblib",
        model_dir / "thresholds.joblib",
        model_dir / "peer_ref.joblib",
    ]


def is_bill_model_ready() -> bool:
    """Return True if all 4 required 12-month model artifacts exist on disk."""
    model_dir = settings.resolved_bill_model_dir
    return all(p.is_file() for p in _required_artifact_paths(model_dir))


def _load_artifacts() -> _LoadedBillArtifacts:
    global _LOADED_ARTIFACTS
    if _LOADED_ARTIFACTS is not None:
        return _LOADED_ARTIFACTS

    with _ARTIFACTS_LOCK:
        if _LOADED_ARTIFACTS is not None:
            return _LOADED_ARTIFACTS

        model_dir = settings.resolved_bill_model_dir
        missing = [p.name for p in _required_artifact_paths(model_dir) if not p.is_file()]
        if missing:
            raise BillModelUnavailableError(
                f"Missing 12-month bill model artifact(s): {', '.join(missing)}."
            )

        try:
            model = XGBClassifier()
            model.load_model(str(model_dir / "bill_model.json"))
            feat_names = list(joblib.load(model_dir / "feat_names.joblib"))
            thresholds_raw = joblib.load(model_dir / "thresholds.joblib")
            thresholds = {
                "medium": float(thresholds_raw["medium"]),
                "high": float(thresholds_raw["high"]),
            }
            peer = joblib.load(model_dir / "peer_ref.joblib")
            edges = np.asarray(peer["edges"], dtype=float)
            peer_ref = np.asarray(peer["peer_ref"], dtype=float)
            explainer = shap.TreeExplainer(model)
        except Exception as exc:
            raise BillModelUnavailableError(
                "Failed to load 12-month bill anomaly model artifacts."
            ) from exc

        _LOADED_ARTIFACTS = _LoadedBillArtifacts(
            model=model,
            explainer=explainer,
            feat_names=feat_names,
            thresholds=thresholds,
            edges=edges,
            peer_ref=peer_ref,
        )
        return _LOADED_ARTIFACTS


def make_features_sf(w: np.ndarray) -> list[float]:
    """Compute the 11 scale-free household monthly bill features."""
    eps = 1e-6
    mean, std = float(w.mean()), float(w.std())
    mom = np.clip(np.diff(w) / (w[:-1] + eps), -1, 5)
    x = np.arange(len(w))
    return [
        float(std / (mean + eps)),
        float(w.min() / (mean + eps)),
        float(w.max() / (mean + eps)),
        float(np.median(w) / (mean + eps)),
        float(mom.min()),
        float(mom.mean()),
        float(np.abs(mom).max()),
        float(w[-3:].mean() / (w[:-3].mean() + eps)),
        float((w < 0.1 * (mean + eps)).sum()),
        float(np.polyfit(x, w, 1)[0] / (mean + eps)),
        float(w[-1] / (mean + eps)),
    ]


def group_of(w: np.ndarray, edges: np.ndarray) -> int:
    """Map household average monthly kWh into an SGCC usage-level peer band."""
    return 0 if float(w.mean()) <= 0.5 else 1 + int(np.digitize(float(w.mean()), edges))


def peer_feats(w: np.ndarray, peer_ref: np.ndarray, edges: np.ndarray) -> list[float]:
    """Compute the 5 peer-comparison features against the matched usage-band profile."""
    eps = 1e-6
    pr = peer_ref[group_of(w, edges)]
    pm, l3, p3 = float(pr.mean()), float(w[-3:].mean()), float(pr[-3:].mean())
    c = float(np.corrcoef(w, pr)[0, 1]) if float(w.std()) > 0 and float(pr.std()) > 0 else 0.0
    f = [
        float(w.mean()) / (pm + eps),
        l3 / (p3 + eps),
        l3 / (float(w[:-3].mean()) + eps) - p3 / (float(pr[:-3].mean()) + eps),
        c,
        float(np.abs(w - pr).mean()) / (pm + eps),
    ]
    return [float(v) for v in np.clip(f, -10, 10)]


def make_all_features(w: np.ndarray, peer_ref: np.ndarray, edges: np.ndarray) -> list[float]:
    """Combine 11 scale-free household features and 5 peer-band features."""
    return make_features_sf(w) + peer_feats(w, peer_ref, edges)


def reason_text(name: str, x: float) -> str:
    """Translate a model feature name and value into a plain-language consumer note."""
    t = {
        "mom_min": f"Largest single-month change: {x*100:.0f}%",
        "mom_abs_max": f"Biggest month-to-month swing: {x*100:.0f}%",
        "mom_mean": f"Average month-to-month change is {x*100:.0f}%",
        "last3_vs_prev9": (
            f"Last 3 months are {abs(1 - x)*100:.0f}% "
            f"{'lower' if x < 1 else 'higher'} than the 9 before"
        ),
        "near_zero_months": f"{int(x)} month(s) with near-zero usage",
        "cv": f"Usage is very uneven (variation {x:.2f})",
        "trend_rel": f"Usage is trending {'down' if x < 0 else 'up'} over the year",
        "last_vs_mean": (
            f"Latest month is {abs(1 - x)*100:.0f}% "
            f"{'below' if x < 1 else 'above'} your yearly average"
        ),
        "min_ratio": f"Lowest month is only {x*100:.0f}% of your average",
        "max_ratio": f"Highest month is {x:.1f}x your average",
        "median_ratio": f"Typical month is {x*100:.0f}% of your average",
        "vs_peer_level": f"Your usage is {x*100:.0f}% of similar homes' average",
        "vs_peer_last3": f"Your last 3 months are {x*100:.0f}% of similar homes' last 3",
        "drop_minus_peer_drop": "Your recent usage changed differently from similar homes",
        "peer_corr": f"Your monthly pattern differs from similar homes (match {x:.2f})",
        "peer_gap": f"Your months differ from similar homes by {x*100:.0f}% on average",
    }
    return t.get(name, f"Unusual {name.replace('_', ' ')}")


def rule_flags(w: np.ndarray) -> list[BillRuleNote]:
    """Informational notes only. They do NOT change the risk band."""
    out: list[BillRuleNote] = []
    mean, med = float(w.mean()), float(np.median(w))
    prev9, last3 = float(w[:-3].mean()), float(w[-3:].mean())
    zeros = int((w < 0.1 * mean).sum()) if mean > 0 else len(w)

    if prev9 > 0 and last3 < 0.5 * prev9:
        out.append(
            BillRuleNote(
                code="RECENT_3M_DROP",
                text=f"Last 3 months are {(1 - last3 / prev9) * 100:.0f}% lower than the 9 before",
                source="rule",
            )
        )
    if zeros >= 2:
        out.append(
            BillRuleNote(
                code="NEAR_ZERO_MONTHS",
                text=f"{zeros} months with near-zero usage (empty home, travel or meter fault?)",
                source="rule",
            )
        )
    if med > 0 and zeros < 3:
        spikes = int((w > 2 * med).sum())
        if spikes >= 3:
            out.append(
                BillRuleNote(
                    code="MULTI_MONTH_SPIKE",
                    text=f"{spikes} months are more than 2x your typical month",
                    source="rule",
                )
            )
    return out


def _extract_shap_vector(explainer: shap.TreeExplainer, x: np.ndarray) -> np.ndarray:
    sv: Any = explainer.shap_values(x)
    if isinstance(sv, list):
        arr = np.asarray(sv[1] if len(sv) > 1 else sv[0], dtype=float)
    else:
        arr = np.asarray(sv, dtype=float)
    if arr.ndim == 3:
        return arr[0, :, 1 if arr.shape[2] > 1 else 0]
    if arr.ndim == 2:
        return arr[0]
    return arr


def analyze_monthly_bills(
    months: list[float],
    month_labels: list[str] | None = None,
) -> BillAnalysisResponse:
    """Run XGBoost + SHAP TreeExplainer inference on 12 monthly kWh values."""
    artifacts = _load_artifacts()
    w = np.asarray(months, dtype=float)
    x = np.asarray([make_all_features(w, artifacts.peer_ref, artifacts.edges)], dtype=float)

    score = float(artifacts.model.predict_proba(x)[0, 1])
    if score >= artifacts.thresholds["high"]:
        risk_band = "high"
    elif score >= artifacts.thresholds["medium"]:
        risk_band = "moderate"
    else:
        risk_band = "low"

    classification = "suspicious" if risk_band in ("high", "moderate") else "normal"

    sv = _extract_shap_vector(artifacts.explainer, x)
    rule_notes = rule_flags(w)
    note_texts = {n.text for n in rule_notes}

    skip_prefixes = ("Typical month", "0 month(s)")
    top_indices = [int(i) for i in np.argsort(sv)[::-1] if float(sv[i]) > 0][:6]
    filtered_factors: list[TopFactor] = []
    for idx in top_indices:
        fname = artifacts.feat_names[idx]
        text = reason_text(fname, float(x[0][idx]))
        if text.startswith(skip_prefixes) or text in note_texts:
            continue
        filtered_factors.append(
            TopFactor(
                feature=fname,
                label=text,
                direction="increases_suspicion",
                impact=round(abs(float(sv[idx])), 4),
            )
        )
        if len(filtered_factors) == 3:
            break

    if risk_band == "low":
        top_factors: list[TopFactor] = []
        if rule_notes:
            summary = (
                "The 12-month statistical risk is low, though informational billing "
                "notes below highlight months worth double-checking."
            )
        else:
            summary = "No unusual 12-month billing pattern was detected relative to your yearly baseline."
    else:
        top_factors = filtered_factors
        if risk_band == "high":
            summary = (
                "Your 12-month billing pattern shows a pronounced shift compared to your "
                "yearly baseline and similar-usage reference profiles."
            )
        else:
            summary = (
                "Your 12-month billing pattern shows a moderate shift worth reviewing "
                "against household occupancy, seasonal appliances, and meter readings."
            )

    peer_band = artifacts.peer_ref[group_of(w, artifacts.edges)]
    labels = month_labels if month_labels is not None else [f"M{i + 1}" for i in range(len(w))]

    if classification == "suspicious":
        alternative_explanations = [
            "Seasonal air-conditioning, fan, or electric heater changes across summer and winter months",
            "Extended household travel, Eid holidays, or a temporarily vacant home",
            "Meter LCD fault, delayed reading synchronization, or utility billing adjustment",
        ]
        verification_steps = [
            "Check whether family travel, vacant months, or seasonal appliance changes explain the highlighted shift.",
            "Compare your physical meter LCD cumulative kWh reading against your last 3 utility bills without breaking any seal.",
            "Contact your utility provider (DESCO/DPDC/BPDB/NESCO/BREB/WZPDCL) if billed units differ from the meter.",
        ]
    else:
        alternative_explanations = [
            "Normal seasonal variation from summer cooling, monsoon humidity, and household appliance cycles"
        ]
        verification_steps = [
            "No urgent billing anomaly requires investigation for this 12-month period.",
            "Continue keeping monthly utility bills so future baseline checks remain accurate.",
        ]

    return BillAnalysisResponse(
        mode="xgboost_shap",
        classification=classification,
        risk_band=risk_band,
        is_calibrated=False,
        summary=summary,
        top_factors=top_factors,
        rule_notes=rule_notes,
        chart=BillChartData(
            months=labels,
            values=[round(float(v), 2) for v in w.tolist()],
            peer_reference=[round(float(v), 1) for v in peer_band.tolist()],
        ),
        alternative_explanations=alternative_explanations,
        verification_steps=verification_steps,
        disclaimer=BILL_DISCLAIMER,
    )
