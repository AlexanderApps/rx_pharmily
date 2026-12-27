import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { DateField } from "@/shared/ui/date-field";
import { useAct } from "../use-act";
import { planAdvice } from "./api";

interface PlanTalkProps {
  requestId: string;
  firstName: string;
  meetsAt: string | null;
}

/** When they talk. Picking a day and a time says nothing yet: the button does. Give it the request as its key. */
export function PlanTalk({ requestId, firstName, meetsAt }: PlanTalkProps) {
  const act = useAct();
  const [now] = useState(() => new Date());
  const [picked, setPicked] = useState<Date | null>(null);
  const [isAsked, setIsAsked] = useState(false);
  const saved = meetsAt ? new Date(meetsAt) : null;
  const isNew = !!picked && picked.getTime() !== saved?.getTime();
  const save = async () => {
    setIsAsked(true);
    if (!picked || picked.getTime() <= Date.now()) return;
    if (await act(() => planAdvice(requestId, picked), `${firstName} hears when you talk`)) setIsAsked(false);
  };
  return (
    <View className="gap-2.5">
      <DateField
        label="You talk on"
        value={picked ?? saved}
        onChange={(value) => {
          setPicked(value);
          setIsAsked(false);
        }}
        hasTime
        min={now}
        placeholder="Not planned yet"
        error={isAsked && isNew ? "Pick a time that is still to come." : undefined}
        help={isNew ? undefined : `${firstName} sees the date, and gets a notification.`}
      />
      {isNew ? <Button kind="tint" label={`Tell ${firstName}`} busyLabel="Saving" onPress={save} /> : null}
    </View>
  );
}
