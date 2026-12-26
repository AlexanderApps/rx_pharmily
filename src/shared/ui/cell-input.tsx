import { useState } from "react";
import { TextInput } from "react-native";
import { useTheme } from "@/shared/theme/use-theme";
import { CELL_BOX, stepInTable } from "./cell-keys";
import { FieldBox, INPUT_CLASS } from "./field";
import { webProps } from "./web-props";

interface CellInputProps {
  /** The column and the row: "Unit price for Amoxicillin 500 mg caps". */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Where it is, so Enter and the arrow keys can go down the column. */
  row: number;
  column: string;
  placeholder?: string;
  /** Enter goes to this column of the next row instead of straight down. */
  enterTo?: string;
  hasError?: boolean;
  isNumber?: boolean;
}

/** One box in a table you type in. Tab goes across, Enter goes down. */
export function CellInput({ label, value, onChange, row, column, placeholder, enterTo, hasError, isNumber }: CellInputProps) {
  const { colors } = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  return (
    <FieldBox isFocused={isFocused} hasError={hasError} className={CELL_BOX}>
      <TextInput
        value={value}
        onChangeText={onChange}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        selectTextOnFocus={isNumber}
        inputMode={isNumber ? "decimal" : "text"}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        aria-label={label}
        className={`${INPUT_CLASS} ${isNumber ? "text-right tabular-nums" : ""}`}
        {...webProps({
          "aria-invalid": hasError ? true : undefined,
          dataSet: { cell: `${row}:${column}` },
          onKeyPress: (event) => {
            stepInTable(event, row, column, enterTo);
          },
        })}
      />
    </FieldBox>
  );
}
