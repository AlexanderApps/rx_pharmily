import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useId, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { useTheme } from "@/shared/theme/use-theme";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "./button";
import { Field, type FieldText } from "./field";
import { Icon } from "./icon";
import { Text } from "./text";
import { usePress } from "./use-press";

interface PhotoFieldProps extends FieldText {
  /** The address of the photo, once it is stored. */
  value: string | null;
  onChange: (url: string | null) => void;
  /** Stores the chosen photo and gives its address. */
  upload: (uri: string, fileName: string) => Promise<string>;
  /** "Add a photo of the pack" */
  prompt: string;
}

/** One photo from the phone's library or the computer. It is stored as soon as it is chosen. */
export function PhotoField({ value, onChange, upload, prompt, ...text }: PhotoFieldProps) {
  const { colors } = useTheme();
  const messageId = useId();
  const [isUploading, setIsUploading] = useState(false);

  const choose = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
    const photo = result.assets?.[0];
    if (result.canceled || !photo) return;
    setIsUploading(true);
    try {
      onChange(await upload(photo.uri, photo.fileName ?? "photo.jpg"));
    } catch (error) {
      toast.error(`Photo not added. ${toAppError(error).message}`);
    } finally {
      setIsUploading(false);
    }
  };
  const { press } = usePress(choose);

  return (
    <Field {...text} messageId={messageId}>
      {value ? (
        <View className="flex-row items-center gap-3">
          <View className="overflow-hidden rounded-[10px] bg-sunken">
            <Image source={value} style={{ width: 88, height: 88 }} contentFit="cover" alt="The photo you added" />
          </View>
          <View className="flex-row flex-wrap gap-2">
            <Button kind="outline" label="Change" busyLabel="Adding" isBusy={isUploading} onPress={choose} />
            <Button kind="plain" label="Remove" onPress={() => onChange(null)} />
          </View>
        </View>
      ) : (
        <Pressable
          role="button"
          aria-label={prompt}
          aria-busy={isUploading}
          disabled={isUploading}
          onPress={press}
          className="min-h-16 flex-row items-center justify-center gap-2 rounded-xl border border-dashed border-strong bg-card hover:bg-sunken active:bg-press web:md:min-h-[76px] web:md:rounded-lg web:md:bg-page"
        >
          {isUploading ? <ActivityIndicator size={18} color={colors.quiet} /> : <Icon name="camera-plus-outline" size={20} />}
          <Text kind="button" tone="quiet">
            {isUploading ? "Adding the photo" : prompt}
          </Text>
        </Pressable>
      )}
    </Field>
  );
}
