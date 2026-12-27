import { useEffect, useRef } from "react";
import { ScrollView, type ScrollViewProps } from "react-native";

interface FollowScrollProps extends ScrollViewProps {
  /** Goes to the end whenever this changes, such as after someone added a comment there. */
  followKey?: string | number;
  /** For messages, where the newest is at the end. Everything else is read from its top. */
  startsAtEnd?: boolean;
}

export function FollowScroll({ followKey, startsAtEnd = false, ...props }: FollowScrollProps) {
  const scroll = useRef<ScrollView>(null);
  const last = useRef(followKey);
  const isAtEnd = useRef(false);
  useEffect(() => {
    const before = last.current;
    last.current = followKey;
    // The first one comes with the record itself.
    if (before === undefined || before === followKey) return;
    scroll.current?.scrollToEnd({ animated: true });
  }, [followKey]);
  const goToEnd = () => {
    if (!startsAtEnd || isAtEnd.current) return;
    isAtEnd.current = true;
    scroll.current?.scrollToEnd({ animated: false });
  };
  return <ScrollView ref={scroll} onContentSizeChange={goToEnd} {...props} />;
}
