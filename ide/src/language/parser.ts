import type {
  AssignExpr, BinaryExpr, BlockStmt, CallExpr, Expr, ForStmt, FunctionDecl,
  IfStmt, ImportDecl, IndexExpr, Param, Program, Stmt, Token, TypeNode,
  UnaryExpr, VarDecl, WhileStmt,
} from './ast';
import { LanguageError } from './ast';
import { tokenize } from './lexer';

const BINARY_PRECEDENCE: Record<string, number> = {
  '||': 1,
  '&&': 2,
  '|': 3,
  '^': 4,
  '&': 5,
  '==': 6,
  '!=': 6,
  '<': 7,
  '>': 7,
  '<=': 7,
  '>=': 7,
  '<<': 8,
  '>>': 8,
  '+': 9,
  '-': 9,
  '*': 10,
  '/': 10,
  '%': 10,
};

const ASSIGNMENTS = new Set(['=', '+=', '-=', '*=', '/=', '%=']);

export class Parser {
  private tokens: Token[];
  private current = 0;

  constructor(source: string) {
    this.tokens = tokenize(source);
  }

  parse(): Program {
    const start = this.peek();
    const body: Stmt[] = [];
    while (!this.is('eof')) body.push(this.parseStatement());
    return { kind: 'Program', body, pos: start, end: this.previous() };
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.current + offset, this.tokens.length - 1)];
  }

  private previous(): Token {
    return this.tokens[Math.max(0, this.current - 1)];
  }

  private is(kind: Token['kind'], text?: string): boolean {
    const token = this.peek();
    return token.kind === kind && (text === undefined || token.text === text);
  }

  private match(kind: Token['kind'], ...texts: string[]): Token | undefined {
    if (this.is(kind) && (texts.length === 0 || texts.includes(this.peek().text))) {
      return this.tokens[this.current++];
    }
    return undefined;
  }

  private expect(kind: Token['kind'], text?: string, message?: string): Token {
    const token = this.peek();
    if (!this.is(kind, text)) {
      const wanted = message ?? (text ? `需要“${text}”` : `需要${kind}`);
      const found = token.kind === 'eof' ? '文件结尾' : `“${token.text}”`;
      throw new LanguageError(`${wanted}，但遇到了${found}`, token);
    }
    this.current++;
    return token;
  }

  private identifier(message = '需要标识符'): Token {
    return this.expect('identifier', undefined, message);
  }

  private parseType(): TypeNode {
    const name = this.peek();
    if (!this.is('identifier') && !this.is('keyword')) {
      throw new LanguageError('需要类型名，例如 float、int 或 bool', name);
    }
    this.current++;
    let element: string | undefined;
    if (this.match('punctuation', '[')) {
      this.expect('punctuation', ']', '数组类型需要“]”');
      element = name.text;
    }
    return { name: name.text, element, pos: name };
  }

  private parseStatement(): Stmt {
    if (this.match('keyword', 'import')) return this.parseImport();
    if (this.match('keyword', 'fn')) return this.parseFunction();
    if (this.peek().kind === 'keyword' && ['let', 'const'].includes(this.peek().text)) {
      this.current++;
      return this.parseVar();
    }
    if (this.match('punctuation', '{')) return this.parseBlockAfterBrace();
    if (this.match('keyword', 'if')) return this.parseIf();
    if (this.match('keyword', 'while')) return this.parseWhile();
    if (this.match('keyword', 'for')) return this.parseFor();
    if (this.match('keyword', 'return')) return this.parseReturn();
    if (this.match('keyword', 'break')) {
      const token = this.previous();
      this.consumeSemicolon();
      return { kind: 'Break', pos: token };
    }
    if (this.match('keyword', 'continue')) {
      const token = this.previous();
      this.consumeSemicolon();
      return { kind: 'Continue', pos: token };
    }
    return this.parseExpressionStatement();
  }

  private parseImport(): ImportDecl {
    const start = this.previous();
    let library: string;
    if (this.peek().kind === 'string') {
      library = String(this.peek().value);
      this.current++;
    } else {
      library = this.identifier('import 后需要库名，例如 import draw').text;
    }
    if (this.match('identifier', 'as')) {
      throw new LanguageError('当前版本不支持命名空间别名；库函数直接调用即可', this.previous());
    }
    this.consumeSemicolon();
    return { kind: 'Import', library, pos: start };
  }

  private parseFunction(): FunctionDecl {
    const start = this.previous();
    const name = this.identifier('函数需要名称');
    this.expect('punctuation', '(', '函数名后需要“(”');
    const params: Param[] = [];
    if (!this.is('punctuation', ')')) {
      do {
        const paramName = this.identifier('需要参数名');
        let type: TypeNode | undefined;
        if (this.match('punctuation', ':')) type = this.parseType();
        params.push({ name: paramName.text, type, pos: paramName });
      } while (this.match('punctuation', ','));
    }
    this.expect('punctuation', ')', '参数列表后需要“)”');
    let returnType: TypeNode | undefined;
    if (this.match('operator', '->') || this.match('punctuation', ':')) {
      returnType = this.parseType();
    }
    if (!this.is('punctuation', '{')) {
      throw new LanguageError('函数体需要以“{”开始', this.peek());
    }
    this.current++;
    const body = this.parseBlockAfterBrace();
    return { kind: 'Function', name: name.text, params, returnType, body, pos: start };
  }

  private parseVar(): VarDecl {
    const start = this.previous();
    const mutable = start.text === 'let';
    const name = this.identifier(mutable ? 'let 后需要变量名' : 'const 后需要常量名');
    let type: TypeNode | undefined;
    if (this.match('punctuation', ':')) type = this.parseType();
    let init: Expr | undefined;
    if (this.match('operator', '=')) init = this.parseExpression();
    if (!init && !type) {
      throw new LanguageError('变量需要初始值或显式类型，例如 let x = 0;', this.peek());
    }
    this.consumeSemicolon();
    return { kind: 'Var', name: name.text, type, init, mutable, pos: start };
  }

  private parseBlockAfterBrace(): BlockStmt {
    const start = this.previous();
    const body: Stmt[] = [];
    while (!this.is('eof') && !this.is('punctuation', '}')) body.push(this.parseStatement());
    this.expect('punctuation', '}', '代码块缺少“}”');
    return { kind: 'Block', body, pos: start, end: this.previous() };
  }

  private parseCondition(): Expr {
    if (this.match('punctuation', '(')) {
      const expr = this.parseExpression();
      this.expect('punctuation', ')', '条件表达式后需要“)”');
      return expr;
    }
    return this.parseExpression();
  }

  private parseIf(): IfStmt {
    const start = this.previous();
    const test = this.parseCondition();
    const consequent = this.parseStatement();
    let alternate: Stmt | undefined;
    if (this.match('keyword', 'else')) alternate = this.parseStatement();
    return { kind: 'If', test, consequent, alternate, pos: start };
  }

  private parseWhile(): WhileStmt {
    const start = this.previous();
    const test = this.parseCondition();
    const body = this.parseStatement();
    return { kind: 'While', test, body, pos: start };
  }

  private parseFor(): ForStmt {
    const start = this.previous();
    const parenthesized = this.match('punctuation', '(');

    let init: VarDecl | Expr | undefined;
    if (!this.is('punctuation', ';')) {
      if (this.peek().kind === 'keyword' && ['let', 'const'].includes(this.peek().text)) {
        this.current++;
        const declaration = this.parseVar();
        // parseVar 已消费分号；for 头部允许相同行为。
        init = declaration;
      } else {
        init = this.parseExpression();
        this.expect('punctuation', ';', 'for 初始化表达式后需要“;”');
      }
    } else {
      this.current++;
    }

    let test: Expr | undefined;
    if (!this.is('punctuation', ';')) test = this.parseExpression();
    this.expect('punctuation', ';', 'for 条件后需要“;”');

    let update: Expr | undefined;
    if (!this.is('punctuation', ')') && !this.is('punctuation', '{')) update = this.parseExpression();

    if (parenthesized) this.expect('punctuation', ')', 'for 头部缺少“)”');
    const body = this.parseStatement();
    return { kind: 'For', init, test, update, body, pos: start };
  }

  private parseReturn(): Stmt {
    const start = this.previous();
    let value: Expr | undefined;
    if (!this.is('punctuation', ';') && !this.is('punctuation', '}') && !this.is('eof')) {
      value = this.parseExpression();
    }
    this.consumeSemicolon();
    return { kind: 'Return', value, pos: start };
  }

  private parseExpressionStatement(): Stmt {
    const start = this.peek();
    const expr = this.parseExpression();
    this.consumeSemicolon();
    return { kind: 'ExprStmt', expr, pos: start };
  }

  private consumeSemicolon(): void {
    if (!this.match('punctuation', ';')) {
      const next = this.peek();
      if (!this.is('punctuation', '}') && !this.is('eof')) {
        throw new LanguageError('语句末尾需要“;”', next);
      }
    }
  }

  private parseExpression(minPrec = 0): Expr {
    let left = this.parsePrefix();

    while (true) {
      const op = this.peek().text;
      const precedence = BINARY_PRECEDENCE[op];
      if (precedence === undefined || precedence < minPrec) break;
      const token = this.tokens[this.current++];
      const right = this.parseExpression(precedence + 1);
      left = { kind: 'Binary', op, left, right, pos: token } as BinaryExpr;
    }

    // 三元与赋值的优先级低于所有二元运算。
    if (minPrec === 0 && this.is('operator', '?')) {
      const question = this.tokens[this.current++];
      const consequent = this.parseExpression();
      this.expect('punctuation', ':', '三元表达式需要“:”');
      const alternate = this.parseExpression();
      left = {
        kind: 'Ternary', test: left, consequent, alternate,
        pos: question,
      };
    }

    if (minPrec === 0 && ASSIGNMENTS.has(this.peek().text) && this.peek().kind === 'operator') {
      const op = this.tokens[this.current++].text;
      const value = this.parseExpression();
      left = { kind: 'Assign', op, target: left, value, pos: left.pos } as AssignExpr;
    }
    return left;
  }

  private parsePrefix(): Expr {
    if (this.peek().kind === 'operator' && ['!', '-', '+', '~', '++', '--'].includes(this.peek().text)) {
      const token = this.tokens[this.current++];
      if (token.text === '++' || token.text === '--') {
        const target = this.parsePrefix();
        return {
          kind: 'Assign', op: token.text === '++' ? '+=' : '-=', target,
          value: { kind: 'Number', value: 1, pos: token }, pos: token,
        } as AssignExpr;
      }
      const value = this.parsePrefix();
      return { kind: 'Unary', op: token.text, value, pos: token } as UnaryExpr;
    }
    return this.parsePostfix(this.parsePrimary());
  }

  private parsePostfix(expr: Expr): Expr {
    while (true) {
      if (this.match('punctuation', '(')) {
        if (expr.kind !== 'Name') {
          throw new LanguageError('当前版本只支持直接调用命名函数', expr.pos);
        }
        const args: Expr[] = [];
        if (!this.is('punctuation', ')')) {
          do { args.push(this.parseExpression()); } while (this.match('punctuation', ','));
        }
        const close = this.expect('punctuation', ')', '函数参数后需要“)”');
        expr = { kind: 'Call', callee: expr.name, args, pos: expr.pos, end: close };
        continue;
      }
      if (this.match('punctuation', '[')) {
        const index = this.parseExpression();
        this.expect('punctuation', ']', '数组下标后需要“]”');
        expr = { kind: 'Index', target: expr, index, pos: expr.pos } as IndexExpr;
        continue;
      }
      if (this.peek().kind === 'operator' && ['++', '--'].includes(this.peek().text)) {
        const token = this.tokens[this.current++];
        expr = {
          kind: 'Assign', op: token.text === '++' ? '+=' : '-=', target: expr,
          value: { kind: 'Number', value: 1, pos: token }, pos: token,
        } as AssignExpr;
        continue;
      }
      break;
    }
    return expr;
  }

  private parsePrimary(): Expr {
    const token = this.peek();
    if (this.match('keyword', 'true')) return { kind: 'Bool', value: true, pos: token };
    if (this.match('keyword', 'false')) return { kind: 'Bool', value: false, pos: token };
    if (token.kind === 'number') {
      this.current++;
      return { kind: 'Number', value: Number(token.value), pos: token };
    }
    if (token.kind === 'string') {
      this.current++;
      return { kind: 'String', value: String(token.value), pos: token };
    }
    if (token.kind === 'identifier') {
      this.current++;
      return { kind: 'Name', name: token.text, pos: token };
    }
    if (this.match('punctuation', '(')) {
      const expr = this.parseExpression();
      this.expect('punctuation', ')', '括号表达式缺少“)”');
      return expr;
    }
    if (this.match('punctuation', '[')) {
      const items: Expr[] = [];
      if (!this.is('punctuation', ']')) {
        do { items.push(this.parseExpression()); } while (this.match('punctuation', ','));
      }
      this.expect('punctuation', ']', '数组字面量缺少“]”');
      return { kind: 'Array', items, pos: token };
    }
    if (token.kind === 'eof') throw new LanguageError('表达式尚未完成，却到达了文件结尾', token);
    throw new LanguageError(`需要表达式，但遇到了“${token.text}”`, token);
  }
}

export function parseChi(source: string): Program {
  return new Parser(source).parse();
}
