export const GRADES = ["A_PLUS", "A", "B_PLUS", "B", "C_PLUS", "C", "D", "F"];

/** Lowest percentage that earns each grade, best first. */
const scale = [
  [90, "A_PLUS"],
  [80, "A"],
  [75, "B_PLUS"],
  [70, "B"],
  [65, "C_PLUS"],
  [60, "C"],
  [50, "D"],
];

export const gradeFor = (marks, totalMarks) => {
  const percent = (marks / totalMarks) * 100;
  return scale.find(([minimum]) => percent >= minimum)?.[1] ?? "F";
};
