import { useSelector } from "react-redux";
import { ChatFeedback } from "@/components/chat/chat-feedback";
import type { RootState } from "@/store/store";

export function UpdateFeedback() {
  const feedback = useSelector((state: RootState) => state.ui.updateFeedback);
  return feedback ? <ChatFeedback key={feedback.sequence} message={feedback.message} tone={feedback.tone} /> : null;
}
