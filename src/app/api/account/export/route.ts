import { connection } from "next/server";

import { buildAccountExport, exportFileName } from "@/lib/data/accountExport";
import { getUserTimezone } from "@/lib/data/events";
import { accountSheets } from "@/lib/export/accountSheets";
import { buildXlsx } from "@/lib/export/xlsx";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/account/export — everything the signed-in user has in STAYON as a JSON download,
 * or with `?format=xlsx` as an Excel workbook, one sheet per kind (Task 15.3).
 * Runs as the user (RLS), never with the secret key.
 */
export async function GET(request: Request) {
  // Per-user and time-dependent: always run at request time.
  await connection();

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const [timeZone, exported] = await Promise.all([
    getUserTimezone(),
    buildAccountExport(supabase, userId, now),
  ]);

  const headers = { "Cache-Control": "private, no-store" };

  if (new URL(request.url).searchParams.get("format") === "xlsx") {
    const workbook = buildXlsx(accountSheets(exported, timeZone));
    return new Response(workbook as Uint8Array<ArrayBuffer>, {
      headers: {
        ...headers,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${exportFileName(now, timeZone, "xlsx")}"`,
      },
    });
  }

  return new Response(JSON.stringify(exported, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exportFileName(now, timeZone)}"`,
      ...headers,
    },
  });
}
