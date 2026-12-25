import React, { useMemo, useRef, useState } from "react";
import { View, Text, TouchableOpacity, FlatList, ScrollView } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { DONATION_CATEGORIES } from "@/features/donations/utils/donation-categories";
import BottomSheet from "@/shared/components/bottom-sheet";
import { BottomSheetModal } from "@gorhom/bottom-sheet";

interface CategoriesMultiSelectProps {
  selectedCategories: string[];
  onChange: (categories: string[]) => void;
  error?: string;
}

const CategoriesMultiSelect: React.FC<CategoriesMultiSelectProps> = ({
  selectedCategories,
  onChange,
  error,
}) => {
  const { colors } = useTheme();
  const filterModalRef = useRef<BottomSheetModal>(null);
  const [isOpen, setIsOpen] = useState(false);

  const snapPoints = useMemo(() => ["60%", "85%"], []);

  const toggleCategory = (category: string) => {
    if (selectedCategories.includes(category)) {
      onChange(selectedCategories.filter((selected) => selected !== category));
    } else {
      onChange([...selectedCategories, category]);
    }
  };

  const toggleBottomSheet = () => {
    if (isOpen) {
      filterModalRef.current?.dismiss();
    } else {
      filterModalRef.current?.present();
    }
  };

  const handleBottomSheetChange = (index: number) => {
    setIsOpen(index !== -1);
  };

  return (
    <View className="w-full">
      <TouchableOpacity
        className="flex-row items-center justify-between px-3 py-3 rounded-md border min-h-12"
        style={{
          backgroundColor: error ? colors.backgroundSecondary : colors.backgroundElement,
          borderColor: error ? colors.error : isOpen ? colors.backgroundElement : colors.border,
        }}
        onPress={toggleBottomSheet}
        activeOpacity={0.7}
      >
        {selectedCategories.length > 0 ? (
          <ScrollView
            horizontal
            scrollEnabled={false}
            contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 8, flex: 1 }}
            showsHorizontalScrollIndicator={false}
          >
            {selectedCategories.map((category) => (
              <View
                key={category}
                className="flex-row items-center px-2.5 py-1.5 rounded gap-1.5"
                style={{ backgroundColor: colors.backgroundSelected }}
              >
                <Text className="text-xs font-medium" style={{ color: colors.text }}>
                  {category}
                </Text>
                <TouchableOpacity
                  onPress={() => toggleCategory(category)}
                  className="p-0.5"
                >
                  <MaterialCommunityIcons
                    name="close"
                    size={14}
                    color={colors.text}
                  />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        ) : (
          <Text className="text-sm font-medium flex-1" style={{ color: colors.textSecondary }}>
            Select categories...
          </Text>
        )}
        <MaterialCommunityIcons
          name="chevron-down"
          size={22}
          color={error ? colors.error : colors.textSecondary}
          style={isOpen ? { marginLeft: 8, transform: [{ rotate: "180deg" }] } : { marginLeft: 8 }}
        />
      </TouchableOpacity>

      {error && (
        <Text className="text-xs mt-1.5 font-medium" style={{ color: colors.error }}>{error}</Text>
      )}

      <BottomSheet
        ref={filterModalRef}
        title="Select Categories"
        snapPoints={snapPoints}
        showHandle={true}
        cornerRadius={16}
        padding={20}
        enablePanDownToClose
        onChange={handleBottomSheetChange}
        backgroundColor={colors.backgroundSecondary}
      >
        <FlatList
          data={DONATION_CATEGORIES}
          keyExtractor={(item) => item}
          contentContainerStyle={{ paddingBottom: 24 }}
          renderItem={({ item }) => {
            const isChecked = selectedCategories.includes(item);
            return (
              <TouchableOpacity
                className="flex-row items-center justify-between px-4 py-3.5 border-b-[0.5px]"
                style={{
                  borderBottomColor: colors.border,
                  backgroundColor: isChecked ? colors.backgroundElement : "transparent",
                }}
                onPress={() => toggleCategory(item)}
                activeOpacity={0.6}
              >
                <Text
                  className="text-sm flex-1"
                  style={{ color: colors.text, fontWeight: isChecked ? "600" : "500" }}
                >
                  {item}
                </Text>
                {/* Checkbox moved to the right side 👇 */}
                <View
                  className="w-5 h-5 rounded justify-center items-center ml-3 border-[1.5px]"
                  style={[
                    { borderColor: colors.border },
                    isChecked && { backgroundColor: colors.text, borderColor: colors.text },
                  ]}
                >
                  {isChecked && (
                    <MaterialCommunityIcons
                      name="check"
                      size={14}
                      color={colors.backgroundSecondary}
                    />
                  )}
                </View>
              </TouchableOpacity>
            );
          }}
        />

        {selectedCategories.length > 0 && (
          <View
            className="pt-4 pb-2 items-center border-t-[0.5px]"
            style={{ borderTopColor: colors.border }}
          >
            <Text
              className="text-sm font-medium"
              style={{ color: colors.textSecondary }}
            >
              {selectedCategories.length} selected
            </Text>
          </View>
        )}
      </BottomSheet>
    </View>
  );
};

export default CategoriesMultiSelect;

