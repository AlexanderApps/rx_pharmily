import { DELETE_ACCOUNT } from "@/features/legal/delete-account";
import { LegalScreen } from "@/features/legal/legal-screen";

export default function DeleteAccountPage() {
  return <LegalScreen text={DELETE_ACCOUNT} />;
}
