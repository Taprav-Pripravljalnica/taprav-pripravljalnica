"use client";

import { LoaderCircle } from "lucide-react";
import { useB } from "@/components/jezik";

export default function Nalaganje() {
  const B = useB();
  return (
    <p role="status" className="flex items-center justify-center gap-2 p-4 text-lg text-gray-500">
      <LoaderCircle size={20} className="animate-spin" aria-hidden />
      {B.nalaganje}
    </p>
  );
}
