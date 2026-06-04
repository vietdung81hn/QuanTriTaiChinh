"""Tests for the config-audit prompt routing and the financial_config_audit tool."""
from __future__ import annotations

from unittest.mock import MagicMock

from app.ai_analysis import service, tools


# ── prompt routing ────────────────────────────────────────────────────────────

def test_is_config_audit_request_detects_markers():
    assert service._is_config_audit_request("Kiểm tra cấu hình chỉ tiêu năm 2026")
    assert service._is_config_audit_request("rà soát cấu hình tài khoản giúp tôi")
    assert not service._is_config_audit_request("tổng dòng tiền năm 2026")
    assert not service._is_config_audit_request("hướng dẫn sử dụng màn hình này")


def test_build_system_prompt_config_audit_enables_tools_and_rules():
    system, tools_enabled = service._build_system_prompt(
        "kiểm tra cấu hình chỉ tiêu", {"report": "financial", "year": 2026}
    )
    assert tools_enabled is True
    assert "financial_config_audit" in system
    assert "911" in system  # closing-entry rule present
    assert "2026" in system  # page context year carried in


def test_build_system_prompt_help_disables_tools():
    _system, tools_enabled = service._build_system_prompt("hướng dẫn cách dùng", None)
    assert tools_enabled is False


def test_build_system_prompt_analysis_is_default():
    system, tools_enabled = service._build_system_prompt("tổng dòng tiền năm 2026", None)
    assert tools_enabled is True
    assert "phân tích tài chính" in system.lower()


# ── tool ────────────────────────────────────────────────────────────────────

def test_financial_config_audit_returns_found_false_when_no_plan():
    db = MagicMock()
    db.scalar.return_value = None
    out = tools.execute_tool("financial_config_audit", None, db, None, {"year": 2026})
    assert out == {"year": 2026, "found": False}


def test_financial_config_audit_registered_with_object_schema():
    specs = {s.name: s for s in tools.get_tool_specs()}
    assert "financial_config_audit" in specs
    assert specs["financial_config_audit"].parameters["type"] == "object"
