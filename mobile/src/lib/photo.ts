import { PHOTO_SIZE } from "@shared/people";
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Picker from "expo-image-picker";
import { Platform } from "react-native";

import { api } from "./api";
import { API_URL, authClient } from "./auth";

/** Android 9 and older need access to every file on the phone to use the camera, which this app never asks for. */
export const hasCamera = Platform.OS === "ios" || (Platform.OS === "android" && Platform.Version >= 29);

/** The copies the picker leaves behind aren't needed once the photo is chosen. */
const forget = (uri: string) => {
  if (Platform.OS === "web") return;
  try {
    new File(uri).delete();
  } catch {
    // It was already gone.
  }
};

/** Takes or chooses a picture and returns a small square JPEG as a data URL, or null if nothing was picked. */
export const pickPhoto = async (from: "camera" | "library") => {
  if (from === "camera" && !(await Picker.requestCameraPermissionsAsync()).granted) {
    throw new Error("Allow the camera in your phone's settings, or choose a picture instead");
  }
  const options: Picker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 };
  const picked = await (from === "camera" ? Picker.launchCameraAsync(options) : Picker.launchImageLibraryAsync(options));
  const picture = picked.assets?.[0];
  if (!picture) return null;

  try {
    const side = Math.min(picture.width, picture.height);
    const crop = { originX: Math.floor((picture.width - side) / 2), originY: Math.floor((picture.height - side) / 2), width: side, height: side };
    // Saving it again also leaves behind anything hidden in the file, such as where it was taken.
    const small = await ImageManipulator.manipulate(picture.uri).crop(crop).resize({ width: PHOTO_SIZE, height: PHOTO_SIZE }).renderAsync();
    const { base64, uri } = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
    forget(uri);
    return `data:image/jpeg;base64,${base64}`;
  } catch {
    throw new Error("That picture couldn't be opened. Try another one");
  } finally {
    forget(picture.uri);
  }
};

/** `of` is "students/123", "teachers/123", or "account" for your own. */
export const uploadPhoto = (of: string, dataUrl: string) => api(`/${of}/photo`, { method: "PUT", body: { image: dataUrl.split(",")[1] } });
export const deletePhoto = (of: string) => api(`/${of}/photo`, { method: "DELETE" });

/** Someone's saved photo as a data URL, for the places that can't sign in to ask for it. */
export const loadPhoto = async (path: string): Promise<string> => {
  if (Platform.OS === "web") {
    const response = await fetch(path);
    if (!response.ok) throw new Error("No photo");
    const reader = new FileReader();
    reader.readAsDataURL(await response.blob());
    return new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
    });
  }
  const copy = new File(Paths.cache, `photo-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`);
  try {
    await File.downloadFileAsync(`${API_URL}${path}`, copy, { headers: { Cookie: await authClient.getCookie() } });
    return `data:image/jpeg;base64,${await copy.base64()}`;
  } finally {
    forget(copy.uri);
  }
};
