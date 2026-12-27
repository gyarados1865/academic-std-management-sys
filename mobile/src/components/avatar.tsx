import { type Person, initials, photoPath, tintOf } from "@shared/people";
import { useQuery } from "@tanstack/react-query";
import Camera from "lucide-react-native/icons/camera";
import ImageIcon from "lucide-react-native/icons/image";
import Trash from "lucide-react-native/icons/trash-2";
import type { LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, View } from "react-native";

import { API_URL, authClient } from "@/lib/auth";
import { useSubmit } from "@/lib/hooks";
import { hasCamera, pickPhoto } from "@/lib/photo";
import { useColors } from "@/lib/theme";
import { Sheet } from "./sheet";
import { Text } from "./text";
import { Notice, Row } from "./ui";

const native = Platform.OS !== "web";

/** Photos are private, so asking for one takes the same session as everything else. */
const useCookie = (wanted: boolean) => useQuery({ queryKey: ["cookie"], queryFn: () => authClient.getCookie(), enabled: native && wanted, staleTime: Infinity }).data;

/** Someone's photo, or their initials. The name is always beside it, so it stays silent for screen readers. */
export const Avatar = ({ person, size = 36, src }: { person: Person; size?: number; /** A picture that is not saved yet. */ src?: string | null }) => {
  const colors = useColors();
  const path = photoPath(person);
  const cookie = useCookie(Boolean(path) && src === undefined);
  const photo = src === undefined ? path && (!native || cookie) && `${API_URL}${path}` : src;
  const [broken, setBroken] = useState<string | null>(null);
  const [background, ink] = colors.tints[tintOf(person.name)]!;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: background }}
    >
      <Text medium allowFontScaling={false} style={{ color: ink, fontSize: Math.max(11, Math.round(size * 0.36)), lineHeight: Math.round(size * 0.5) }}>
        {initials(person.name)}
      </Text>
      {photo && photo !== broken && (
        <Image
          source={{ uri: photo, ...(native && src === undefined && { headers: { Cookie: cookie! } }) }}
          onError={() => setBroken(photo)}
          resizeMode="cover"
          style={{ position: "absolute", top: 0, left: 0, width: size, height: size }}
        />
      )}
    </View>
  );
};

type PhotoButtonProps = { person: Person; size?: number; src?: string | null; /** Who can see it. */ note?: string; /** Whether there is one to take away. */ removable?: boolean; onChange: (dataUrl: string | null) => unknown };

/** The photo itself is the button: take one, choose one, or remove it. */
export const PhotoButton = ({ person, size = 76, src, note = "You, their teachers, the admins and the student can see it", removable, onChange }: PhotoButtonProps) => {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const has = Boolean(src === undefined ? person.photoId : src);
  const { submit, busy, message } = useSubmit(async (from: "camera" | "library" | null) => {
    const picture = from && (await pickPhoto(from));
    if (from && !picture) return;
    await onChange(picture);
    setOpen(false);
  });
  const choices: [string, LucideIcon, "camera" | "library" | null][] = [["Choose a picture", ImageIcon, "library"]];
  if (hasCamera) choices.unshift(["Take a photo", Camera, "camera"]);
  if (removable ?? has) choices.push(["Remove photo", Trash, null]);

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={has ? `Change ${person.name}'s photo` : "Add a photo"} onPress={() => setOpen(true)} style={({ pressed }) => ({ width: size, height: size, opacity: pressed ? 0.8 : 1 })}>
        <Avatar person={person} size={size} src={src} />
        <View style={{ position: "absolute", right: -4, bottom: -4, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.pill, alignItems: "center", justifyContent: "center" }}>
          <Camera size={16} color={colors.onPill} strokeWidth={1.75} />
        </View>
      </Pressable>
      {open && (
        <Sheet title={has ? "Change photo" : "Add a photo"} note={note} onClose={() => setOpen(false)}>
          <View style={{ marginHorizontal: -8, opacity: busy ? 0.5 : 1 }}>
            {choices.map(([label, Icon, from]) => (
              <Row key={label} last disabled={busy} onPress={() => submit(from)} style={{ paddingHorizontal: 8, borderRadius: 16 }}>
                <Icon size={20} color={from ? colors.text : colors.danger} strokeWidth={1.5} />
                <Text tone={from ? "text" : "danger"}>{label}</Text>
              </Row>
            ))}
          </View>
          {busy && <ActivityIndicator color={colors.accent} />}
          {message ? <Notice>{message}</Notice> : null}
        </Sheet>
      )}
    </>
  );
};
