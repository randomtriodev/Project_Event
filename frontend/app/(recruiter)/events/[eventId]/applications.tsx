import { useLocalSearchParams } from "expo-router";
import { RecruiterApplicationsView } from "../../../../src/features/recruiter/RecruiterApplicationsView";

export default function EventApplicationsScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  return <RecruiterApplicationsView eventId={eventId} />;
}
