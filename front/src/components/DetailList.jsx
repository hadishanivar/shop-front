/**
 * Simple label/value grid used by the admin detail pages.
 * `items`: [{ label, value }] – falsy values render as "—".
 */
function DetailList({ title, items, columns = 2 }) {
  return (
    <section className="mb-8">
      {title && <h2 className="font-bold text-lg mb-3">{title}</h2>}
      <dl
        className={`grid gap-4 ${
          columns === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
        } max-w-2xl`}
      >
        {items.map(({ label, value }) => (
          <div key={label} className="bg-gray-50 rounded-xl px-4 py-3">
            <dt className="text-secondary-500 text-sm mb-1">{label}</dt>
            <dd className="font-bold break-words">{value === undefined || value === null || value === "" ? "—" : value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default DetailList;
