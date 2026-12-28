import { createElement, useId } from 'react';
import { StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { font, ink, RADIUS } from './kit';

type FieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  /** Propositions du navigateur pendant la frappe. */
  suggestions?: string[];
  /** Assez haut pour le doigt, sur téléphone. */
  tall?: boolean;
};

/** Champ avec son libellé au-dessus. */
export function Field({ label, suggestions, tall, ...input }: FieldProps) {
  const listId = useId();
  return (
    <View style={styles.field}>
      <Text aria-hidden style={styles.label}>
        {label}
      </Text>
      <TextInput
        ref={(node) => {
          if (suggestions) (node as unknown as Element | null)?.setAttribute?.('list', listId);
        }}
        accessibilityLabel={label}
        placeholderTextColor={ink.faint}
        {...input}
        style={[styles.input, tall && styles.tall]}
      />
      {suggestions
        ? createElement('datalist', { id: listId }, suggestions.map((value) => createElement('option', { key: value, value })))
        : null}
    </View>
  );
}

type SearchProps = {
  autoFocus?: boolean;
  label: string;
  placeholder?: string;
  value: string;
  onChange: (q: string) => void;
  style?: StyleProp<ViewStyle>;
};

/** Champ de recherche ; Échap le vide. */
export function SearchField({ label, placeholder = 'Rechercher', value, onChange, autoFocus, style }: SearchProps) {
  return (
    <View style={[styles.search, style]}>
      <TextInput
        inputMode="search"
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={ink.faint}
        value={value}
        autoFocus={autoFocus}
        onChangeText={onChange}
        onKeyPress={(e) => {
          if (e.nativeEvent.key === 'Escape') onChange('');
        }}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  search: { flexShrink: 1, minWidth: 150 },
  label: { fontFamily: font.body, fontSize: 13, lineHeight: 18, color: ink.muted },
  input: {
    width: '100%',
    height: 38,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: ink.line,
    borderRadius: RADIUS,
    backgroundColor: ink.page,
    fontFamily: font.body,
    fontSize: 14,
    color: ink.text,
  },
  tall: { height: 48, fontSize: 16 },
});
