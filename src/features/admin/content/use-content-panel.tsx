import { useState } from "react";
import { View } from "react-native";
import { MediaView } from "@/features/media/media-view";
import { isGone, toAppError } from "@/lib/app-error";
import type { PanelView } from "@/shared/layout/browse-and-panel";
import type { PageAction } from "@/shared/layout/page-info";
import { Banner } from "@/shared/ui/banner";
import { DetailRows } from "@/shared/ui/detail-rows";
import { IconButton } from "@/shared/ui/icon-button";
import { Section } from "@/shared/ui/section";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { whenInText } from "@/shared/utils/format-date";
import { PressedName } from "../pressed-name";
import { ReasonSheet } from "../reason-sheet";
import { useAct } from "../use-act";
import { contentPage, KINDS, moderate, moderateReply, SHOWN_WORDS, useContentCase, type ContentReply, type ContentType } from "./api";

const DID = { hidden: "Hidden by", removed: "Removed by", restored: "Shown again by" } as const;

/** One post or listing, and whether others see it. */
export function useContentPanel(type: ContentType, id: string | undefined): PanelView | null {
  const act = useAct();
  const { data: found, error, refetch } = useContentCase(type, id);
  const [removing, setRemoving] = useState<string | null>(null);
  if (!id) return null;
  const { one, replies: kind } = KINDS[type];
  if (!found) {
    const problem = error && toAppError(error);
    return {
      id,
      code: one,
      title: one,
      actions: [],
      body: !problem ? (
        <RecordSkeleton />
      ) : isGone(error) ? (
        <StateView icon="file-search-outline" title="This isn’t here any more" text="Whoever posted it deleted it." />
      ) : (
        <ErrorView error={problem} onRetry={() => void refetch()} />
      ),
    };
  }

  const { title, text, from, person, personId, shown, reason, createdAt, media, replies, commentCount, last, otherCount } = found;
  const isPost = type === "post";
  const show = () => act(() => moderate(type, id, "show"), "Everyone sees it again");
  const actions: PageAction[] =
    shown === "removed"
      ? [{ label: "Show again", icon: "eye-outline", kind: "main", busyLabel: "Saving", onPress: show }]
      : [
          { label: "Remove", icon: "trash-can-outline", kind: "danger", onPress: () => setRemoving(id) },
          ...(shown === "hidden"
            ? [{ label: "Show again", icon: "eye-outline", kind: "main", busyLabel: "Saving", onPress: show } as const]
            : isPost
              ? [{ label: "Hide", icon: "eye-off-outline", kind: "outline", onPhone: "bar", busyLabel: "Saving", onPress: () => act(() => moderate(type, id, "hide"), "Nobody else sees it now") } as const]
              : []),
        ];
  const why = reason ?? (last?.action === "removed" ? last.reason : null);
  return {
    id,
    code: one,
    title: isPost ? person : title,
    when: whenInText(createdAt).replace(/^./, (letter) => letter.toUpperCase()),
    actions,
    body: (
      <>
        <Tag {...SHOWN_WORDS[shown]} />
        {text ? (
          <Text selectable>{text}</Text>
        ) : (
          <Text tone="faint">{isPost ? "Photos only." : "Nothing more was written with it."}</Text>
        )}
        <MediaView key={id} media={media} title={title} />
        <DetailRows
          details={[
            { label: isPost ? "From" : "Posted by", value: <PressedName id={personId} name={person} /> },
            ...(isPost ? [] : [{ label: "For", value: from }]),
            ...(last ? [{ label: DID[last.action], value: `${last.by}, ${whenInText(last.at)}` }] : []),
            ...(isPost ? [{ label: "Comments", value: String(commentCount) }] : []),
            { label: isPost ? "Other posts" : "Others like this", value: String(otherCount) },
          ]}
        />
        {shown === "removed" ? <Banner tone="red" icon="message-text-outline" title="What they read." text={why ?? "No reason was given."} /> : null}
        {replies.length ? (
          <Section title={kind.title}>
            {replies.map((reply) => (
              <ReplyLine key={reply.id} reply={reply} type={type} />
            ))}
          </Section>
        ) : null}
        {shown === "removed" ? null : (
          <View className="flex-row">
            <TextLink label={isPost ? "Open the post" : `Open ${title}`} href={contentPage(found)} />
          </View>
        )}
        <Text kind="help" tone="faint">
          {isPost ? "Hiding is for while you look into it. Removing takes it away, and they read your reason." : "Removing takes it away for everyone else, and they read your reason. You can show it again."}
        </Text>
        {removing === id ? (
          <ReasonSheet
            title={`Remove this ${one === "RxRFQ" || one.startsWith("Medi") ? one : one.toLowerCase()}?`}
            note={`${person} gets a notification and reads why.`}
            button="Remove"
            save={(typed) => moderate(type, id, "remove", typed)}
            said="Nobody else sees it any more"
            onClose={() => setRemoving(null)}
          />
        ) : null}
      </>
    ),
  };
}

/** A comment is hidden at a tap. The rest is taken down with a reason, which its sender reads. */
function ReplyLine({ reply: { id, name, text, shown, isChosen }, type }: { reply: ContentReply; type: ContentType }) {
  const act = useAct();
  const [isRemoving, setIsRemoving] = useState(false);
  const { type: replyType, one } = KINDS[type].replies;
  const isShown = shown === "shown";
  const what = `the ${one} by ${name}`;
  const change = () => {
    if (replyType === "comment") {
      return act(() => moderate("comment", id, isShown ? "hide" : "show"), isShown ? "The comment is hidden" : "Everyone sees the comment again");
    }
    return isShown ? setIsRemoving(true) : act(() => moderateReply(replyType, id, false), `The ${one} is shown again`);
  };
  return (
    <View className="flex-row items-start gap-2">
      <Text className="min-w-0 flex-1 py-1" tone={isShown ? "quiet" : "faint"}>
        <Text className="font-semibold" tone={isShown ? "text" : "faint"}>
          {name}
        </Text>{" "}
        {text}
        {isShown ? null : ` (${SHOWN_WORDS[shown].label.toLowerCase()})`}
      </Text>
      {isChosen && isShown ? null : (
        <IconButton
          icon={!isShown ? "eye-outline" : replyType === "comment" ? "eye-off-outline" : "trash-can-outline"}
          label={!isShown ? `Show ${what} again` : replyType === "comment" ? `Hide ${what}` : `Remove ${what}`}
          onPress={change}
        />
      )}
      {isRemoving && replyType !== "comment" ? (
        <ReasonSheet
          title={`Remove this ${one}?`}
          note={`${name} gets a notification and reads why.`}
          button="Remove"
          save={(typed) => moderateReply(replyType, id, true, typed)}
          said={`Only ${name} sees the ${one} now`}
          onClose={() => setIsRemoving(false)}
        />
      ) : null}
    </View>
  );
}
