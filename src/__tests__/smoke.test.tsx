import { render, screen } from '@testing-library/react-native';

import { ScreenShell } from '@/ui/ScreenShell';

describe('ScreenShell', () => {
  it('affiche le titre', async () => {
    await render(<ScreenShell title="Le Sbire" />);
    expect(screen.getByText('Le Sbire')).toBeTruthy();
  });
});
