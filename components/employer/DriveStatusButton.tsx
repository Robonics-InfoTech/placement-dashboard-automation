"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DriveStatusButton({
  driveId,
  newStatus,
  className,
  children,
}: {
  driveId: string;
  newStatus: string;
  className: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const update = async () => {
    setPending(true);
    try {
      await fetch(`/api/employer/drives/${driveId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  };

  return (
    <button
      className={`drv-act ${className}`}
      onClick={update}
      disabled={pending}
      style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
    >
      {children}
    </button>
  );
}
