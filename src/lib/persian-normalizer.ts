const ZWNJ = "\u200c";
const PERSIAN = "\\u0600-\\u06FF";

export function normalizePersian(input: string): string {
  let s = input.replace(/[\u064A\u0649]/g, "\u06CC").replace(/\u0643/g, "\u06A9");
  s = s.replace(/[ \t\u00a0]+/g, " ");
  s = s.replace(/ +([،؛؟.!?,;:)»])/g, "$1");
  s = s.replace(new RegExp(`${ZWNJ}+`, "g"), ZWNJ);
  s = s.replace(new RegExp(` ${ZWNJ}|${ZWNJ} `, "g"), " ");
  s = s.replace(new RegExp(`^${ZWNJ}|${ZWNJ}$|${ZWNJ}(?=\\n)|(?<=\\n)${ZWNJ}`, "g"), "");
  s = s.replace(new RegExp(`(?<![${PERSIAN}${ZWNJ}])(ن?می) (?=[${PERSIAN}])`, "g"), `$1${ZWNJ}`);
  s = s.replace(new RegExp(`([${PERSIAN}]) (ها|های)(?![${PERSIAN}])`, "g"), `$1${ZWNJ}$2`);
  return s
    .split("\n")
    .map((l) => l.trim())
    .join("\n")
    .trim();
}
