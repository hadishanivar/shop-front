const farsiDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

// `n` may be undefined/null for malformed records – render an empty string instead of crashing.
const safeNumber = (n) => (n === undefined || n === null || n === "" ? "" : n);

export function toPersianNumbersWithComma(n) {
  const value = safeNumber(n);
  if (value === "") return "";
  const numWithCommas = numberWithCommas(value); // 1000,2343
  const persianNumber = toPersianNumbers(numWithCommas);
  return persianNumber;
}

function numberWithCommas(x) {
  return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function toPersianNumbers(n) {
  const value = safeNumber(n);
  if (value === "") return "";
  return value.toString().replace(/\d/g, (x) => farsiDigits[parseInt(x)]);
}
