import { describe, expect, it } from "vitest";
import { attachmentError } from "./attachments";

const jpg = (size: number) => ({ type: "image/jpeg", size });

describe("attachmentError", () => {
  it("accepts a few small photos and PDFs", () => {
    expect(attachmentError([jpg(300_000), { type: "application/pdf", size: 900_000 }])).toBeNull();
  });
  it("counts what is already attached toward the maximum of 4", () => {
    expect(attachmentError([jpg(1)], 3)).toBeNull();
    expect(attachmentError([jpg(1), jpg(1)], 3)).toBe("Maksimal 4 lampiran");
  });
  it("rejects other types, big files and a too big total", () => {
    expect(attachmentError([{ type: "text/html", size: 10 }])).toBe("Lampiran harus foto atau PDF");
    expect(attachmentError([jpg(2.5 * 1024 * 1024)])).toBe("Lampiran maksimal 2 MB per file");
    expect(attachmentError([jpg(1_900_000), jpg(1_900_000)])).toBe("Total lampiran maksimal 3,5 MB");
  });
});
