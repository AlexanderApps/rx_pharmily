// While the rebuild is under way it installs beside the current app, under its own name,
// so nobody's app is replaced by unfinished work. APP_VARIANT=release (set in eas.json)
// builds the real one, with the package name people already have.
const isRelease = process.env.APP_VARIANT === "release";

export default ({ config }) => {
  // Firebase only knows the real package name, so the test app has no push notifications.
  const { googleServicesFile, ...android } = config.android;

  return {
    ...config,
    name: isRelease ? config.name : "RxPharmily Next",
    scheme: isRelease ? config.scheme : "rxpharmily-next",
    android: isRelease ? config.android : { ...android, package: `${android.package}.next` },
    extra: {
      eas: {
        projectId: "f194ccf8-7c6d-4334-834d-fa77bd87424c",
      },
    },
    plugins: [
      ...(config.plugins ?? []),
      "expo-video",
      "expo-sharing",
      ["react-native-maps", { androidGoogleMapsApiKey: "AIzaSyC-Yt2lPsqPVY1gzloCnVwqWkJy1yUOhgo" }],
    ],
  };
};
