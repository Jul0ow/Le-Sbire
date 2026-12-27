import { Modal, StyleSheet, Text, View } from 'react-native';

import { Title } from '@/grimoire/Title';

import { Btn } from './Btn';
import { font, ink, RADIUS } from './kit';

type Props = {
  title: string;
  text: string;
  /** Conséquences ailleurs : tableaux touchés, par exemple. */
  items?: string[];
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Pour ce qui détruit ou déborde sur d'autres écrans. À monter seulement quand on demande :
 * le focus arrive alors sur Annuler, puis revient au bouton d'origine.
 */
export function ConfirmDialog({ title, text, items = [], confirmLabel, busy, onConfirm, onCancel }: Props) {
  return (
    <Modal transparent aria-label={title} onRequestClose={onCancel}>
      <View style={styles.scrim}>
        <View style={styles.box}>
          <Title size={23} level={2} lines={2} style={styles.title}>
            {title}
          </Title>
          <Text style={styles.text}>{text}</Text>
          {items.length ? (
            <View role="list" style={styles.items}>
              {items.map((item) => (
                <View key={item} role="listitem" style={styles.item}>
                  <Text aria-hidden style={styles.itemText}>
                    •
                  </Text>
                  <Text style={[styles.itemText, styles.grow]}>{item}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <View style={styles.actions}>
            <Btn title="Annuler" onPress={onCancel} />
            <Btn kind="primary" title={confirmLabel} disabled={busy} onPress={onConfirm} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: ink.scrim,
  },
  box: {
    width: 440,
    maxWidth: '100%',
    paddingTop: 22,
    paddingHorizontal: 24,
    paddingBottom: 20,
    backgroundColor: ink.hover,
    borderWidth: 1,
    borderColor: ink.line,
    borderRadius: RADIUS,
    boxShadow: '0 16px 48px rgba(0,0,0,0.6)',
  },
  title: { fontFamily: font.title, fontSize: 23, lineHeight: 28, color: ink.text },
  text: { marginTop: 10, fontFamily: font.body, fontSize: 15, lineHeight: 22, color: ink.muted },
  items: { marginTop: 12, paddingTop: 12, gap: 4, borderTopWidth: 1, borderTopColor: ink.line },
  item: { flexDirection: 'row', gap: 10 },
  itemText: { fontFamily: font.body, fontSize: 14, lineHeight: 21, color: ink.muted },
  grow: { flex: 1 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 20 },
});
