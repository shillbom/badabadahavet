import { afterEach, describe, expect, it } from "vitest";
import { getRecentSwimMessage, pickGreeting, useLocale } from "./i18n";

describe("getRecentSwimMessage", () => {
  afterEach(() => useLocale.setState({ locale: "sv" }));

  it("offers stable Swedish variants for today's and yesterday's swims", () => {
    useLocale.setState({ locale: "sv" });

    const today = Array.from({ length: 5 }, (_, seed) =>
      getRecentSwimMessage("today", seed),
    );
    const yesterday = Array.from({ length: 5 }, (_, seed) =>
      getRecentSwimMessage("yesterday", seed),
    );

    expect(new Set(today)).toHaveLength(5);
    expect(new Set(yesterday)).toHaveLength(5);
    expect(getRecentSwimMessage("today", 2)).toBe(today[2]);
  });

  it("uses English variants when English is active", () => {
    useLocale.setState({ locale: "en" });

    expect(getRecentSwimMessage("today", 0)).toBe("You swam today — nice!");
    expect(getRecentSwimMessage("yesterday", 0)).toBe("You swam yesterday.");
  });
});

describe("pickGreeting", () => {
  // Local-time dates, matching how the greeting reads the device clock.
  const at = (month: number, hour: number) => new Date(2027, month, 15, hour);

  it("uses the winter set in the cold months (Nov–Mar)", () => {
    const january = pickGreeting("en", at(0, 8), "Ada", 0);
    const july = pickGreeting("en", at(6, 8), "Ada", 0);
    expect(january).toBe("Ice dip before breakfast, Ada? 🧊");
    expect(july).toBe("Morning dip, Ada? 🌅");
    // November and March are winter too; October and April are not.
    expect(pickGreeting("en", at(10, 8), "Ada", 0)).toBe(january);
    expect(pickGreeting("en", at(2, 8), "Ada", 0)).toBe(january);
    expect(pickGreeting("en", at(9, 8), "Ada", 0)).toBe(july);
    expect(pickGreeting("en", at(3, 8), "Ada", 0)).toBe(july);
  });

  it("follows the time of day and the seed, in both languages", () => {
    const evening = pickGreeting("sv", at(0, 20), "Ada", 0);
    expect(evening).toBe("Bastu och ett dopp, Ada? 🔥");
    expect(pickGreeting("sv", at(0, 13), "Ada", 0)).not.toBe(evening);
    // Seeds wrap around the variant list instead of running off the end.
    expect(pickGreeting("sv", at(0, 20), "Ada", 4)).toBe(evening);
  });
});
