from app.ai_analysis import report_prompts
from app.ai_analysis.service import ANALYSIS_SYSTEM_PROMPT, _build_system_prompt

REPORT_CODES = ["B01a-DNN", "B02-DNN", "B03-DNN", "F01-DNN", "ratios"]


def test_registry_has_all_tabs():
    for code in REPORT_CODES:
        rp = report_prompts.get_report_prompt(code)
        assert rp is not None
        assert rp.persona.strip()
        assert len(rp.suggestions) >= 3


def test_get_report_prompt_unknown_returns_none():
    assert report_prompts.get_report_prompt("nope") is None
    assert report_prompts.get_report_prompt(None) is None


def test_build_prompt_appends_persona_and_enables_tools():
    ctx = {"report": "financial_statements", "report_code": "B02-DNN"}
    system, tools_enabled = _build_system_prompt("phân tích báo cáo này", ctx)
    assert tools_enabled is True
    assert "KẾT QUẢ HOẠT ĐỘNG KINH DOANH" in system  # B02 persona marker
    assert ANALYSIS_SYSTEM_PROMPT[:20] in system  # base analysis prompt retained


def test_build_prompt_help_request_skips_persona():
    ctx = {"report": "financial_statements", "report_code": "B02-DNN"}
    system, tools_enabled = _build_system_prompt("hướng dẫn cách dùng màn hình này", ctx)
    assert tools_enabled is False
    assert "KẾT QUẢ HOẠT ĐỘNG KINH DOANH" not in system


def test_build_prompt_unknown_report_code_no_persona():
    ctx = {"report": "financial_statements", "report_code": "XXX"}
    system, tools_enabled = _build_system_prompt("phân tích", ctx)
    assert tools_enabled is True
    assert "KẾT QUẢ HOẠT ĐỘNG KINH DOANH" not in system
    assert "TÌNH HÌNH TÀI CHÍNH" not in system
