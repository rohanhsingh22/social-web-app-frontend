import type { ReactNode } from "react";
import { useHomeVoice } from "./use-home-voice";
import { HomeVoiceContext } from "./use-home-voice-context";
import type { VoiceProvider } from "./home-voice-provider";

// Mounted around the controls while the Home has at least two members.
export function HomeVoiceProvider({
  homeId,
  children,
  provider,
}: {
  homeId: string;
  children: ReactNode;
  provider?: VoiceProvider;
}) {
  const voice = useHomeVoice({ homeId, autoConnect: true, provider });

  return (
    <HomeVoiceContext.Provider value={voice}>
      {children}
    </HomeVoiceContext.Provider>
  );
}
