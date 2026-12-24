// The database client for admin reports. A report that would run for minutes
// is stopped after 20 seconds. Left alone it keeps running after its page is
// closed, and the next "ALTER TABLE ... IF NOT EXISTS" (lib/**/ensure*) then
// waits behind it and blocks every other reader of that table: one slow
// report could freeze the whole site.
import prisma from "@/lib/prisma";

export const REPORT_TIMEOUT_MS = 20_000;

const reportDb = prisma.$extends({
  query: {
    async $allOperations({ model, operation, args, query }) {
      if (model || (operation !== "$queryRaw" && operation !== "$queryRawUnsafe")) return query(args);
      const [, rows] = await prisma.$transaction([
        prisma.$executeRawUnsafe(`SET LOCAL statement_timeout = ${REPORT_TIMEOUT_MS}`),
        query(args),
      ]);
      return rows;
    },
  },
});

export default reportDb;
