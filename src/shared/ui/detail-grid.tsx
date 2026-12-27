import { View } from "react-native";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import { DetailRows, type Detail } from "./detail-rows";
import { Text } from "./text";

/** Many short facts: two beside each other on a PC, each on a line of its own on a phone. */
export function DetailGrid({ details }: { details: Detail[] }) {
  return (
    <>
      <OnPhone>
        <DetailRows details={details} />
      </OnPhone>
      <OnLarge>
        <View className="-mt-1 grid grid-cols-2 gap-x-7">
          {details.map(({ label, value }) => (
            <View key={label} className="min-w-0 gap-0.5 border-b border-line py-[9px]">
              <Text kind="help" tone="faint">
                {label}
              </Text>
              {typeof value === "string" || value == null ? (
                <Text selectable tone={value ? "text" : "faint"} className={value ? "font-medium" : ""}>
                  {value || "Not given"}
                </Text>
              ) : (
                value
              )}
            </View>
          ))}
        </View>
      </OnLarge>
    </>
  );
}
