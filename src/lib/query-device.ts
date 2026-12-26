import { focusManager, onlineManager } from "@tanstack/react-query";
import * as Network from "expo-network";
import { AppState } from "react-native";

// A browser tells React Query when it is offline or back in view. A phone has to be asked.
export function connectQueriesToDevice(): () => void {
  onlineManager.setEventListener((setOnline) => {
    const listener = Network.addNetworkStateListener((state) => setOnline(state.isConnected !== false));
    return () => listener.remove();
  });
  const app = AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));
  return () => app.remove();
}
