// Vector edition label from the supplied preview, unchanged: champagne plate with NN/87 in ink.
const DIGITS = [
  "M6 0Q12 0 12 7V27Q12 34 6 34T0 27V7Q0 0 6 0M6 4Q4.5 4 4.5 7V27Q4.5 30 6 30T7.5 27V7Q7.5 4 6 4",
  "M0 4Q5 4 6 0H10V34H5V8H0Z",
  "M0 11V7Q0 0 6 0T12 7V10C12 17 5 23 5 29H12V34H0V30C0 22 7.5 15 7.5 10V7Q7.5 4 6 4T4.5 7V11Z",
  "M0 11V7Q0 0 6 0T12 7V12Q12 16 9 17Q12 18 12 22V27Q12 34 6 34T0 27V23H4.5V27Q4.5 30 6 30T7.5 27V22Q7.5 19 5 19H3V15H5Q7.5 15 7.5 12V7Q7.5 4 6 4T4.5 7V11Z",
  "M6 0H11V22H13V26H11V34H7V26H0V22ZM3.5 22H7V9Z",
  "M1 0H12V5H5L4.6 13Q12 9 12 18V27Q12 34 6 34T0 27V23H4.5V27Q4.5 30 6 30T7.5 27V19Q7.5 14 4.5 18H0Z",
  "M12 10H7.5V7Q7.5 4 6 4T4.5 7V14Q12 10 12 20V27Q12 34 6 34T0 27V7Q0 0 6 0T12 7ZM4.5 20V27Q4.5 30 6 30T7.5 27V20Q7.5 17 6 17T4.5 20",
  "M0 0H12V5L6 34H1L7.5 5H0Z",
  "M6 0Q12 0 12 7V12Q12 16 9.6 17Q12 18 12 22V27Q12 34 6 34T0 27V22Q0 18 2.4 17Q0 16 0 12V7Q0 0 6 0M6 4Q4.5 4 4.5 7V12Q4.5 15 6 15T7.5 12V7Q7.5 4 6 4M6 19Q4.5 19 4.5 22V27Q4.5 30 6 30T7.5 27V22Q7.5 19 6 19",
  "M0 24H4.5V27Q4.5 30 6 30T7.5 27V20Q0 24 0 14V7Q0 0 6 0T12 7V27Q12 34 6 34T0 27ZM4.5 7V14Q4.5 17 6 17T7.5 14V7Q7.5 4 6 4T4.5 7",
];
const X = [7, 22, 35, 48, 63];

export function editionSvg(serial: number): string {
  const text = `${String(serial).padStart(2, "0")}/87`;
  const glyphs = text.split("").map((d, i) =>
    `<path transform="translate(${X[i]} 3)" d="${d === "/" ? "M9 0H13L4 34H0Z" : DIGITS[Number(d)]}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="82" height="41" viewBox="0 0 82 41"><defs><linearGradient id="l" x2="90%" y2="40%"><stop stop-color="#f9e3c8"/><stop offset="1" stop-color="#ffdfbc"/></linearGradient></defs><rect width="82" height="41" fill="url(#l)"/><g fill="#0e0a09" fill-rule="evenodd">${glyphs}</g></svg>`;
}

export const editionDataUrl = (serial: number) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(editionSvg(serial))}`;
