import Constants from "expo-constants";

// "version" in app.json. Raise it for every release: App Settings > Minimum app version
// compares against it.
export const APP_VERSION = Constants.expoConfig?.version ?? "";
