import { describe, expect, it } from "vitest";
import {
  buildYearRecap,
  defaultRecapYear,
  highlightScore,
  pickHighlights,
} from "./recap";
import type { SessionDoc } from "./types";

let seq = 0;
function swim(date: string, over: Partial<SessionDoc> = {}): SessionDoc {
  seq++;
  return {
    id: `s${seq}`,
    uid: "u1",
    displayName: "Me",
    placeId: "p1",
    placeName: "Bryggan",
    lat: 59.3,
    lng: 18.1,
    date: new Date(date).getTime(),
    isUniqueForUser: false,
    isWinter: false,
    points: 1,
    createdAt: 0,
    ...over,
  };
}

describe("pickHighlights", () => {
  it("only picks swims with photos, oldest first", () => {
    const list = [
      swim("2026-07-03T12:00", { photoUrl: "c" }),
      swim("2026-05-01T12:00"),
      swim("2026-06-01T12:00", { photoUrl: "a" }),
    ];
    expect(pickHighlights(list, 6).map((s) => s.photoUrl)).toEqual(["a", "c"]);
  });

  it("spreads picks across months and spots before doubling up", () => {
    const july = Array.from({ length: 5 }, (_, i) =>
      swim(`2026-07-${10 + i}T12:00`, {
        photoUrl: `j${i}`,
        reactions: { "🔥": { a: 1, b: 2, c: 3 } },
      }),
    );
    const may = swim("2026-05-02T12:00", { photoUrl: "may", placeId: "p2" });
    const aug = swim("2026-08-02T12:00", { photoUrl: "aug", placeId: "p3" });
    const picked = pickHighlights([...july, may, aug], 3);
    expect(picked.map((s) => s.photoUrl)).toEqual(["may", "j0", "aug"]);
  });

  it("falls back to the same month when there is nothing else", () => {
    const list = Array.from({ length: 4 }, (_, i) =>
      swim(`2026-07-${10 + i}T12:00`, { photoUrl: `j${i}` }),
    );
    expect(pickHighlights(list, 3)).toHaveLength(3);
  });

  it("prefers loved, noted and winter swims", () => {
    const plain = swim("2026-07-01T12:00", { photoUrl: "x" });
    const loved = swim("2026-07-02T12:00", {
      photoUrl: "y",
      reactions: { "❤️": ["a", "b"] },
    });
    expect(highlightScore(loved)).toBeGreaterThan(highlightScore(plain));
    expect(pickHighlights([plain, loved], 1)[0].photoUrl).toBe("y");
  });
});

describe("buildYearRecap", () => {
  it("summarises only the requested year", () => {
    const list = [
      swim("2025-12-31T12:00"),
      swim("2026-01-05T08:00", {
        isWinter: true,
        waterTemp: 2,
        points: 3,
        isUniqueForUser: true,
        country: "SE",
      }),
      swim("2026-07-10T12:00", {
        placeId: "p2",
        placeName: "Sjön",
        waterTemp: 21,
        photoUrl: "ph",
        country: "NO",
        isUniqueForUser: true,
      }),
      swim("2026-07-11T12:00", { placeId: "p2", placeName: "Sjön" }),
      swim("2026-07-11T18:00", { placeId: "p2", placeName: "Sjön" }),
      swim("2027-01-01T12:00"),
    ];
    const r = buildYearRecap(list, 2026);
    expect(r.totalSwims).toBe(4);
    expect(r.totalPoints).toBe(6);
    expect(r.swimDays).toBe(3);
    expect(r.uniquePlaces).toBe(2);
    expect(r.newPlaces).toBe(2);
    expect(r.winterSwims).toBe(1);
    expect(r.countries).toEqual(["NO", "SE"]);
    expect(r.photoCount).toBe(1);
    expect(r.monthCounts[0]).toBe(1);
    expect(r.monthCounts[6]).toBe(3);
    expect(r.bestMonth).toEqual({ month: 6, count: 3 });
    expect(r.favourite?.placeId).toBe("p2");
    expect(r.favourite?.count).toBe(3);
    expect(r.favourite?.photo?.photoUrl).toBe("ph");
    expect(r.first?.waterTemp).toBe(2);
    expect(r.coldest?.waterTemp).toBe(2);
    expect(r.longestStreak).toBe(2);
    expect(r.highlights.map((s) => s.photoUrl)).toEqual(["ph"]);
  });

  it("returns an empty recap for a year without swims", () => {
    const r = buildYearRecap([swim("2025-06-01T12:00")], 2026);
    expect(r.totalSwims).toBe(0);
    expect(r.bestMonth).toBeNull();
    expect(r.favourite).toBeNull();
    expect(r.first).toBeNull();
    expect(r.coldest).toBeNull();
    expect(r.weekday).toBeNull();
    expect(r.highlights).toEqual([]);
  });
});

describe("defaultRecapYear", () => {
  const d = (s: string) => new Date(s).getTime();

  it("opens last year in January when it has swims", () => {
    expect(
      defaultRecapYear([d("2026-07-01"), d("2027-01-01")], d("2027-01-10")),
    ).toBe(2026);
  });

  it("opens the current year once the season is going", () => {
    expect(
      defaultRecapYear([d("2026-07-01"), d("2027-05-01")], d("2027-06-10")),
    ).toBe(2027);
  });

  it("opens last year while the current year has no swims", () => {
    expect(defaultRecapYear([d("2026-07-01")], d("2027-06-10"))).toBe(2026);
  });

  it("opens the current year for a brand-new swimmer", () => {
    expect(defaultRecapYear([], d("2027-01-10"))).toBe(2027);
  });
});
