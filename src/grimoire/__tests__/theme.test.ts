import fs from 'fs';
import path from 'path';

import { color, shadow, size, space, type } from '../theme.generated';

const { readTokens, render, target } = require('../../../scripts/generate-theme');

describe('thème Grimoire', () => {
  it('est à jour avec design/tokens.json (sinon : npm run theme)', () => {
    expect(fs.readFileSync(target, 'utf8')).toBe(render(readTokens()));
  });

  it('convertit les px en nombres et garde les ombres en chaînes', () => {
    expect(space.gap).toBe(8);
    expect(size.lettrine).toBe(48);
    expect(color.fieldCombat).toBe('#6a1a13');
    expect(shadow.active).toContain('inset 0 0 0 3px #e2a038');
    expect(type.sessionTitle).toEqual({ fontFamily: 'Almendra-Bold', fontSize: 19.5, lineHeight: 26 });
  });

  it('ne désigne que des polices embarquées', () => {
    for (const style of Object.values(type)) {
      const file = path.join(__dirname, '../../../assets/grimoire/polices', `${style.fontFamily}.ttf`);
      expect(fs.existsSync(file)).toBe(true);
    }
  });

  it('refuse une valeur qui n’est pas en px', () => {
    const tokens = readTokens();
    tokens.spacing.tokens[0].value = '1rem';
    expect(() => render(tokens)).toThrow('1rem');
  });
});
