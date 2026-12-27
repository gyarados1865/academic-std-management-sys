import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

/** The preview in a browser has no share sheet. */
export const canShare = Platform.OS !== "web";

/**
 * Writes a file into the app's own storage and lets the person choose where it
 * goes. The app that receives it may read it a little later, so it stays until
 * something else is shared.
 */
export const shareFile = async (name: string, content: string, { title, mimeType, UTI, encoding = "utf8" }: { title: string; mimeType: string; UTI: string; encoding?: "utf8" | "base64" }) => {
  const folder = new Directory(Paths.cache, "shared");
  if (folder.exists) folder.delete();
  folder.create();
  const file = new File(folder, name);
  await file.write(content, { encoding });
  await Sharing.shareAsync(file.uri, { mimeType, UTI, dialogTitle: title });
};
