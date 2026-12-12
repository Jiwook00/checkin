export default function CheckoutSectionHeading({
  id,
  number,
  name,
  title,
}: {
  id: string;
  number: string;
  name: string;
  title: string;
}) {
  return (
    <header className="flex flex-col gap-1 lg:gap-2">
      <p className="text-xs font-bold text-paper-soft lg:text-sm">
        {number} · {name}
      </p>
      <h2 id={id} className="text-[22px] font-black tracking-tight lg:text-4xl">
        {title}
      </h2>
    </header>
  );
}
