import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.reports.models import ReportTemplate
from app.reports.seed import seed_report_templates


def _template_payload(version: int, title: str) -> dict:
    return {
        "key": "foundation-report",
        "name": title,
        "scope": "global",
        "required_permission": "reports.view",
        "version": version,
        "definition": {
            "datasets": [],
            "filters": [],
            "visuals": [],
            "layout": {"title": title},
        },
    }


def test_report_seed_loader_creates_and_updates_jsonb_templates(db_session: Session, tmp_path) -> None:
    template_path = tmp_path / "foundation-report.json"
    template_path.write_text(json.dumps(_template_payload(version=1, title="Foundation Report")), encoding="utf-8")

    assert seed_report_templates(db_session, tmp_path) == 1
    report = db_session.scalar(select(ReportTemplate).where(ReportTemplate.key == "foundation-report"))
    assert report is not None
    assert report.version == 1
    assert report.definition["layout"]["title"] == "Foundation Report"

    template_path.write_text(json.dumps(_template_payload(version=2, title="Updated Report")), encoding="utf-8")
    assert seed_report_templates(db_session, tmp_path) == 1
    db_session.flush()

    report = db_session.scalar(select(ReportTemplate).where(ReportTemplate.key == "foundation-report"))
    assert report is not None
    assert report.version == 2
    assert report.definition["layout"]["title"] == "Updated Report"


def test_report_seed_loader_can_opt_in_to_starter_templates(db_session: Session, tmp_path) -> None:
    starters_dir = tmp_path / "starters"
    starters_dir.mkdir()
    starter_path = starters_dir / "starter-report.json"
    starter_path.write_text(json.dumps(_template_payload(version=1, title="Starter Report")), encoding="utf-8")

    assert seed_report_templates(db_session, tmp_path) == 0
    assert db_session.scalar(select(ReportTemplate).where(ReportTemplate.key == "foundation-report")) is None

    assert seed_report_templates(db_session, tmp_path, include_starters=True) == 1
    report = db_session.scalar(select(ReportTemplate).where(ReportTemplate.key == "foundation-report"))
    assert report is not None
    assert report.definition["layout"]["title"] == "Starter Report"
