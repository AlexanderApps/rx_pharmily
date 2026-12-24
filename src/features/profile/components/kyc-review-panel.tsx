import React from "react";
import { Pressable, Text, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { Typography } from "@/shared/constants/typography";
import PanelField from "@/shared/components/panel-field";
import Chip from "@/shared/components/chip";
import { formatShortDate } from "@/shared/utils/format-date";
import type { UserProfession } from "@/features/profile/types/profile.types";
import type { KycReviewEntry } from "@/features/profile/components/kyc-review-table.types";

const PROFESSIONS: UserProfession[] = ["Pharmacist", "Technician", "MCA", "Other"];

interface KycReviewPanelProps {
  entry: KycReviewEntry;
  /** Opens one document in the viewer. Documents are masked until this is pressed. */
  onViewDocument: (storagePath: string) => void;
  onSetProfession: (userId: string, profession: UserProfession) => void;
}

/** Body of the admin KYC side panel. Heading, status badge and the
 *  Approve / Reject buttons belong to the screen. */
const KycReviewPanel: React.FC<KycReviewPanelProps> = ({ entry, onViewDocument, onSetProfession }) => {
  const { colors } = useTheme();
  const { kyc } = entry;

  return (
    <>
      <PanelField label="Type" value={entry.sub} />
      {entry.type === "user" ? (
        <PanelField
          label="Profession"
          value={
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {PROFESSIONS.map((p) => (
                <Chip
                  key={p}
                  label={p}
                  selected={entry.profession === p}
                  onPress={() => onSetProfession(entry.id, p)}
                />
              ))}
            </View>
          }
        />
      ) : null}
      {kyc.submittedAt ? <PanelField label="Submitted" value={formatShortDate(kyc.submittedAt)} /> : null}
      {kyc.reviewedAt ? <PanelField label="Reviewed" value={formatShortDate(kyc.reviewedAt)} /> : null}
      {kyc.status === "rejected" && kyc.rejectionReason ? (
        <PanelField label="Rejection reason" value={kyc.rejectionReason} />
      ) : null}
      <PanelField
        label="Documents"
        value={
          kyc.documents.length === 0 ? (
            "No documents submitted"
          ) : (
            <View style={{ gap: 6 }}>
              <Text style={{ ...Typography.caption, color: colors.textSecondary }}>
                Visible to admins only. Contents open when you choose View.
              </Text>
              {kyc.documents.map((doc) => (
                <Pressable
                  key={doc.id}
                  disabled={!doc.imageUri}
                  onPress={() => doc.imageUri && onViewDocument(doc.imageUri)}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${doc.type}, ${doc.fileName}`}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    paddingVertical: 8,
                    paddingHorizontal: 10,
                    borderRadius: 8,
                    backgroundColor: colors.backgroundElement,
                  }}
                >
                  <MaterialCommunityIcons name="file-document-outline" size={16} color={colors.textSecondary} />
                  <Text numberOfLines={1} style={{ ...Typography["body-sm"], color: colors.text, flex: 1 }}>
                    {doc.type} {"\u2014"} {doc.fileName}
                  </Text>
                  {doc.imageUri ? (
                    <Text style={{ ...Typography["body-sm"], fontWeight: "600", color: colors.primary }}>View</Text>
                  ) : null}
                </Pressable>
              ))}
            </View>
          )
        }
      />
    </>
  );
};

export default KycReviewPanel;
