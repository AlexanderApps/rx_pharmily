import { AudienceSection } from "@/features/audience/audience-section";
import type { DraftForm } from "./use-draft";

export const WhoSeesIt = ({ draft, change, errors }: DraftForm) => (
  <AudienceSection scope={draft.scope} rules={draft.rules} onChange={change} error={errors.rules} />
);
