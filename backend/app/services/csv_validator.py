import csv
import io
import math
from dataclasses import dataclass
from datetime import date as dt_date


ALLOWED_CSV_MIME_TYPES = frozenset({"text/csv", "text/plain"})


class CsvValidationError(Exception):
    """Structured validation error mapped to standardized ErrorResponse."""

    def __init__(self, code: str, message: str, details: dict | None = None, status_code: int = 422):
        super().__init__(message)
        self.code = code
        self.message = message
        self.details = details or {}
        self.status_code = status_code


@dataclass
class ValidatedSeries:
    dates: list[str]
    kwh_values: list[float | None]
    completeness_pct: float


def validate_csv_bytes(
    raw_bytes: bytes,
    filename: str | None,
    max_bytes: int,
    content_type: str | None = None,
) -> ValidatedSeries:
    """Validate uploaded daily electricity CSV (date, kwh) without coercing missing values to 0.0."""
    if filename and not filename.lower().endswith(".csv"):
        raise CsvValidationError(
            code="INVALID_FILE_TYPE",
            message="Only .csv files are supported.",
            details={"filename": filename},
        )

    if content_type is not None:
        mime_type = content_type.split(";", 1)[0].strip().lower()
        if mime_type and mime_type not in ALLOWED_CSV_MIME_TYPES:
            raise CsvValidationError(
                code="INVALID_MIME_TYPE",
                message="Uploaded file must have a text/csv or text/plain content type.",
                details={"content_type": mime_type},
            )

    if len(raw_bytes) > max_bytes:
        raise CsvValidationError(
            code="FILE_TOO_LARGE",
            message=f"CSV file exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.",
            details={"max_bytes": max_bytes, "received_bytes": len(raw_bytes)},
            status_code=400,
        )

    if not raw_bytes.strip():
        raise CsvValidationError(
            code="EMPTY_CSV_FILE",
            message="Uploaded CSV file is empty.",
        )

    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise CsvValidationError(
            code="INVALID_ENCODING",
            message="CSV file must be UTF-8 encoded text.",
        ) from exc

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise CsvValidationError(
            code="INVALID_CSV_SCHEMA",
            message="CSV must contain a header row with 'date' and 'kwh' columns.",
        )

    normalized_fields = {f.strip().lower(): f for f in reader.fieldnames if f is not None}
    missing_cols = [col for col in ("date", "kwh") if col not in normalized_fields]
    if missing_cols:
        raise CsvValidationError(
            code="INVALID_CSV_SCHEMA",
            message="CSV must contain 'date' and 'kwh' columns.",
            details={"missing_columns": missing_cols},
        )

    date_col = normalized_fields["date"]
    kwh_col = normalized_fields["kwh"]

    rows: list[tuple[str, float | None]] = []
    seen_dates: set[str] = set()
    duplicates: list[str] = []

    for idx, row in enumerate(reader, start=2):
        raw_date = (row.get(date_col) or "").strip()
        raw_kwh = (row.get(kwh_col) or "").strip()

        if not raw_date and not raw_kwh:
            continue

        try:
            parsed_date = dt_date.fromisoformat(raw_date)
        except ValueError as exc:
            raise CsvValidationError(
                code="INVALID_DATE_FORMAT",
                message=f"Invalid ISO-8601 date at row {idx}: '{raw_date}'. Expected YYYY-MM-DD.",
                details={"row": idx, "value": raw_date},
            ) from exc

        iso_date = parsed_date.isoformat()
        if iso_date in seen_dates:
            duplicates.append(iso_date)
        seen_dates.add(iso_date)

        if raw_kwh == "" or raw_kwh.lower() in {"nan", "null", "na", "none"}:
            kwh_val: float | None = None
        else:
            try:
                num = float(raw_kwh)
            except ValueError as exc:
                raise CsvValidationError(
                    code="INVALID_KWH_VALUE",
                    message=f"Non-numeric kWh value at row {idx}: '{raw_kwh}'.",
                    details={"row": idx, "value": raw_kwh},
                ) from exc

            if not math.isfinite(num) or num < 0.0:
                raise CsvValidationError(
                    code="NEGATIVE_OR_INVALID_KWH",
                    message=f"kWh value must be a finite non-negative number at row {idx}.",
                    details={"row": idx, "value": raw_kwh},
                )
            kwh_val = num

        rows.append((iso_date, kwh_val))

    if duplicates:
        raise CsvValidationError(
            code="DUPLICATE_DATES",
            message="CSV contains duplicate date entries.",
            details={"duplicate_dates": sorted(set(duplicates))[:10]},
        )

    if not rows:
        raise CsvValidationError(
            code="EMPTY_DATA_ROWS",
            message="CSV contains headers but no daily consumption rows.",
        )

    rows.sort(key=lambda item: item[0])
    dates = [r[0] for r in rows]
    kwh_values = [r[1] for r in rows]
    present = sum(1 for v in kwh_values if v is not None)
    completeness_pct = round((present / len(kwh_values)) * 100.0, 1)

    return ValidatedSeries(
        dates=dates,
        kwh_values=kwh_values,
        completeness_pct=completeness_pct,
    )
