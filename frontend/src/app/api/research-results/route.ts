import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { isFinalCohort, researchResults } from "@/lib/research-results";

export async function GET() {
  const location = process.env.TSEKTXT_DEFENSE_RESULTS || resolve("data", "defense_results.json");
  try {
    const contents = await readFile(/* turbopackIgnore: true */ location, "utf8");
    const data = researchResults.parse(JSON.parse(contents.replace(/^\uFEFF/, "")));
    if (!isFinalCohort(data)) return Response.json({ status: "wrong_cohort" });
    return Response.json({ status: "ready", data });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return Response.json({ status: "missing" });
    }
    return Response.json({ status: "invalid" });
  }
}
