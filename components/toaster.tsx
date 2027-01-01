"use client";

import { useToast } from "@/lib/toast";
import { Icon } from "./icons";

export function Toaster() {
  const toast = useToast();
  return (
    // Takes the place of the title for a moment. Lets taps through, so the back button below it still works.
    <div role="status" className="pointer-events-none fixed inset-x-0 top-11 z-20 mx-auto max-w-[430px] px-4">
      {toast && (
        <p
          key={toast.id}
          className="toast flex min-h-[62px] items-center justify-center gap-2.5 rounded-2xl bg-button px-4 py-3 text-[15px] font-bold leading-snug text-white shadow-[0_6px_24px_#0006]"
        >
          <Icon name="check" size={22} className="text-sun" />
          {toast.text}
        </p>
      )}
    </div>
  );
}
