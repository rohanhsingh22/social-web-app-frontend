import { Provider as ReduxProvider } from "react-redux";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { store } from "@/store/store";
import { UpdateFeedback } from "@/components/common/update-feedback";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ReduxProvider store={store}>
      <ThemeProvider>{children}<UpdateFeedback /></ThemeProvider>
    </ReduxProvider>
  );
}
