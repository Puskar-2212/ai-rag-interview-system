from __future__ import annotations

from datetime import date, time

from email_validator import EmailNotValidError, validate_email

FIELDS = ("name", "email", "date", "time")


def merge_and_validate(
    current: dict[str, str], updates: dict[str, str | None], today: date | None = None
) -> tuple[dict[str, str], list[str]]:
    """Merge supplied values, dropping invalid values and reporting corrections."""
    draft = dict(current)
    invalid: list[str] = []
    for field, value in updates.items():
        if value is None:
            continue
        candidate = value.strip()
        valid = bool(candidate)
        if field == "name":
            valid = 2 <= len(candidate) <= 100
        elif field == "email":
            try:
                validate_email(candidate, check_deliverability=False)
            except EmailNotValidError:
                valid = False
        elif field == "date":
            try:
                parsed = date.fromisoformat(candidate)
                valid = parsed >= (today or date.today())
            except ValueError:
                valid = False
        elif field == "time":
            try:
                parsed_time = time.fromisoformat(candidate)
                valid = len(candidate) == 5 and parsed_time.strftime("%H:%M") == candidate
            except ValueError:
                valid = False
        else:
            continue
        if valid:
            draft[field] = candidate
        else:
            draft.pop(field, None)
            invalid.append(field)
    return draft, invalid


def missing_fields(draft: dict[str, str]) -> list[str]:
    """Return required booking fields that are absent."""
    return [field for field in FIELDS if not draft.get(field)]
