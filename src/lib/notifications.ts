import { db } from "./db";
import { notifications } from "./schema";

type NotifyInput = {
  audience: "customer" | "admin";
  userId?: string | null;
  type: string;
  title: string;
  body?: string;
  link?: string;
};

export async function notify(input: NotifyInput) {
  const rows = input.audience === "admin" ? [input] : [input];
  await db.insert(notifications).values(
    rows.map((row) => ({
      userId: row.userId ?? null,
      audience: row.audience,
      type: row.type,
      title: row.title,
      body: row.body ?? "",
      link: row.link ?? null,
    })),
  );
}

export async function notifyAdmins(input: Omit<NotifyInput, "audience" | "userId">) {
  await db.insert(notifications).values({
    audience: "admin",
    userId: null,
    type: input.type,
    title: input.title,
    body: input.body ?? "",
    link: input.link ?? null,
  });
}
