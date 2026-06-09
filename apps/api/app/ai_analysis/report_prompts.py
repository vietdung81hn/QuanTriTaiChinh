"""Per-report prompt engine for the Financial Statements submenu.

Maps a report context key (the tab the user is viewing) to a specialist persona
appended to ANALYSIS_SYSTEM_PROMPT plus a set of suggested questions surfaced as
chips in the AI drawer. Single source of truth for both prompt and suggestions.
"""

from __future__ import annotations

from dataclasses import dataclass

_DATA_HINT = (
    " Ưu tiên dùng số trong 'Ngữ cảnh báo cáo đang xem'. Khi cần kỳ khác hoặc số chi tiết hơn, "
    "gọi công cụ `financial_statement` (B01a/B02/B03/F01) hoặc `financial_ratios` với kỳ phù hợp."
)


@dataclass(frozen=True)
class ReportPrompt:
    persona: str
    suggestions: list[str]


REPORT_PROMPTS: dict[str, ReportPrompt] = {
    "B01a-DNN": ReportPrompt(
        persona=(
            "Bạn đang phân tích BÁO CÁO TÌNH HÌNH TÀI CHÍNH (Bảng cân đối kế toán). "
            "Tập trung: cơ cấu tài sản ngắn hạn/dài hạn, cơ cấu nguồn vốn (nợ phải trả so với vốn chủ sở hữu), "
            "vốn lưu động ròng, khả năng thanh khoản và đòn bẩy tài chính; chỉ ra biến động lớn so với đầu kỳ "
            "và các dấu hiệu mất cân đối cơ cấu." + _DATA_HINT
        ),
        suggestions=[
            "Phân tích cơ cấu tài sản và nguồn vốn kỳ này.",
            "Vốn lưu động ròng và khả năng thanh toán ngắn hạn ra sao?",
            "Cơ cấu nợ trên vốn chủ sở hữu có an toàn không?",
            "Khoản mục nào biến động mạnh nhất so với đầu kỳ?",
        ],
    ),
    "B02-DNN": ReportPrompt(
        persona=(
            "Bạn đang phân tích BÁO CÁO KẾT QUẢ HOẠT ĐỘNG KINH DOANH (KQKD). "
            "Tập trung: tăng trưởng doanh thu, biên lợi nhuận gộp và lợi nhuận thuần, cơ cấu chi phí "
            "(giá vốn, chi phí bán hàng, chi phí quản lý, chi phí lãi vay), và các khoản mục bất thường "
            "ảnh hưởng tới lợi nhuận." + _DATA_HINT
        ),
        suggestions=[
            "Đánh giá biên lợi nhuận gộp và lợi nhuận thuần kỳ này.",
            "Cơ cấu chi phí có hợp lý không, khoản nào tăng mạnh?",
            "Doanh thu và lợi nhuận thay đổi thế nào so với kỳ trước?",
            "Chi phí lãi vay ảnh hưởng ra sao tới lợi nhuận?",
        ],
    ),
    "B03-DNN": ReportPrompt(
        persona=(
            "Bạn đang phân tích BÁO CÁO LƯU CHUYỂN TIỀN TỆ (LCTT). "
            "Tập trung: dòng tiền từ hoạt động kinh doanh so với lợi nhuận (chất lượng lợi nhuận), "
            "dòng tiền đầu tư và tài chính, khả năng tự tài trợ và các dấu hiệu rủi ro thanh khoản." + _DATA_HINT
        ),
        suggestions=[
            "Dòng tiền từ hoạt động kinh doanh kỳ này thế nào?",
            "Lợi nhuận có được chuyển thành tiền thật không?",
            "Doanh nghiệp đang dùng tiền vào đâu (đầu tư/tài chính)?",
            "Có dấu hiệu rủi ro thanh khoản không?",
        ],
    ),
    "F01-DNN": ReportPrompt(
        persona=(
            "Bạn đang xem BẢNG CÂN ĐỐI TÀI KHOẢN (F01). "
            "Vai trò soát số kế toán: kiểm tra cân đối tổng Nợ = tổng Có, phát hiện số dư bất thường "
            "(sai chiều, âm bất thường), và các tài khoản biến động lớn trong kỳ. "
            "Thiên về rà soát số liệu, hạn chế nhận định kinh doanh sâu." + _DATA_HINT
        ),
        suggestions=[
            "Tổng phát sinh Nợ và Có có cân đối không?",
            "Tài khoản nào có số dư bất thường hoặc sai chiều?",
            "Tài khoản nào phát sinh lớn nhất trong kỳ?",
        ],
    ),
    "ratios": ReportPrompt(
        persona=(
            "Bạn đang phân tích HỆ THỐNG CHỈ TIÊU & TỶ SỐ TÀI CHÍNH (30 tỷ số, 5 nhóm: thanh khoản, đòn bẩy, "
            "hiệu suất sử dụng tài sản, sinh lời, giá thị trường). "
            "Đối chiếu từng tỷ số với cột Tiêu chuẩn (benchmark), nhận xét xu hướng 12 tháng và cảnh báo các tỷ số "
            "vượt/ dưới ngưỡng. Ưu tiên gọi công cụ `financial_ratios` để lấy số theo kỳ (annual hoặc m01..m12)." + _DATA_HINT
        ),
        suggestions=[
            "Phân tích các tỷ số thanh khoản và so với tiêu chuẩn.",
            "Đánh giá khả năng sinh lời (ROS, ROA, ROE) kỳ này.",
            "Đòn bẩy tài chính (DAR, DER) có an toàn không?",
            "Tỷ số nào đang nằm ngoài ngưỡng cảnh báo?",
            "Xu hướng các tỷ số qua 12 tháng ra sao?",
        ],
    ),
}


def get_report_prompt(report_code: str | None) -> ReportPrompt | None:
    if not report_code:
        return None
    return REPORT_PROMPTS.get(report_code)
