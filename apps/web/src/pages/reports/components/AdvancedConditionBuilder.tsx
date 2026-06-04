import type {
  AdvancedConditionGroup,
  AdvancedConditionLeaf,
  AdvancedConditionOperator,
  FilterDimensionOut,
  HandlerSpecOut,
} from "../reportTypes";

type Props = {
  handler: HandlerSpecOut;
  value: AdvancedConditionGroup;
  onChange: (value: AdvancedConditionGroup) => void;
};

const FIELD: React.CSSProperties = {
  display: "flex",
  gap: 8,
  alignItems: "center",
  flexWrap: "wrap",
  marginBottom: 8,
  fontSize: 12,
};

const SMALL_INPUT: React.CSSProperties = {
  height: 28,
  padding: "0 8px",
  border: "1px solid #cfd8e3",
  borderRadius: 4,
  fontSize: 12,
};

const BUTTON: React.CSSProperties = {
  height: 28,
  padding: "0 10px",
  border: "1px solid #d0dae4",
  borderRadius: 5,
  background: "#fff",
  color: "#344654",
  fontSize: 12,
  cursor: "pointer",
};

export function AdvancedConditionBuilder({ handler, value, onChange }: Props) {
  const conditions = value.conditions ?? [];

  function patch(patchValue: Partial<AdvancedConditionGroup>) {
    onChange({ ...value, ...patchValue });
  }

  function updateCondition(index: number, patchValue: Partial<AdvancedConditionLeaf>) {
    const next = [...conditions];
    next[index] = normalizeCondition({ ...next[index], ...patchValue }, handler.dimensions);
    patch({ conditions: next });
  }

  function addCondition() {
    const firstDimension = handler.dimensions[0];
    if (!firstDimension) return;
    patch({
      conditions: [
        ...conditions,
        normalizeCondition({ dimension: firstDimension.key, operator: defaultOperator(firstDimension), value: "" }, handler.dimensions),
      ],
    });
  }

  function removeCondition(index: number) {
    patch({ conditions: conditions.filter((_, i) => i !== index) });
  }

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={FIELD}>
        <span style={{ color: "#555", minWidth: 108 }}>Tổng hợp:</span>
        <select
          className="filter-select"
          style={{ height: 28, fontSize: 12, padding: "0 8px" }}
          value={value.aggregate}
          onChange={(e) => patch({ aggregate: e.target.value })}
        >
          {handler.aggregates.map((aggregate) => (
            <option key={aggregate} value={aggregate}>{aggregate}</option>
          ))}
        </select>
        <select
          className="filter-select"
          style={{ height: 28, fontSize: 12, padding: "0 8px" }}
          value={value.measure_column}
          onChange={(e) => patch({ measure_column: e.target.value })}
          disabled={value.aggregate === "COUNT"}
        >
          {(handler.measures ?? []).map((measure) => (
            <option key={measure.key} value={measure.key}>{measure.label}</option>
          ))}
        </select>
        <select
          className="filter-select"
          style={{ height: 28, fontSize: 12, padding: "0 8px" }}
          value={value.op}
          onChange={(e) => patch({ op: e.target.value as "AND" | "OR" })}
        >
          <option value="AND">Tất cả điều kiện</option>
          <option value="OR">Một trong các điều kiện</option>
        </select>
      </div>

      {conditions.map((condition, index) => {
        const dimension = handler.dimensions.find((d) => d.key === condition.dimension) ?? handler.dimensions[0];
        return (
          <div key={index} style={FIELD}>
            <span style={{ color: "#555", minWidth: 108 }}>Điều kiện {index + 1}:</span>
            <select
              className="filter-select"
              style={{ height: 28, fontSize: 12, padding: "0 8px" }}
              value={condition.dimension}
              onChange={(e) => updateCondition(index, { dimension: e.target.value })}
            >
              {handler.dimensions.map((dim) => (
                <option key={dim.key} value={dim.key}>{dim.label}</option>
              ))}
            </select>
            <select
              className="filter-select"
              style={{ height: 28, fontSize: 12, padding: "0 8px" }}
              value={condition.operator}
              onChange={(e) => updateCondition(index, { operator: e.target.value as AdvancedConditionOperator })}
            >
              {operatorOptions(dimension).map((operator) => (
                <option key={operator} value={operator}>{operatorLabel(operator)}</option>
              ))}
            </select>
            <input
              style={{ ...SMALL_INPUT, flex: 1, minWidth: 180 }}
              value={formatValue(condition.value)}
              onChange={(e) => updateCondition(index, { value: parseValue(condition.operator, e.target.value) })}
              placeholder={valuePlaceholder(condition.operator)}
            />
            <button type="button" style={{ ...BUTTON, color: "#b42318" }} onClick={() => removeCondition(index)}>
              Xóa
            </button>
          </div>
        );
      })}

      <div>
        <button type="button" style={BUTTON} onClick={addCondition} disabled={handler.dimensions.length === 0}>
          + Thêm điều kiện
        </button>
      </div>
    </div>
  );
}

export function defaultAdvancedCondition(handler: HandlerSpecOut): AdvancedConditionGroup {
  const aggregate = handler.aggregates[0] ?? "SUM";
  const measure = handler.measures?.[0]?.key ?? "";
  const dimension = handler.dimensions[0];
  return {
    op: "AND",
    aggregate,
    measure_column: measure,
    conditions: dimension
      ? [{ dimension: dimension.key, operator: defaultOperator(dimension), value: "" }]
      : [],
  };
}

function normalizeCondition(condition: AdvancedConditionLeaf, dimensions: FilterDimensionOut[]): AdvancedConditionLeaf {
  const dimension = dimensions.find((dim) => dim.key === condition.dimension) ?? dimensions[0];
  const operator = operatorOptions(dimension).includes(condition.operator)
    ? condition.operator
    : defaultOperator(dimension);
  return {
    dimension: dimension?.key ?? condition.dimension,
    operator,
    value: parseValue(operator, formatValue(condition.value)),
  };
}

function defaultOperator(dimension: FilterDimensionOut | undefined): AdvancedConditionOperator {
  return dimension?.like_allowed ? "like" : "eq";
}

function operatorOptions(dimension: FilterDimensionOut | undefined): AdvancedConditionOperator[] {
  const options: AdvancedConditionOperator[] = ["eq", "in", "between", "gte", "lte"];
  if (dimension?.like_allowed) return ["like", ...options];
  return options;
}

function parseValue(operator: AdvancedConditionOperator, value: string): string | string[] {
  if (operator === "in" || operator === "between") {
    return value.split(",").map((part) => part.trim()).filter(Boolean);
  }
  return value;
}

function formatValue(value: string | string[]): string {
  return Array.isArray(value) ? value.join(", ") : value;
}

function operatorLabel(operator: AdvancedConditionOperator): string {
  if (operator === "eq") return "=";
  if (operator === "like") return "Bắt đầu bằng";
  if (operator === "in") return "Trong danh sách";
  if (operator === "between") return "Từ - đến";
  if (operator === "gte") return ">=";
  return "<=";
}

function valuePlaceholder(operator: AdvancedConditionOperator): string {
  if (operator === "in") return "vd: 511, 515";
  if (operator === "between") return "vd: 2026-01-01, 2026-12-31";
  return "";
}
