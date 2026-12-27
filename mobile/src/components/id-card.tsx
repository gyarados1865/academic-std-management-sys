import { CARD, type CardInfo, cardEmblem, cardFile, cardInk, cardLabel, cardLooks, cardPhoto, cardTexts, cardTints, cardWords } from "@shared/card";
import { emblem, logo } from "@shared/logo";
import { initials, tintOf } from "@shared/people";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import Share2 from "lucide-react-native/icons/share-2";
import { type RefObject, useId, useRef } from "react";
import { View } from "react-native";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Image, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";

import { useSubmit } from "@/lib/hooks";
import { loadPhoto } from "@/lib/photo";
import { canShare, shareFile } from "@/lib/share";
import { useColors } from "@/lib/theme";
import { Sheet } from "./sheet";
import { Text, fonts } from "./text";
import { Button, Card, Notice } from "./ui";

/** An identity card, the shape of a bank card. It looks the same in both themes, as it does on paper. */
export const IdCard = ({ card, svg }: { card: CardInfo; /** For turning the card into a picture. */ svg?: RefObject<Svg | null> }) => {
  const colors = useColors();
  const id = useId().replace(/\W/g, "");
  const { photo } = card;
  // A drawing can't ask for a private picture itself, so it gets the picture's contents.
  const { data: picture } = useQuery({ queryKey: ["picture", photo], queryFn: () => loadPhoto(photo!), enabled: Boolean(photo), staleTime: "static", retry: 1 });
  const { stops, lights } = cardLooks[card.of];
  const [tint, ink] = cardTints[tintOf(card.name)] as [string, string];
  const { x, y, size, radius, border } = cardPhoto;
  const [left, top, side] = logo.box.split(" ").map(Number) as [number, number, number];
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={cardLabel(card)}
      style={{ width: "100%", aspectRatio: CARD.width / CARD.height, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: "hidden", backgroundColor: cardInk.paper }}
    >
      <Svg ref={svg} viewBox={`0 0 ${CARD.width} ${CARD.height}`} width="100%" height="100%">
        <Defs>
          <LinearGradient id={`${id}band`} x1="0" y1="0" x2="0" y2="1">
            {stops.map((color, index) => (
              <Stop key={color} offset={index / (stops.length - 1)} stopColor={color} />
            ))}
          </LinearGradient>
          {lights.map(({ color }, index) => (
            <RadialGradient key={color} id={`${id}light${index}`} cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor={color} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          ))}
          <ClipPath id={`${id}card`}>
            <Rect width={CARD.width} height={CARD.height} rx={CARD.radius} />
          </ClipPath>
          <ClipPath id={`${id}top`}>
            <Rect width={CARD.width} height={CARD.band} />
          </ClipPath>
          <ClipPath id={`${id}photo`}>
            <Rect x={x} y={y} width={size} height={size} rx={radius} />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${id}card)`}>
          <Rect width={CARD.width} height={CARD.height} fill={cardInk.paper} />
          <G clipPath={`url(#${id}top)`}>
            <Rect width={CARD.width} height={CARD.band} fill={`url(#${id}band)`} />
            {lights.map((light, index) => (
              <Ellipse key={light.color} cx={light.x} cy={light.y} rx={light.rx} ry={light.ry} fill={`url(#${id}light${index})`} />
            ))}
          </G>
        </G>
        <G transform={`translate(${cardEmblem.x} ${cardEmblem.y}) scale(${cardEmblem.size / side}) translate(${-left} ${-top})`}>
          <Circle cx={logo.centre} cy={logo.centre} r={emblem.ring.r} fill={cardInk.paper} stroke={cardInk.text} strokeWidth={emblem.ring.width} />
          <G transform={emblem.transform}>
            {emblem.covers.map((d, index) => (
              <Path key={d} d={d} fill={cardInk.logo[index]} />
            ))}
            <Path d={logo.land} fill={cardInk.logo[2]} />
            <G fill="none" stroke={cardInk.text} strokeWidth={emblem.line} strokeLinejoin="round" strokeLinecap="round">
              <Path d={emblem.globe} />
              <Path d={emblem.book} fill={cardInk.paper} />
              <Path d={emblem.lines} />
            </G>
          </G>
        </G>
        <Rect x={x - border} y={y - border} width={size + border * 2} height={size + border * 2} rx={radius + border} fill={cardInk.paper} />
        <G clipPath={`url(#${id}photo)`}>
          <Rect x={x} y={y} width={size} height={size} fill={tint} />
          <SvgText x={x + size / 2} y={y + size / 2 + 40} fontFamily={fonts.sansMedium} fontSize={110} textAnchor="middle" fill={ink}>
            {initials(card.name)}
          </SvgText>
          {picture && <Image href={{ uri: picture }} x={x} y={y} width={size} height={size} preserveAspectRatio="xMidYMid slice" />}
        </G>
        {cardTexts(card).map((text) => (
          <SvgText key={`${text.x} ${text.y}`} x={text.x} y={text.y} fontFamily={text.weight === 500 ? fonts.sansMedium : fonts.sans} fontSize={text.size} fill={text.color}>
            {text.text}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
};

/** The card on the screen as a PNG, twice the size it needs for print. */
const useShare = (card: CardInfo) => {
  const svg = useRef<Svg>(null);
  const share = useSubmit(async () => {
    const png = await new Promise<string>((resolve, reject) => {
      if (!svg.current) return reject(new Error("The card isn't ready yet. Try again"));
      svg.current.toDataURL(resolve, { width: CARD.width * 2, height: CARD.height * 2 });
    });
    await shareFile(`${cardFile(card)}.png`, png, { title: cardWords[card.of].title, mimeType: "image/png", UTI: "public.png", encoding: "base64" });
  });
  return { svg, share };
};

const listed = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0]);

/** Someone's own card, with what can be done with it. */
export const OwnCard = ({ card }: { card: CardInfo }) => {
  const router = useRouter();
  const { svg, share } = useShare(card);
  const missing = [!card.photo && "your picture", !card.number && `your ${cardWords[card.of].field.toLowerCase()}`, !card.phone && "your phone number", !card.address && "your address"].filter(Boolean) as string[];
  return (
    <Card style={{ gap: 16 }}>
      <IdCard card={card} svg={svg} />
      {missing.length > 0 && (
        <Text size="sm" tone="text2">
          Still missing: {listed(missing)}
        </Text>
      )}
      {share.message ? <Notice>{share.message}</Notice> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {canShare && (
          <Button icon={Share2} busy={share.busy} onPress={() => share.submit()} style={{ flexGrow: 1 }}>
            Share picture
          </Button>
        )}
        <Button variant="secondary" onPress={() => router.push("/account")} style={{ flexGrow: 1 }}>
          {missing.length ? "Fill in" : "Change details"}
        </Button>
      </View>
    </Card>
  );
};

/** The card of someone in a teacher's records. */
export const CardSheet = ({ card, onClose, onEdit }: { card: CardInfo; onClose: () => void; onEdit?: () => void }) => {
  const { svg, share } = useShare(card);
  const missing = [!card.photo && "a photo", !card.phone && "a phone number", !card.address && "an address"].filter(Boolean) as string[];
  return (
    <Sheet
      title={cardWords[card.of].title}
      onClose={onClose}
      footer={
        onEdit || canShare ? (
          <>
            {onEdit && (
              <Button variant="secondary" onPress={onEdit}>
                {`Edit ${card.of}`}
              </Button>
            )}
            {canShare && (
              <Button icon={Share2} busy={share.busy} onPress={() => share.submit()}>
                Share picture
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      <IdCard card={card} svg={svg} />
      {missing.length > 0 && (
        <Text size="sm" tone="text2">
          Edit the {card.of} to add {listed(missing)}
        </Text>
      )}
      {share.message ? <Notice>{share.message}</Notice> : null}
    </Sheet>
  );
};
