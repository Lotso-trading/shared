import { assertEquals } from "jsr:@std/assert";
import {
    formatBuildVersion,
    formatDisplayVersion,
    parseDenoJsonVersion,
} from "../src/utils/version.ts";

Deno.test("formatBuildVersion - formate version et build explicite", () => {
    assertEquals(formatBuildVersion("1.0.0", "7"), "1.0.0 (build #7)");
    assertEquals(formatBuildVersion("v1.2.3", 12), "1.2.3 (build #12)");
    assertEquals(formatBuildVersion("1.0.0", "#4"), "1.0.0 (build #4)");
});

Deno.test("formatBuildVersion - normalise les pre-releases develop et les versions sans build", () => {
    assertEquals(formatBuildVersion("1.0.0-develop.7"), "1.0.0 (build #7)");
    assertEquals(formatBuildVersion("1.0.0-develop.7", "9"), "1.0.0 (build #9)");
    assertEquals(formatBuildVersion("1.0.0-develop.0"), "1.0.0");
    assertEquals(formatBuildVersion("1.0.0"), "1.0.0");
    assertEquals(formatBuildVersion("1.0.0", ""), "1.0.0");
    assertEquals(formatBuildVersion("1.2.0", "0"), "1.2.0");
    assertEquals(formatBuildVersion("1.2.0", 0), "1.2.0");
    assertEquals(formatBuildVersion("1.2.0", "#0"), "1.2.0");
});

Deno.test("formatDisplayVersion - ajoute un unique prefixe v et ignore les valeurs vides", () => {
    assertEquals(formatDisplayVersion("1.0.0 (build #7)"), "v1.0.0 (build #7)");
    assertEquals(formatDisplayVersion("v1.0.0 (build #7)"), "v1.0.0 (build #7)");
    assertEquals(formatDisplayVersion("1.2.0 (build #0)"), "v1.2.0");
    assertEquals(formatDisplayVersion("V1.0.0"), "v1.0.0");
    assertEquals(formatDisplayVersion("—"), "");
    assertEquals(formatDisplayVersion(null), "");
    assertEquals(formatDisplayVersion(undefined), "");
});

Deno.test("parseDenoJsonVersion - lit deno.json et package.json avec fallback", () => {
    assertEquals(
        parseDenoJsonVersion(JSON.stringify({ version: "1.0.0", build: "7" })),
        "1.0.0 (build #7)"
    );
    assertEquals(parseDenoJsonVersion(JSON.stringify({ version: "1.2.0", build: "0" })), "1.2.0");
    assertEquals(
        parseDenoJsonVersion(JSON.stringify({ version: "1.0.0-develop.5" })),
        "1.0.0 (build #5)"
    );
    assertEquals(parseDenoJsonVersion(JSON.stringify({}), ""), "");
    assertEquals(parseDenoJsonVersion("invalid json", "fallback"), "fallback");
});
