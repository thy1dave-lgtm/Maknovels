const test = require("node:test");
const assert = require("node:assert/strict");
const { makeContractPdf } = require("./pdfDocument");

test("contract PDF preserves typographic agreement terms in WinAnsi text", () => {
  const pdf = makeContractPdf({
    agreement: "Terms—“quoted”",
    contractType: "exclusive",
    version: 3
  }).toString("ascii");

  assert.match(pdf, /^%PDF-1\.4/);
  assert.match(pdf, /\/Encoding \/WinAnsiEncoding/);
  assert.match(pdf, /5465726D73979371756F74656494/);
  assert.match(pdf, /54656D706C6174652076657273696F6E3A2033/);
});

test("contract PDF reports text that its standard font cannot represent", () => {
  assert.throws(
    () => makeContractPdf({ agreement: "Terms with an emoji 😀" }),
    /unsupported by the PDF font/
  );
});
