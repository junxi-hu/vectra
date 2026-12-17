import { LanguageError, type TextPosition, type Token } from './ast';

const KEYWORDS = new Set([
  'import', 'fn', 'let', 'const', 'if', 'else', 'while', 'for',
  'return', 'break', 'continue', 'true', 'false', 'void',
]);

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  let line = 1;
  let column = 1;

  const position = (): TextPosition => ({ index, line, column });

  const advance = (count = 1) => {
    for (let i = 0; i < count && index < source.length; i++) {
      const ch = source[index++];
      if (ch === '\n') {
        line += 1;
        column = 1;
      } else {
        column += 1;
      }
    }
  };

  const push = (kind: Token['kind'], text: string, start: TextPosition, value?: number | string) => {
    tokens.push({
      kind,
      text,
      value,
      ...start,
      endLine: line,
      endColumn: column,
    });
  };

  while (index < source.length) {
    const ch = source[index];
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      advance();
      continue;
    }

    if (ch === '/' && source[index + 1] === '/') {
      while (index < source.length && source[index] !== '\n') advance();
      continue;
    }

    if (ch === '/' && source[index + 1] === '*') {
      const start = position();
      advance(2);
      let closed = false;
      while (index < source.length) {
        if (source[index] === '*' && source[index + 1] === '/') {
          advance(2);
          closed = true;
          break;
        }
        advance();
      }
      if (!closed) throw new LanguageError('块注释没有结束符 */', start);
      continue;
    }

    const start = position();

    if (ch === '"' || ch === "'") {
      const quote = ch;
      advance();
      let value = '';
      let closed = false;
      while (index < source.length) {
        const current = source[index];
        if (current === quote) {
          advance();
          closed = true;
          break;
        }
        if (current === '\n') throw new LanguageError('字符串不能直接跨行', start);
        if (current === '\\') {
          advance();
          if (index >= source.length) break;
          const escaped = source[index];
          const escapes: Record<string, string> = {
            n: '\n', r: '\r', t: '\t', b: '\b', f: '\f',
            '\\': '\\', '"': '"', "'": "'", '0': '\0',
          };
          if (escaped === 'u') {
            const hex = source.slice(index + 1, index + 5);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
              throw new LanguageError('\\u 后需要四位十六进制字符', position());
            }
            value += String.fromCharCode(parseInt(hex, 16));
            advance(5);
          } else {
            value += escapes[escaped] ?? escaped;
            advance();
          }
        } else {
          value += current;
          advance();
        }
      }
      if (!closed) throw new LanguageError('字符串缺少右侧引号', start);
      push('string', source.slice(start.index, index), start, value);
      continue;
    }

    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(source[index + 1] ?? ''))) {
      if (ch === '0' && /[xXbB]/.test(source[index + 1] ?? '')) {
        const radix = source[index + 1].toLowerCase() === 'x' ? 16 : 2;
        advance(2);
        const digitsStart = index;
        const pattern = radix === 16 ? /[0-9a-fA-F_]/ : /[01_]/;
        while (index < source.length && pattern.test(source[index])) advance();
        const raw = source.slice(digitsStart, index).replace(/_/g, '');
        if (!raw) throw new LanguageError('数字缺少进制内容', start);
        const value = Number.parseInt(raw, radix);
        push('number', source.slice(start.index, index), start, value);
        continue;
      }

      while (index < source.length && /[0-9_]/.test(source[index])) advance();
      if (source[index] === '.' && source[index + 1] !== '.') {
        advance();
        while (index < source.length && /[0-9_]/.test(source[index])) advance();
      }
      if (/[eE]/.test(source[index])) {
        advance();
        if (/[+-]/.test(source[index])) advance();
        while (index < source.length && /[0-9_]/.test(source[index])) advance();
      }
      const raw = source.slice(start.index, index).replace(/_/g, '');
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new LanguageError('数字格式无效', start);
      push('number', source.slice(start.index, index), start, value);
      continue;
    }

    if (/[A-Za-z_\u0080-\uFFFF]/.test(ch)) {
      advance();
      while (index < source.length && /[A-Za-z0-9_\u0080-\uFFFF]/.test(source[index])) advance();
      const text = source.slice(start.index, index);
      push(KEYWORDS.has(text) ? 'keyword' : 'identifier', text, start);
      continue;
    }

    const three = source.slice(index, index + 3);
    if (three === '...') {
      advance(3);
      push('operator', '...', start);
      continue;
    }

    const two = source.slice(index, index + 2);
    if (['==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '++', '--', '->', '<<', '>>'].includes(two)) {
      advance(2);
      push('operator', two, start);
      continue;
    }

    if ('+-*/%=<>!&|^~?'.includes(ch)) {
      advance();
      push('operator', ch, start);
      continue;
    }

    if ('(){}[],;:'.includes(ch)) {
      advance();
      push('punctuation', ch, start);
      continue;
    }

    throw new LanguageError(`无法识别的字符“${ch}”`, start);
  }

  push('eof', '', position());
  return tokens;
}
