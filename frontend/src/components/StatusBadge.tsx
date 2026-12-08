import { Text, View } from "react-native";

type BadgeStatus =
  | "draft"
  | "published"
  | "cancelled"
  | "completed"
  | "pending"
  | "approved"
  | "rejected"
  | "withdrawn"
  | "awaiting_confirmation"
  | "confirmed"
  | "declined"
  | "no_show"
  | "expired"
  | "checked_in"
  | "present"
  | "absent"
  | "not_due"
  | "processing"
  | "paid"
  | "failed"
  | "refunded";

const BADGE_STYLES: Record<
  BadgeStatus,
  { container: string; text: string; label: string }
> = {
  draft: { container: "bg-neutral-100 border-neutral-200", text: "text-neutral-700", label: "Draft" },
  published: { container: "bg-green-50 border-green-200", text: "text-green-700", label: "Published" },
  cancelled: { container: "bg-red-50 border-red-200", text: "text-red-700", label: "Cancelled" },
  completed: { container: "bg-blue-50 border-blue-200", text: "text-blue-700", label: "Completed" },
  pending: { container: "bg-amber-50 border-amber-200", text: "text-amber-700", label: "Pending" },
  approved: { container: "bg-green-50 border-green-200", text: "text-green-700", label: "Approved" },
  rejected: { container: "bg-red-50 border-red-200", text: "text-red-700", label: "Rejected" },
  withdrawn: { container: "bg-neutral-100 border-neutral-200", text: "text-neutral-600", label: "Withdrawn" },
  awaiting_confirmation: { container: "bg-amber-50 border-amber-300", text: "text-amber-800", label: "Confirm Offer" },
  confirmed: { container: "bg-green-50 border-green-200", text: "text-green-700", label: "Confirmed" },
  declined: { container: "bg-neutral-100 border-neutral-200", text: "text-neutral-600", label: "Declined" },
  no_show: { container: "bg-red-50 border-red-200", text: "text-red-700", label: "No-Show" },
  expired: { container: "bg-neutral-100 border-neutral-200", text: "text-neutral-500", label: "Expired" },
  checked_in: { container: "bg-green-50 border-green-200", text: "text-green-700", label: "Checked In" },
  present: { container: "bg-green-50 border-green-200", text: "text-green-700", label: "Present" },
  absent: { container: "bg-red-50 border-red-200", text: "text-red-700", label: "Absent" },
  not_due: { container: "bg-neutral-100 border-neutral-200", text: "text-neutral-600", label: "Not Due" },
  processing: { container: "bg-amber-50 border-amber-200", text: "text-amber-700", label: "Processing" },
  paid: { container: "bg-green-50 border-green-200", text: "text-green-700", label: "Paid" },
  failed: { container: "bg-red-50 border-red-200", text: "text-red-700", label: "Failed" },
  refunded: { container: "bg-neutral-100 border-neutral-200", text: "text-neutral-700", label: "Refunded" },
};

export function StatusBadge({ status }: { status: BadgeStatus }) {
  const style = BADGE_STYLES[status] ?? BADGE_STYLES.draft;

  return (
    <View
      className={`self-start rounded-full border px-2.5 py-1 ${style.container}`}
    >
      <Text className={`text-[11px] font-bold uppercase tracking-wide ${style.text}`}>
        {style.label}
      </Text>
    </View>
  );
}
