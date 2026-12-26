import { loopbackUrl } from '../loopback';

it('remplace localhost en gardant le port, la page et les paramètres', () => {
  expect(loopbackUrl('http://localhost:8081/grimoire?n=5')).toBe('http://127.0.0.1:8081/grimoire?n=5');
});

it('laisse les autres adresses', () => {
  expect(loopbackUrl('http://127.0.0.1:8081/lab')).toBeNull();
  expect(loopbackUrl('https://sbire.expo.app/')).toBeNull();
});
