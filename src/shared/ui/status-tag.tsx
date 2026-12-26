import { statusWord, STATUS_WORDS, type StatusOf } from "./status-words";
import { Tag } from "./tag";

interface StatusTagProps<K extends StatusOf> {
  /** What the status belongs to, since "pending" means something else for an ad and a claim. */
  of: K;
  value: keyof (typeof STATUS_WORDS)[K] & string;
}

export function StatusTag<K extends StatusOf>({ of, value }: StatusTagProps<K>) {
  return <Tag {...statusWord(of, value)} />;
}
