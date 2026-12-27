import type { Href } from "expo-router";

export const chatHref = (id: string) => `/chat/record?id=${encodeURIComponent(id)}` as Href;
