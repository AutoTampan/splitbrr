import Link from "next/link";
import { buttonStyles } from "@/components/button-styles";
import { Awning } from "@/components/ui";

export default function BillNotFound() {
  return (
    <>
      <Awning />
      <main className="flex flex-col gap-4 p-5 pt-8 text-center">
        <h1 className="font-display text-3xl leading-tight">Bill-nya nggak ketemu</h1>
        <p className="leading-normal text-muted">
          Link terhapus sendiri setelah 30 hari. Coba minta link baru ke yang bayarin.
        </p>
        <Link href="/" className={buttonStyles.blue}>
          Bikin patungan sendiri
        </Link>
      </main>
    </>
  );
}
