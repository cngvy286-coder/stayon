import { crc32 as nodeCrc32 } from "node:zlib";

import { describe, expect, it } from "vitest";

import { buildXlsx, columnName, crc32, xlsxParts, zipStored } from "./xlsx";

/** Reads a stored (uncompressed) ZIP back into path -> text, checking each CRC. */
function unzip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const total = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const files = new Map<string, string>();
  const decoder = new TextDecoder();
  for (let i = 0; i < total; i++) {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const crc = view.getUint32(at + 16, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const offset = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    expect(view.getUint32(offset, true)).toBe(0x04034b50);
    const dataStart = offset + 30 + view.getUint16(offset + 26, true);
    const data = bytes.subarray(dataStart, dataStart + size);
    expect(crc32(data)).toBe(crc);
    files.set(name, decoder.decode(data));
    at += 46 + nameLength;
  }
  return files;
}

describe("crc32", () => {
  it("matches Node's zlib", () => {
    for (const sample of ["", "STAYON", "Thời khóa biểu ✓", "x".repeat(10_000)]) {
      const bytes = new TextEncoder().encode(sample);
      expect(crc32(bytes)).toBe(nodeCrc32(bytes));
    }
  });
});

describe("columnName", () => {
  it("counts like Excel", () => {
    expect([0, 1, 25, 26, 27, 51, 52, 701, 702].map(columnName)).toEqual([
      "A",
      "B",
      "Z",
      "AA",
      "AB",
      "AZ",
      "BA",
      "ZZ",
      "AAA",
    ]);
  });
});

describe("zipStored", () => {
  it("round-trips files with UTF-8 names", () => {
    const encoder = new TextEncoder();
    const files = unzip(
      zipStored([
        ["a.txt", encoder.encode("một")],
        ["thư mục/b.xml", encoder.encode("<x/>")],
      ]),
    );
    expect([...files.entries()]).toEqual([
      ["a.txt", "một"],
      ["thư mục/b.xml", "<x/>"],
    ]);
  });
});

describe("buildXlsx", () => {
  const sheets = [
    {
      name: "Lịch",
      rows: [
        ["Tên", "Số phút"],
        ["Đi học & làm <bài>", 25],
        ["", null],
      ],
    },
    { name: "Công việc", rows: [["Tên"]] },
  ];

  it("packs the Office Open XML parts with one worksheet per sheet", () => {
    const files = unzip(buildXlsx(sheets));

    expect([...files.keys()]).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/workbook.xml",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/worksheets/sheet1.xml",
      "xl/worksheets/sheet2.xml",
    ]);
    expect(files.get("xl/workbook.xml")).toContain('<sheet name="Lịch" sheetId="1" r:id="rId1"/>');
    expect(files.get("xl/workbook.xml")).toContain(
      '<sheet name="Công việc" sheetId="2" r:id="rId2"/>',
    );
    expect(files.get("[Content_Types].xml")).toContain("/xl/worksheets/sheet2.xml");
    expect(files.get("xl/_rels/workbook.xml.rels")).toContain('Id="rId3"');
  });

  it("writes text escaped, numbers as numbers, a bold frozen header and skips empty cells", () => {
    const sheet1 = buildSheetXml(sheets);

    expect(sheet1).toContain(
      '<c r="A1" s="1" t="inlineStr"><is><t xml:space="preserve">Tên</t></is></c>',
    );
    expect(sheet1).toContain("Đi học &amp; làm &lt;bài&gt;");
    expect(sheet1).toContain('<c r="B2"><v>25</v></c>');
    expect(sheet1).toContain('<row r="3"></row>');
    expect(sheet1).toContain('state="frozen"');
  });

  it("makes sheet names valid for Excel", () => {
    const parts = new Map(
      xlsxParts([
        { name: "a/b:c?", rows: [] },
        { name: "x".repeat(40), rows: [] },
        { name: "A/B:C?", rows: [] },
      ]),
    );
    const workbook = parts.get("xl/workbook.xml")!;
    expect(workbook).toContain('name="a b c"');
    expect(workbook).toContain(`name="${"x".repeat(31)}"`);
    expect(workbook).toContain('name="A B C 3"');
  });
});

function buildSheetXml(sheets: Parameters<typeof xlsxParts>[0]) {
  return new Map(xlsxParts(sheets)).get("xl/worksheets/sheet1.xml")!;
}
