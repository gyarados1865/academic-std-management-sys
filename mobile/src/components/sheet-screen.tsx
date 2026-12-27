import type { ReactElement, ReactNode } from "react";
import { FlatList, KeyboardAvoidingView, Platform, View } from "react-native";

import { useColors } from "@/lib/theme";
import { Slab } from "./ui";

type Props<T> = { header: ReactNode; students: T[]; renderStudent: (student: T, index: number, last: boolean) => ReactElement; /** Left out when there is nothing to save. */ footer?: ReactNode; extra: unknown };

/** The layout both the register and the marksheet use: controls, a row for each student, and a save bar that stays in reach. */
export const SheetScreen = <T extends { id: string }>({ header, students, renderStudent, footer, extra }: Props<T>) => {
  const colors = useColors();
  return (
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== "web"} keyboardVerticalOffset={100} style={{ flex: 1 }}>
      <FlatList
        data={students}
        extraData={extra}
        keyExtractor={({ id }) => id}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={16}
        ListHeaderComponent={<View style={{ gap: 12, paddingBottom: 12 }}>{header}</View>}
        contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 14, width: "100%", maxWidth: 1000, alignSelf: "center" }}
        renderItem={({ item, index }) => {
          const last = index === students.length - 1;
          return (
            <Slab index={index} last={last}>
              {renderStudent(item, index, last)}
            </Slab>
          );
        }}
      />
      {footer && <View style={{ gap: 10, backgroundColor: colors.page, paddingHorizontal: 14, paddingVertical: 10 }}>{footer}</View>}
    </KeyboardAvoidingView>
  );
};
