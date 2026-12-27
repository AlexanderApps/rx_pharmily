import * as Device from "expo-device";
import { Platform } from "react-native";
import { APP_VERSION } from "./app-version";

/** Which app and which phone, for whoever looks into a problem: "RxPharmily 2.0.0, Pixel 8, android 36". */
export const deviceLine = (): string =>
  [
    `RxPharmily ${APP_VERSION}`,
    ...(Platform.OS === "web" ? [navigator.userAgent] : [Device.modelName, `${Platform.OS} ${Platform.Version}`]),
  ]
    .filter(Boolean)
    .join(", ");
