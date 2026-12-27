import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { readBill } from "@/lib/bill-db";
import { FriendBill } from "./friend-bill";

// The whole page depends on the bill, so there is nothing useful to show before it has loaded.
export const instant = false;

const load = cache(readBill);

export async function generateMetadata({ params }: PageProps<"/b/[id]">): Promise<Metadata> {
  // Kept vague on purpose: chat apps show this preview to the whole group.
  const shared = await load((await params).id).catch(() => null);
  const payer = shared?.bill.people.find((person) => person.id === shared.bill.payerId);
  return {
    title: payer ? `Patungan sama ${payer.name}` : "Splitbrr",
    description: "Pilih namamu, lihat bayar berapa, dan kenapa segitu.",
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

export default async function FriendPage({ params }: PageProps<"/b/[id]">) {
  const shared = await load((await params).id);
  if (!shared) notFound();
  return <FriendBill {...shared} />;
}
