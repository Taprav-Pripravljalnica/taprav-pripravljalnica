"use client";

import { useB } from "@/components/jezik";

export default function Nalaganje() {
  const B = useB();
  return (
    <p role="status" className="p-4 text-center text-lg text-gray-500">
      {B.nalaganje}
    </p>
  );
}
