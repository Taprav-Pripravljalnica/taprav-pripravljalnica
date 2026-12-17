/** Gumbi obrazca (Shrani, Prekliči), ki so vedno vidni; ni treba drseti do konca. V oknu (z lastnim drsenjem) prilepljeno na rob okna. */
export function SpodnjaVrstica({ children, vOknu = false }: { children: React.ReactNode; vOknu?: boolean }) {
  return (
    <div
      className={`sticky z-10 -mx-4 flex gap-2 border-t border-gray-300 bg-white px-4 py-3 ${
        vOknu ? "bottom-0" : "bottom-[calc(env(safe-area-inset-bottom)+5rem)] lg:bottom-0"
      }`}
    >
      {children}
    </div>
  );
}
