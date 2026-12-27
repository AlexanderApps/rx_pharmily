import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { toast } from "@/shared/hooks/use-toast";
import { useTheme } from "@/shared/theme/use-theme";
import { PersonRow } from "@/shared/ui/person-row";
import { SearchField } from "@/shared/ui/search-field";
import { Text } from "@/shared/ui/text";
import { chatKeys, fetchTeams, findPeople, openChat, openTeamChat } from "./api";
import { useChats } from "./use-chats";

const MIN_LETTERS = 2;
const MOST_CHATS = 5;

interface ChatPickerProps {
  /** With the conversations there are, before the people to start one with. */
  hasChats?: boolean;
  onPick: (chatId: string) => void;
}

/** Someone, or a team, to write to. It gives the conversation with them, a new one if there was none. */
export function ChatPicker({ hasChats = false, onPick }: ChatPickerProps) {
  const me = useMe();
  const { colors } = useTheme();
  const [typed, setTyped] = useState("");
  const [isOpening, setIsOpening] = useState(false);
  const wanted = typed.trim();
  const text = useDebounced(wanted, 300);
  const isLongEnough = wanted.length >= MIN_LETTERS;

  const { list } = useChats(hasChats ? text : "");
  const people = useQuery({
    queryKey: chatKeys.people(me.id, text),
    queryFn: ({ signal }) => findPeople(me.id, text, signal),
    enabled: text.length >= MIN_LETTERS,
    placeholderData: keepPreviousData,
  });
  const teams = useQuery({ queryKey: chatKeys.teams(me.id), queryFn: ({ signal }) => fetchTeams(me, signal) });

  const matches = (name: string) => name.toLowerCase().includes(wanted.toLowerCase());
  const chats = hasChats ? list.items.filter((chat) => matches(chat.name)).slice(0, MOST_CHATS) : [];
  const found = isLongEnough ? (people.data ?? []) : [];
  const shownTeams = (teams.data ?? []).filter((team) => matches(team.name));
  const isSearching = isLongEnough && (people.isFetching || text !== wanted);

  const open = async (start: () => Promise<string>) => {
    if (isOpening) return;
    setIsOpening(true);
    try {
      onPick(await start());
    } catch (error) {
      toast.error(`The chat didn't open. ${toAppError(error).message}`);
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <View className="gap-3 pb-4">
      <View className="px-4 web:md:px-5">
        <SearchField label="Search for someone" value={typed} onChange={setTyped} isAutoFocused />
      </View>
      {chats.length ? (
        <Group label="Your chats">
          {chats.map((chat) => (
            <PersonRow key={chat.id} {...chat} onPress={() => onPick(chat.id)} />
          ))}
        </Group>
      ) : null}
      {people.error && isLongEnough ? (
        <Text role="alert" tone="red" className="px-4 web:md:px-5">
          {toAppError(people.error).message}
        </Text>
      ) : found.length ? (
        <Group label="People">
          {found.map((person) => (
            <PersonRow
              key={person.id}
              name={person.name}
              note={person.profession}
              color={person.color}
              imageUrl={person.imageUrl}
              isVerified={person.isVerified}
              onPress={() => void open(() => openChat({ personId: person.id }))}
            />
          ))}
        </Group>
      ) : isSearching ? (
        <View className="items-center py-3">
          <ActivityIndicator color={colors.primary} aria-label="Searching" />
        </View>
      ) : (
        <Text tone="faint" className="px-4 web:md:px-5">
          {isLongEnough ? `Nobody here is called “${wanted}”.` : "Type someone's name to find them."}
        </Text>
      )}
      {shownTeams.length ? (
        <Group label="Your teams">
          {shownTeams.map((team) => (
            <PersonRow
              key={team.id}
              name={team.name}
              note={team.kind === "facility" ? "Everyone who works there" : "The people who run it"}
              onPress={() => void open(() => openTeamChat(team, me.id))}
            />
          ))}
        </Group>
      ) : null}
    </View>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View role="group" aria-label={label}>
      <Text kind="label" tone="quiet" role="heading" aria-level={3} className="px-4 pb-1 web:md:px-5">
        {label}
      </Text>
      <View className="web:md:px-1">{children}</View>
    </View>
  );
}
