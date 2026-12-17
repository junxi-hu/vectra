export interface TextPosition {
  index: number;
  line: number;
  column: number;
}

export interface Token extends TextPosition {
  kind: 'number' | 'string' | 'identifier' | 'keyword' | 'operator' | 'punctuation' | 'eof';
  text: string;
  value?: number | string;
  endLine: number;
  endColumn: number;
}

export interface Node {
  pos: TextPosition;
  end?: TextPosition;
}

export type TypeNode = { name: string; element?: string; pos: TextPosition } & Node;

export interface ImportDecl extends Node {
  kind: 'Import';
  library: string;
}

export interface Param extends Node {
  name: string;
  type?: TypeNode;
}

export interface FunctionDecl extends Node {
  kind: 'Function';
  name: string;
  params: Param[];
  returnType?: TypeNode;
  body: BlockStmt;
}

export interface VarDecl extends Node {
  kind: 'Var';
  name: string;
  type?: TypeNode;
  init?: Expr;
  mutable: boolean;
}

export interface BlockStmt extends Node {
  kind: 'Block';
  body: Stmt[];
}

export interface ExprStmt extends Node {
  kind: 'ExprStmt';
  expr: Expr;
}

export interface IfStmt extends Node {
  kind: 'If';
  test: Expr;
  consequent: Stmt;
  alternate?: Stmt;
}

export interface WhileStmt extends Node {
  kind: 'While';
  test: Expr;
  body: Stmt;
}

export interface ForStmt extends Node {
  kind: 'For';
  init?: VarDecl | Expr;
  test?: Expr;
  update?: Expr;
  body: Stmt;
}

export interface ReturnStmt extends Node {
  kind: 'Return';
  value?: Expr;
}

export interface BreakStmt extends Node { kind: 'Break' }
export interface ContinueStmt extends Node { kind: 'Continue' }

export type Stmt =
  | ImportDecl
  | FunctionDecl
  | VarDecl
  | BlockStmt
  | ExprStmt
  | IfStmt
  | WhileStmt
  | ForStmt
  | ReturnStmt
  | BreakStmt
  | ContinueStmt;

export interface NumberExpr extends Node { kind: 'Number'; value: number }
export interface StringExpr extends Node { kind: 'String'; value: string }
export interface BoolExpr extends Node { kind: 'Bool'; value: boolean }
export interface NameExpr extends Node { kind: 'Name'; name: string }
export interface ArrayExpr extends Node { kind: 'Array'; items: Expr[] }
export interface UnaryExpr extends Node { kind: 'Unary'; op: string; value: Expr }
export interface BinaryExpr extends Node { kind: 'Binary'; op: string; left: Expr; right: Expr }
export interface AssignExpr extends Node { kind: 'Assign'; op: string; target: Expr; value: Expr }
export interface CallExpr extends Node { kind: 'Call'; callee: string; args: Expr[] }
export interface IndexExpr extends Node { kind: 'Index'; target: Expr; index: Expr }
export interface TernaryExpr extends Node { kind: 'Ternary'; test: Expr; consequent: Expr; alternate: Expr }

export type Expr =
  | NumberExpr
  | StringExpr
  | BoolExpr
  | NameExpr
  | ArrayExpr
  | UnaryExpr
  | BinaryExpr
  | AssignExpr
  | CallExpr
  | IndexExpr
  | TernaryExpr;

export interface Program extends Node {
  kind: 'Program';
  body: Stmt[];
}

export class LanguageError extends Error {
  pos: TextPosition;
  length: number;

  constructor(message: string, token: TextPosition & { endColumn?: number; text?: string }, length = 1) {
    super(message);
    this.name = 'LanguageError';
    this.pos = { index: token.index, line: token.line, column: token.column };
    this.length = Math.max(length, token.text?.length ?? 1);
  }
}
