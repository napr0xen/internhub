import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../../src/lib/password.ts";
import {
  allowedMime,
  APPLICATION_STATUSES,
  canTransition,
  canWithdraw,
  isOpen,
  profileCompletion,
  safeFilename,
  sniffMime,
  today,
} from "../../src/lib/rules.ts";
import { assertPublishable, internship, parse, registration } from "../../src/lib/validation.ts";

describe("application lifecycle", () => {
  it("allows forward moves and blocks reversals", () => {
    expect(canTransition("submitted", "shortlisted")).toBe(true);
    expect(canTransition("interview", "accepted")).toBe(true);
    expect(canTransition("submitted", "accepted")).toBe(false);
    expect(canTransition("shortlisted", "submitted")).toBe(false);
  });
  it("treats accepted, rejected and withdrawn as final", () => {
    for (const from of ["accepted", "rejected", "withdrawn"] as const) {
      expect(canWithdraw(from)).toBe(false);
      for (const to of APPLICATION_STATUSES) expect(canTransition(from, to)).toBe(false);
    }
  });
  it("never lets an employer withdraw an application", () => {
    for (const from of APPLICATION_STATUSES) expect(canTransition(from, "withdrawn")).toBe(false);
  });
});

describe("listing visibility", () => {
  const listing = { status: "published", removed: false, deadline: today() };
  it("is open through the deadline day only", () => {
    expect(isOpen(listing, "active")).toBe(true);
    expect(isOpen({ ...listing, deadline: today(-1) }, "active")).toBe(false);
    expect(isOpen({ ...listing, status: "paused" }, "active")).toBe(false);
    expect(isOpen({ ...listing, removed: true }, "active")).toBe(false);
    expect(isOpen(listing, "disabled")).toBe(false);
  });
});

describe("uploads", () => {
  it("identifies files by content, not by name", () => {
    expect(sniffMime(new TextEncoder().encode("%PDF-1.7"))).toBe("application/pdf");
    expect(sniffMime(new TextEncoder().encode("<script>alert(1)</script>"))).toBe(null);
    expect(allowedMime("resume", "image/png")).toBe(false);
    expect(allowedMime("logo", "application/pdf")).toBe(false);
  });
  it("strips paths and header-breaking characters from filenames", () => {
    expect(safeFilename("../../etc/passwd")).toBe("passwd");
    expect(safeFilename('cv"\r\n.pdf')).not.toMatch(/["\r\n]/);
  });
});

describe("validation", () => {
  it("has no way to register an administrator", () => {
    const input = { role: "admin", name: "x", email: "a@b.co", password: "long-enough-pw" };
    expect(() => parse(registration, input)).toThrow();
  });
  it("rejects a javascript: website and short passwords", () => {
    const base = { role: "employer", name: "x", email: "a@b.co", password: "long-enough-pw", companyName: "c" };
    expect(() => parse(registration, base)).not.toThrow();
    expect(() => parse(registration, { ...base, website: "javascript:alert(1)" })).toThrow();
    expect(() => parse(registration, { ...base, password: "short" })).toThrow();
  });
  it("normalizes listing input", () => {
    const data = parse(internship, {
      title: "Intern",
      category: "Design",
      location: "Remote",
      arrangement: "remote",
      durationWeeks: "12",
      monthlyPay: "",
      skills: "React, SQL,, React",
    });
    expect(data.skills).toEqual(["React", "SQL"]);
    expect(data.monthlyPay).toBe(null);
  });
  it("requires a description and future deadline to publish", () => {
    expect(() => assertPublishable({ description: "short", deadline: null })).toThrow();
    expect(() => assertPublishable({ description: "x".repeat(60), deadline: today(-1) })).toThrow();
    expect(() => assertPublishable({ description: "x".repeat(60), deadline: today(1) })).not.toThrow();
  });
});

describe("profile and passwords", () => {
  it("reports what is missing", () => {
    const empty = {
      university: "",
      degree: "",
      major: "",
      graduationYear: null,
      location: "",
      skills: [],
      bio: "",
      resumeId: null,
    };
    expect(profileCompletion(empty).percent).toBe(0);
    expect(profileCompletion({ ...empty, university: "U", resumeId: "r" }).percent).toBe(25);
  });
  it("hashes with a salt and verifies", async () => {
    const [a, b] = [await hashPassword("correct horse battery"), await hashPassword("correct horse battery")];
    expect(a).not.toBe(b);
    expect(await verifyPassword("correct horse battery", a)).toBe(true);
    expect(await verifyPassword("wrong", a)).toBe(false);
  });
});
