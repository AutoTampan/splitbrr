"use client";

import { SnackAvatar } from "@/components/art";
import { Icon } from "@/components/icons";
import { Footer, Header, NextStep } from "@/components/ui";
import { updateBill, useBill } from "@/lib/bill-store";
import { bounce } from "@/lib/bounce";
import { initials, number } from "@/lib/format";

function toggle(itemId: string, personId: string) {
  updateBill((bill) => ({
    ...bill,
    items: bill.items.map((item) => {
      if (item.id !== itemId) return item;
      const eaters = item.eaters.includes(personId)
        ? item.eaters.filter((id) => id !== personId)
        : [...item.eaters, personId];
      return { ...item, eaters };
    }),
  }));
}

export default function WhoAtePage() {
  const bill = useBill();
  const header = (
    <Header title="Siapa makan apa?" back="/teman">
      Ketuk semua yang ikut makan
    </Header>
  );
  if (!bill) return header;

  const unclaimed = bill.items.filter((item) => item.eaters.length === 0).length;
  const ready = unclaimed === 0 && bill.items.length > 0 && bill.people.length > 0;
  const crowded = bill.people.length > 4;

  return (
    <>
      {header}
      <main className="px-5 pb-4">
        <ul>
          {bill.items.map((item) => (
            <li
              key={item.id}
              className={`flex min-h-[74px] gap-2 border-b border-line py-3 ${crowded ? "flex-col" : "items-center"}`}
            >
              <div className="min-w-0 flex-1">
                <p className="break-words text-[15px] font-bold leading-tight">{item.name}</p>
                <p className="mt-1 text-[13px] text-muted">
                  {number(item.price)}
                  {item.eaters.length > 1 && `, bagi ${item.eaters.length}`}
                </p>
              </div>
              <div role="group" aria-label={`Yang makan ${item.name}`} className="flex flex-wrap gap-1.5">
                {bill.people.map((person) => {
                  const ate = item.eaters.includes(person.id);
                  return (
                    <button
                      key={person.id}
                      type="button"
                      aria-label={person.name}
                      aria-pressed={ate}
                      onClick={(event) => {
                        bounce(event.currentTarget);
                        toggle(item.id, person.id);
                      }}
                      className="relative size-11 rounded-full"
                    >
                      {ate ? (
                        <>
                          <SnackAvatar snack={person.snack} size={44} />
                          <span className="absolute -bottom-0.5 -right-0.5 flex size-[18px] items-center justify-center rounded-full border-2 border-ground bg-ink text-ground">
                            <Icon name="check" size={12} weight={4} />
                          </span>
                        </>
                      ) : (
                        <span className="flex size-11 items-center justify-center rounded-full border-2 border-dashed border-[#8E95B8] text-sm font-bold text-muted">
                          {initials(person.name)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </main>
      <Footer
        note={
          bill.items.length === 0
            ? "Belum ada item di bill ini"
            : unclaimed > 0
              ? `${unclaimed} item belum ada yang makan`
              : "Semua item sudah ada yang makan"
        }
      >
        <NextStep href="/hasil" ready={ready}>
          Hitung patungan
        </NextStep>
      </Footer>
    </>
  );
}
