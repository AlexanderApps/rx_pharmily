import React from "react";
import { Text, View } from "react-native";
import { useTheme } from "@/shared/hooks/use-theme";
import { Typography } from "@/shared/constants/typography";

interface PanelFieldProps {
  label: string;
  /** Strings and numbers are styled; anything else is rendered as given. */
  value: React.ReactNode;
}

/** One label/value row for side-panel bodies. */
export const PanelField: React.FC<PanelFieldProps> = ({ label, value }) => {
  const { colors } = useTheme();
  const plain = typeof value === "string" || typeof value === "number";
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ ...Typography.label, color: colors.textSecondary }}>{label}</Text>
      {plain ? (
        <Text style={{ ...Typography.body, color: colors.text }}>{value}</Text>
      ) : (
        <View>{value}</View>
      )}
    </View>
  );
};

export default PanelField;
