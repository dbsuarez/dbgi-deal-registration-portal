import { createContext, useEffect, useMemo, useState } from "react";
import type {
  GridColDef,
  GridColumnVisibilityModel,
  GridDensity,
  GridValidRowModel,
} from "@mui/x-data-grid";

// Text sizes for the portal's tables. The choice is remembered per person with the other grid settings.
export const TEXT_SIZES = [
  { key: "small", label: "Small", font: "0.8125rem", row: 42, header: 48 },
  { key: "medium", label: "Medium", font: "0.875rem", row: 52, header: 56 },
  { key: "large", label: "Large", font: "1rem", row: 60, header: 62 },
  {
    key: "xlarge",
    label: "Extra large",
    font: "1.125rem",
    row: 68,
    header: 68,
  },
] as const;
export type TextSizeKey = (typeof TEXT_SIZES)[number]["key"];

// The grid toolbar is built by the grid itself, so it reads the text size from here.
export const TextSizeContext = createContext<{
  textSize: TextSizeKey;
  setTextSize: (size: TextSizeKey) => void;
}>({ textSize: "medium", setTextSize: () => undefined });

function loadPreference(key: string) {
  if (typeof localStorage?.getItem !== "function") return {};
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
}

// Which columns show, their widths and order, the density and the text size, remembered per person in
// this browser under `key`. Spread `gridProps` on the DataGrid, wrap it in TextSizeContext.Provider with
// `textSizeContext`, and pass the page's columns through `arrange`.
export function useGridSettings(key: string) {
  const [visibility, setVisibility] = useState<GridColumnVisibilityModel>(
    () => loadPreference(key).visibility ?? {},
  );
  const [widths, setWidths] = useState<Record<string, number>>(
    () => loadPreference(key).widths ?? {},
  );
  const [order, setOrder] = useState<string[]>(
    () => loadPreference(key).order ?? [],
  );
  const [textSize, setTextSize] = useState<TextSizeKey>(() => {
    const saved = loadPreference(key).textSize;
    return TEXT_SIZES.some((size) => size.key === saved) ? saved : "medium";
  });
  const [density, setDensity] = useState<GridDensity>(() => {
    const saved = loadPreference(key).density;
    return saved === "compact" || saved === "comfortable" ? saved : "standard";
  });
  const spec =
    TEXT_SIZES.find((size) => size.key === textSize) ?? TEXT_SIZES[1];

  useEffect(() => {
    if (typeof localStorage?.setItem !== "function") return;
    localStorage.setItem(
      key,
      JSON.stringify({ visibility, widths, order, textSize, density }),
    );
  }, [density, key, order, textSize, visibility, widths]);

  const arrange = useMemo(
    () =>
      <Row extends GridValidRowModel>(columns: GridColDef<Row>[]) => {
        const positions = new Map(order.map((field, index) => [field, index]));
        return columns
          .map((column) => {
            const savedWidth = widths[column.field];
            return {
              ...column,
              width: savedWidth ?? column.width,
              flex: savedWidth == null ? column.flex : undefined,
            };
          })
          .sort((left, right) => {
            const leftPosition = positions.get(left.field);
            const rightPosition = positions.get(right.field);
            if (leftPosition == null && rightPosition == null) return 0;
            if (leftPosition == null) return 1;
            if (rightPosition == null) return -1;
            return leftPosition - rightPosition;
          });
      },
    [order, widths],
  );

  return {
    arrange,
    textSize,
    spec,
    textSizeContext: { textSize, setTextSize },
    // Spread these on the DataGrid.
    gridProps: {
      columnVisibilityModel: visibility,
      onColumnVisibilityModelChange: setVisibility,
      onColumnWidthChange: ({
        colDef,
        width,
      }: {
        colDef: { field: string };
        width: number;
      }) => setWidths((current) => ({ ...current, [colDef.field]: width })),
      density,
      onDensityChange: setDensity,
      rowHeight: spec.row,
      columnHeaderHeight: spec.header,
    },
    // The columns as the grid currently has them, so a drag can be turned into a saved order.
    moveColumn: (
      columns: { field: string }[],
      oldIndex: number,
      targetIndex: number,
    ) =>
      setOrder((current) => {
        const fields = current.length
          ? [...current]
          : columns.map((column) => column.field);
        const [moved] = fields.splice(oldIndex, 1);
        fields.splice(targetIndex, 0, moved);
        return fields;
      }),
  };
}
