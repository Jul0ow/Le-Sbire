jest.mock('expo-router', () => ({ Link: ({ children }: { children: React.ReactNode }) => children }));

import { fireEvent, render, screen } from '@testing-library/react-native';

import { ConfirmDialog } from '../ConfirmDialog';
import { SearchField } from '../Field';
import { MoreMenu } from '../MoreMenu';
import { pageOf, SideNav } from '../SideNav';

test('un détail allume sa liste dans le menu', () => {
  expect(pageOf('board')).toBe('boards');
  expect(pageOf('ambiance')).toBe('library');
  expect(pageOf('triage')).toBe('triage');
  expect(pageOf(undefined)).toBeUndefined();
});

test('le menu lit le compteur d’À revoir, et le tait tant qu’il est inconnu', async () => {
  const { rerender } = await render(<SideNav current="review" reviewCount={7} />);
  expect(screen.getByRole('link', { name: 'À revoir, 7' })).toBeTruthy();
  await rerender(<SideNav current="review" />);
  expect(screen.getByRole('link', { name: 'À revoir' })).toBeTruthy();
  expect(screen.queryByText('0')).toBeNull();
});

test('« ··· » ouvre ses actions, puis se referme quand on en choisit une', async () => {
  const rename = jest.fn();
  await render(<MoreMenu items={[{ title: 'Renommer', onPress: rename }]} />);
  expect(screen.queryByText('Renommer')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Autres actions' }));
  await fireEvent.press(screen.getByText('Renommer'));
  expect(rename).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Renommer')).toBeNull();
});

test('la confirmation montre les conséquences et ne fait rien sans accord', async () => {
  const ok = jest.fn();
  const cancel = jest.fn();
  await render(
    <ConfirmDialog title="Supprimer" text="…" items={['Séance 12 : il en reste 5']} confirmLabel="Supprimer Forêt" onConfirm={ok} onCancel={cancel} />,
  );
  expect(screen.getByText('Séance 12 : il en reste 5')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Annuler' }));
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(ok).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Supprimer Forêt' }));
  expect(ok).toHaveBeenCalledTimes(1);
});

test('Échap vide la recherche', async () => {
  const onChange = jest.fn();
  await render(<SearchField label="Rechercher" value="for" onChange={onChange} />);
  await fireEvent(screen.getByLabelText('Rechercher'), 'keyPress', { nativeEvent: { key: 'Escape' } });
  expect(onChange).toHaveBeenCalledWith('');
});
