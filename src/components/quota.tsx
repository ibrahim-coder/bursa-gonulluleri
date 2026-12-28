type Props = { capacity: number; registered: number; onDark?: boolean };

export function quotaText({ capacity, registered }: Props) {
  const left = capacity - registered;
  if (left <= 0) return "Kontenjan doldu";
  return left === 1 ? "Son 1 yer" : `${left} yer var`;
}

/** Her kare bir kişilik yer: dolu kareler kayıtlı gönüllüler. */
export function Quota({ capacity, registered, onDark = false }: Props) {
  const full = registered >= capacity;
  const filled = full ? "bg-mercan" : onDark ? "bg-buz" : "bg-turkuaz";
  const empty = onDark ? "border border-buz/50" : "border border-soluk/45";
  return (
    <div>
      {capacity <= 60 ? (
        <div aria-hidden className="flex max-w-80 flex-wrap gap-1">
          {Array.from({ length: capacity }, (_, i) => (
            <span key={i} className={`size-3 rounded-xs ${i < registered ? filled : empty}`} />
          ))}
        </div>
      ) : (
        <div aria-hidden className={`h-3 max-w-80 overflow-hidden rounded-xs ${empty}`}>
          <div className={`h-full ${filled}`} style={{ width: `${Math.min(100, (registered / capacity) * 100)}%` }} />
        </div>
      )}
      <p className="mt-2 text-sm">
        <strong className={full && !onDark ? "text-mercan" : undefined}>
          {quotaText({ capacity, registered })}
        </strong>
        <span className={onDark ? "text-buz" : "text-soluk"}>
          {" "}
          · {capacity} kişilik, {registered} kayıtlı
        </span>
      </p>
    </div>
  );
}
