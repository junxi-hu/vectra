import type {
  Expr, FunctionDecl, Program, Stmt, TextPosition, VarDecl,
} from './ast';
import { parseChi } from './parser';
import { checkProgram, type CheckResult } from './checker';
import { BUILTIN_CONSTANTS, getAllFunctions, type ChiType } from './api';

export interface CompileResult {
  code: string;
  imports: Set<string>;
  check: CheckResult;
  lineMap: Map<number, TextPosition>;
}

const RESERVED = new Set([
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default',
  'delete', 'do', 'else', 'export', 'extends', 'finally', 'for', 'function', 'if',
  'import', 'in', 'instanceof', 'let', 'new', 'return', 'super', 'switch', 'this',
  'throw', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'await', 'async',
]);

class Generator {
  private out: string[] = [];
  private indent = 0;
  private line = 1;
  private lineMap = new Map<number, TextPosition>();
  private topLevelVars = new Set<string>();
  private currentFunction: string | undefined;

  constructor(
    private program: Program,
    private check: CheckResult,
    private functions: ReturnType<typeof getAllFunctions>,
  ) {}

  generate(): { code: string; lineMap: Map<number, TextPosition> } {
    const topVars: VarDecl[] = [];
    for (const statement of this.program.body) {
      if (statement.kind === 'Var') {
        topVars.push(statement);
        this.topLevelVars.add(statement.name);
      }
    }

    this.emit("'use strict';");
    this.emit('const __host = __hostArguments;');
    this.emit('const __env = {};');
    this.emit('const __print = __host.print;');
    this.emit('const __time = __host.time;');
    this.emit('const __frame = __host.frame;');
    this.emit('const __sleep = __host.sleep;');
    this.emit('const __exit = __host.exit;');
    this.emit('const __assert = __host.assert;');
    this.emit('const __rand = __host.rand;');
    this.emit('const __clamp = __host.clamp;');
    this.emit('const __lerp = __host.lerp;');
    this.emit('const __int = __host.int;');
    this.emit('const __float = __host.float;');
    this.emit('const __string = __host.string;');
    this.emit('const __len = __host.len;');
    this.emit('const __array = __host.array;');
    this.emit('const __arrayFrom = __host.arrayFrom;');
    this.emit('const __input = __host.input;');
    this.emit('const __draw = __host.draw;');
    this.emit('const __audio = __host.audio;');
    this.emit('const __three = __host.three;');

    for (const variable of topVars) {
      this.emit(`var ${this.varName(variable.name)};`);
    }

    for (const statement of this.program.body) {
      if (statement.kind === 'Function') this.generateFunction(statement);
    }

    this.emit('async function __chi_top_level() {');
    this.indent++;
    for (const statement of this.program.body) {
      if (statement.kind === 'Function' || statement.kind === 'Import') continue;
      this.generateStatement(statement, true);
    }
    this.indent--;
    this.emit('}');
    this.emit('return { run: __chi_top_level, main: typeof __fn_main === "function" ? __fn_main : null };');
    return { code: this.out.join('\n'), lineMap: this.lineMap };
  }

  private emit(text = '', pos?: TextPosition): void {
    if (pos && !this.lineMap.has(this.line)) this.lineMap.set(this.line, pos);
    this.out.push(`${'  '.repeat(this.indent)}${text}`);
    this.line++;
  }

  private varName(name: string): string {
    return `__v_${name.replace(/[^A-Za-z0-9_\u0080-\uFFFF]/g, '_')}`;
  }

  private fnName(name: string): string {
    return `__fn_${name.replace(/[^A-Za-z0-9_\u0080-\uFFFF]/g, '_')}`;
  }

  private generateFunction(fn: FunctionDecl): void {
    const signature = this.check.functions.get(fn.name);
    const asyncKeyword = signature?.isAsync ? 'async ' : '';
    const params = fn.params.map((p) => this.varName(p.name)).join(', ');
    this.emit(`${asyncKeyword}function ${this.fnName(fn.name)}(${params}) {`, fn.pos);
    this.indent++;
    for (const statement of fn.body.body) this.generateStatement(statement);
    if (fn.returnType?.name === 'void' || !fn.returnType) this.emit('return;');
    this.indent--;
    this.emit('}');
    this.currentFunction = undefined;
  }

  private generateStatement(statement: Stmt, topLevel = false): void {
    switch (statement.kind) {
      case 'Import':
        return;
      case 'Function':
        return;
      case 'Var': {
        const name = this.varName(statement.name);
        const declaration = topLevel ? '' : 'let ';
        let init = statement.init ? this.generateExpression(statement.init) : undefined;
        if (statement.type?.element && statement.init) {
          const kind = statement.type.element === 'int' ? 'int' : 'float';
          if (statement.init.kind === 'Call' && statement.init.callee === 'array') {
            const size = this.generateExpression(statement.init.args[0]);
            const initial = statement.init.args[1] ? this.generateExpression(statement.init.args[1]) : '0';
            init = `__array(${size}, ${initial}, "${kind}")`;
          } else if (statement.init.kind === 'Array') {
            init = `__arrayFrom([${statement.init.items.map((item) => this.generateExpression(item)).join(', ')}], "${kind}")`;
          }
        }
        this.emit(`${declaration}${name}${init ? ` = ${init}` : ''};`, statement.pos);
        return;
      }
      case 'Block':
        this.emit('{', statement.pos);
        this.indent++;
        for (const child of statement.body) this.generateStatement(child);
        this.indent--;
        this.emit('}');
        return;
      case 'ExprStmt':
        this.emit(`${this.generateExpression(statement.expr)};`, statement.pos);
        return;
      case 'If':
        this.emit(`if (${this.generateExpression(statement.test)}) {`, statement.pos);
        this.indent++;
        this.generateStatementAsBlock(statement.consequent);
        this.indent--;
        if (statement.alternate) {
          this.emit('} else {');
          this.indent++;
          this.generateStatementAsBlock(statement.alternate);
          this.indent--;
          this.emit('}');
        } else {
          this.emit('}');
        }
        return;
      case 'While':
        this.emit(`while (${this.generateExpression(statement.test)}) {`, statement.pos);
        this.indent++;
        this.generateStatementAsBlock(statement.body);
        this.indent--;
        this.emit('}');
        return;
      case 'For': {
        let init = '';
        if (statement.init) {
          if (statement.init.kind === 'Var') {
            const name = this.varName(statement.init.name);
            const initValue = statement.init.init ? this.generateExpression(statement.init.init) : '';
            init = `let ${name}${initValue ? ` = ${initValue}` : ''}`;
          } else {
            init = this.generateExpression(statement.init);
          }
        }
        const test = statement.test ? this.generateExpression(statement.test) : 'true';
        const update = statement.update ? this.generateExpression(statement.update) : '';
        this.emit(`for (${init}; ${test}; ${update}) {`, statement.pos);
        this.indent++;
        this.generateStatementAsBlock(statement.body);
        this.indent--;
        this.emit('}');
        return;
      }
      case 'Return':
        this.emit(`return${statement.value ? ` ${this.generateExpression(statement.value)}` : ''};`, statement.pos);
        return;
      case 'Break':
        this.emit('break;', statement.pos);
        return;
      case 'Continue':
        this.emit('continue;', statement.pos);
        return;
    }
  }

  private generateStatementAsBlock(statement: Stmt): void {
    if (statement.kind === 'Block') {
      for (const child of statement.body) this.generateStatement(child);
    } else {
      this.generateStatement(statement);
    }
  }

  private generateExpression(expr: Expr): string {
    switch (expr.kind) {
      case 'Number': {
        if (!Number.isFinite(expr.value)) return '0';
        return String(expr.value);
      }
      case 'String':
        return JSON.stringify(expr.value);
      case 'Bool':
        return expr.value ? 'true' : 'false';
      case 'Name': {
        const constant = BUILTIN_CONSTANTS[expr.name];
        if (constant) return constant.js;
        return this.varName(expr.name);
      }
      case 'Array':
        return `[${expr.items.map((item) => this.generateExpression(item)).join(', ')}]`;
      case 'Unary':
        if (expr.op === '!') return `!${this.generateExpression(expr.value)}`;
        return `${expr.op}(${this.generateExpression(expr.value)})`;
      case 'Binary': {
        const left = this.generateExpression(expr.left);
        const right = this.generateExpression(expr.right);
        if (expr.op === '&&' || expr.op === '||') return `(${left} ${expr.op} ${right})`;
        return `(${left} ${expr.op} ${right})`;
      }
      case 'Ternary':
        return `(${this.generateExpression(expr.test)} ? ${this.generateExpression(expr.consequent)} : ${this.generateExpression(expr.alternate)})`;
      case 'Assign': {
        const target = this.generateExpression(expr.target);
        const value = this.generateExpression(expr.value);
        return `(${target} ${expr.op} ${value})`;
      }
      case 'Index': {
        const target = this.generateExpression(expr.target);
        const index = this.generateExpression(expr.index);
        return `${target}[${index}]`;
      }
      case 'Call':
        return this.generateCall(expr.callee, expr.args.map((arg) => this.generateExpression(arg)), expr);
    }
  }

  private generateCall(name: string, args: string[], expr: Expr & { kind: 'Call' }): string {
    const signature = this.check.functions.get(name);
    const def = this.functions.get(name);
    const callArgs = args.join(', ');

    if (!def && !signature?.def) {
      // 静态检查已经报告错误；生成可解析代码，便于继续编辑。
      return `__host.missing(${JSON.stringify(name)})`;
    }

    if (signature?.def) {
      const awaitKeyword = signature.isAsync ? 'await ' : '';
      return `${awaitKeyword}${this.fnName(name)}(${callArgs})`;
    }

    if (name === 'print') return `__print(${callArgs})`;
    if (name === 'time') return '__time()';
    if (name === 'frame') return `(await __frame())`;
    if (name === 'sleep') return `(await __sleep(${callArgs}))`;
    if (name === 'exit') return `__exit()`;
    if (name === 'assert') return `__assert(${callArgs})`;
    if (name === 'rand') return `__rand(${callArgs})`;
    if (name === 'clamp') return `__clamp(${callArgs})`;
    if (name === 'lerp') return `__lerp(${callArgs})`;
    if (name === 'int') return `__int(${callArgs})`;
    if (name === 'float') return `__float(${callArgs})`;
    if (name === 'string') return `__string(${callArgs})`;
    if (name === 'len') return `__len(${callArgs})`;
    if (name === 'array') return `__array(${callArgs})`;

    if (def?.inline) return `${def.inline}(${callArgs})`;

    if (def && def.library !== 'core') {
      const library = def.library;
      const object = library === 'three' ? '__three'
        : library === 'draw' ? '__draw'
          : library === 'audio' ? '__audio'
            : library === 'input' ? '__input' : `__host[${JSON.stringify(library)}]`;
      const method = library === 'three' ? name.replace(/^d3_/, '') : name;
      return `${object}.${method}(${callArgs})`;
    }

    return `__host.${name}(${callArgs})`;
  }
}

export function compileVectra(source: string): CompileResult {
  const program = parseChi(source);
  const check = checkProgram(program);
  const functions = getAllFunctions(check.imports);
  const generator = new Generator(program, check, functions);
  const { code, lineMap } = generator.generate();
  return { code, imports: check.imports, check, lineMap };
}

// 旧内部名称保留为兼容别名；新代码请使用 compileVectra。
export const compileChi = compileVectra;

export function typeKind(type: ChiType): 'float' | 'int' | 'generic' {
  if (type === 'int' || type === 'int[]') return 'int';
  if (type === 'float' || type === 'float[]') return 'float';
  return 'generic';
}
