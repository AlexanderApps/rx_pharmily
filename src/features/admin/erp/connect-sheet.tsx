import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { Button } from "@/shared/ui/button";
import { RadioCards } from "@/shared/ui/radio-cards";
import { SearchField } from "@/shared/ui/search-field";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import { useAct } from "../use-act";
import { connectErp, erpKeys, searchFacilities, type ErpFacility, type ErpRequest } from "./api";

interface ConnectSheetProps {
  request: ErpRequest;
  /** Facilities that have a connection. Each can have one. */
  connected: string[];
  onClose: () => void;
}

/** Which facility an ERPNext belongs to. */
export function ConnectSheet({ request: { id, email, suggested }, connected, onClose }: ConnectSheetProps) {
  const act = useAct();
  const [text, setText] = useState("");
  const search = useDebounced(text.trim(), 300);
  const { data = [], isPending } = useQuery({ queryKey: erpKeys.facilities(search), queryFn: ({ signal }) => searchFacilities(search, signal) });
  const canPick = (facilityId: string) => !connected.includes(facilityId);
  const [chosen, setChosen] = useState<{ id: string; name: string } | null>(suggested && canPick(suggested.id) ? suggested : null);

  // The one with the same email comes first, until they look for another.
  const shown: ErpFacility[] =
    suggested && !search ? [data.find((one) => one.id === suggested.id) ?? { ...suggested, place: "" }, ...data.filter((one) => one.id !== suggested.id)] : data;
  const connect = async () => {
    if (chosen && (await act(() => connectErp(id, chosen.id), `${chosen.name} is connected`))) onClose();
  };
  return (
    <Sheet
      title="Which facility is it?"
      note={`${email} can then read and change the prices of this facility, and nothing else.`}
      isOpen
      isWide
      isTall
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button isWide="phone" label={chosen ? `Connect ${chosen.name}` : "Connect"} busyLabel="Connecting" isDisabled={!chosen} onPress={connect} />
        </>
      }
    >
      <View className="gap-3 px-5 pb-1 pt-2">
        <SearchField label="Search facilities" value={text} onChange={setText} />
        {shown.length ? (
          <RadioCards
            label="Facility"
            value={chosen?.id ?? null}
            onChange={(facilityId) => {
              const facility = shown.find((one) => one.id === facilityId);
              if (facility && canPick(facilityId)) setChosen(facility);
            }}
            options={shown.map((one) => ({
              value: one.id,
              label: one.name,
              help: [one.place, one.id === suggested?.id ? "same email" : null, canPick(one.id) ? null : "has a connection already"].filter(Boolean).join(" · "),
            }))}
          />
        ) : (
          <Text tone="faint" className="py-3">
            {isPending ? "Looking…" : "No facility has this name. It has to be on RxPharmily first."}
          </Text>
        )}
      </View>
    </Sheet>
  );
}
