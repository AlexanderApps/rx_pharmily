import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { format } from "timeago.js";
import { useTheme } from "@/shared/hooks/use-theme";
import { AppNotification, NotificationCategory } from "@/features/notifications/types/notifications.types";

const CATEGORY_ICON: Record<NotificationCategory, keyof typeof MaterialCommunityIcons.glyphMap> = {
  rxrfq_new_entry: "file-document-outline",
  rxrfq_response_received: "file-document-edit-outline",
  rxrfq_award_decision: "trophy-outline",
  donation_new_entry: "gift-outline",
  donation_claim_received: "hand-heart-outline",
  donation_claim_decision: "check-decagram-outline",
  mediscope_new_entry: "magnify",
  mediscope_response_received: "magnify-scan",
  jobs_new_entry: "briefcase-outline",
  jobs_application_received: "account-arrow-right-outline",
  jobs_application_status: "clipboard-check-outline",
  ads_status_decision: "bullhorn-outline",
  ads_new_comment: "comment-outline",
  consult_response_received: "account-tie-outline",
  pharmacist_response_received: "pill",
  chat_new_message: "chat-outline",
  kyc_decision: "shield-check-outline",
  facility_member_added: "account-group-outline",
  facility_added_to_organization: "domain",
  formulary_request_decision: "pill",
  rxlink_new_entry: "link-variant",
  rxlink_response_received: "message-reply-text-outline",
  facility_creation_decision: "domain-plus",
  organization_creation_decision: "office-building-outline",
  facility_membership_request_received: "account-plus-outline",
  facility_membership_decision: "account-check-outline",
  facility_organization_request_received: "office-building-plus-outline",
  facility_organization_decision: "domain",
  ownership_transfer_decision: "swap-horizontal",
  ownership_transferred: "account-switch-outline",
};

interface NotificationListItemProps {
  notification: AppNotification;
  onPress: (notification: AppNotification) => void;
  onDelete: (id: string) => void;
  /** Desktop web: draw as a row of one bordered list instead of a separate card. */
  row?: { first: boolean; last: boolean };
}

const NotificationListItem: React.FC<NotificationListItemProps> = ({
  notification,
  onPress,
  onDelete,
  row,
}) => {
  const { colors } = useTheme();
  const icon = CATEGORY_ICON[notification.category] ?? "bell-outline";

  if (row) {
    return (
      <View
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderTopWidth: 1,
          borderBottomWidth: row.last ? 1 : 0,
          borderTopLeftRadius: row.first ? 12 : 0,
          borderTopRightRadius: row.first ? 12 : 0,
          borderBottomLeftRadius: row.last ? 12 : 0,
          borderBottomRightRadius: row.last ? 12 : 0,
          overflow: "hidden",
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <Pressable
          onPress={() => onPress(notification)}
          accessibilityRole="button"
          accessibilityLabel={`${notification.read ? "" : "Unread. "}${notification.title}. ${notification.body}`}
          className="flex-row items-center gap-3 hover:opacity-80"
          style={{ flex: 1, minWidth: 0, paddingLeft: 16, paddingVertical: 12 }}
        >
          <View
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: notification.read ? "transparent" : colors.primary }}
          />
          <View className="w-9 h-9 rounded-[8px] items-center justify-center" style={{ backgroundColor: colors.primary + "18" }}>
            <MaterialCommunityIcons name={icon} size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              className="text-[14px]"
              style={{ color: colors.text, fontWeight: notification.read ? "500" : "600" }}
              numberOfLines={1}
            >
              {notification.title}
            </Text>
            <Text className="text-[13px] leading-[18px]" style={{ color: colors.textSecondary }} numberOfLines={2}>
              {notification.body}
            </Text>
          </View>
          <Text className="text-[12px]" style={{ color: colors.textMuted }}>{format(notification.createdAt)}</Text>
        </Pressable>
        <Pressable
          onPress={() => onDelete(notification.id)}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
          className="w-8 h-8 mx-2 rounded-[8px] items-center justify-center hover:opacity-60"
        >
          <MaterialCommunityIcons name="close" size={16} color={colors.textSecondary} />
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable
      onPress={() => onPress(notification)}
      className="flex-row items-start gap-3 rounded-[14px] p-3.5"
      style={{
        backgroundColor: notification.read ? colors.backgroundSecondary : colors.primary + "0d",
        borderColor: colors.border,
        borderWidth: StyleSheet.hairlineWidth,
      }}
    >
      <View className="w-9 h-9 rounded-[10px] items-center justify-center" style={{ backgroundColor: colors.primary + "18" }}>
        <MaterialCommunityIcons name={icon} size={18} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text className="text-sm font-bold" style={{ color: colors.text }} numberOfLines={2}>
          {notification.title}
        </Text>
        <Text className="text-xs mt-0.5 leading-[17px]" style={{ color: colors.textSecondary }} numberOfLines={2}>
          {notification.body}
        </Text>
        <Text className="text-[11px] mt-1.5" style={{ color: colors.textSecondary }}>{format(notification.createdAt)}</Text>
      </View>
      {!notification.read && <View className="w-2 h-2 rounded-full mt-1.5" style={{ backgroundColor: colors.primary }} />}
      <Pressable onPress={() => onDelete(notification.id)} hitSlop={8} className="p-0.5">
        <MaterialCommunityIcons name="close" size={16} color={colors.textSecondary} />
      </Pressable>
    </Pressable>
  );
};

export default NotificationListItem;

