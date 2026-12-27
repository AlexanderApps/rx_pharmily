import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { BrowseAndPanel, type Views } from "@/shared/layout/browse-and-panel";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Avatar } from "@/shared/ui/avatar";
import { Card } from "@/shared/ui/card";
import { FilterGroup } from "@/shared/ui/filter-group";
import { IconButton } from "@/shared/ui/icon-button";
import { noMatch } from "@/shared/ui/list-head";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { SearchField } from "@/shared/ui/search-field";
import { Text } from "@/shared/ui/text";
import { fetchPosts, postKeys, type PostFilters } from "./api";
import { NewPostDialog } from "./form/new-post-dialog";
import { newPostHref, POST_KINDS, toPostType } from "./kinds";
import { PostCard } from "./post-card";
import type { PostType } from "./types/posts.types";
import { usePostPanel } from "./use-post-panel";

/**
 * /community is the feed, and /community/record the same with one open, as for Donations.
 * On a PC ?new= opens the dialog for a new post over it.
 */
export function CommunityScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id, view } = useLocalSearchParams<{ id?: string; view?: string }>();
  const query = view ? `?view=${view}` : "";
  if (!isPhone && !isOnRecord) return <Redirect href={`/community/record${query}` as Href} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={`/community${query}` as Href} />;
  return (
    <FeatureGate permission="posts.view" title="Community">
      {isPhone && isOnRecord ? <OnePost id={id} /> : <Feed id={id} isMine={view === "mine"} />}
    </FeatureGate>
  );
}

const close = () => router.setParams({ id: undefined });

function OnePost({ id }: { id?: string }) {
  return (
    <BrowseAndPanel
      page={{ title: "Community", back: { label: "Community", href: "/community" as Href } }}
      panel={usePostPanel(id)}
      onClosePanel={close}
    >
      {null}
    </BrowseAndPanel>
  );
}

const KIND_LABELS = POST_KINDS.map((kind) => kind.plural);

function Feed({ id, isMine }: { id?: string; isMine: boolean }) {
  const me = useMe();
  const isPhone = useLayout() === "phone";
  const { new: asked } = useLocalSearchParams<{ new?: string }>();
  const [text, setText] = useState("");
  const [types, setTypes] = useState<PostType[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const panel = usePostPanel(id);

  const filters: PostFilters = { isMine, types, text: useDebounced(text, 300) };
  const list = usePagedList(postKeys.list(me.id, filters), (cursor, signal) => fetchPosts(me.id, filters, cursor, signal));
  const canPost = can(me, "posts.create");
  const write = (type: PostType) => (isPhone ? router.push(newPostHref(type)) : router.setParams({ new: type }));
  const showMine = (next: boolean) => router.setParams({ view: next ? "mine" : undefined, id: undefined });
  const clear = () => {
    setText("");
    setTypes([]);
  };

  const actions: PageAction[] = [
    {
      label: "Search",
      icon: isSearching ? "magnify-close" : "magnify",
      kind: "icon",
      only: "phone",
      onPress: () => {
        setText("");
        setIsSearching(!isSearching);
      },
    },
    ...(canPost
      ? [
          {
            label: "New post",
            icon: "plus",
            hasIcon: true,
            kind: "main",
            onPhone: "header",
            onPress: () => write("text"),
          } satisfies PageAction,
        ]
      : []),
  ];

  // A phone has everything in one row of chips. A PC shows whose posts and what kind apart.
  const views: Views = isPhone
    ? {
        options: [{ value: "all", label: "All" }, ...POST_KINDS.map(({ type, plural }) => ({ value: type, label: plural })), { value: "mine", label: "My posts" }],
        value: isMine ? "mine" : (types[0] ?? "all"),
        onChange: (next) => {
          setTypes(POST_KINDS.map(({ type }) => type).filter((type) => type === next));
          if (isMine !== (next === "mine")) showMine(next === "mine");
        },
      }
    : {
        options: [
          { value: "all", label: "Everyone" },
          { value: "mine", label: "My posts" },
        ],
        value: isMine ? "mine" : "all",
        onChange: (next) => showMine(next === "mine"),
      };
  const search = <SearchField label="Search posts" value={text} onChange={setText} isAutoFocused={isPhone} />;

  return (
    <>
      <BrowseAndPanel
        page={{ title: "Community", actions }}
        views={views}
        panel={panel}
        onClosePanel={close}
        search={isPhone && isSearching ? search : undefined}
        filters={
          isPhone
            ? undefined
            : {
                count: types.length,
                onClear: () => setTypes([]),
                body: (
                  <FilterGroup
                    label="Kind"
                    options={KIND_LABELS}
                    chosen={POST_KINDS.filter(({ type }) => types.includes(type)).map(({ plural }) => plural)}
                    onChange={(labels) => setTypes(POST_KINDS.filter(({ plural }) => labels.includes(plural)).map(({ type }) => type))}
                  />
                ),
              }
        }
      >
        <PagedListView
          list={list}
          keyOf={(post) => post.id}
          isFeed
          header={
            isPhone ? undefined : (
              <View className="gap-3.5">
                <View className="max-w-[360px]">{search}</View>
                {canPost ? <Starter onWrite={write} /> : null}
              </View>
            )
          }
          empty={
            text || types.length
              ? noMatch("posts", clear)
              : {
                  icon: "account-group-outline",
                  tone: "blue",
                  title: isMine ? "You haven't posted yet" : "No posts yet",
                  text: "Ask a question, share what you learned or start a poll.",
                  action: canPost ? { label: "New post", icon: "plus", onPress: () => write("text") } : undefined,
                }
          }
          renderItem={(post) => (
            <PostCard
              post={post}
              isSelected={!isPhone && post.id === id}
              href={`/community/record?${isMine ? "view=mine&" : ""}id=${post.id}` as Href}
            />
          )}
        />
      </BrowseAndPanel>
      {!isPhone && asked && canPost ? <NewPostDialog key={asked} type={toPostType(asked)} /> : null}
    </>
  );
}

/** Looks like a field, and opens the dialog. */
function Starter({ onWrite }: { onWrite: (type: PostType) => void }) {
  const me = useMe();
  return (
    <Card className="flex-row items-center gap-2 px-3.5 py-3">
      <Avatar name={me.fullName} color={me.color} imageUrl={me.imageUrl} />
      <Pressable
        role="button"
        onPress={() => onWrite("text")}
        className="ml-0.5 min-h-[38px] min-w-0 flex-1 justify-center rounded-lg border border-strong bg-surface px-3 hover:bg-sunken active:bg-press"
      >
        <Text tone="faint" numberOfLines={1}>
          Share something with the community
        </Text>
      </Pressable>
      <IconButton icon="image-outline" label="Add photos" onPress={() => onWrite("text")} />
      <IconButton icon="poll" label="Start a poll" onPress={() => onWrite("poll")} />
      <IconButton icon="newspaper-variant-outline" label="Share news" onPress={() => onWrite("news")} />
    </Card>
  );
}
