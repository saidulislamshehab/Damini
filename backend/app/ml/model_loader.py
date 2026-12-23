from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from app.config import settings
from app.services.bill_inference import (
    FEATURE_NAMES,
    _load_artifacts,
    is_bill_model_ready,
)

REQUIRED_FILES = (
    "bill_model.json",
    "feat_names.joblib",
    "thresholds.joblib",
    "peer_ref.joblib",
)


@dataclass
class ArtifactValidationResult:
    ready: bool
    model_version: str
    feature_version: str
    model_dir: str
    missing_files: list[str] = field(default_factory=list)
    checksum_mismatches: list[str] = field(default_factory=list)
    feature_count: int = 0
    feature_order_valid: bool = False
    thresholds_valid: bool = False
    peer_ref_valid: bool = False
    error: str | None = None


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest().lower()


def verify_artifact_manifest(model_dir: Path | None = None) -> ArtifactValidationResult:
    """Verify presence, SHA-256 checksums, feature order, and threshold/peer structures."""
    target_dir = (model_dir or settings.resolved_bill_model_dir).resolve()
    result = ArtifactValidationResult(
        ready=False,
        model_version=settings.ml_model_version,
        feature_version=settings.ml_feature_version,
        model_dir=str(target_dir),
    )

    missing = [name for name in REQUIRED_FILES if not (target_dir / name).is_file()]
    if missing:
        result.missing_files = missing
        result.error = f"Missing required artifact(s): {', '.join(missing)}"
        return result

    manifest_path = target_dir / "manifest.json"
    if manifest_path.is_file():
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            artifacts_meta: dict[str, Any] = manifest.get("artifacts", {})
            for name in REQUIRED_FILES:
                expected = artifacts_meta.get(name, {}).get("sha256")
                if expected:
                    actual = _sha256_file(target_dir / name)
                    if actual != str(expected).lower():
                        result.checksum_mismatches.append(name)
        except Exception as exc:
            result.error = f"Invalid manifest.json: {exc}"
            return result

    if result.checksum_mismatches:
        result.error = f"Checksum mismatch for: {', '.join(result.checksum_mismatches)}"
        return result

    try:
        loaded = _load_artifacts()
        result.feature_count = len(loaded.feat_names)
        result.feature_order_valid = loaded.feat_names == FEATURE_NAMES
        result.thresholds_valid = (
            "medium" in loaded.thresholds
            and "high" in loaded.thresholds
            and 0.0 < loaded.thresholds["medium"] <= loaded.thresholds["high"] < 1.0
        )
        result.peer_ref_valid = (
            loaded.peer_ref.ndim == 2
            and loaded.peer_ref.shape[1] == 12
            and loaded.edges.ndim == 1
        )
        if not result.feature_order_valid:
            result.error = "Loaded feat_names ordering does not match canonical 16-feature order."
            return result
        if not result.thresholds_valid:
            result.error = "Loaded thresholds are invalid."
            return result
        if not result.peer_ref_valid:
            result.error = "Loaded peer_ref structure is invalid."
            return result
    except Exception as exc:
        result.error = str(exc)
        return result

    result.ready = True
    return result


def get_model_readiness() -> dict[str, Any]:
    """Return lightweight readiness info suitable for /api/v1/health."""
    ready = is_bill_model_ready()
    return {
        "bill_model_ready": ready,
        "ml_model_version": settings.ml_model_version,
        "ml_feature_version": settings.ml_feature_version,
        "expected_monthly_inputs": 12,
        "expected_feature_count": len(FEATURE_NAMES),
    }
