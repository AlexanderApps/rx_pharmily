import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { ScrollView } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { useLayout } from "@/shared/layout/use-layout";
import { goBack } from "@/shared/layout/phone-header";
import { Page } from "@/shared/layout/page";
import { Text } from "@/shared/ui/text";
import { toPostType } from "../kinds";
import type { PostType } from "../types/posts.types";
import { PostFields } from "./post-fields";
import { usePostDraft } from "./use-post-draft";

const HOME = "/community" as Href;

/** /community/new?type= is a page on a phone. A PC writes it in a dialog over the feed. */
export function NewPostScreen() {
  const type = toPostType(useLocalSearchParams<{ type?: string }>().type);
  if (useLayout() !== "phone") return <Redirect href={`/community/record?new=${type}` as Href} />;
  return (
    <FeatureGate permission="posts.create" title="New post">
      <NewPost type={type} />
    </FeatureGate>
  );
}

function NewPost({ type }: { type: PostType }) {
  const form = usePostDraft(type, (id) => (id ? router.replace(`/community/record?id=${id}` as Href) : goBack(HOME)));
  return (
    <Page
      title="New post"
      back={{ label: "Community", href: HOME }}
      actions={[{ label: "Post", icon: "send", kind: "main", busyLabel: "Posting", onPress: form.send }]}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 p-4 pb-6">
        <PostFields form={form} />
        <Text kind="help" tone="faint">
          Verified people see it at once.
        </Text>
      </ScrollView>
    </Page>
  );
}
