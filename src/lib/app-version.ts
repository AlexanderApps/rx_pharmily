import Constants from "expo-constants";

/** "version" in app.json. Raise it for every release: the minimum version setting compares against it. */
export const APP_VERSION = Constants.expoConfig?.version ?? "";
