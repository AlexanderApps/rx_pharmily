import { View } from "react-native";

const Bar = ({ className }: { className: string }) => <View className={`rounded bg-press ${className}`} />;

// Different lengths, so it reads as text and not as a table.
const TITLES = ["w-[78%]", "w-[64%]", "w-[71%]", "w-[58%]"];

interface SkeletonProps {
  count?: number;
  /** Cards with an app's square, as on the phone's Home. */
  hasTile?: boolean;
}

/** Grey shapes where the rows will be, so the page doesn't jump when they arrive. */
export function RowsSkeleton({ count = 6, hasTile = false }: SkeletonProps) {
  return (
    <View role="progressbar" aria-label="Loading" accessible className="gap-2.5 web:md:gap-0">
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          className="flex-row gap-3 rounded-2xl border border-line bg-card p-3.5 web:md:rounded-none web:md:border-0 web:md:border-b web:md:px-4 web:md:py-[13px]"
        >
          {hasTile ? <Bar className="h-11 w-11 rounded-xl" /> : null}
          <View className="flex-1 gap-[9px] py-0.5">
            {hasTile ? null : (
              <View className="flex-row justify-between">
                <Bar className="h-2.5 w-16" />
                <Bar className="h-2.5 w-11" />
              </View>
            )}
            <Bar className={`h-3 ${TITLES[index % TITLES.length]}`} />
            <Bar className="h-2.5 w-[52%]" />
          </View>
        </View>
      ))}
    </View>
  );
}

/** For one record: a title, then lines. */
export function RecordSkeleton() {
  return (
    <View role="progressbar" aria-label="Loading" accessible className="gap-3 p-4 web:md:p-6">
      <Bar className="h-2.5 w-40" />
      <Bar className="h-5 w-[60%]" />
      <Bar className="mt-3 h-40 w-full rounded-xl" />
      <Bar className="h-3 w-[80%]" />
      <Bar className="h-3 w-[66%]" />
    </View>
  );
}
