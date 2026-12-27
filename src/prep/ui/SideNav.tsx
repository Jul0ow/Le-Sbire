import { Link, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font, ink, isHovered, NAV_WIDTH, RADIUS } from './kit';

export type PrepPage = 'library' | 'explore' | 'triage' | 'review' | 'boards';

const PAGES: { page: PrepPage; title: string }[] = [
  { page: 'library', title: 'Bibliothèque' },
  { page: 'explore', title: 'Explorer' },
  { page: 'triage', title: 'Trier' },
  { page: 'review', title: 'À revoir' },
  { page: 'boards', title: 'Tableaux' },
];

/** Page du menu à allumer pour une route de `app/prep` : un détail allume sa liste. */
export function pageOf(route: string | undefined): PrepPage | undefined {
  if (route === 'board') return 'boards';
  if (route === 'ambiance') return 'library';
  return PAGES.find((p) => p.page === route)?.page;
}

type Props = { current?: PrepPage; reviewCount?: number };

export function SideNav({ current, reviewCount }: Props) {
  return (
    <View role="navigation" aria-label="Préparer" style={styles.nav}>
      <Text style={styles.brand}>Le Sbire</Text>
      {PAGES.map(({ page, title }) => {
        const on = page === current;
        const count = page === 'review' ? reviewCount : undefined;
        return (
          <Link key={page} href={`/prep/${page}` as Href} asChild>
            <Pressable
              role="link"
              accessibilityLabel={count ? `${title}, ${count}` : title}
              {...({ 'aria-current': on ? 'page' : undefined } as object)}
              style={styles.hit}
            >
              {(s) => (
                <View style={[styles.link, (on || isHovered(s)) && styles.lit]}>
                  <Text style={[styles.text, on && styles.textOn]}>{title}</Text>
                  {count === undefined ? null : (
                    <View style={styles.count}>
                      <Text style={[styles.countText, on && styles.textOn]}>{count}</Text>
                    </View>
                  )}
                </View>
              )}
            </Pressable>
          </Link>
        );
      })}
      <View style={styles.spacer} />
      <Link href="/play" asChild>
        <Pressable role="link" accessibilityLabel="Jouer" style={styles.hit}>
          {(s) => (
            <View style={[styles.link, styles.play, isHovered(s) && styles.playHover]}>
              <Svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>
                <Path d="M2 1l9 5-9 5z" fill={ink.text} />
              </Svg>
              <Text style={[styles.text, styles.playText]}>Jouer</Text>
            </View>
          )}
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    width: NAV_WIDTH,
    flexShrink: 0,
    gap: 2,
    paddingVertical: 20,
    paddingHorizontal: 12,
    backgroundColor: ink.panel,
    borderRightWidth: 1,
    borderRightColor: ink.line,
  },
  brand: { paddingHorizontal: 12, paddingBottom: 18, fontFamily: font.title, fontSize: 22, lineHeight: 28, color: ink.text },
  /** `Link asChild` perd un style calculé : le survol se peint sur la vue intérieure. */
  hit: { borderRadius: RADIUS },
  link: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderRadius: RADIUS,
  },
  lit: { backgroundColor: ink.hover },
  text: { fontFamily: font.body, fontSize: 15, lineHeight: 20, color: ink.muted },
  textOn: { fontFamily: font.strong, color: ink.selected },
  count: { minWidth: 24, alignItems: 'center', paddingHorizontal: 7, borderWidth: 1, borderColor: ink.line, borderRadius: 10 },
  countText: { fontFamily: font.body, fontSize: 12, lineHeight: 18, color: ink.muted },
  spacer: { flex: 1 },
  play: { justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: ink.line },
  playHover: { backgroundColor: ink.hover, borderColor: ink.lineHover },
  playText: { color: ink.text },
});
