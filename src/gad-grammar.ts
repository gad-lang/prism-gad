// gad-grammar.ts — the core Gad PrismJS grammar and its word lists.
//
// This is a leaf module (no imports from ./index, ./template or ./gadx) so the
// template and gadx grammars — which embed the Gad grammar — can import it
// without a circular dependency through the package entry point.
import type { Grammar } from "prismjs";

const keywords = [
  "if", "else", "for", "in", "func", "return", "break", "continue",
  "try", "catch", "finally", "throw", "match",
  "defer_ok", "defer_err", "defer", "deferb_ok", "deferb_err", "deferb",
  "param", "global", "var", "const", "export",
  "import", "embed", "raw",
  // `code … end` code-string fences; the body between them is itself Gad source.
  "begin", "end", "code", "or",
  // added by update plugin
  "ain", "met", "meti", "prop", "with",
  "class", "enum", "interface", "mixin",
  // `env` environment-table keyword; `delete` statement.
  "env", "delete",
];

const atoms = ["true", "false", "yes", "no", "nil"];

// The builtin types, as named in a signature: highlighted as types.
const types = [
  "any", "array", "bool", "buffer", "bytes", "callable", "char", "decimal",
  "dict", "error", "flag", "float", "int", "iterable", "keyValue",
  "keyValueArray", "number", "str", "uint", "uuid",
];

const builtins = [
  "string", "chars", "is", "implements", "cap", "stdio", "close",
  "typeName", "typeof", "isArray", "isBool", "isBytes", "isCallable", "isChar",
  "isDict", "isError", "isFloat", "isFunction", "isInt", "isIterable",
  "isIterator", "isNil", "isRawStr", "isStr", "isUint", "isSyncDict",
  "len", "copy", "dcopy", "repeat", "contains", "sort",
  "sortReverse", "keys", "values", "items", "zip", "enumerate",
  "map", "filter", "reduce", "each", "iterate", "iterator", "collect", "toArray",
  "print", "println", "printf", "sprintf", "repr", "read", "write", "flush",
  "globals", "cast", "wrap", "addMethod", "Class", "Mixin", "userData",
];

// word matches one of words where it is not a selector's name (`x.if`; the `..`
// of a range does not make one).
const word = (words: string[], after = "") =>
  new RegExp(`(?<!(?:^|[^.])\\.)\\b(?:${words.join("|")})\\b${after}`);

// The keywords, constants and types where only a name may be: a key
// (`{if: 1}`, `(;if=1)`) or an optional member (`if? any`).
const asName = new RegExp(
  `((?:^|[{([;,])\\s*)(?:${[...keywords, ...atoms, ...types].join("|")})(?=\\s*(?::(?![:=>])|=(?![=>])))` +
    `|((?:^|[{;])\\s*)(?:${keywords.join("|")})(?=\\?(?![?!.=]))`,
  "m",
);

// contextual keywords: ones only where the parser reads them so, told by what
// follows, and ordinary names anywhere else (`fn(class)`, `type := 1`).
const contextual = new RegExp(
  "(?<![.\\w$])(?:" +
    [
      "(?:class|mixin|contract|example)(?=\\s*\\{|\\s+[A-Za-z_]\\w*\\s*\\{)",
      "interface(?=\\s*[{[]|\\s+[A-Za-z_]\\w*\\s*[{[])",
      "type(?=\\s+(?:[A-Za-z_]\\w*\\s+)?(?:dict|keyValueArray)\\b|\\s*[<{]|\\s+\\[|\\s+[A-Za-z_]\\w*\\s*(?:[{<]|\\[\\s*\\]|\\[[^\\]\\n]+\\]\\s*[[A-Za-z_<{]))",
      "new(?=\\s*\\()",
    ].join("|") +
    ")",
);

// The `<…>` of types: what a function returns, after its params — closed on the
// line and followed by what may follow a header, or else it is a comparison.
const returned =
  /(?<=\)[ \t]*)<[^<>=;{}\n]*(?:<[^<>\n]*(?:<[^<>\n]*>[^<>\n]*)?>[^<>=;{}\n]*)*>(?=[ \t]*(?:$|[{,;)>\]|]|=>|=(?!=)|:=|\/\/|\/\*|begin\b))/m;
// A header as a type: `<(…) <T>>`.
const header = /<\((?:[^()]|\([^()]*\))*\)\s*(?:<[^<>]*>)?\s*>/;

const typeWord = word(types);

/**
 * The Gad PrismJS grammar. Greedy patterns are used for comments and the
 * several string forms so they win over later token rules.
 */
export const gadGrammar: Grammar = {
  // Doc comments: `///` single-line, and `/** … **/` block (the three-star
  // `/*** … ***/` form is deprecated but still recognized). The unified block
  // documents the statement it sits directly above, or the module/section when a
  // blank line follows it. Its OPENING fence must be alone on its line, so an
  // inline `/** text **/` is an ordinary comment, not a doc block. A block ends only at a line
  // that is exactly the closing fence, so inline `**bold**`/`***hr***` Markdown
  // does not close it early. Doc comments come before ordinary comments so their
  // markers are not read as `//`/`/*`. Inside blocks, ``` fence markers and
  // `>>> ` result assertion lines are highlighted with distinct classes.
  "doc-comment": {
    pattern:
      /\/\*\*\*[ \t]*$[\s\S]*?(?:^[ \t]*\*\*\*\/[ \t]*$|$(?![\s\S]))|\/\*\*[ \t]*$[\s\S]*?(?:^[ \t]*\*\*\/[ \t]*$|$(?![\s\S]))|\/\/\/(?!\/).*/m,
    greedy: true,
    alias: "comment",
    inside: {
      "doc-code-fence": {
        pattern: /^[ \t]*```[^\n]*/m,
        alias: "punctuation",
      },
      "doc-result": {
        pattern: /^>>> .*/m,
        alias: "output",
      },
    },
  },
  // The inline checks: `<<<` … `>>>` (a block of expected output), `<<< text`
  // and `= EXPR`, where a statement starts.
  check: [
    {
      pattern: /(^[ \t]*)<<<[ \t]*$[\s\S]*?^[ \t]*>>>[ \t]*$/m,
      lookbehind: true,
      greedy: true,
      inside: { "check-mark": { pattern: /^<<<|>>>[ \t]*$/, alias: "important" }, string: /[\s\S]+/ },
    },
    {
      pattern: /((?:^|;)[ \t]*)<<< .*/m,
      lookbehind: true,
      greedy: true,
      inside: { "check-mark": { pattern: /^<<</, alias: "important" }, string: /[\s\S]+/ },
    },
    { pattern: /(^[ \t]*)=(?![=>])/m, lookbehind: true, alias: "important" },
  ],
  comment: {
    pattern: /\/\/.*|\/\*[\s\S]*?(?:\*\/|$)/,
    greedy: true,
  },
  // Template strings: #"…{expr}…" and #`…{expr}…` (heredoc forms too).
  // Highlighted as strings with `{…}` interpolation delimiters distinguished.
  "template-string": {
    pattern: /#(?:"""[\s\S]*?"""|```[\s\S]*?```|"(?:\\.|[^"\\])*"|`[^`]*`)/,
    greedy: true,
    alias: "string",
    inside: {
      interpolation: {
        pattern: /\{[^}]*\}/,
        inside: {
          "interpolation-punctuation": {
            pattern: /^\{|\}$/,
            alias: "punctuation",
          },
        },
      },
    },
  },
  // Heredocs first (longer fences), then regular/raw strings and chars.
  string: {
    pattern:
      /"""[\s\S]*?"""|```[\s\S]*?```|[bh]?"(?:\\.|[^"\\])*"|[bh]?`[^`]*`|'(?:\\.|[^'\\])*'/,
    greedy: true,
  },
  regex: {
    // /pattern/ only after an operator/keyword/opening bracket or line start.
    pattern: /(^|[(,=:?[{}|&!]|\b(?:return|in|or)\s)\s*\/(?:\\.|[^/\\\r\n])+\/[a-z]*/,
    lookbehind: true,
    greedy: true,
    alias: "string",
  },
  // Symbols: `#( … )`, whose only escape is `\)`, and `#name`.
  symbol: {
    pattern: /#(?:\((?:\\\)|[^)])*\)|(?!gad\s?:)[A-Za-z_]\w*)/,
    greedy: true,
  },
  // Before the types of a header, which are part of what tells a `type NAME <…>`.
  "contextual-keyword": { pattern: contextual, alias: "keyword" },
  // The types of a header.
  "type-list": [
    { pattern: header, inside: {} },
    { pattern: returned, inside: {} },
  ],
  "keyword-name": { pattern: asName, lookbehind: true, alias: "property" },
  keyword: word(keywords.filter((k) => !["class", "interface", "mixin"].includes(k))),
  boolean: word(atoms),
  // before another name it is a param's: `func(error str)`
  "builtin-type": {
    pattern: word(types, "(?!\\??[ \\t]+(?!(?:in|ain|or|is|if|else|begin)\\b)[A-Za-z_])"),
    alias: ["class-name", "builtin"],
  },
  builtin: word(builtins),
  "class-name": {
    // @-prefixed specials: @args, @module, @main, ...
    pattern: /@[A-Za-z_$][\w$]*/,
  },
  function: {
    pattern: /[A-Za-z_$][\w$]*(?=\s*\()/,
  },
  number: /\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?(?:[eE][-+]?\d+)?[uUdD]?\b|\B\.\d+\b/,
  operator: /\|>|\.\||\.(?:===|!==|<<<|>>>|==|!=|<=|>=|<<|>>|\*\*|&\^|%%|[-+*/%&^<>])|::>|::|:>|\?!=?|\?\?=?|\.\.|=>|:=|\|\||&&|\*\*=?|<<=?|>>=?|&\^=?|[-+*/%&|^!<>=]=?|[~?:]/,
  punctuation: /[{}[\];(),.]/,
};

// Inside a `<…>` of types a name is a type, but the params of a header and the
// name of a value returned (`<tb? Table, p Point>`).
const typeList: Grammar = {
  params: { pattern: /\((?:[^()]|\([^()]*\))*\)/, inside: gadGrammar },
  parameter: { pattern: /\b[A-Za-z_]\w*(?=\??\s+[A-Za-z_[*<])/, alias: "variable" },
  boolean: /\bnil\b/,
  "builtin-type": { pattern: typeWord, alias: ["class-name", "builtin"] },
  "type-name": { pattern: /\b[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*/, alias: "class-name" },
  number: /\b\d+\b/,
  operator: /\.\.|\*\*?|[|?&<>]/,
  punctuation: /[[\](),;.]/,
};
for (const rule of gadGrammar["type-list"] as { inside: Grammar }[]) rule.inside = typeList;
