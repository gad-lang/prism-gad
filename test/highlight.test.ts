// What each word of the language is highlighted as. Run with `bun test`.
import { expect, test } from "bun:test";
import Prism from "prismjs";
import { gadGrammar, gadxGrammar } from "../src/index";

type Tok = { text: string; kinds: string[] };

function flat(toks: (string | Prism.Token)[], up: string[] = []): Tok[] {
  return toks.flatMap((t) => {
    if (typeof t === "string") return t.trim() ? [{ text: t.trim(), kinds: up }] : [];
    const kinds = [...up, t.type, ...[t.alias ?? []].flat()];
    if (typeof t.content === "string") return [{ text: t.content.trim(), kinds }];
    return flat([t.content].flat() as (string | Prism.Token)[], kinds);
  });
}

const gad = (s: string) => flat(Prism.tokenize(s, gadGrammar));
const gadx = (s: string) => flat(Prism.tokenize(s, gadxGrammar));
const is = (toks: Tok[], text: string, kind: string) =>
  toks.some((t) => t.text === text && t.kinds.includes(kind));

test("the types a header returns, and a header as a type", () => {
  let t = gad("Rows := <(offset int, limit int) <array, Page>>");
  expect(is(t, "int", "builtin-type")).toBe(true);
  expect(is(t, "array", "builtin-type")).toBe(true);
  expect(is(t, "Page", "type-name")).toBe(true);
  t = gad("f := func(x? T) <tb? Table, p Point> => x");
  expect(is(t, "tb", "parameter")).toBe(true);
  expect(is(t, "Table", "type-name")).toBe(true);
  expect(is(t, "Point", "type-name")).toBe(true);
});

test("a comparison is not a list of types", () => {
  for (const s of ["x := f(a) < b", "f(a) < b && c > d", "x := a <(b + c)"]) {
    expect(gad(s).some((t) => t.kinds.includes("type-list"))).toBe(false);
  }
});

test("contextual keywords", () => {
  expect(is(gad("var p Page = new(; title=1)"), "new", "keyword")).toBe(true);
  expect(is(gad("new := 1"), "new", "keyword")).toBe(false);
  expect(is(gad("type Rows <(a int) <int>>"), "type", "keyword")).toBe(true);
  expect(is(gad("type := 1"), "type", "keyword")).toBe(false);
  expect(is(gad("class A {"), "class", "keyword")).toBe(true);
  expect(is(gad("fn(class)"), "class", "keyword")).toBe(false);
});

test("a keyword or a type where only a name may be", () => {
  expect(is(gad("x.if"), "if", "keyword")).toBe(false);
  expect(is(gad("d := {if: 1, str: 2}"), "if", "keyword")).toBe(false);
  expect(is(gad("d := {if: 1, str: 2}"), "str", "builtin-type")).toBe(false);
  expect(is(gad("func(error str) {}"), "error", "builtin-type")).toBe(false);
  expect(is(gad("if x { return 1 }"), "if", "keyword")).toBe(true);
});

test("symbols and inline checks", () => {
  expect(is(gad("const k Paper = #a4"), "#a4", "symbol")).toBe(true);
  expect(is(gad("x := 1\n= 1"), "=", "check")).toBe(true);
  const t = gad("<<<\nif x\n>>>\nif y {}");
  expect(is(t, "if x", "check")).toBe(true);
  expect(is(t, "if", "keyword")).toBe(true);
});

test("gadx: a line of Gad goes on to where its brackets close", () => {
  let t = gadx('@func many(\n    a int,\n    b str = "(") <int>\n    p ok');
  expect(is(t, "a", "tag")).toBe(false);
  expect(is(t, "str", "builtin-type")).toBe(true);
  expect(is(t, "p", "tag")).toBe(true);
  t = gadx("+card(;\n    title = 1,\n)\np ok");
  expect(is(t, "title", "tag")).toBe(false);
  expect(is(t, "p", "tag")).toBe(true);
  // a bracket of a string, or one never closed, takes no other line
  t = gadx('@case "("\n    p a)\n@if f(\np ok');
  expect(is(t, "p", "tag")).toBe(true);
});

test("gadx: `~` lines and assignments are Gad, not tags", () => {
  expect(is(gadx("~ x := func() {}"), "func", "keyword")).toBe(true);
  expect(is(gadx("items := [1]"), "items", "variable")).toBe(true);
  expect(is(gadx("p text"), "p", "tag")).toBe(true);
  expect(is(gadx("@p Hi {= name }"), "{=", "interpolation-punctuation")).toBe(true);
});
