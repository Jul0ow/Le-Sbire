// Génère src/grimoire/theme.generated.ts depuis design/tokens.json : `npm run theme`.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = path.join(root, 'design/tokens.json');
const target = path.join(root, 'src/grimoire/theme.generated.ts');

// Sur Android, chaque graisse est une police à part, nommée d'après son fichier.
const FONT_FILES = {
  'display-700': 'Almendra-Bold',
  'ui-400': 'FiraSans-Regular',
  'ui-500': 'FiraSans-Medium',
  'condensed-500': 'FiraSansExtraCondensed-Medium',
};

const camel = (s) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase());

function dp(value) {
  const m = /^(-?[\d.]+)px$/.exec(value);
  if (!m) throw new Error(`Valeur en px attendue : ${value}`);
  return Number(m[1]);
}

function block(name, entries) {
  const lines = entries.map(([key, value, usage]) => {
    const doc = usage ? `  /** ${usage} */\n` : '';
    return `${doc}  ${key}: ${typeof value === 'string' ? `'${value}'` : value},`;
  });
  return `export const ${name} = {\n${lines.join('\n')}\n} as const;\n`;
}

/** Jetons `prefix-nom` vers `nom`. */
const strip = (prefix, tokens, convert) =>
  tokens.map((t) => [camel(t.name.replace(new RegExp(`^${prefix}-`), '')), convert(t.value), t.usage]);

function render(tokens) {
  const type = tokens.type.groups.flatMap((group) =>
    group.styles.map((s) => {
      const font = FONT_FILES[`${group.family}-${s.fontWeight}`];
      if (!font) throw new Error(`Police inconnue : ${group.family} ${s.fontWeight}`);
      return [
        camel(s.name),
        `{ fontFamily: '${font}', fontSize: ${dp(s.fontSize)}, lineHeight: ${dp(s.lineHeight)} }`,
        s.usage,
      ];
    }),
  );
  const typeBlock = `export const type = {\n${type
    .map(([k, v, usage]) => `  /** ${usage} */\n  ${k}: ${v},`)
    .join('\n')}\n} as const;\n`;

  return [
    '// Fichier généré par scripts/generate-theme.js depuis design/tokens.json. Ne pas modifier.\n',
    block('color', tokens.color.tokens.map((t) => [camel(t.name), t.value, t.usage])),
    block('space', strip('space', tokens.spacing.tokens, dp)),
    block('radius', strip('radius', tokens.radius.tokens, dp)),
    block('size', strip('size', tokens.size.tokens, dp)),
    block('shadow', strip('shadow', tokens.shadow.tokens, String)),
    typeBlock,
  ].join('\n');
}

const readTokens = () => JSON.parse(fs.readFileSync(source, 'utf8'));

module.exports = { render, readTokens, target };

if (require.main === module) {
  fs.writeFileSync(target, render(readTokens()));
}
