import { Image } from "expo-image";
import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View, type GestureResponderEvent } from "react-native";
import { documentName, KYC_BUCKET, useDocuments, type KycPhoto } from "@/features/verification/api";
import { toAppError } from "@/lib/app-error";
import { usePrivateFile, type Owner } from "@/lib/private-files";
import { useLayout } from "@/shared/layout/use-layout";
import { useTheme } from "@/shared/theme/use-theme";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { formatShortDate } from "@/shared/utils/format-date";
import { documentTabs } from "./words";

/** The papers someone sent, one at a time and as large as the screen allows. */
export function DocumentStage({ owner }: { owner: Owner }) {
  const isPhone = useLayout() === "phone";
  const { data: documents, error, refetch } = useDocuments(owner);
  const [chosen, setChosen] = useState<string | null>(null);
  const index = Math.max(documents?.findIndex(({ id }) => id === chosen) ?? 0, 0);
  const shown = documents?.[index];

  const paper = !documents ? (
    error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <Loading />
  ) : shown ? (
    <Photo key={shown.id} document={shown} />
  ) : (
    <StateView icon="file-image-remove-outline" title="No documents" text="They sent nothing to look at." />
  );
  const tabs = documents?.length ? (
    <ViewTabs label="Documents" views={documentTabs(documents)} value={shown?.id ?? ""} onChange={setChosen} />
  ) : null;

  if (isPhone) {
    return (
      <View className="gap-3">
        {tabs}
        <View className="h-[300px] overflow-hidden rounded-2xl border border-line bg-sunken">{paper}</View>
      </View>
    );
  }
  return (
    <View className="flex-1">
      {tabs ? (
        <View className="flex-row items-center gap-3 border-b border-line px-4 py-2.5">
          <View className="min-w-0 flex-1">{tabs}</View>
          <Text kind="help" tone="faint" className="tabular-nums">
            {index + 1} of {documents?.length}
          </Text>
        </View>
      ) : null}
      <View className="min-h-0 flex-1 bg-page">{paper}</View>
    </View>
  );
}

function Loading() {
  const { colors } = useTheme();
  return (
    <View className="flex-1 items-center justify-center" role="progressbar" aria-label="Loading">
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

const LARGE = 2.5;

function Photo({ document }: { document: KycPhoto }) {
  const { data: url, isError, refetch } = usePrivateFile(KYC_BUCKET, document.place);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [isLarge, setIsLarge] = useState(false);
  const down = useRef<ScrollView>(null);
  const across = useRef<ScrollView>(null);
  const spot = useRef({ x: 0, y: 0 });
  const scale = isLarge ? LARGE : 1;
  const name = documentName(document.type);

  const press = ({ nativeEvent }: GestureResponderEvent) => {
    // A browser has its own names for the place that was pressed. A keyboard has none.
    const { offsetX, offsetY } = nativeEvent as unknown as { offsetX?: number; offsetY?: number };
    const x = offsetX ?? nativeEvent.locationX ?? size.width / 2;
    const y = offsetY ?? nativeEvent.locationY ?? 0;
    spot.current = { x: Math.max(x * LARGE - size.width / 2, 0), y: Math.max(y * LARGE - size.height / 2, 0) };
    setIsLarge(!isLarge);
  };
  // Goes to what was pressed, once the photo has its new size.
  const goToSpot = () => {
    if (!isLarge) return;
    across.current?.scrollTo({ x: spot.current.x, animated: false });
    down.current?.scrollTo({ y: spot.current.y, animated: false });
  };

  if (isError || !document.place) {
    return (
      <StateView
        icon="file-image-remove-outline"
        title="The photo didn't open"
        action={document.place ? { label: "Try again", kind: "outline", onPress: () => void refetch() } : undefined}
      />
    );
  }
  return (
    <View className="flex-1">
      <View className="min-h-0 flex-1" onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}>
        {url && size.width ? (
          // One that is made larger can be moved in both directions.
          <ScrollView ref={down} scrollEnabled={isLarge} onContentSizeChange={goToSpot}>
            <ScrollView ref={across} horizontal scrollEnabled={isLarge} onContentSizeChange={goToSpot}>
              <Pressable
                role="button"
                aria-label={isLarge ? `${name}. Make it smaller` : `${name}. Make it larger`}
                onPress={press}
                style={{ width: size.width * scale, height: size.height * scale, padding: 16 }}
                className={isLarge ? "cursor-zoom-out" : "cursor-zoom-in"}
              >
                <Image source={url} style={{ flex: 1 }} contentFit="contain" alt={name} />
              </Pressable>
            </ScrollView>
          </ScrollView>
        ) : (
          <Loading />
        )}
      </View>
      <Text kind="help" tone="faint" className="pb-2.5 text-center">
        Added {formatShortDate(document.addedAt)}. Press it to {isLarge ? "see all of it" : "read the small print"}.
      </Text>
    </View>
  );
}
