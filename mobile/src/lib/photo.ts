import { PHOTO_SIZE } from "@shared/people";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Picker from "expo-image-picker";
import { Platform } from "react-native";

import { api } from "./api";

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

export const uploadPhoto = (studentId: string, dataUrl: string) => api(`/students/${studentId}/photo`, { method: "PUT", body: { image: dataUrl.split(",")[1] } });
export const deletePhoto = (studentId: string) => api(`/students/${studentId}/photo`, { method: "DELETE" });
