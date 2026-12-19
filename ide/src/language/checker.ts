import type {
  BlockStmt, Expr, FunctionDecl, Program, Stmt, TypeNode, VarDecl,
} from './ast';
import { LanguageError, type TextPosition } from './ast';
import {
  BUILTIN_CONSTANTS, LIBRARIES, LIBRARY_MAP, getAllFunctions,
  type ChiType, type FunctionDef,
} from './api';

export interface CheckIssue {
  message: string;
  line: number;
  column: number;
  length: number;
  severity: 'error' | 'warning';
}

interface Symbol {
  type: ChiType;
  mutable: boolean;
  declaration?: VarDecl;
}

interface FunctionSignature {
  def?: FunctionDecl;
  params: { name: string; type: ChiType }[];
  returns: ChiType;
  isAsync: boolean;
  calls: Set<string>;
  builtin?: FunctionDef & { library: string };
}

const NUMERIC = new Set<ChiType>(['float', 'int']);

function isNumeric(type: ChiType): boolean {
  return NUMERIC.has(type);
}

function compatible(target: ChiType, source: ChiType): boolean {
  if (target === 'any' || source === 'any' || target === 'void') return true;
  if (target === source) return true;
  if (NUMERIC.has(target) && NUMERIC.has(source)) return true;
  if (target === 'float[]' && source === 'int[]') return true;
  if (target.endsWith('[]') && (source as ChiType) === 'any') return true;
  return false;
}

export interface CheckResult {
  issues: CheckIssue[];
  imports: Set<string>;
  functions: Map<string, FunctionSignature>;
  types: WeakMap<Expr, ChiType>;
}

export class Checker {
  readonly imports = new Set<string>();
  private issues: CheckIssue[] = [];
  private scopes: Map<string, Symbol>[] = [new Map()];
  private functions = new Map<string, FunctionSignature>();
  private currentFunction: FunctionSignature | undefined;
  private loopDepth = 0;
  private types = new WeakMap<Expr, ChiType>();

  check(program: Program): CheckResult {
    for (const statement of program.body) {
      if (statement.kind === 'Import') {
        if (!LIBRARY_MAP.has(statement.library) || statement.library === 'core') {
          const available = LIBRARIES.filter((lib) => lib.id !== 'core').map((lib) => lib.id).join('、');
          this.error(`未知库“${statement.library}”。可用：${available}`, statement.pos);
        } else if (this.imports.has(statement.library)) {
          this.warning(`库 ${statement.library} 已导入，无需重复导入`, statement.pos);
        } else {
          this.imports.add(statement.library);
        }
      }
    }

    const builtins = getAllFunctions(this.imports);
    for (const [name, def] of builtins) {
      this.functions.set(name, {
        params: def.params.map((p) => ({ name: p.name, type: p.type })),
        returns: def.returns,
        isAsync: Boolean(def.async),
        calls: new Set(),
        builtin: def,
      });
    }

    for (const statement of program.body) {
      if (statement.kind === 'Function') this.registerFunction(statement);
      if (statement.kind === 'Var') {
        const type = this.resolveType(statement.type, 'any');
        this.scopes[0].set(statement.name, {
          type, mutable: statement.mutable, declaration: statement,
        });
      }
    }

    for (const statement of program.body) {
      if (statement.kind !== 'Import') this.visitStatement(statement);
    }

    if (!this.functions.has('main')) {
      this.warning('没有 main() 函数；程序将只执行顶层语句。建议把入口写为 fn main()', program.pos);
    }

    this.propagateAsync(program);
    return { issues: this.issues, imports: this.imports, functions: this.functions, types: this.types };
  }

  private error(message: string, pos: TextPosition, length?: number): void {
    this.issues.push({
      message, line: pos.line, column: pos.column, length: length ?? 1, severity: 'error',
    });
  }

  private warning(message: string, pos: TextPosition): void {
    this.issues.push({
      message, line: pos.line, column: pos.column, length: 1, severity: 'warning',
    });
  }

  private pushScope(): void {
    this.scopes.push(new Map());
  }

  private popScope(): void {
    this.scopes.pop();
  }

  private declare(name: string, symbol: Symbol, pos: TextPosition): void {
    const scope = this.scopes[this.scopes.length - 1];
    if (scope.has(name)) {
      this.error(`标识符“${name}”在当前作用域重复声明`, pos);
      return;
    }
    scope.set(name, symbol);
  }

  private lookup(name: string): Symbol | undefined {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const symbol = this.scopes[i].get(name);
      if (symbol) return symbol;
    }
    return undefined;
  }

  private resolveType(node: TypeNode | undefined, inferred?: ChiType): ChiType {
    if (!node) return inferred ?? 'any';
    const valid = ['float', 'int', 'bool', 'string', 'void', 'any'];
    if (node.element) {
      if (!['float', 'int'].includes(node.name)) {
        this.error('数组目前只支持 float[] 与 int[]', node.pos);
      }
      return `${node.name}[]` as ChiType;
    }
    if (!valid.includes(node.name)) {
      this.error(`未知类型“${node.name}”`, node.pos);
      return 'any';
    }
    return node.name as ChiType;
  }

  private registerFunction(fn: FunctionDecl): void {
    if (this.functions.has(fn.name)) {
      this.error(`函数“${fn.name}”重复定义或与内置函数重名`, fn.pos);
      return;
    }
    const signature: FunctionSignature = {
      def: fn,
      params: fn.params.map((param) => ({
        name: param.name,
        type: this.resolveType(param.type, 'float'),
      })),
      returns: this.resolveType(fn.returnType, 'any'),
      isAsync: false,
      calls: new Set(),
    };
    this.functions.set(fn.name, signature);
  }

  private visitStatement(statement: Stmt): void {
    switch (statement.kind) {
      case 'Import':
        return;
      case 'Function':
        this.visitFunction(statement);
        return;
      case 'Var':
        this.visitVar(statement);
        return;
      case 'Block':
        this.pushScope();
        for (const child of statement.body) this.visitStatement(child);
        this.popScope();
        return;
      case 'ExprStmt':
        this.visitExpression(statement.expr);
        return;
      case 'If': {
        const test = this.visitExpression(statement.test);
        if (test !== 'any' && test !== 'bool' && !isNumeric(test)) {
          this.error(`if 条件应为 bool，实际为 ${test}`, statement.test.pos);
        }
        this.visitStatement(statement.consequent);
        if (statement.alternate) this.visitStatement(statement.alternate);
        return;
      }
      case 'While': {
        this.visitExpression(statement.test);
        this.loopDepth++;
        this.visitStatement(statement.body);
        this.loopDepth--;
        return;
      }
      case 'For': {
        this.pushScope();
        if (statement.init) {
          if (statement.init.kind === 'Var') this.visitVar(statement.init);
          else this.visitExpression(statement.init);
        }
        if (statement.test) this.visitExpression(statement.test);
        if (statement.update) this.visitExpression(statement.update);
        this.loopDepth++;
        this.visitStatement(statement.body);
        this.loopDepth--;
        this.popScope();
        return;
      }
      case 'Return': {
        const actual = statement.value ? this.visitExpression(statement.value) : 'void';
        if (this.currentFunction && !compatible(this.currentFunction.returns, actual)) {
          this.error(
            `函数 ${this.currentFunction.def?.name ?? ''} 需要返回 ${this.currentFunction.returns}，实际返回 ${actual}`,
            statement.pos,
          );
        }
        return;
      }
      case 'Break':
      case 'Continue':
        if (this.loopDepth === 0) this.error(`${statement.kind === 'Break' ? 'break' : 'continue'} 只能用于循环内`, statement.pos);
        return;
    }
  }

  private visitFunction(fn: FunctionDecl): void {
    const signature = this.functions.get(fn.name);
    if (!signature) return;
    const previous = this.currentFunction;
    this.currentFunction = signature;
    this.pushScope();
    for (const param of fn.params) {
      const type = signature.params.find((p) => p.name === param.name)?.type ?? 'float';
      this.declare(param.name, { type, mutable: true }, param.pos);
    }
    for (const child of fn.body.body) this.visitStatement(child);
    this.popScope();
    this.currentFunction = previous;
  }

  private visitVar(statement: VarDecl): void {
    const initType = statement.init ? this.visitExpression(statement.init) : undefined;
    const declaredType = this.resolveType(statement.type, initType);
    if (initType && !compatible(declaredType, initType)) {
      this.error(`不能把 ${initType} 赋值给 ${declaredType} 变量“${statement.name}”`, statement.init?.pos ?? statement.pos);
    }
    if (statement.type?.element && statement.init?.kind === 'Call' && statement.init.callee === 'array') {
      // array() 返回 any，这里保留显式数组类型，代码生成器据此选择 TypedArray。
    }
    const existingGlobal = this.scopes.length === 1 ? this.scopes[0].get(statement.name) : undefined;
    if (existingGlobal && existingGlobal.declaration === statement) {
      existingGlobal.type = declaredType;
      existingGlobal.mutable = statement.mutable;
    } else {
      this.declare(statement.name, {
        type: declaredType,
        mutable: statement.mutable,
        declaration: statement,
      }, statement.pos);
    }
  }

  private visitBlock(block: BlockStmt): void {
    this.pushScope();
    for (const statement of block.body) this.visitStatement(statement);
    this.popScope();
  }

  private visitExpression(expr: Expr): ChiType {
    const type = this.inferExpression(expr);
    this.types.set(expr, type);
    return type;
  }

  private inferExpression(expr: Expr): ChiType {
    switch (expr.kind) {
      case 'Number':
        return Number.isInteger(expr.value) ? 'int' : 'float';
      case 'String':
        return 'string';
      case 'Bool':
        return 'bool';
      case 'Name': {
        const symbol = this.lookup(expr.name);
        if (symbol) return symbol.type;
        const constant = BUILTIN_CONSTANTS[expr.name];
        if (constant) return constant.type;
        this.error(`未定义标识符“${expr.name}”`, expr.pos, expr.name.length);
        return 'any';
      }
      case 'Array': {
        let type: ChiType = 'int[]';
        for (const item of expr.items) {
          const itemType = this.visitExpression(item);
          if (itemType === 'string' || itemType === 'bool') {
            this.error('数值数组只能包含 int 或 float', item.pos);
          }
          if (itemType === 'float' || itemType === 'any') type = 'float[]';
        }
        return type;
      }
      case 'Unary': {
        const type = this.visitExpression(expr.value);
        if (expr.op === '!') return 'bool';
        if (!isNumeric(type) && type !== 'any') this.error(`一元运算 ${expr.op} 需要数值`, expr.pos);
        return expr.op === '~' ? 'int' : type === 'int' ? 'int' : 'float';
      }
      case 'Binary': {
        const left = this.visitExpression(expr.left);
        const right = this.visitExpression(expr.right);
        if (['&&', '||'].includes(expr.op)) return 'bool';
        if (['==', '!=', '<', '>', '<=', '>='].includes(expr.op)) return 'bool';
        if (expr.op === '+' && (left === 'string' || right === 'string')) return 'string';
        if (!compatible(left, right) && left !== 'any' && right !== 'any') {
          this.error(`运算符 ${expr.op} 不能用于 ${left} 与 ${right}`, expr.pos);
        }
        if (['<<', '>>', '&', '|', '^', '%'].includes(expr.op)) return 'int';
        return left === 'float' || right === 'float' ? 'float' : 'int';
      }
      case 'Ternary': {
        this.visitExpression(expr.test);
        const a = this.visitExpression(expr.consequent);
        const b = this.visitExpression(expr.alternate);
        return compatible(a, b) ? (a === 'any' ? b : a) : 'any';
      }
      case 'Assign': {
        const target = this.visitAssignmentTarget(expr.target);
        const value = this.visitExpression(expr.value);
        if (expr.op !== '=' && !isNumeric(target) && target !== 'any') {
          this.error(`${expr.op} 需要数值目标`, expr.pos);
        }
        if (!compatible(target, value)) {
          this.error(`不能把 ${value} 赋值给 ${target}`, expr.value.pos);
        }
        if (expr.target.kind === 'Name') {
          const symbol = this.lookup(expr.target.name);
          if (symbol && !symbol.mutable) {
            this.error(`不能修改 const 常量“${expr.target.name}”`, expr.target.pos);
          }
        }
        return target;
      }
      case 'Index': {
        const target = this.visitExpression(expr.target);
        const index = this.visitExpression(expr.index);
        if (!target.endsWith('[]') && target !== 'any' && target !== 'string') {
          this.error(`类型 ${target} 不支持下标访问`, expr.target.pos);
        }
        if (!isNumeric(index) && index !== 'any') this.error('数组下标必须是整数', expr.index.pos);
        return target === 'int[]' ? 'int' : target === 'float[]' ? 'float' : 'float';
      }
      case 'Call': {
        const signature = this.functions.get(expr.callee);
        if (!signature) {
          this.error(`未定义函数“${expr.callee}”${this.imports.size === 0 ? '；绘图等库需要先 import' : ''}`, expr.pos, expr.callee.length);
          for (const arg of expr.args) this.visitExpression(arg);
          return 'any';
        }
        if (signature.isAsync && this.currentFunction && !signature.def) {
          // 内置异步函数允许在任意用户函数中使用；代码生成会自动传播 async。
        }
        const requiredCount = signature.builtin?.variadic
          ? 1
          : signature.params.filter((_, i) => !signature.builtin?.params[i]?.optional).length;
        if (expr.args.length < requiredCount) {
          this.error(`函数 ${expr.callee} 参数不足：至少需要 ${requiredCount} 个`, expr.pos);
        }
        if (expr.args.length > signature.params.length && !signature.builtin?.variadic) {
          this.error(`函数 ${expr.callee} 最多接受 ${signature.params.length} 个参数，实际传入 ${expr.args.length} 个`, expr.pos);
        }
        expr.args.forEach((arg, i) => {
          const actual = this.visitExpression(arg);
          const expected = signature.params[i]?.type;
          if (expected && !compatible(expected, actual)) {
            this.error(`函数 ${expr.callee} 第 ${i + 1} 个参数需要 ${expected}，实际为 ${actual}`, arg.pos);
          }
        });
        if (signature.def && this.currentFunction?.def) {
          this.currentFunction.calls.add(expr.callee);
        }
        if (signature.isAsync && this.currentFunction?.def) {
          this.currentFunction.isAsync = true;
        }
        return signature.returns;
      }
    }
  }

  private propagateAsync(program: Program): void {
    let changed = true;
    while (changed) {
      changed = false;
      for (const [name, signature] of this.functions) {
        if (!signature.def || signature.isAsync) continue;
        for (const called of signature.calls) {
          if (this.functions.get(called)?.isAsync) {
            signature.isAsync = true;
            changed = true;
            break;
          }
        }
      }
    }
    void program;
  }

  private visitAssignmentTarget(target: Expr): ChiType {
    if (target.kind === 'Name') {
      const symbol = this.lookup(target.name);
      if (!symbol) {
        this.error(`未定义变量“${target.name}”`, target.pos);
        return 'any';
      }
      return symbol.type;
    }
    if (target.kind === 'Index') return this.visitExpression(target);
    this.error('赋值目标必须是变量或数组元素', target.pos);
    return 'any';
  }
}

export function checkProgram(program: Program): CheckResult {
  return new Checker().check(program);
}
