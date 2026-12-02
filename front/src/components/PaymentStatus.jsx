export default function PaymentStatus({ status }) {
  return status === "COMPLETED" ? (
    <span className="badge badge--success">موفق</span>
  ) : (
    <span className="badge badge--error">ناموفق</span>
  );
}
