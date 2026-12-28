import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View, type HostInstance, type StyleProp, type ViewStyle } from 'react-native';

import { Btn } from './Btn';
import { font, ink, isHovered, RADIUS, web } from './kit';

export type MenuItem = { title: string; onPress: () => void; /** Choix en cours. */ on?: boolean };

const WIDTH = 230;
const ROW = 36;
const GAP = 6;
const EDGE = 8;

type Props = {
  items: MenuItem[];
  label?: string;
  /** Texte du bouton, à la place de « ··· ». */
  title?: string;
  /** Sans filet tant qu'on ne le survole pas. */
  quiet?: boolean;
  onOpen?: () => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * Bouton « ··· » et ses actions rares. La Modal tient le menu au-dessus de tout, garde le focus,
 * se ferme avec Échap et rend le focus au bouton.
 */
export function MoreMenu({ items, label = 'Autres actions', title, quiet, onOpen, style }: Props) {
  const { height } = useWindowDimensions();
  const trigger = useRef<HostInstance>(null);
  const rows = useRef<(HostInstance | null)[]>([]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);

  const close = () => setOpen(false);
  const show = () => {
    onOpen?.();
    setAt(null);
    setOpen(true);
    trigger.current?.measureInWindow((x, y, w, h) => {
      const tall = items.length * ROW + 10;
      const below = y + h + GAP;
      const top = below + tall + EDGE > height ? y - GAP - tall : below;
      setAt({ top: Math.max(EDGE, top), left: Math.max(EDGE, x + w - WIDTH) });
    });
  };
  const onKeyDown = (i: number) => (e: { key: string; preventDefault: () => void }) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    rows.current[(i + step + items.length) % items.length]?.focus();
  };

  return (
    <>
      <Btn
        ref={trigger}
        icon={!title}
        title={title ?? '···'}
        label={label}
        expanded={open}
        onPress={show}
        style={[quiet && styles.quiet, style]}
      />
      {open ? (
        <Modal transparent aria-label={label} onRequestClose={close}>
          {/* Le menu avant le voile : la Modal donne le focus au premier élément. */}
          <View role="menu" aria-label={label} style={[styles.menu, at ?? styles.unplaced]}>
            {items.map((item, i) => (
              <Pressable
                key={`${i} ${item.title}`}
                ref={(node) => {
                  rows.current[i] = node;
                }}
                role="menuitem"
                {...(item.on === undefined ? null : web({ role: 'menuitemradio', 'aria-checked': item.on }))}
                accessibilityLabel={item.title}
                onPress={() => {
                  close();
                  item.onPress();
                }}
                style={(s) => [styles.item, isHovered(s) && styles.itemHover]}
                {...({ onKeyDown: onKeyDown(i) } as object)}
              >
                <Text numberOfLines={1} style={[styles.text, item.on && styles.textOn]}>
                  {item.title}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable aria-hidden tabIndex={-1} testID="menu-voile" onPress={close} style={styles.veil} />
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  veil: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, cursor: 'auto' },
  menu: {
    position: 'absolute',
    zIndex: 1,
    width: WIDTH,
    padding: 4,
    backgroundColor: ink.hover,
    borderWidth: 1,
    borderColor: ink.line,
    borderRadius: RADIUS,
    boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
  },
  unplaced: { top: 0, left: 0, opacity: 0 },
  item: { height: ROW, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 3 },
  itemHover: { backgroundColor: ink.panel },
  text: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: ink.text },
  textOn: { color: ink.selected },
  quiet: { borderColor: 'transparent' },
});
