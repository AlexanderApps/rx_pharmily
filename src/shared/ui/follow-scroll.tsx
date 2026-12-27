import { useEffect, useRef } from "react";
import { ScrollView, type ScrollViewProps } from "react-native";

interface FollowScrollProps extends ScrollViewProps {
  /** Goes to the end whenever this changes, such as after someone added a comment there. */
  followKey?: string | number;
}

export function FollowScroll({ followKey, ...props }: FollowScrollProps) {
  const scroll = useRef<ScrollView>(null);
  const last = useRef(followKey);
  useEffect(() => {
    if (last.current === followKey) return;
    last.current = followKey;
    scroll.current?.scrollToEnd({ animated: true });
  }, [followKey]);
  return <ScrollView ref={scroll} {...props} />;
}
