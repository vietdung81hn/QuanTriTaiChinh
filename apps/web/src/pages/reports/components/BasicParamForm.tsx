import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";

import type { AccountInfo, ExpenseItemInfo } from "../../../types/financial";
import { fetchExpenseItemTree, searchAccounts } from "../../financial/api";
import type { ParamSpecOut } from "../reportTypes";

type Props = {
  paramSpecs: ParamSpecOut[];
  params: Record<string, string>;
  tenantId?: string;
  onChange: (key: string, value: string) => void;
};

const FIELD_STYLE: React.CSSProperties = {
  display: "flex",
  gap: 8,
  alignItems: "center",
  marginBottom: 6,
  fontSize: 12,
};

const LABEL_STYLE: React.CSSProperties = {
  color: "#555",
  minWidth: 116,
};

const INPUT_STYLE: React.CSSProperties = {
  flex: 1,
  padding: "2px 6px",
  fontSize: 12,
  border: "1px solid #cfd8e3",
  borderRadius: 4,
};

export function BasicParamForm({ paramSpecs, params, tenantId, onChange }: Props) {
  const [accountSearch, setAccountSearch] = useState<Record<string, string>>({});
  const [accountResults, setAccountResults] = useState<Record<string, AccountInfo[]>>({});
  const [searchingKey, setSearchingKey] = useState<string | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const needsExpenseTree = paramSpecs.some((ps) => ps.type === "object_ref");
  const [expenseTree, setExpenseTree] = useState<ExpenseItemInfo[]>([]);
  const expenseFlat = flattenExpenseTree(expenseTree);

  useEffect(() => {
    if (!needsExpenseTree) return;
    let cancelled = false;
    fetchExpenseItemTree(tenantId)
      .then((items) => { if (!cancelled) setExpenseTree(items); })
      .catch(() => { if (!cancelled) setExpenseTree([]); });
    return () => { cancelled = true; };
  }, [needsExpenseTree, tenantId]);

  function setAccountQuery(paramKey: string, query: string) {
    setAccountSearch((prev) => ({ ...prev, [paramKey]: query }));
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (!query.trim()) {
      setAccountResults((prev) => ({ ...prev, [paramKey]: [] }));
      return;
    }

    searchTimer.current = setTimeout(async () => {
      setSearchingKey(paramKey);
      try {
        const results = await searchAccounts(query.trim(), tenantId);
        setAccountResults((prev) => ({ ...prev, [paramKey]: results }));
      } catch {
        setAccountResults((prev) => ({ ...prev, [paramKey]: [] }));
      } finally {
        setSearchingKey(null);
      }
    }, 300);
  }

  function chooseAccount(paramKey: string, accountNumber: string) {
    onChange(paramKey, accountNumber);
    setAccountSearch((prev) => ({ ...prev, [paramKey]: "" }));
    setAccountResults((prev) => ({ ...prev, [paramKey]: [] }));
  }

  return (
    <>
      {paramSpecs.map((ps) => (
        <label key={ps.key} style={FIELD_STYLE}>
          <span style={LABEL_STYLE}>
            {ps.label}{ps.required ? " *" : ""}:
          </span>
          <ParamControl
            spec={ps}
            value={String(params[ps.key] ?? ps.default ?? "")}
            accountSearch={accountSearch[ps.key] ?? ""}
            accountResults={accountResults[ps.key] ?? []}
            expenseItems={expenseFlat}
            searching={searchingKey === ps.key}
            onChange={(value) => onChange(ps.key, value)}
            onAccountQuery={(query) => setAccountQuery(ps.key, query)}
            onChooseAccount={(accountNumber) => chooseAccount(ps.key, accountNumber)}
          />
        </label>
      ))}
    </>
  );
}

type ParamControlProps = {
  spec: ParamSpecOut;
  value: string;
  accountSearch: string;
  accountResults: AccountInfo[];
  expenseItems: ExpenseFlatItem[];
  searching: boolean;
  onChange: (value: string) => void;
  onAccountQuery: (query: string) => void;
  onChooseAccount: (accountNumber: string) => void;
};

function ParamControl({
  spec,
  value,
  accountSearch,
  accountResults,
  expenseItems,
  searching,
  onChange,
  onAccountQuery,
  onChooseAccount,
}: ParamControlProps) {
  if (spec.enum_values.length > 0 || spec.type === "enum") {
    return (
      <select className="filter-select" style={{ fontSize: 12, padding: "2px 8px" }} value={value} onChange={(e) => onChange(e.target.value)}>
        {!spec.required && <option value="">-</option>}
        {spec.enum_values.map((v) => <option key={v} value={v}>{enumLabel(spec.key, v)}</option>)}
      </select>
    );
  }

  if (spec.type === "bool") {
    return (
      <input
        type="checkbox"
        checked={value === "true" || value === "1"}
        onChange={(e) => onChange(e.target.checked ? "true" : "false")}
      />
    );
  }

  if (spec.type === "object_ref") {
    return (
      <select className="filter-select" style={{ flex: 1, fontSize: 12, padding: "2px 8px" }} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">- Không lọc -</option>
        {expenseItems.map((item) => (
          <option key={item.node.id} value={item.node.id}>
            {"  ".repeat(item.depth)}{item.node.code} - {item.node.name}
          </option>
        ))}
      </select>
    );
  }

  if (spec.type === "account_pattern") {
    return (
      <span style={{ position: "relative", display: "flex", gap: 6, flex: 1 }}>
        <input
          style={INPUT_STYLE}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Mã TK, ví dụ 511"
        />
        <input
          style={{ ...INPUT_STYLE, maxWidth: 260 }}
          value={accountSearch}
          onChange={(e) => onAccountQuery(e.target.value)}
          placeholder="Tìm tài khoản..."
        />
        {searching && <span style={{ color: "#697586", fontSize: 12, alignSelf: "center" }}>Đang tìm...</span>}
        {accountResults.length > 0 && (
          <span
            style={{
              position: "absolute",
              top: 32,
              right: 0,
              zIndex: 20,
              width: 320,
              maxHeight: 220,
              overflow: "auto",
              border: "1px solid #d0dae4",
              borderRadius: 6,
              background: "#fff",
              boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)",
            }}
          >
            {accountResults.map((account) => (
              <button
                key={account.account_number}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChooseAccount(account.account_number);
                }}
                style={{
                  display: "flex",
                  width: "100%",
                  gap: 8,
                  alignItems: "center",
                  border: 0,
                  borderBottom: "1px solid #eef2f6",
                  background: "#fff",
                  padding: "7px 9px",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <strong style={{ minWidth: 58, color: "#126c57" }}>{account.account_number}</strong>
                <span style={{ flex: 1, color: "#344654" }}>{account.account_name}</span>
                <Plus size={12} />
              </button>
            ))}
          </span>
        )}
      </span>
    );
  }

  return (
    <input
      type={spec.type === "int" ? "number" : "text"}
      style={INPUT_STYLE}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function enumLabel(key: string, value: string): string {
  if (key === "side") {
    if (value === "credit") return "Phát sinh Có";
    if (value === "debit") return "Phát sinh Nợ";
    if (value === "net") return "Thuần (Nợ-Có)";
  }
  if (key === "sign") {
    if (value === "1") return "Cộng (+)";
    if (value === "-1") return "Trừ (-)";
  }
  return value;
}

type ExpenseFlatItem = { node: ExpenseItemInfo; depth: number };

function flattenExpenseTree(items: ExpenseItemInfo[]): ExpenseFlatItem[] {
  if (items.length === 0) return [];
  const byParent = new Map<string | null, ExpenseItemInfo[]>();
  for (const item of items) {
    const key = item.parent_id ?? null;
    const list = byParent.get(key) ?? [];
    list.push(item);
    byParent.set(key, list);
  }

  const seen = new Set<string>();
  const out: ExpenseFlatItem[] = [];
  const walk = (parentId: string | null, depth: number) => {
    const children = byParent.get(parentId) ?? [];
    for (const node of children) {
      if (seen.has(node.id)) continue;
      seen.add(node.id);
      out.push({ node, depth });
      walk(node.id, depth + 1);
    }
  };

  walk(null, 0);
  for (const item of items) {
    if (!seen.has(item.id)) out.push({ node: item, depth: 0 });
  }
  return out;
}
