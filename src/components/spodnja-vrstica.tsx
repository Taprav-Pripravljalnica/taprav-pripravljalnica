/** Gumbi obrazca (Shrani, Prekliči), ki so vedno vidni; ni treba drseti do konca. V oknu (z lastnim drsenjem) prilepljeno na rob okna. */
export function SpodnjaVrstica({ children, vOknu = false, razred = "" }: { children: React.ReactNode; vOknu?: boolean; razred?: string }) {
  return (
    <div
      data-spodnja-vrstica={vOknu ? undefined : ""}
      data-vrstica-okna={vOknu ? "" : undefined}
      className={`sticky z-10 -mx-4 flex gap-2 border-t border-gray-300 bg-white px-4 py-3 ${
        // tablica in računalnik: brez belega traku, ki bi segal čez rob obrazca
        vOknu ? "bottom-0" : "bottom-[var(--visina-menija)] md:mx-0 md:border-0 md:bg-background md:px-0 lg:bottom-0"
      } ${razred}`}
    >
      {children}
    </div>
  );
}
