import { EditorState, Compartment, StateField, Prec, type Range } from '@codemirror/state';
import {
  EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter,
  drawSelection, rectangularSelection, tooltips, hoverTooltip, Decoration,
  type DecorationSet,
} from '@codemirror/view';
import {
  defaultKeymap, history, historyKeymap, indentWithTab,
} from '@codemirror/commands';
import {
  bracketMatching, indentOnInput, syntaxHighlighting, HighlightStyle, indentUnit,
} from '@codemirror/language';
import {
  autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap,
  type CompletionContext, type CompletionResult,
} from '@codemirror/autocomplete';
import { lintKeymap, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { searchKeymap, highlightSelectionMatches, openSearchPanel } from '@codemirror/search';
import { tags } from '@lezer/highlight';
import { LIBRARIES, BUILTIN_CONSTANTS } from '../language/api';

const PAIR_DATA = {
  closeBrackets: {
    brackets: ['(', '[', '{', '"', "'", '（', '【', '｛', '“', '‘'],
    before: ')]};:,，。；）】｝”’',
  },
};
import { parseChi } from '../language/parser';
import { checkProgram, type CheckIssue } from '../language/checker';

const chiTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: '#0e1519',
    color: '#d2ddd6',
    fontSize: '13px',
    fontFamily: '"Cascadia Code", "JetBrains Mono", Consolas, "Microsoft YaHei", monospace',
  },
  '.cm-scroller': {
    overflow: 'auto',
    lineHeight: '1.7',
    fontFamily: 'inherit',
  },
  '.cm-content': { padding: '15px 0 80px', caretColor: '#94e3c6' },
  '.cm-line': { padding: '0 18px 0 12px' },
  '.cm-gutters': {
    backgroundColor: '#0e1519',
    color: '#688072',
    border: 'none',
    paddingLeft: '10px',
  },
  '.cm-lineNumbers .cm-gutterElement': { minWidth: '38px', paddingRight: '12px' },
  '.cm-activeLineGutter': { backgroundColor: '#142024', color: '#8ca296' },
  '.cm-activeLine': { backgroundColor: '#121e22' },
  '&.cm-focused': { outline: 'none' },
  '.cm-cursor': { borderLeftColor: '#94e3c6', borderLeftWidth: '2px' },
  '.cm-selectionBackground, ::selection': { backgroundColor: '#315f91 !important' },
  '.cm-focused .cm-selectionBackground': { backgroundColor: '#386fa8 !important' },
  '.cm-selectionMatch': { backgroundColor: '#477b9140', outline: '1px solid #6cabb955' },
  '.cm-matchingBracket': {
    backgroundColor: '#4d8f8040',
    outline: '1px solid #79d6bb',
    color: '#e7fff6',
    fontWeight: '700',
  },
  '.cm-nonmatchingBracket': { backgroundColor: '#a83e4855', outline: '1px solid #ff8d95' },
  '.cm-panels': { backgroundColor: '#131e22', color: '#c7d6cc', borderColor: '#2a3b34' },
  '.cm-panels input': { backgroundColor: '#0b1315', color: '#d7e4db', border: '1px solid #31463c', borderRadius: '3px' },
  '.cm-panels button': { color: '#9db3a6' },
  '.cm-searchMatch': { backgroundColor: '#34584e', outline: '1px solid #527d6c' },
  '.cm-tooltip': {
    backgroundColor: '#162226',
    border: '1px solid #30453b',
    color: '#c9d9cf',
    borderRadius: '5px',
    boxShadow: '0 12px 34px #0009',
  },
  '.cm-tooltip-autocomplete ul li': { padding: '3px 8px' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: '#1d332b', color: '#eef9f2' },
  '.cm-tooltip-autocomplete .cm-completionDetail': { color: '#789587', fontStyle: 'normal' },
  '.cm-tooltip-hover': { padding: '9px 12px', maxWidth: '440px', lineHeight: '1.7' },
  '.cm-diagnostic-error': { borderLeft: '3px solid #ef8589' },
  '.cm-diagnostic-warning': { borderLeft: '3px solid #d7b57b' },
});

const chiHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.modifier], color: '#d3a6f2' },
  { tag: tags.controlKeyword, color: '#c39ae8', fontWeight: '600' },
  { tag: tags.function(tags.variableName), color: '#7cc7ef' },
  { tag: tags.definition(tags.function(tags.variableName)), color: '#82d6f4' },
  { tag: tags.variableName, color: '#dce6df' },
  { tag: tags.definition(tags.variableName), color: '#b7e6d1' },
  { tag: tags.number, color: '#ffbd86' },
  { tag: tags.string, color: '#b8df8e' },
  { tag: tags.escape, color: '#f0d58b' },
  { tag: tags.comment, color: '#789384', fontStyle: 'italic' },
  { tag: tags.operator, color: '#79e0d2' },
  { tag: tags.punctuation, color: '#a9bcb3' },
  { tag: tags.bracket, color: '#b8c9df' },
  { tag: tags.typeName, color: '#f0cf7d' },
  { tag: tags.bool, color: '#ff9e91' },
  { tag: tags.constant(tags.name), color: '#f2c777' },
]);

const KEYWORDS = [
  'import', 'fn', 'let', 'const', 'if', 'else', 'while', 'for',
  'return', 'break', 'continue', 'true', 'false', 'int', 'float',
  'bool', 'string', 'void',
];

function completionSource(context: CompletionContext): CompletionResult | null {
  const word = context.matchBefore(/[A-Za-z_][A-Za-z0-9_]*/);
  if (!word || (word.from === word.to && !context.explicit)) return null;

  const before = context.state.doc.sliceString(0, word.from);
  const importMatch = before.match(/import\s+([A-Za-z_]*)$/);
  if (importMatch) {
    return {
      from: word.from,
      options: LIBRARIES.filter((lib) => lib.id !== 'core').map((lib) => ({
        label: lib.id,
        type: 'module',
        detail: lib.name,
      })),
    };
  }

  const imported = new Set<string>();
  for (const match of context.state.doc.toString().matchAll(/import\s+([A-Za-z_][A-Za-z0-9_]*)/g)) {
    imported.add(match[1]);
  }

  const options: {
    label: string;
    type: string;
    detail?: string;
    info?: string;
    apply?: string;
  }[] = [
    ...KEYWORDS.map((label) => ({ label, type: 'keyword', detail: '语言关键字' })),
    ...Object.entries(BUILTIN_CONSTANTS).map(([label, info]) => ({
      label, type: 'constant', detail: info.type, info: info.description,
    })),
  ];

  for (const lib of LIBRARIES) {
    if (lib.id !== 'core' && !imported.has(lib.id)) continue;
    for (const fn of lib.functions) {
      const params = fn.params.map((p) => `${p.name}${p.optional ? '?' : ''}: ${p.type}`).join(', ');
      options.push({
        label: fn.name,
        type: 'function',
        detail: `(${params}) -> ${fn.returns}`,
        apply: `${fn.name}(${(fn.params).map((p) => p.name).join(', ')})`,
      });
    }
  }

  // apply 中的参数名仅供 Tab 逐个替换；简化版直接选中整个参数列表。
  return {
    from: word.from,
    options,
    validFor: /^[A-Za-z_][A-Za-z0-9_]*$/,
  };
}

function hoverSource(view: EditorView, pos: number) {
  const word = view.state.doc.sliceString(
    Math.max(0, pos - 48), Math.min(view.state.doc.length, pos + 48),
  );
  const match = word.match(/[A-Za-z_][A-Za-z0-9_]*/g);
  if (!match) return null;
  const token = match.find((item) => word.indexOf(item) <= pos && word.indexOf(item) + item.length >= pos);
  if (!token) return null;

  const contents = document.createElement('div');
  contents.style.whiteSpace = 'pre-wrap';
  for (const lib of LIBRARIES) {
    const fn = lib.functions.find((item) => item.name === token);
    if (fn) {
      const params = fn.params.map((p) => `${p.name}${p.optional ? '?' : ''}: ${p.type}`).join(', ');
      contents.textContent = `${fn.name}(${params}) → ${fn.returns}\n${fn.description}\n库：${lib.name}`;
      return { pos, create: () => ({ dom: contents }) };
    }
  }
  const constant = BUILTIN_CONSTANTS[token];
  if (constant) {
    contents.textContent = `${token}: ${constant.type}\n${constant.description}`;
    return { pos, create: () => ({ dom: contents }) };
  }
  return null;
}

const CONTROL_WORDS = new Set(['if', 'else', 'while', 'for', 'return', 'break', 'continue']);
const DECL_WORDS = new Set(['import', 'fn', 'let', 'const']);
const TYPE_WORDS = new Set(['float', 'int', 'bool', 'string', 'void', 'any']);
const LITERAL_WORDS = new Set(['true', 'false']);
const LIBRARY_FUNCTIONS = new Set(LIBRARIES.flatMap((library) => library.functions.map((fn) => fn.name)));
const BUILTIN_NAMES = new Set(Object.keys(BUILTIN_CONSTANTS));

function buildHighlightDecorations(source: string): DecorationSet {
  const ranges: Range<Decoration>[] = [];
  const add = (from: number, to: number, className: string) => {
    if (to > from) ranges.push(Decoration.mark({ class: className }).range(from, to));
  };
  const regex = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b|\b0x[0-9a-fA-F]+\b)|([A-Za-z_][A-Za-z0-9_]*)|(\b(?:PI|TAU|E)\b)|([{}()[\]【】｛｝（）])/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(source))) {
    const [full, comment, string, number, word] = match;
    const from = match.index;
    const to = from + full.length;
    if (comment) add(from, to, 'tok-comment');
    else if (string) {
      add(from, to, 'tok-string');
      const escape = /\\(?:n|r|t|b|f|v|0|\\|"|'|u[0-9a-fA-F]{4})/g;
      let escaped: RegExpExecArray | null;
      while ((escaped = escape.exec(full))) {
        add(from + escaped.index, from + escaped.index + escaped[0].length, 'tok-escape');
      }
    } else if (number) add(from, to, 'tok-number');
    else if (word) {
      if (CONTROL_WORDS.has(word)) add(from, to, 'tok-control');
      else if (DECL_WORDS.has(word)) add(from, to, 'tok-keyword');
      else if (TYPE_WORDS.has(word)) add(from, to, 'tok-type');
      else if (LITERAL_WORDS.has(word)) add(from, to, 'tok-literal');
      else if (BUILTIN_NAMES.has(word)) add(from, to, 'tok-constant');
      else if (LIBRARY_FUNCTIONS.has(word) || /^\s*\(/.test(source.slice(to))) add(from, to, 'tok-function');
    } else if (match[6]) {
      add(from, to, 'tok-bracket');
    }
  }
  return Decoration.set(ranges, true);
}

const scanCodeContext = (source: string) => {
  let quote = '';
  let lineComment = false;
  let blockComment = false;
  let depth = 0;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    const next = source[i + 1];
    if (lineComment) {
      if (char === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === '*' && next === '/') { blockComment = false; i++; }
      continue;
    }
    if (quote) {
      if (char === '\\') i++;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '/' && next === '/') { lineComment = true; i++; continue; }
    if (char === '/' && next === '*') { blockComment = true; i++; continue; }
    if (char === '"' || char === "'" || char === '“' || char === '‘') {
      quote = char === '“' ? '”' : char === '‘' ? '’' : char;
      continue;
    }
    if ('([{（［【｛'.includes(char)) depth++;
    else if (')]}）］】｝'.includes(char)) depth = Math.max(0, depth - 1);
  }
  return { inString: !!quote || blockComment, depth };
};

const autoIndentEnter = (view: EditorView): boolean => {
  const { state } = view;
  const range = state.selection.main;
  if (!range.empty || range.from !== range.to) return false;
  const line = state.doc.lineAt(range.head);
  const after = line.text.slice(range.head - line.from);
  const context = scanCodeContext(state.doc.sliceString(0, range.head));
  if (context.inString) return false;
  const inner = '  '.repeat(context.depth);
  const outer = '  '.repeat(Math.max(0, context.depth - 1));
  const closesOnSameLine = /^\s*[)}\]】｝）］]/.test(after);
  const insert = closesOnSameLine ? `\n${inner}\n${outer}` : `\n${inner}`;
  const cursor = range.head + 1 + inner.length;
  view.dispatch(state.update({
    changes: { from: range.head, insert },
    selection: { anchor: cursor },
    userEvent: 'input',
    scrollIntoView: true,
  }));
  return true;
};

const highlightField = StateField.define<DecorationSet>({
  create: (state) => buildHighlightDecorations(state.doc.toString()),
  update: (decorations, transaction) => transaction.docChanged
    ? buildHighlightDecorations(transaction.state.doc.toString())
    : decorations.map(transaction.changes),
  provide: (field) => EditorView.decorations.from(field),
});

export class ChiEditor {
  view: EditorView;
  private lintCompartment = new Compartment();
  private onChangeCallback?: (source: string) => void;
  private lastIssues: CheckIssue[] = [];
  private applyingProgrammaticValue = false;

  constructor(parent: HTMLElement, initialSource: string) {
    const state = EditorState.create({
      doc: initialSource,
      extensions: [
        history(),
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        drawSelection(),
        rectangularSelection(),
        EditorState.languageData.of(() => [PAIR_DATA]),
        indentUnit.of('  '),
        closeBrackets(),
        bracketMatching({ maxScanDistance: 20000 }),
        indentOnInput(),
        highlightSelectionMatches({ highlightWordAroundCursor: true, minSelectionLength: 2 }),
        highlightField,
        tooltips({ position: 'absolute' }),
        syntaxHighlighting(chiHighlight),
        EditorView.lineWrapping,
        autocompletion({ override: [completionSource], activateOnTyping: true }),
        hoverTooltip(hoverSource),
        Prec.high(keymap.of([
          { key: 'Enter', run: autoIndentEnter },
          ...closeBracketsKeymap,
        ])),
        keymap.of([
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
          ...completionKeymap,
          ...lintKeymap,
          indentWithTab,
        ]),
        chiTheme,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            if (!this.applyingProgrammaticValue) this.onChangeCallback?.(update.state.doc.toString());
            this.scheduleCheck();
          }
        }),
        this.lintCompartment.of([]),
        EditorView.theme({
          '.tok-comment': { color: '#789384', fontStyle: 'italic' },
          '.tok-string': { color: '#b8df8e' },
          '.tok-escape': { color: '#f0d58b' },
          '.tok-number': { color: '#ffbd86' },
          '.tok-keyword': { color: '#d3a6f2' },
          '.tok-control': { color: '#c39ae8', fontWeight: '600' },
          '.tok-type': { color: '#f0cf7d' },
          '.tok-function': { color: '#7cc7ef' },
          '.tok-literal': { color: '#ff9e91' },
          '.tok-constant': { color: '#f2c777', fontWeight: '600' },
          '.tok-bracket': { color: '#b8c9df' },
        }),
      ],
    });
    this.view = new EditorView({ state, parent });
    this.scheduleCheck();
  }

  onChange(callback: (source: string) => void): void {
    this.onChangeCallback = callback;
  }

  get value(): string {
    return this.view.state.doc.toString();
  }

  setValue(source: string): void {
    this.applyingProgrammaticValue = true;
    this.view.dispatch({ changes: { from: 0, to: this.view.state.doc.length, insert: source } });
    this.applyingProgrammaticValue = false;
    this.scheduleCheck();
  }

  focus(): void {
    this.view.focus();
  }

  openSearch(): void {
    this.view.focus();
    openSearchPanel(this.view);
  }

  private timer: number | undefined;
  private scheduleCheck(): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.check(), 260);
  }

  check(): CheckIssue[] {
    const source = this.value;
    let issues: CheckIssue[] = [];
    try {
      const program = parseChi(source);
      issues = checkProgram(program).issues;
    } catch (error) {
      const err = error as { message: string; pos?: { line: number; column: number; index: number }; length?: number };
      if (err.pos) {
        issues = [{
          message: err.message,
          line: err.pos.line,
          column: err.pos.column,
          length: err.length ?? 1,
          severity: 'error',
        }];
      }
    }
    this.lastIssues = issues;
    const diagnostics: Diagnostic[] = issues.map((issue) => {
      const line = this.view.state.doc.line(Math.min(issue.line, this.view.state.doc.lines));
      const from = Math.min(line.from + issue.column - 1, line.to);
      return {
        from,
        to: Math.min(line.to, from + Math.max(1, issue.length)),
        severity: issue.severity,
        message: issue.message,
      };
    });
    this.view.dispatch(setDiagnostics(this.view.state, diagnostics));
    return issues;
  }

  reveal(line: number, column = 1): void {
    const safeLine = Math.max(1, Math.min(line, this.view.state.doc.lines));
    const info = this.view.state.doc.line(safeLine);
    const pos = Math.min(info.to, info.from + Math.max(0, column - 1));
    this.view.dispatch({
      selection: { anchor: pos },
      scrollIntoView: true,
    });
    this.view.focus();
  }

  getIssues(): CheckIssue[] {
    return this.lastIssues;
  }
}
