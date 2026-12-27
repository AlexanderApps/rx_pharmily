import * as Location from "expo-location";

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** Where this phone or computer is now. Null when the person says no. */
export async function whereIAm(): Promise<Coordinates | null> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) return null;
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { latitude: coords.latitude, longitude: coords.longitude };
}
