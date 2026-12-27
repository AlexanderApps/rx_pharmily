import { View } from "react-native";
import { MediaField } from "@/features/media/media-field";
import { AppError } from "@/lib/app-error";
import { uploadPostMedia } from "@/lib/post-media-storage";
import { Button } from "@/shared/ui/button";
import { ChoiceRow } from "@/shared/ui/choice-row";
import { IconButton } from "@/shared/ui/icon-button";
import { PhotoField } from "@/shared/ui/photo-field";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { FEWEST_CHOICES, LONGEST_POST, MOST_CHOICES, newChoice } from "../draft";
import { POST_KINDS } from "../kinds";
import type { PostForm } from "./use-post-draft";

const DAYS = [
  { value: 1, label: "1 day" },
  { value: 3, label: "3 days" },
  { value: 7, label: "1 week" },
  { value: null, label: "No end" },
];

/** What there is to fill in for a post, a poll or news. */
export function PostFields({ form }: { form: PostForm }) {
  const { draft, change, changeMedia, errors } = form;
  const { type } = draft;
  const isPost = type === "text";
  const words = (
    <TextField
      label={isPost ? "What do you want to say?" : "Say more"}
      isOptional={!isPost}
      placeholder={isPost ? "Ask something, or share what you learned" : undefined}
      value={draft.text}
      onChange={(text) => change({ text })}
      maxLength={LONGEST_POST}
      isLong
      isLow={!isPost}
      error={errors.text}
    />
  );
  return (
    <>
      <ChoiceRow
        label="What kind of post"
        options={POST_KINDS.map(({ type: value, label, icon }) => ({ value, label, icon }))}
        value={type}
        onChange={(next) => change({ type: next })}
      />
      {isPost ? (
        <>
          {words}
          <MediaField
            value={draft.media}
            store={uploadPostMedia}
            help="Up to 6 photos, or one video of up to 20 MB."
            onChange={changeMedia}
          />
        </>
      ) : null}
      {type === "poll" ? <PollFields form={form} /> : null}
      {type === "news" ? (
        <>
          <TextField
            label="Link to the article"
            placeholder="example.com/article"
            value={draft.link}
            onChange={(link) => change({ link })}
            autoCapitalize="none"
            keyboardType="url"
            error={errors.link}
          />
          <TextField label="Title" value={draft.title} onChange={(title) => change({ title })} maxLength={150} error={errors.title} />
          <TextField
            label="What it says, in short"
            value={draft.summary}
            onChange={(summary) => change({ summary })}
            maxLength={400}
            isLong
            error={errors.summary}
          />
          <PhotoField
            label="Picture"
            isOptional
            prompt="Add a picture"
            value={draft.imageUrl}
            onChange={(imageUrl) => change({ imageUrl })}
            upload={storePicture}
          />
        </>
      ) : null}
      {isPost ? null : words}
    </>
  );
}

async function storePicture(uri: string, fileName: string): Promise<string> {
  const result = await uploadPostMedia(uri, fileName);
  if (!result.ok) throw new AppError("other", result.error);
  return result.url;
}

function PollFields({ form: { draft, change, errors } }: { form: PostForm }) {
  const { choices } = draft;
  return (
    <>
      <TextField
        label="Question"
        value={draft.question}
        onChange={(question) => change({ question })}
        maxLength={200}
        error={errors.question}
      />
      <View className="gap-2">
        <Text kind="label" tone="quiet">
          Choices
        </Text>
        {choices.map((choice, index) => (
          <View key={choice.id} className="flex-row items-start gap-1.5">
            <View className="min-w-0 flex-1">
              <TextField
                label={`Choice ${index + 1}`}
                isLabelHidden
                placeholder={`Choice ${index + 1}`}
                value={choice.label}
                onChange={(label) => change({ choices: choices.map((one) => (one.id === choice.id ? { ...one, label } : one)) })}
                maxLength={80}
                error={index === choices.length - 1 ? errors.choices : undefined}
              />
            </View>
            {choices.length > FEWEST_CHOICES ? (
              <IconButton
                icon="close"
                label={`Remove choice ${index + 1}`}
                onPress={() => change({ choices: choices.filter((one) => one.id !== choice.id) })}
              />
            ) : null}
          </View>
        ))}
        {choices.length < MOST_CHOICES ? (
          <View className="flex-row items-center gap-1">
            <Button kind="tint" label="Add a choice" icon="plus" onPress={() => change({ choices: [...choices, newChoice()] })} />
            <Text kind="help" tone="faint" className="pl-1.5">
              Up to {MOST_CHOICES}
            </Text>
          </View>
        ) : null}
      </View>
      <View className="gap-1.5">
        <Text kind="label" tone="quiet">
          Open for
        </Text>
        <ChoiceRow label="Open for" options={DAYS} value={draft.days} onChange={(days) => change({ days })} isSmall />
      </View>
    </>
  );
}
