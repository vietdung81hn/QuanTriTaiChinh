import { formatVND } from "../utils";

type Props = { totalBalance: string | undefined; loading: boolean };

export function FundBalanceHero({ totalBalance, loading }: Props) {
  return (
    <div className="fund-hero">
      <div className="fund-hero-label">TỔNG SỐ DƯ CUỐI KỲ</div>
      {loading ? (
        <div className="skeleton-line wide" />
      ) : (
        <div className="fund-hero-amount">{formatVND(totalBalance ?? "0")}</div>
      )}
      <div className="fund-hero-sub">Số dư quỹ hiện tại</div>
    </div>
  );
}
