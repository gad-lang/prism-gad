// @gad-lang/prism-gad/gadx — PrismJS grammar for the Gadx template language.
//
//   import Prism from "prismjs";
//   import { registerGad } from "@gad-lang/prism-gad";
//   import { registerGadx } from "@gad-lang/prism-gad/gadx";
//   registerGad(Prism); // gadx embeds Gad in interpolations and `~~` blocks
//   registerGadx(Prism);
//   const html = Prism.highlight(code, Prism.languages.gadx, "gadx");

import type { Grammar, GrammarValue } from "prismjs";
import { gadGrammar } from "./gad-grammar";

// A line of Gad goes on, as in the parser, to where the brackets it opens close
// (three levels of them; one never closed ends with its line).
// The brackets of a string are not counted.
const str = `"(?:\\\\.|[^"\\\\\\n])*"`;
const round = nest("\\(", "\\)"), square = nest("\\[", "\\]"), curly = nest("\\{", "\\}");
const rest = `(?:${str}|${round}|${square}|${curly}|.)*`;

function nest(open: string, close: string): string {
  const chars = `${str}|[^"${open}${close}]`;
  let level = `${open}(?:${chars})*${close}`;
  for (let i = 0; i < 2; i++) level = `${open}(?:${chars}|${level})*${close}`;
  return level;
}

/**
 * The Gadx PrismJS grammar. Gadx is indentation-based: a line may be a comment,
 * a `!!!` doctype, a `~~ … ~~` Gad code block, a `@`-control keyword, a
 * `+`component call, or a tag (`div.class#id[attr=…] text`). `{= … }` / `{ … }`
 * interpolations and the bodies of `~~` blocks and `[ … ]` attribute groups are
 * highlighted as embedded Gad by reusing the Gad grammar.
 */
export const gadxGrammar: Grammar = {
  comment: [
    {
      // `/* … */` block comments and `/** … **/` doc comments (gad convention),
      // recognized only at line start; may span multiple lines.
      pattern: /(^[ \t]*)\/\*[\s\S]*?\*\//m,
      lookbehind: true,
      greedy: true,
    },
    {
      // `/// …` single-line doc comment (attaches to the next declaration).
      pattern: /\/\/\/.*/,
      alias: "doc-comment",
      greedy: true,
    },
    {
      // `//` plain silent line comment. (To emit an HTML comment into the output,
      // write it inline as an `<!-- … -->` HTML region instead.)
      pattern: /\/\/.*/,
      greedy: true,
    },
  ],
  "code-block": {
    // `~~` … `~~` Gad source sections; the body is highlighted as Gad.
    pattern: /^[ \t]*~~[ \t]*$[\s\S]*?^[ \t]*~~[ \t]*$/m,
    greedy: true,
    inside: {
      "code-fence": { pattern: /^[ \t]*~~[ \t]*$/m, alias: "punctuation" },
      rest: gadGrammar,
    },
  },
  doctype: {
    pattern: /^[ \t]*!!!.*/m,
    alias: "important",
  },
  slot: {
    // `@slot "name[{i}]"` / `@slot #"…"(args)` — a slot with a dynamic name. The
    // double-quoted name is a template string whose `{ … }` interpolations are
    // Gad; any trailing `(args)` is Gad too. A bare `@slot name` (no quote) is a
    // plain identifier and falls through to the generic `directive` rule below.
    // Placed before `interpolation` so the whole line is claimed before the
    // name's `{ … }` is carved out as a standalone interpolation.
    pattern: /(^[ \t]*)@slot(?=[ \t]+#?").*/m,
    lookbehind: true,
    greedy: true,
    inside: {
      "directive-name": { pattern: /^@slot/, alias: "keyword" },
      "slot-name": {
        pattern: /#?"(?:[^"\\]|\\.)*"/,
        inside: {
          // `#` pass marker, then `{ … }` interpolations as embedded Gad, then the
          // remaining literal runs as string. The interpolation is a sibling of
          // the string runs (not nested under a `string` alias), so the code
          // inside `{ … }` keeps its own colours instead of the string colour.
          punctuation: /^#/,
          interpolation: {
            pattern: /\{=?[^{}]*\}/,
            inside: {
              "interpolation-punctuation": { pattern: /^\{=?|\}$/, alias: "punctuation" },
              rest: gadGrammar,
            },
          },
          string: /[\s\S]+/,
        },
      },
      rest: gadGrammar,
    },
  },
  directive: {
    // A `@`-control directive line: `@main`, `@if`, `@else`, `@for`, `@match`,
    // `@case`, `@var`, `@const`, `@enum`, `@global`, `@param`, `@func`, `@comp`,
    // `@slot`, `@export`, `@assign`, `@import`, … The keyword itself is a keyword;
    // the remainder of the line is a Gad fragment — for `@func`/`@comp`/`@main` a
    // function signature carrying parameter types, type parameters
    // (`[T constraint]`) and a return type (`<ret>`) — so it is highlighted as
    // embedded Gad (mirroring the CodeMirror mode, which switches the rest of an
    // `@`-line into Gad).
    pattern: new RegExp(`(^[ \\t]*)@[A-Za-z_]\\w*${rest}`, "m"),
    lookbehind: true,
    greedy: true,
    inside: {
      // A distinct key (aliased to `keyword`) so it is not overwritten by the
      // `keyword` entry that `rest: gadGrammar` merges in — and so the whole
      // `@name` is claimed before the Gad grammar can match the bare name.
      "directive-name": { pattern: /^@[A-Za-z_]\w*/, alias: "keyword" },
      // the text of a directive that takes one: `@p Hello {= name }`
      interpolation: {
        pattern: /\{=[^{}]*\}/,
        alias: "output-interpolation",
        inside: {
          "interpolation-punctuation": { pattern: /^\{=|\}$/, alias: "punctuation" },
          rest: gadGrammar,
        },
      },
      rest: gadGrammar,
    },
  },
  "code-line": [
    {
      // `~ stmt`: one Gad statement.
      pattern: new RegExp(`(^[ \\t]*)~(?!~)${rest}`, "m"),
      lookbehind: true,
      greedy: true,
      inside: { "code-mark": { pattern: /^~/, alias: "punctuation" }, rest: gadGrammar },
    },
    {
      // `name := value` / `name = value`: a variable of the template, not a tag.
      pattern: new RegExp(`(^[ \\t]*)\\$?[A-Za-z_]\\w*[ \\t]*(?::=|(?:\\?\\?|[-+*/%])?=(?![=>]))${rest}`, "m"),
      lookbehind: true,
      greedy: true,
      inside: { variable: /^\$?[A-Za-z_]\w*/, rest: gadGrammar },
    },
    {
      // the arguments of a component: `+card(; title="x")`
      pattern: new RegExp(`(^[ \\t]*\\+[A-Za-z_][\\w.]*)${round}`, "m"),
      lookbehind: true,
      greedy: true,
      inside: gadGrammar,
    },
  ],
  interpolation: [
    {
      // `{= expr }` OUTPUTS its value. Matched before the control form so `{=`
      // wins over a bare `{`.
      pattern: /\{=[^{}]*\}/,
      greedy: true,
      alias: "output-interpolation",
      inside: {
        "interpolation-punctuation": { pattern: /^\{=|\}$/, alias: "punctuation" },
        rest: gadGrammar,
      },
    },
    {
      // A bare `{ expr }` is a CONTROL statement (runs, emits nothing).
      pattern: /\{[^{}]*\}/,
      greedy: true,
      alias: "control-interpolation",
      inside: {
        "interpolation-punctuation": { pattern: /^\{|\}$/, alias: "punctuation" },
        rest: gadGrammar,
      },
    },
  ],
  component: {
    // `+comp(...)` / `+mod.comp(...)` component calls.
    pattern: /(^[ \t]*)\+[A-Za-z_][\w.]*/m,
    lookbehind: true,
    alias: "function",
  },
  pipe: {
    // A `|` / `|>` text-block marker with nothing after it — on its own line or
    // inline right after a tag (`p |>`). `|` keeps line breaks (YAML `|`); `|>`
    // folds them into spaces (YAML `>`). A `| text` line (with content) is not a
    // marker and is left to the tag/text rules.
    pattern: /(^[ \t]*|[ \t])\|>?(?=[ \t]*$)/m,
    lookbehind: true,
    alias: "punctuation",
  },
  tag: {
    // The element name at the head of a tag line.
    pattern: /(^[ \t]*)[A-Za-z][\w-]*/m,
    lookbehind: true,
  },
  attributes: {
    // `[ … ]` attribute group; contents are Gad expressions.
    pattern: /\[[^\]]*\]/,
    greedy: true,
    inside: {
      punctuation: /[[\]]/,
      rest: gadGrammar,
    },
  },
  "attr-id": { pattern: /#[\w-]+/, alias: "selector" },
  "attr-class": { pattern: /\.[\w-]+/, alias: "selector" },
  string: gadGrammar.string as GrammarValue,
  number: gadGrammar.number as GrammarValue,
};

/** registerGadx installs the grammar under Prism.languages.gadx. Call
 * registerGad first so interpolations and `~~` blocks highlight embedded Gad. */
export function registerGadx(Prism: { languages: Record<string, Grammar> }): void {
  Prism.languages.gadx = gadxGrammar;
}
