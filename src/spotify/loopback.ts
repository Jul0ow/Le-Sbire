/** Spotify refuse `localhost`, qu'Expo ouvre par défaut : la même page sur 127.0.0.1, ou null si l'adresse convient. */
export function loopbackUrl(href: string): string | null {
  const url = new URL(href);
  if (url.hostname !== 'localhost') return null;
  url.hostname = '127.0.0.1';
  return url.toString();
}
